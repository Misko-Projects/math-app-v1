import { env } from 'cloudflare:workers';
import {
  defaultFamilySettings,
  type ParentSummaryRequest,
  type ParentSummaryResponse,
} from '@number-island/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { worstCaseMicros } from '../src/ai/config';
import { AI_CONSENT_KEY, readAiConsent } from '../src/ai/consent';
import { readAiCache, writeAiCache } from '../src/ai/feedback/cache';
import { MOCK_SUMMARY_HEADLINE, MockProvider } from '../src/ai/mock';
import { resetModelStatusMemory } from '../src/ai/model-status';
import { setProviderFactoryForTests } from '../src/ai/providers';
import { buildSummaryInput } from '../src/ai/summary/input';
import { SUMMARY_MAX_TOKENS, SUMMARY_SYSTEM_PROMPT } from '../src/ai/summary/prompt';
import { createDb } from '../src/db/client';
import { app, scheduled } from '../src/index';
import { aiEnv } from './ai-helpers';
import { api, expectError, ORIGIN, pairDevice, profileFor, setupFamily, syncOk } from './helpers';

// POST /api/ai/parent-summary (07 §5): ids and numbers in, names looked up on the server, both
// switches, the weekly cap, the budget, the cache, the output checks, and null for every failure.

const DAY = 86_400_000;
const db = () => createDb(env.DB);

/** The Monday of last week (UTC), the week a parent asks about. */
function lastMonday(now = Date.now()): string {
  const d = new Date(now);
  const sinceMonday = (d.getUTCDay() + 6) % 7;
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - (sinceMonday + 7) * DAY,
  )
    .toISOString()
    .slice(0, 10);
}

// Each request has its own minutes, so one test's cached reply never answers another's.
let minutes = 20;
function request(over: Partial<ParentSummaryRequest> = {}): ParentSummaryRequest {
  return {
    ageBand: '5-6',
    grade: 'K',
    weekStart: lastMonday(),
    skillsMastered: ['CNT.01'],
    skillsInProgress: ['CNT.03'],
    upcomingSkills: ['ADD.01'],
    misconceptions: [{ id: 'MC.count-start-number', count: 3 }],
    minutes: minutes++,
    accuracyBand: 'medium',
    mathDensity: 0.84,
    ...over,
  } as ParentSummaryRequest;
}

const summaryEnv = (over: Parameters<typeof aiEnv>[0] = {}) =>
  aiEnv({ AI_SUMMARY_PROVIDER: 'mock', AI_SUMMARY_MODEL: 'mock-1', ...over });

/** A family with a tablet, one child, the parent's consent and the synced switch as asked. */
async function summaryFamily(opts: { on?: boolean; consent?: boolean; children?: number } = {}) {
  const family = await setupFamily();
  const device = await pairDevice(family.cookie);
  if (opts.consent ?? true) {
    const res = await api('/api/ai/consent', {
      cookie: family.cookie,
      body: { parentSummary: true },
    });
    expect(res.status).toBe(200);
  }
  const profiles = Array.from({ length: opts.children ?? 1 }, (_, i) =>
    profileFor(family.familyId, { name: ['Ada', 'Ben', 'Cy'][i] as string }),
  );
  await syncOk(device.deviceToken, {
    profiles,
    settings: [
      {
        key: 'family',
        value: { ...defaultFamilySettings('UTC'), 'ai.parentSummary': opts.on ?? true },
        updatedAt: Date.now(),
      },
    ],
  });
  return { ...family, token: device.deviceToken, profiles };
}

async function post(cookie: string | null, body: unknown, workerEnv = summaryEnv()) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (cookie) headers.cookie = cookie;
  return app.request(
    `${ORIGIN}/api/ai/parent-summary`,
    { method: 'POST', headers, body: JSON.stringify(body) },
    workerEnv,
  );
}

async function summaryOf(res: Response): Promise<ParentSummaryResponse['summary']> {
  expect(res.status).toBe(200);
  return ((await res.json()) as ParentSummaryResponse).summary;
}

let mock: MockProvider;
beforeEach(() => {
  resetModelStatusMemory();
  mock = new MockProvider();
  setProviderFactoryForTests(() => mock);
});
afterEach(() => setProviderFactoryForTests());

describe('POST /api/ai/parent-summary', () => {
  it('sends names looked up by id, "your child" and no date, id or name; returns the checked reply', async () => {
    const { cookie } = await summaryFamily();
    const body = request({
      misconceptions: [
        { id: 'MC.count-start-number', count: 3 },
        { id: 'MC.double-once', count: 2 },
      ] as ParentSummaryRequest['misconceptions'],
      minutes: 41.6,
      mathDensity: 0.84,
    });
    const summary = await summaryOf(await post(cookie, body));
    expect(summary?.headline).toBe(MOCK_SUMMARY_HEADLINE);
    expect(summary?.watchFor).toHaveLength(1);
    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.system).toBe(SUMMARY_SYSTEM_PROMPT);
    expect(call?.schemaName).toBe('parent_summary');
    expect(call?.input).toStrictEqual({
      child: 'your child',
      ageBand: '5-6',
      grade: 'K',
      skillsLearned: [expect.any(String)],
      skillsPractised: [expect.any(String)],
      skillsComingNext: ['Join: add-to and put-together within 10 with objects'],
      patternsNoticed: [
        { description: expect.stringMatching(/^Counts /), timesSeen: 3 },
        { description: 'Doubles only once when multiplying by 4 or 8', timesSeen: 2 },
      ],
      minutesPlayed: 42,
      firstTryAccuracy: 'medium',
      mathsShareOfPlay: 0.8,
    });
    const sent = JSON.stringify(call?.input);
    expect(sent).not.toContain(body.weekStart);
    expect(sent).not.toMatch(/CNT\.|ADD\.|MC\.|Ada|Rivers/);
  });

  it('needs a parent session: a device token or nothing is 401', async () => {
    const { token } = await summaryFamily();
    await expectError(await post(null, request()), 401, 'unauthorized');
    const res = await app.request(
      `${ORIGIN}/api/ai/parent-summary`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify(request()),
      },
      summaryEnv(),
    );
    expect(res.status).toBe(401);
    expect(mock.calls).toHaveLength(0);
  });

  it('refuses text from the tablet: a name or description field is 400', async () => {
    const { cookie } = await summaryFamily();
    for (const body of [
      { ...request(), childName: 'Ada' },
      { ...request(), skillsMastered: [{ id: 'CNT.01', name: 'Ada counts' }] },
      {
        ...request(),
        misconceptions: [{ id: 'MC.count-start-number', count: 2, description: 'x' }],
      },
      { ...request(), weekStart: 'last week' },
    ]) {
      expect((await post(cookie, body)).status, JSON.stringify(body)).toBe(400);
    }
    expect(mock.calls).toHaveLength(0);
  });

  it('an id the server’s content does not have, a wrong week or no play: null, no provider call', async () => {
    const { cookie } = await summaryFamily({ children: 3 });
    const monday = lastMonday();
    const old = new Date(Date.parse(`${monday}T00:00:00Z`) - 63 * DAY).toISOString().slice(0, 10);
    // Two weeks on: a week still to come on any day the test runs (last week's Monday + 7 is
    // accepted from Sunday 10:00 UTC, when the next Monday has begun at UTC+14).
    const thisWeek = new Date(Date.parse(`${monday}T00:00:00Z`) + 14 * DAY)
      .toISOString()
      .slice(0, 10);
    const tuesday = new Date(Date.parse(`${monday}T00:00:00Z`) + DAY).toISOString().slice(0, 10);
    for (const body of [
      request({ skillsMastered: ['CNT.99'] as ParentSummaryRequest['skillsMastered'] }),
      request({ upcomingSkills: ['ZZZ.01'] as ParentSummaryRequest['upcomingSkills'] }),
      request({
        misconceptions: [
          { id: 'MC.not-a-thing', count: 2 },
        ] as ParentSummaryRequest['misconceptions'],
      }),
      request({ weekStart: old }),
      request({ weekStart: thisWeek }),
      request({ weekStart: tuesday }),
      request({ minutes: 0 }),
    ]) {
      expect(await summaryOf(await post(cookie, body)), JSON.stringify(body)).toBeNull();
    }
    expect(mock.calls).toHaveLength(0);
  });

  it('the family switch off gives null without a provider call', async () => {
    const off = await summaryFamily({ on: false });
    expect(await summaryOf(await post(off.cookie, request()))).toBeNull();
    expect(mock.calls).toHaveLength(0);
  });

  it('no consent on the server gives null without a provider call, whatever the switch', async () => {
    const noConsent = await summaryFamily({ consent: false });
    expect(await summaryOf(await post(noConsent.cookie, request()))).toBeNull();
    expect(mock.calls).toHaveLength(0);
  });

  it('no live child: no provider call and no slot taken', async () => {
    const { cookie } = await summaryFamily({ children: 0 });
    expect(await summaryOf(await post(cookie, request()))).toBeNull();
    expect(mock.calls).toHaveLength(0);
    const [row] = await db()
      .$client.prepare("SELECT calls FROM ai_usage WHERE feature = 'summary.week'")
      .all()
      .then((r) => r.results);
    expect(row).toBeUndefined();
  });

  it('a repeated misconception id is refused: counts never add up to another number', async () => {
    const { cookie } = await summaryFamily();
    // Five valid entries for one id would add up to a birth year (2019).
    const misconceptions = [500, 500, 500, 500, 19].map((count) => ({
      id: 'MC.count-start-number',
      count,
    })) as ParentSummaryRequest['misconceptions'];
    expect(await summaryOf(await post(cookie, request({ misconceptions })))).toBeNull();
    expect(mock.calls).toHaveLength(0);
  });

  it('two consent changes at once both stay (one statement, no lost update)', async () => {
    const family = await setupFamily();
    const set = (body: unknown) => api('/api/ai/consent', { cookie: family.cookie, body });
    const both = await Promise.all([set({ feedback: true }), set({ parentSummary: true })]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    expect(await readAiConsent(db(), family.familyId)).toMatchObject({
      feedback: true,
      parentSummary: true,
    });
    // A withdrawal is never undone by a change to the other feature made at the same time.
    await Promise.all([set({ feedback: false }), set({ parentSummary: true })]);
    expect(await readAiConsent(db(), family.familyId)).toMatchObject({
      feedback: false,
      parentSummary: true,
    });
  });

  it('a stored consent the reader would not accept is replaced: the change starts from all off', async () => {
    const family = await setupFamily();
    const set = (body: unknown) => api('/api/ai/consent', { cookie: family.cookie, body });
    expect((await set({ feedback: false })).status).toBe(200);
    for (const bad of [
      '{"feedback":"bad","parentSummary":false,"avatarPhoto":false}',
      '{"feedback":true,"parentSummary":false,"avatarPhoto":false,"extra":1}',
      '{"feedback":true}',
      '[true]',
      'not json',
    ]) {
      await env.DB.prepare('UPDATE settings SET value_json = ?1 WHERE family_id = ?2 AND key = ?3')
        .bind(bad, family.familyId, AI_CONSENT_KEY)
        .run();
      expect((await set({ parentSummary: true })).status).toBe(200);
      expect(await readAiConsent(db(), family.familyId)).toEqual({
        feedback: false,
        parentSummary: true,
        avatarPhoto: false,
      });
    }
  });

  it('consent merges: turning the summary on keeps the hints consent, and the other way round', async () => {
    const family = await setupFamily();
    const set = (body: unknown) => api('/api/ai/consent', { cookie: family.cookie, body });
    expect((await set({ feedback: true })).status).toBe(200);
    expect((await set({ parentSummary: true })).status).toBe(200);
    expect(await readAiConsent(db(), family.familyId)).toMatchObject({
      feedback: true,
      parentSummary: true,
      avatarPhoto: false,
    });
    expect((await set({ feedback: false })).status).toBe(200);
    expect(await readAiConsent(db(), family.familyId)).toMatchObject({
      feedback: false,
      parentSummary: true,
    });
    expect((await set({})).status).toBe(400);
    expect((await set({ parentSummary: true, extra: 1 })).status).toBe(400);
  });

  it('the same numbers again: the cached reply, no second call and no slot taken', async () => {
    const { cookie } = await summaryFamily();
    const body = request();
    const first = await summaryOf(await post(cookie, body));
    const again = await summaryOf(await post(cookie, body));
    expect(again).toEqual(first);
    expect(mock.calls).toHaveLength(1);
    // The week's one slot (one child) was used once, so new numbers are refused.
    expect(await summaryOf(await post(cookie, request()))).toBeNull();
    expect(mock.calls).toHaveLength(1);
  });

  it('weekly cap: one new summary per live child a week', async () => {
    const two = await summaryFamily({ children: 2 });
    expect(await summaryOf(await post(two.cookie, request()))).not.toBeNull();
    expect(await summaryOf(await post(two.cookie, request()))).not.toBeNull();
    expect(await summaryOf(await post(two.cookie, request()))).toBeNull();
    expect(mock.calls).toHaveLength(2);
    // Another week has its own slots.
    const before = new Date(Date.parse(`${lastMonday()}T00:00:00Z`) - 7 * DAY)
      .toISOString()
      .slice(0, 10);
    expect(await summaryOf(await post(two.cookie, request({ weekStart: before })))).not.toBeNull();
  });

  it('budget spent: null, no call, and the week’s slot is given back', async () => {
    const { cookie } = await summaryFamily();
    const spent = summaryEnv({ AI_MONTHLY_BUDGET_USD: '0' });
    expect(await summaryOf(await post(cookie, request(), spent))).toBeNull();
    expect(mock.calls).toHaveLength(0);
    expect(await summaryOf(await post(cookie, request()))).not.toBeNull();
  });

  it('a call that reached the provider keeps the week’s slot, even when the budget stops its retry', async () => {
    const { cookie } = await summaryFamily();
    const body = request();
    const built = buildSummaryInput(body, Date.now());
    if (!built.ok) throw new Error('the fixture request is refused');
    const worst = worstCaseMicros(
      ['mock-1'],
      SUMMARY_SYSTEM_PROMPT.length + JSON.stringify(built.value).length,
      SUMMARY_MAX_TOKENS,
    );
    // Room for one reservation, not two: the lost connection keeps the first one booked.
    const oneCall = summaryEnv({ AI_MONTHLY_BUDGET_USD: String((worst * 1.5) / 1_000_000) });
    mock = new MockProvider({ '*': { error: 'network' } });
    expect(await summaryOf(await post(cookie, body, oneCall))).toBeNull();
    expect(mock.calls).toHaveLength(1);
    // The one child's slot for the week is used: new numbers with money to spare are refused.
    mock = new MockProvider();
    expect(await summaryOf(await post(cookie, request()))).toBeNull();
    expect(mock.calls).toHaveLength(0);
  });

  it('no key on the server: null and the slot is given back', async () => {
    const { cookie } = await summaryFamily();
    const none = summaryEnv({
      AI_SUMMARY_PROVIDER: 'openai',
      AI_SUMMARY_MODEL: 'gpt-6.2-sol',
      OPENAI_API_KEY: '',
    });
    setProviderFactoryForTests();
    expect(await summaryOf(await post(cookie, request(), none))).toBeNull();
    setProviderFactoryForTests(() => mock);
    expect(await summaryOf(await post(cookie, request()))).not.toBeNull();
  });

  it('a provider that times out or fails: null, nothing cached', async () => {
    const { cookie } = await summaryFamily({ children: 3 });
    mock = new MockProvider({ '*': { error: 'timeout' } });
    const body = request();
    expect(await summaryOf(await post(cookie, body))).toBeNull();
    mock = new MockProvider();
    expect(await summaryOf(await post(cookie, body))).not.toBeNull();
    expect(mock.calls).toHaveLength(1);
  });

  it('a reply that fails the output checks is not returned or cached', async () => {
    const { cookie } = await summaryFamily({ children: 3 });
    const good = {
      headline: 'A steady week of maths for your child.',
      highlights: ['Your child played on three days.', 'Your child kept going.', 'Lots of maths.'],
      watchFor: [],
      tryAtHome: ['Count the spoons at dinner.', 'Count the stairs together.'],
    };
    const bads = [
      { ...good, headline: 'See https://example.com for more.' },
      { ...good, highlights: ['Ada played on three days.', ...good.highlights.slice(1)] },
      { ...good, highlights: ['Your child is lazy about maths.', ...good.highlights.slice(1)] },
      { ...good, highlights: ['She played on three days.', ...good.highlights.slice(1)] },
      { ...good, headline: 'x'.repeat(400) },
    ];
    for (const [i, bad] of bads.entries()) {
      // Each round in its own week, so the weekly cap never decides the outcome.
      const weekStart = new Date(Date.parse(`${lastMonday()}T00:00:00Z`) - i * 7 * DAY)
        .toISOString()
        .slice(0, 10);
      mock = new MockProvider({ '*': { value: bad } });
      const body = request({ weekStart });
      expect(await summaryOf(await post(cookie, body)), bad.headline).toBeNull();
      mock = new MockProvider();
      // Not cached: the next ask with the same numbers goes to the provider again.
      expect(await summaryOf(await post(cookie, body))).not.toBeNull();
      expect(mock.calls).toHaveLength(1);
    }
  });
});

describe('scheduled purge', () => {
  it('deletes AI cache rows older than 30 days and keeps the rest', async () => {
    const now = Date.now();
    await writeAiCache(db(), 'summary', 'summary:old', { a: 1 }, now - 31 * DAY);
    await writeAiCache(db(), 'feedback', 'feedback:new', { b: 1 }, now - DAY);
    expect(await scheduled(summaryEnv(), now)).toBeGreaterThanOrEqual(1);
    expect(await readAiCache(db(), 'summary', 'summary:old', now - 31 * DAY)).toBeNull();
    expect(await readAiCache(db(), 'feedback', 'feedback:new', now)).toEqual({ b: 1 });
  });
});

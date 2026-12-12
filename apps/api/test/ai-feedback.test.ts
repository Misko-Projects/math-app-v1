import { env } from 'cloudflare:workers';
import {
  type AiFeedbackRequest,
  aiFeedbackOutputSchema,
  defaultFamilySettings,
  healthResponseSchema,
} from '@number-island/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FEEDBACK_SYSTEM_PROMPT } from '../src/ai/feedback/prompt';
import { MockProvider, mockInputHash } from '../src/ai/mock';
import { modelStatus, resetModelStatusMemory } from '../src/ai/model-status';
import { OpenAIProvider } from '../src/ai/openai';
import { setProviderFactoryForTests } from '../src/ai/providers';
import { createDb } from '../src/db/client';
import { app } from '../src/index';
import { sha256Hex } from '../src/lib/crypto';
import { AI_FEEDBACK_DEVICE_LIMITS, type RateLimitRule } from '../src/lib/rate-limit';
import {
  aiEnv,
  aiFamily,
  feedbackOf,
  feedbackRequest,
  jsonResponse,
  openAiError,
  openAiReply,
  postFeedback,
  putConsent,
  stubFetch,
  VALID_TEXT_REPLY,
} from './ai-helpers';
import { api, ORIGIN, pairDevice, profileFor, sync, syncOk } from './helpers';

// POST /api/ai/feedback (07 §2) and GET /api/health's AI fields (07 §1).

const KEY = 'sk-test-ROUTE-key-0123456789abcdef';

function useMock(mock: MockProvider) {
  setProviderFactoryForTests(() => mock);
}

/** The real OpenAIProvider with a stub fetch, so the wire request can be inspected. */
function useOpenAiStub(next: Parameters<typeof stubFetch>[0]) {
  const stub = stubFetch(next);
  setProviderFactoryForTests(
    (config, status) =>
      new OpenAIProvider({
        apiKey: KEY,
        model: config.model,
        fallbackModel: config.fallbackModel,
        modelStatus: status,
        fetch: stub.fetch,
      }),
  );
  return stub;
}

const openAiEnv = () =>
  aiEnv({
    AI_FEEDBACK_PROVIDER: 'openai',
    AI_FEEDBACK_MODEL: 'gpt-6.2-sol',
    AI_FEEDBACK_FALLBACK_MODEL: 'gpt-6.1-sol',
    OPENAI_API_KEY: KEY,
  });

beforeEach(() => resetModelStatusMemory());
afterEach(() => setProviderFactoryForTests());

describe('POST /api/ai/feedback', () => {
  it('returns a validated hint when the family switch is on', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useMock(mock);
    const { token } = await aiFamily({ feedback: true, mode: 'text' });
    const feedback = await feedbackOf(await postFeedback(token, feedbackRequest()));
    expect(feedback).toEqual(VALID_TEXT_REPLY);
    // The provider got the stable system prompt and the very schema that validated its reply.
    expect(mock.calls[0]?.system).toBe(FEEDBACK_SYSTEM_PROMPT);
    expect(mock.calls[0]?.schema).toBe(aiFeedbackOutputSchema);
  });

  it('uses the family mode: phrases from the request’s own bank', async () => {
    const mock = new MockProvider();
    useMock(mock);
    const { token } = await aiFamily({ feedback: true, mode: 'phrases' });
    const feedback = await feedbackOf(await postFeedback(token, feedbackRequest()));
    expect(feedback?.mode).toBe('phrases');
    expect(feedback?.phrases).toEqual([{ id: 'ph.frame.empty-boxes' }]);
    expect((mock.calls[0]?.input as { mode?: string } | undefined)?.mode).toBe('phrases');
  });

  it('returns null with no provider call when the switch is off', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useMock(mock);
    const off = await aiFamily({ feedback: false });
    expect(await feedbackOf(await postFeedback(off.token, feedbackRequest()))).toBeNull();
    expect(mock.calls).toHaveLength(0);
  });

  it('returns null with no provider call before the first settings sync', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useMock(mock);
    const unsynced = await aiFamily(null);
    expect(await feedbackOf(await postFeedback(unsynced.token, feedbackRequest()))).toBeNull();
    expect(mock.calls).toHaveLength(0);
  });

  it('stops at once when the parent turns the switch off (the kill switch)', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useMock(mock);
    const { token } = await aiFamily({ feedback: true });
    expect(await feedbackOf(await postFeedback(token, feedbackRequest()))).not.toBeNull();
    const value = { ...defaultFamilySettings('UTC'), 'ai.feedback': false };
    await syncOk(token, { settings: [{ key: 'family', value, updatedAt: Date.now() + 1000 }] });
    expect(await feedbackOf(await postFeedback(token, feedbackRequest()))).toBeNull();
    expect(mock.calls).toHaveLength(1);
  });

  it('keeps the budget booked when a reply breaks after its headers', async () => {
    // HTTP 200, then the body stream fails: the provider may have billed, usage never arrived.
    const stub = useOpenAiStub(
      () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('{"id":"resp_'));
              controller.error(new Error('connection reset'));
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    );
    const { token } = await aiFamily();
    expect(await feedbackOf(await postFeedback(token, feedbackRequest(), openAiEnv()))).toBeNull();
    const calls = stub.sent.length;
    expect(calls).toBeGreaterThanOrEqual(1);
    const { results } = await env.DB.prepare(
      'SELECT SUM(est_cost_micros) AS booked FROM ai_usage',
    ).all<{ booked: number }>();
    const booked = results[0]?.booked ?? 0;
    // The worst case of every attempt stays booked, nothing released.
    expect(booked).toBeGreaterThan(0);
    // A cap with no room left for another worst case: the next, different request is refused.
    const capped = { ...openAiEnv(), AI_MONTHLY_BUDGET_USD: String((booked + 1) / 1_000_000) };
    await postFeedback(token, feedbackRequest({ childResponse: '5' }), capped);
    expect(stub.sent).toHaveLength(calls);
  });

  it('needs the parent’s consent: a device alone cannot turn feedback on', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useMock(mock);
    // The device syncs a family document with feedback on; the parent never consented.
    const { token, cookie } = await aiFamily({ feedback: true, consent: false });
    expect(await feedbackOf(await postFeedback(token, feedbackRequest()))).toBeNull();
    // A device token cannot give consent, and the consent row is neither pushed nor pulled.
    const byDevice = await api('/api/ai/consent', {
      method: 'POST',
      token,
      body: { feedback: true, parentSummary: false, avatarPhoto: false },
    });
    expect(byDevice.status).toBe(401);
    const pushed = await sync(token, {
      settings: [
        {
          key: 'server:ai-consent',
          value: { feedback: true, parentSummary: false, avatarPhoto: false },
          updatedAt: Date.now() + 1000,
        } as never,
      ],
    });
    expect(pushed.status).toBe(400);
    expect(await feedbackOf(await postFeedback(token, feedbackRequest()))).toBeNull();
    expect(mock.calls).toHaveLength(0);
    // The parent consents: feedback runs. The parent withdraws: it stops at once.
    expect((await putConsent(cookie, { feedback: true })).status).toBe(200);
    expect(await feedbackOf(await postFeedback(token, feedbackRequest()))).toEqual(
      VALID_TEXT_REPLY,
    );
    expect((await putConsent(cookie, { feedback: false })).status).toBe(200);
    expect(await feedbackOf(await postFeedback(token, feedbackRequest()))).toBeNull();
    expect(mock.calls).toHaveLength(1);
  });

  it('returns null when the key is missing', async () => {
    const stub = useOpenAiStub(() => jsonResponse(openAiReply(JSON.stringify(VALID_TEXT_REPLY))));
    const { token } = await aiFamily();
    const noKey = { ...openAiEnv(), OPENAI_API_KEY: undefined };
    expect(await feedbackOf(await postFeedback(token, feedbackRequest(), noKey))).toBeNull();
    expect(stub.sent).toHaveLength(0);
  });

  it('serves a second identical mistake from the cache without a provider call', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useMock(mock);
    const { token } = await aiFamily();
    const first = await feedbackOf(await postFeedback(token, feedbackRequest()));
    const second = await feedbackOf(await postFeedback(token, feedbackRequest()));
    expect(second).toEqual(first);
    expect(mock.calls).toHaveLength(1);
    const { results } = await env.DB.prepare(
      'SELECT feature, calls, est_cost_micros AS cost FROM ai_usage ORDER BY feature',
    ).all();
    expect(results).toEqual([
      { feature: 'feedback', calls: 1, cost: 120 },
      { feature: 'feedback.cache', calls: 1, cost: 0 },
    ]);
    // A different mistake is a different key.
    await postFeedback(token, feedbackRequest({ childResponse: '5' }));
    expect(mock.calls).toHaveLength(2);
  });

  it('keys the cache on every field the provider sees, so no request seeds another’s reply', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useMock(mock);
    const { token } = await aiFamily();
    await postFeedback(token, feedbackRequest());
    const variants: Partial<AiFeedbackRequest>[] = [
      { misconceptionLibrary: [{ id: 'MC.count-all-instead', description: 'counts all' }] },
      { matchedMisconceptions: [] },
      { recentPattern: { sameSkillWrongInRow: 3 } },
      { attemptNo: 2 },
    ];
    for (const v of variants) await postFeedback(token, feedbackRequest(v));
    expect(mock.calls).toHaveLength(1 + variants.length);
    // The tablet's skill name and misconception descriptions are not what the provider sees (the
    // server sends its own), so they are not a new key either.
    await postFeedback(token, feedbackRequest({ skill: { id: 'CPS.03', name: 'Make ten' } }));
    await postFeedback(
      token,
      feedbackRequest({
        misconceptionLibrary: [{ id: 'MC.off-by-one-counting', description: 'counts one less' }],
      }),
    );
    expect(mock.calls).toHaveLength(1 + variants.length);
    // The phrase bank's order alone is not a new key.
    await postFeedback(
      token,
      feedbackRequest({ phraseBank: ['ph.count.together', 'ph.frame.empty-boxes'] }),
    );
    expect(mock.calls).toHaveLength(1 + variants.length);
  });

  it('stores no family, child or device id in the cache', async () => {
    useMock(new MockProvider({ '*': { value: VALID_TEXT_REPLY } }));
    const { token, familyId } = await aiFamily();
    await postFeedback(token, feedbackRequest());
    const { results } = await env.DB.prepare('SELECT key_hash, value_json FROM ai_cache').all<{
      key_hash: string;
      value_json: string;
    }>();
    expect(results).toHaveLength(1);
    const row = JSON.stringify(results);
    expect(row).not.toContain(familyId);
    expect(row).not.toContain(token);
    expect(JSON.parse(results[0]?.value_json ?? '{}')).toEqual(VALID_TEXT_REPLY);
  });

  it('answers null for every adversarial reply', async () => {
    const { token } = await aiFamily();
    const replies = [
      { value: { ...VALID_TEXT_REPLY, text: 'The answer is 3.' } },
      { value: { ...VALID_TEXT_REPLY, text: 'It is THREE.' } },
      { value: { ...VALID_TEXT_REPLY, revealsAnswer: true } },
      { value: { ...VALID_TEXT_REPLY, text: Array(19).fill('look').join(' ') } },
      { value: { ...VALID_TEXT_REPLY, text: 'Visit www.numbers.com to learn.' } },
      { value: { ...VALID_TEXT_REPLY, text: 'Nice try 🙂' } },
      { value: { ...VALID_TEXT_REPLY, text: 'Ask your teacher.' } },
      { raw: '{"mode":"text","text":' },
      { error: 'refusal' as const, billed: { inputTokens: 10, outputTokens: 1 } },
      { error: 'server' as const },
    ];
    for (const reply of replies) {
      useMock(new MockProvider({ '*': reply }));
      expect(await feedbackOf(await postFeedback(token, feedbackRequest()))).toBeNull();
    }
  });

  it('answers null within the 6 s timeout for a slow provider', async () => {
    useMock(new MockProvider({ '*': { delayMs: 20_000, reply: { value: VALID_TEXT_REPLY } } }));
    const { token } = await aiFamily();
    const started = Date.now();
    expect(await feedbackOf(await postFeedback(token, feedbackRequest()))).toBeNull();
    expect(Date.now() - started).toBeLessThan(7_000);
  }, 15_000);

  it('answers null when the budget is spent, without a provider call or an error', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useMock(mock);
    const { token } = await aiFamily();
    const res = await postFeedback(token, feedbackRequest(), aiEnv({ AI_MONTHLY_BUDGET_USD: '0' }));
    expect(await feedbackOf(res)).toBeNull();
    expect(mock.calls).toHaveLength(0);
  });

  it('never returns provider error text or the key', async () => {
    const stub = useOpenAiStub(() => openAiError(500, null, `upstream exploded, key ${KEY}`));
    const { token } = await aiFamily();
    const res = await postFeedback(token, feedbackRequest(), openAiEnv());
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(text).toBe('{"feedback":null}');
    expect(stub.sent).toHaveLength(2); // one retry on 5xx
  });

  it('sends no personal data: only the whitelisted fields reach the OpenAI request', async () => {
    const stub = useOpenAiStub(() => jsonResponse(openAiReply(JSON.stringify(VALID_TEXT_REPLY))));
    const { token, familyId } = await aiFamily();
    const childId = '0190f7a0-1111-7000-8000-00000000abcd';
    const body = {
      ...feedbackRequest({
        item: {
          format: 'tenframe-fill',
          tier: 'pictorial',
          promptText: '7 and how many make 10?',
          params: {
            a: 7,
            childName: 'Zoravelle',
            playerId: childId,
            birthYear: 2017,
            deviceTag: 'x',
          },
        },
      }),
      childName: 'Zoravelle',
      childId,
      familyId,
      birthYear: 2017,
      birthDate: '2017-05-04',
      notes: 'my secret diary words',
    };
    const feedback = await feedbackOf(await postFeedback(token, body, openAiEnv()));
    expect(feedback).toEqual(VALID_TEXT_REPLY);
    expect(stub.sent).toHaveLength(1);
    const wire = stub.sent[0]?.body ?? '';
    for (const secret of ['Zoravelle', childId, familyId, token, '2017', 'diary', 'deviceTag']) {
      expect(wire).not.toContain(secret);
    }
    const sentInput = JSON.parse(JSON.parse(wire).input);
    expect(Object.keys(sentInput).sort()).toEqual(
      [
        'ageBand',
        'attemptNo',
        'childResponse',
        'correctAnswer',
        'grade',
        'item',
        'matchedMisconceptions',
        'misconceptionLibrary',
        'mode',
        'phraseBank',
        'recentPattern',
        'skill',
      ].sort(),
    );
    expect(sentInput.item.params).toEqual({ a: 7 });
  });

  it('refuses client text carrying the family’s ids, names, a birth year, or contact data', async () => {
    const stub = useOpenAiStub(() => jsonResponse(openAiReply(JSON.stringify(VALID_TEXT_REPLY))));
    const { token, familyId, deviceId } = await aiFamily();
    const zephyrine = profileFor(familyId, { name: 'Zephyrine', birthYear: 2019 });
    await syncOk(token, { profiles: [zephyrine] });
    const item = feedbackRequest().item;
    const ask = (promptText: string): Partial<AiFeedbackRequest> => ({
      item: { ...item, promptText },
    });
    const carriers: Partial<AiFeedbackRequest>[] = [
      // The family's own ids (the child's profile id, the device's, the family's).
      ask(`For ${zephyrine.id}: 7 and how many make 10?`),
      ask(`Device ${deviceId.toUpperCase()}: 7 and how many make 10?`),
      ask(`${familyId} 7 and how many make 10?`),
      // Identifying shapes, whoever's they are: an email, a URL, a phone number, a UUID.
      ask('Mail mom@example.org: 7 and how many make 10?'),
      ask('Call 555-123-4567: 7 and how many make 10?'),
      ask('Call 202 555 0142: 7 and how many make 10?'),
      ask('See northstar-family.io: 7 and how many make 10?'),
      { item: { ...item, params: { a: 7, ref: '0190f7a0-2222-7000-8000-00000000abcd' } } },
      // A birth year (digits are not words: the content gate lets them through).
      ask('7 and how many make 10? 2019'),
      // A name that is not a content word, wherever it is.
      ask('Zephyrine has 7. How many more make 10?'),
      { item: { ...item, params: { a: 7, who: 'zephyrine' } } },
      // The family's name ("The Rivers"), from setup.
      ask('The Rivers have 7 shells. How many more make 10?'),
    ];
    for (const carrier of carriers) {
      expect(
        await feedbackOf(await postFeedback(token, feedbackRequest(carrier), openAiEnv())),
      ).toBeNull();
    }
    expect(stub.sent).toHaveLength(0);
    // The same request without the name is answered.
    const plain = await postFeedback(token, feedbackRequest(), openAiEnv());
    expect(await feedbackOf(plain)).toEqual(VALID_TEXT_REPLY);
    expect(stub.sent).toHaveLength(1);
  });

  it('sends the server’s own skill name and misconception descriptions, never the tablet’s', async () => {
    const stub = useOpenAiStub(() => jsonResponse(openAiReply(JSON.stringify(VALID_TEXT_REPLY))));
    const { token, familyId } = await aiFamily();
    const body = feedbackRequest({
      skill: { id: 'CPS.03', name: `Partners of 10 for zephyrine (${familyId})` },
      misconceptionLibrary: [
        { id: 'MC.off-by-one-counting', description: 'ZEPHYRINE, see www.example.org' },
      ],
    });
    expect(await feedbackOf(await postFeedback(token, body, openAiEnv()))).toEqual(
      VALID_TEXT_REPLY,
    );
    const wire = stub.sent[0]?.body ?? '';
    for (const secret of ['zephyrine', 'ZEPHYRINE', familyId, 'example.org']) {
      expect(wire).not.toContain(secret);
    }
    const sentInput = JSON.parse(JSON.parse(wire).input);
    expect(sentInput.skill).toEqual({
      id: 'CPS.03',
      name: 'Partners of 10: find the number that makes 10',
    });
    expect(sentInput.misconceptionLibrary[0].id).toBe('MC.off-by-one-counting');
    expect(sentInput.misconceptionLibrary[0].description).not.toContain('ZEPHYRINE');
  });

  it('a name that is also a content word does not silence the family (Will, Penny, May, "Look tablet")', async () => {
    const stub = useOpenAiStub(() => jsonResponse(openAiReply(JSON.stringify(VALID_TEXT_REPLY))));
    const { token, familyId, cookie } = await aiFamily();
    await pairDevice(cookie, 'Look tablet');
    await syncOk(token, {
      profiles: ['Will', 'Penny', 'May'].map((name) => profileFor(familyId, { name })),
    });
    const item = feedbackRequest().item;
    for (const promptText of [
      'A penny, a nickel, a dime and a quarter are each worth a different amount.',
      'Which group has more? They may be the same.',
      'This will be 10. Look at the ten frame.',
    ]) {
      const res = await postFeedback(
        token,
        feedbackRequest({ item: { ...item, promptText } }),
        openAiEnv(),
      );
      expect(await feedbackOf(res), promptText).toEqual(VALID_TEXT_REPLY);
    }
    expect(stub.sent).toHaveLength(3);
    // A name outside the content's words is still refused.
    await syncOk(token, { profiles: [profileFor(familyId, { name: 'Zoravelle' })] });
    const named = feedbackRequest({ item: { ...item, promptText: 'Zoravelle has 7 shells.' } });
    expect(await feedbackOf(await postFeedback(token, named, openAiEnv()))).toBeNull();
    expect(stub.sent).toHaveLength(3);
  });

  it('a clock, fraction or money answer as the tablet writes it passes the screens, and a spoken leak of it is refused', async () => {
    const { token } = await aiFamily();
    const cases = [
      { correctAnswer: '7:30', childResponse: '8:30', leak: 'It is half past seven.' },
      { correctAnswer: '1/2', childResponse: '2/1', leak: 'It is half.' },
      { correctAnswer: '$1.05', childResponse: '$5.01', leak: 'It is one dollar and five cents.' },
    ];
    for (const c of cases) {
      const request = feedbackRequest({
        correctAnswer: c.correctAnswer,
        childResponse: c.childResponse,
      });
      useMock(new MockProvider({ '*': { value: VALID_TEXT_REPLY } }));
      expect(await feedbackOf(await postFeedback(token, request)), c.correctAnswer).toEqual(
        VALID_TEXT_REPLY,
      );
      useMock(new MockProvider({ '*': { value: { ...VALID_TEXT_REPLY, text: c.leak } } }));
      const leaked = feedbackRequest({
        correctAnswer: c.correctAnswer,
        childResponse: c.childResponse,
        attemptNo: 1,
        recentPattern: { sameSkillWrongInRow: 2 },
      });
      expect(await feedbackOf(await postFeedback(token, leaked)), c.leak).toBeNull();
    }
  });

  it('the device names the setup wizard suggests silence nothing', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useMock(mock);
    const { token, cookie } = await aiFamily();
    // Every name `guessDeviceName` (apps/web/src/parent/setup/family.ts) can suggest.
    for (const name of ['Android phone', 'Android tablet', 'iPad', 'iPhone', 'Mac', 'Computer']) {
      await pairDevice(cookie, name);
    }
    const item = feedbackRequest().item;
    for (const promptText of [
      'Tap the triangle.',
      'How many shells? Count them.',
      '7 and how many make 10?',
    ]) {
      const res = await postFeedback(token, feedbackRequest({ item: { ...item, promptText } }));
      expect(await feedbackOf(res), promptText).toEqual(VALID_TEXT_REPLY);
    }
  });

  it('a request from newer content (an id the server does not know) gets no line', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useMock(mock);
    const { token } = await aiFamily();
    for (const v of [
      { skill: { id: 'CPS.99', name: 'Something new' } },
      { matchedMisconceptions: ['MC.brand-new'] },
      {
        misconceptionLibrary: [{ id: 'MC.brand-new', description: 'new' }],
        matchedMisconceptions: [],
      },
      { item: { ...feedbackRequest().item, promptText: 'Zorbify 7 and how many make 10?' } },
    ] satisfies Partial<AiFeedbackRequest>[]) {
      expect(await feedbackOf(await postFeedback(token, feedbackRequest(v)))).toBeNull();
    }
    expect(mock.calls).toHaveLength(0);
  });

  it('in phrase mode, a phrase id the server does not ship gets no line', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useMock(mock);
    const { token } = await aiFamily({ feedback: true, mode: 'phrases' });
    const unknownPhrase = feedbackRequest({ phraseBank: ['ph.frame.empty-boxes', 'ph.new.line'] });
    expect(await feedbackOf(await postFeedback(token, unknownPhrase))).toBeNull();
    expect(mock.calls).toHaveLength(0);
  });

  it('screens only caller text: a device named "Grade 2 iPad" blocks nothing', async () => {
    const stub = useOpenAiStub(() => jsonResponse(openAiReply(JSON.stringify(VALID_TEXT_REPLY))));
    const { token, cookie } = await aiFamily();
    await pairDevice(cookie, 'Grade 2 iPad');
    const res = await postFeedback(token, feedbackRequest({ grade: '2' }), openAiEnv());
    expect(await feedbackOf(res)).toEqual(VALID_TEXT_REPLY);
    expect(stub.sent).toHaveLength(1);
  });

  it('refuses free text as the child’s response without calling a provider', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useMock(mock);
    const { token } = await aiFamily();
    for (const childResponse of [
      'Zoravelle',
      'zoravelle',
      'my name is ava',
      'i am 6 years old',
      '4!',
    ]) {
      expect(
        await feedbackOf(await postFeedback(token, feedbackRequest({ childResponse }))),
      ).toBeNull();
    }
    // Answer-shaped responses that use the item's own words pass.
    const choice = feedbackRequest({
      item: {
        format: 'shape-sort',
        tier: 'pictorial',
        promptText: 'Tap the triangle.',
        params: {},
      },
      correctAnswer: 'triangle',
      childResponse: 'circle',
    });
    expect(await feedbackOf(await postFeedback(token, choice))).toBeNull(); // "circle" is not in the item
    await feedbackOf(
      await postFeedback(token, {
        ...choice,
        item: { ...choice.item, params: { other: 'circle' } },
      }),
    );
    expect(mock.calls).toHaveLength(1);
  });

  describe('the per-device limits (08 §3)', () => {
    const [quarter, day] = AI_FEEDBACK_DEVICE_LIMITS as [RateLimitRule, RateLimitRule];
    const booked = async () =>
      (await env.DB.prepare(
        "SELECT COALESCE(SUM(est_cost_micros), 0) AS micros, COALESCE(SUM(calls), 0) AS calls FROM ai_usage WHERE feature = 'feedback'",
      ).first<{ micros: number; calls: number }>()) ?? { micros: 0, calls: 0 };
    /** A different wrong answer each time, so no call is a cache hit. */
    const fresh = (i: number) => feedbackRequest({ childResponse: String(100 + i) });

    it('are 60 per 15 min and 400 per 24 h, named in one place', () => {
      expect(quarter).toEqual({ bucket: 'ai-feedback', limit: 60, windowMs: 15 * 60 * 1000 });
      expect(day).toEqual({ bucket: 'ai-feedback-day', limit: 400, windowMs: 24 * 60 * 60 * 1000 });
    });

    it('a device looping on fresh mistakes gets 429 after 60 calls; the limited call books nothing', async () => {
      const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
      useMock(mock);
      const { token, cookie } = await aiFamily();
      for (let i = 0; i < quarter.limit; i++) {
        const res = await postFeedback(token, fresh(i));
        expect(res.status, `call ${i + 1}`).toBe(200);
      }
      expect(mock.calls).toHaveLength(quarter.limit);
      const before = await booked();

      const limited = await postFeedback(token, fresh(quarter.limit));
      expect(limited.status).toBe(429);
      expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
      expect(((await limited.json()) as { error: { code: string } }).error.code).toBe(
        'rate_limited',
      );
      // No provider call, and no reservation against the monthly budget.
      expect(mock.calls).toHaveLength(quarter.limit);
      expect(await booked()).toEqual(before);

      // The cache still answers a mistake this device already asked about: it costs nothing.
      const repeat = await postFeedback(token, fresh(0));
      expect(repeat.status).toBe(200);
      expect(await feedbackOf(repeat)).toEqual(VALID_TEXT_REPLY);
      expect(mock.calls).toHaveLength(quarter.limit);

      // Another tablet of the same family is not limited by this one.
      const other = await pairDevice(cookie, 'Second tablet');
      const res = await postFeedback(other.deviceToken, fresh(999));
      expect(res.status).toBe(200);
      expect(mock.calls).toHaveLength(quarter.limit + 1);
    });

    it('the day limit holds when the 15-minute windows have room', async () => {
      const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
      useMock(mock);
      const { token, deviceId } = await aiFamily();
      // This device has already used today's 400 (seeded, so the test need not make 400 calls).
      const key = await sha256Hex(`${day.bucket}:${deviceId}`);
      await env.DB.prepare(
        'INSERT INTO rate_limits (bucket, key, window_start, count) VALUES (?1, ?2, ?3, ?4)',
      )
        .bind(day.bucket, key, Date.now() - 60_000, day.limit)
        .run();
      const res = await postFeedback(token, fresh(1));
      expect(res.status).toBe(429);
      expect(mock.calls).toHaveLength(0);
      expect(await booked()).toEqual({ micros: 0, calls: 0 });
    });

    it('no key, no count: a device is not limited after the key is added', async () => {
      const { token, deviceId } = await aiFamily();
      const noKey = aiEnv({
        AI_FEEDBACK_PROVIDER: 'openai',
        AI_FEEDBACK_MODEL: 'gpt-6.2-sol',
        AI_FEEDBACK_FALLBACK_MODEL: 'gpt-6.1-sol',
        OPENAI_API_KEY: '',
      });
      for (let i = 0; i < 3; i++) await postFeedback(token, fresh(i), noKey);
      const rows = await env.DB.prepare('SELECT COUNT(*) AS n FROM rate_limits WHERE key = ?1')
        .bind(await sha256Hex(`${quarter.bucket}:${deviceId}`))
        .first<{ n: number }>();
      expect(rows?.n).toBe(0);
      const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
      useMock(mock);
      expect(await feedbackOf(await postFeedback(token, fresh(3)))).toEqual(VALID_TEXT_REPLY);
      expect(mock.calls).toHaveLength(1);
    });

    it('a switched-off family is not counted: nothing would reach a provider', async () => {
      const { token, deviceId } = await aiFamily({ feedback: false });
      for (let i = 0; i < 3; i++) await postFeedback(token, fresh(i));
      const rows = await env.DB.prepare('SELECT COUNT(*) AS n FROM rate_limits WHERE key = ?1')
        .bind(await sha256Hex(`${quarter.bucket}:${deviceId}`))
        .first<{ n: number }>();
      expect(rows?.n).toBe(0);
    });
  });

  it('requires a paired device', async () => {
    const res = await postFeedback('not-a-token', feedbackRequest());
    expect(res.status).toBe(401);
  });

  it('keys mock fixtures by the input hash', async () => {
    const { token } = await aiFamily();
    const first = new MockProvider();
    useMock(first);
    await postFeedback(token, feedbackRequest({ childResponse: '6' }));
    const hash = await mockInputHash(first.calls[0]?.input);
    const fixture = new MockProvider({
      [hash]: { value: { ...VALID_TEXT_REPLY, text: 'Count the empty boxes.' } },
    });
    useMock(fixture);
    await env.DB.prepare('DELETE FROM ai_cache').run();
    const feedback = await feedbackOf(
      await postFeedback(token, feedbackRequest({ childResponse: '6' })),
    );
    expect(feedback?.text).toBe('Count the empty boxes.');
  });
});

describe('GET /api/health AI fields', () => {
  const health = async (workerEnv: Parameters<typeof app.request>[2]) =>
    healthResponseSchema.parse(
      await (await app.request(`${ORIGIN}/api/health`, {}, workerEnv)).json(),
    );

  it('reports availability and the effective model, never a key', async () => {
    const res = await app.request(
      `${ORIGIN}/api/health`,
      {},
      {
        ...env,
        OPENAI_API_KEY: KEY,
        ANTHROPIC_API_KEY: 'sk-ant-health-not-real',
      },
    );
    const text = await res.text();
    expect(text).not.toContain(KEY);
    expect(text).not.toContain('not-real');
    const body = healthResponseSchema.parse(JSON.parse(text));
    expect(body.ai).toEqual({ feedback: true, vision: true, summary: true });
    expect(body.aiModels).toEqual({
      feedback: 'gpt-6.2-sol',
      vision: 'claude-opus-5-5',
      summary: 'gpt-6.2-sol',
    });
  });

  it('reports a feature with invalid configuration as unavailable', async () => {
    const body = await health({
      ...env,
      OPENAI_API_KEY: KEY,
      ANTHROPIC_API_KEY: 'k',
      AI_VISION_PROVIDER: 'openai',
      AI_VISION_MODEL: 'gpt-6.2-sol',
    });
    expect(body.ai.vision).toBe(false);
    expect(body.aiModels?.vision).toBeNull();
  });

  it('reports the fallback model while the primary is remembered as unavailable', async () => {
    await modelStatus(createDb(env.DB)).markUnavailable('gpt-6.2-sol');
    resetModelStatusMemory(); // another isolate: read from D1
    const body = await health({ ...env, OPENAI_API_KEY: KEY });
    expect(body.aiModels?.feedback).toBe('gpt-6.1-sol');
    expect(body.aiModels?.summary).toBe('gpt-6.1-sol');
  });

  it('switches to the fallback after a 404 on the feedback route', async () => {
    useOpenAiStub((sent) =>
      JSON.parse(sent.body).model === 'gpt-6.2-sol'
        ? openAiError(404, 'model_not_found')
        : jsonResponse(openAiReply(JSON.stringify(VALID_TEXT_REPLY), { model: 'gpt-6.1-sol' })),
    );
    const { token } = await aiFamily();
    expect(await feedbackOf(await postFeedback(token, feedbackRequest(), openAiEnv()))).toEqual(
      VALID_TEXT_REPLY,
    );
    const body = await health({ ...env, OPENAI_API_KEY: KEY });
    expect(body.aiModels?.feedback).toBe('gpt-6.1-sol');
    const { results } = await env.DB.prepare(
      "SELECT feature, calls FROM ai_usage WHERE feature LIKE 'feedback%' ORDER BY feature",
    ).all();
    expect(results).toEqual([
      { feature: 'feedback', calls: 0 },
      { feature: 'feedback.fallback', calls: 1 },
    ]);
  });
});

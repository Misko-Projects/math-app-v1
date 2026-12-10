import { env } from 'cloudflare:workers';
import { aiFeedbackOutputSchema } from '@number-island/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { monthTotalMicros } from '../src/ai/budget';
import {
  DEFAULT_MONTHLY_BUDGET_USD,
  featureStatus,
  monthlyBudgetMicros,
  worstCaseMicros,
} from '../src/ai/config';
import { aiGuard, type GuardCall, TIMEOUT_MS } from '../src/ai/guard';
import { MockProvider, type MockReply } from '../src/ai/mock';
import { resetModelStatusMemory } from '../src/ai/model-status';
import { setProviderFactoryForTests } from '../src/ai/providers';
import { AiCallError, type ProviderResult, type TextProvider } from '../src/ai/types';
import { createDb } from '../src/db/client';
import type { Env } from '../src/env';
import { aiEnv, VALID_TEXT_REPLY } from './ai-helpers';

// aiGuard (07 §1): flag, availability, budget (atomic reservation, UTC month), metering, timeout,
// one retry on 429 / 5xx / network only, and null-on-failure.

const FAMILY = '0190f7a0-0000-7000-8000-000000000001';
const db = () => createDb(env.DB);

function call(overrides: Partial<GuardCall<unknown>> = {}): GuardCall<unknown> {
  return {
    feature: 'feedback',
    enabled: true,
    inputChars: 1000,
    maxTokens: 1000,
    run: (provider, signal) =>
      provider.generateJson({
        system: 'system',
        input: { attemptNo: 1 },
        schema: aiFeedbackOutputSchema,
        schemaName: 'feedback',
        maxTokens: 1000,
        signal,
      }),
    ...overrides,
  };
}

/** A provider answering from a script of replies, one per call. */
function scripted(replies: MockReply[]): { provider: MockProvider; count: () => number } {
  let i = 0;
  const providers = replies.map((r) => new MockProvider({ '*': r }));
  const provider = new MockProvider();
  provider.generateJson = (req) => {
    const next = providers[Math.min(i, providers.length - 1)] as MockProvider;
    i++;
    return next.generateJson(req);
  };
  return { provider, count: () => i };
}

function useProvider(provider: TextProvider) {
  setProviderFactoryForTests(() => provider);
}

async function seedSpend(day: string, micros: number) {
  await env.DB.prepare(
    `INSERT INTO ai_usage (family_id, day, feature, calls, input_units, output_units, est_cost_micros)
     VALUES (?1, ?2, 'feedback', 1, 0, 0, ?3)`,
  )
    .bind(FAMILY, day, micros)
    .run();
}

async function usageRows() {
  const { results } = await env.DB.prepare(
    'SELECT day, feature, calls, est_cost_micros AS cost FROM ai_usage ORDER BY feature, day',
  ).all<{ day: string; feature: string; calls: number; cost: number }>();
  return results;
}

beforeEach(() => resetModelStatusMemory());
afterEach(() => setProviderFactoryForTests());

describe('configuration', () => {
  const base = env as unknown as Env;

  it('rejects AI_VISION_PROVIDER=openai even with a key', () => {
    const status = featureStatus(
      {
        ...base,
        AI_VISION_PROVIDER: 'openai',
        AI_VISION_MODEL: 'gpt-6.2-sol',
        OPENAI_API_KEY: 'k',
      },
      'vision',
    );
    expect(status).toEqual({ ok: false, reason: 'invalid_config' });
  });

  it('rejects gpt-6-sol as a model or a fallback, never defaults to it', () => {
    const withKey = { ...base, OPENAI_API_KEY: 'k' };
    expect(featureStatus({ ...withKey, AI_FEEDBACK_MODEL: 'gpt-6-sol' }, 'feedback').ok).toBe(
      false,
    );
    expect(
      featureStatus({ ...withKey, AI_FEEDBACK_FALLBACK_MODEL: 'gpt-6-sol' }, 'feedback').ok,
    ).toBe(false);
    expect(
      featureStatus({ ...withKey, AI_SUMMARY_FALLBACK_MODEL: 'GPT-6-SOL-2026-01-01' }, 'summary')
        .ok,
    ).toBe(false);
    const ok = featureStatus(withKey, 'feedback');
    expect(ok.ok && ok.config.model).toBe('gpt-6.2-sol');
    expect(ok.ok && ok.config.fallbackModel).toBe('gpt-6.1-sol');
  });

  it('makes an unpriced or unknown model and an unknown provider unavailable', () => {
    const withKey = { ...base, OPENAI_API_KEY: 'k' };
    expect(featureStatus({ ...withKey, AI_FEEDBACK_MODEL: 'gpt-9' }, 'feedback').ok).toBe(false);
    expect(featureStatus({ ...withKey, AI_FEEDBACK_PROVIDER: 'gemini' }, 'feedback').ok).toBe(
      false,
    );
  });

  it('reports a missing key', () => {
    expect(featureStatus(base, 'feedback')).toEqual({ ok: false, reason: 'no_key' });
    expect(featureStatus(base, 'vision')).toEqual({ ok: false, reason: 'no_key' });
  });

  it('reads the budget: default 10 USD, unreadable fails closed', () => {
    expect(DEFAULT_MONTHLY_BUDGET_USD).toBe(10);
    expect(monthlyBudgetMicros(base)).toBe(10_000_000); // wrangler.jsonc keeps the default
    expect(monthlyBudgetMicros({ ...base, AI_MONTHLY_BUDGET_USD: '' })).toBe(10_000_000);
    expect(monthlyBudgetMicros({ ...base, AI_MONTHLY_BUDGET_USD: 'ten' })).toBe(0);
    expect(monthlyBudgetMicros({ ...base, AI_MONTHLY_BUDGET_USD: '-1' })).toBe(0);
  });

  it('uses the 07 §1 timeouts', () => {
    expect(TIMEOUT_MS).toEqual({ feedback: 6000, summary: 30000, vision: 30000 });
  });
});

describe('aiGuard', () => {
  it('makes no call and meters nothing when the family switch is off', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useProvider(mock);
    const result = await aiGuard(
      { db: db(), env: aiEnv(), familyId: FAMILY },
      call({ enabled: false }),
    );
    expect(result).toEqual({ ok: false, reason: 'disabled' });
    expect(mock.calls).toHaveLength(0);
    expect(await usageRows()).toEqual([]);
  });

  it('makes no call when the key is missing', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useProvider(mock);
    const noKey = aiEnv({ AI_FEEDBACK_PROVIDER: 'openai', AI_FEEDBACK_MODEL: 'gpt-6.2-sol' });
    const result = await aiGuard({ db: db(), env: noKey, familyId: FAMILY }, call());
    expect(result).toEqual({ ok: false, reason: 'unavailable' });
    expect(mock.calls).toHaveLength(0);
  });

  it('meters a successful call at its billed cost and releases the reservation', async () => {
    useProvider(
      new MockProvider({ '*': { value: VALID_TEXT_REPLY, inputTokens: 300, outputTokens: 40 } }),
    );
    const result = await aiGuard({ db: db(), env: aiEnv(), familyId: FAMILY }, call());
    expect(result.ok).toBe(true);
    expect(await usageRows()).toEqual([
      { day: new Date().toISOString().slice(0, 10), feature: 'feedback', calls: 1, cost: 340 },
    ]);
  });

  it('blocks calls once the monthly budget is spent, returning null-equivalent without throwing', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useProvider(mock);
    const capped = aiEnv({ AI_MONTHLY_BUDGET_USD: '0.01' }); // 10,000 µ$
    const worst = worstCaseMicros(['mock-1'], 1000, 1000); // 2,000 µ$
    await seedSpend(new Date().toISOString().slice(0, 10), 10_000 - worst + 1);
    const result = await aiGuard({ db: db(), env: capped, familyId: FAMILY }, call());
    expect(result).toEqual({ ok: false, reason: 'budget' });
    expect(mock.calls).toHaveLength(0);
  });

  it('lets calls through until the cap, then blocks them', async () => {
    useProvider(
      new MockProvider({ '*': { value: VALID_TEXT_REPLY, inputTokens: 1000, outputTokens: 1000 } }),
    );
    const capped = aiEnv({ AI_MONTHLY_BUDGET_USD: '0.007' }); // 7,000 µ$; each call bills 2,000
    const outcomes: boolean[] = [];
    for (let i = 0; i < 5; i++) {
      outcomes.push((await aiGuard({ db: db(), env: capped, familyId: FAMILY }, call())).ok);
    }
    expect(outcomes).toEqual([true, true, true, false, false]);
    expect(await monthTotalMicros(db(), Date.now())).toBe(6000);
  });

  it('cannot be passed by two requests at once', async () => {
    const mock = new MockProvider({ '*': { delayMs: 50, reply: { value: VALID_TEXT_REPLY } } });
    useProvider(mock);
    // Room for exactly one worst-case reservation (2,000 µ$).
    const capped = aiEnv({ AI_MONTHLY_BUDGET_USD: '0.003' });
    const results = await Promise.all([
      aiGuard({ db: db(), env: capped, familyId: FAMILY }, call()),
      aiGuard({ db: db(), env: capped, familyId: '0190f7a0-0000-7000-8000-000000000002' }, call()),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.reason === 'budget')).toHaveLength(1);
    expect(mock.calls).toHaveLength(1);
  });

  it('counts the UTC month: last month’s spend does not block the new month', async () => {
    const mock = new MockProvider({ '*': { value: VALID_TEXT_REPLY } });
    useProvider(mock);
    const capped = aiEnv({ AI_MONTHLY_BUDGET_USD: '0.01' });
    await seedSpend('2026-11-30', 10_000);
    const lastNov = () => Date.UTC(2026, 10, 30, 23, 59, 59);
    const firstDec = () => Date.UTC(2026, 11, 1, 0, 0, 1);
    expect(
      (await aiGuard({ db: db(), env: capped, familyId: FAMILY, now: lastNov }, call())).ok,
    ).toBe(false);
    expect(
      (await aiGuard({ db: db(), env: capped, familyId: FAMILY, now: firstDec }, call())).ok,
    ).toBe(true);
    const rows = await usageRows();
    expect(rows.map((r) => r.day)).toEqual(['2026-11-30', '2026-12-01']);
  });

  it('retries once on 429 / 5xx / network, never on other errors', async () => {
    for (const kind of ['rate_limited', 'server', 'network'] as const) {
      const s = scripted([{ error: kind }, { value: VALID_TEXT_REPLY }]);
      useProvider(s.provider);
      const result = await aiGuard({ db: db(), env: aiEnv(), familyId: FAMILY }, call());
      expect(result.ok).toBe(true);
      expect(s.count()).toBe(2);
    }
    for (const kind of [
      'bad_request',
      'auth',
      'usage_limit',
      'refusal',
      'invalid_output',
    ] as const) {
      const s = scripted([{ error: kind }, { value: VALID_TEXT_REPLY }]);
      useProvider(s.provider);
      const result = await aiGuard({ db: db(), env: aiEnv(), familyId: FAMILY }, call());
      expect(result).toEqual({ ok: false, reason: kind });
      expect(s.count()).toBe(1);
    }
    const twice = scripted([{ error: 'server' }, { error: 'server' }, { value: VALID_TEXT_REPLY }]);
    useProvider(twice.provider);
    expect((await aiGuard({ db: db(), env: aiEnv(), familyId: FAMILY }, call())).ok).toBe(false);
    expect(twice.count()).toBe(2);
  });

  it('ends a slow call at the deadline and keeps its worst case booked', async () => {
    useProvider(new MockProvider({ '*': { delayMs: 5_000, reply: { value: VALID_TEXT_REPLY } } }));
    const started = Date.now();
    const result = await aiGuard(
      { db: db(), env: aiEnv(), familyId: FAMILY, timeoutMs: 200 },
      call(),
    );
    expect(result).toEqual({ ok: false, reason: 'timeout' });
    expect(Date.now() - started).toBeLessThan(1_500);
    // A timed-out call may have been billed: the worst case stays booked, counted as one call.
    expect(await usageRows()).toEqual([
      expect.objectContaining({
        feature: 'feedback',
        calls: 1,
        cost: worstCaseMicros(['mock-1'], 1000, 1000),
      }),
    ]);
  });

  it('keeps the worst case booked when the connection is lost, so the retry cannot pass the cap', async () => {
    // The cap fits one reservation (2000 µ$), not two.
    const capped = aiEnv({ AI_MONTHLY_BUDGET_USD: '0.003' });
    const s = scripted([{ error: 'network' }, { value: VALID_TEXT_REPLY }]);
    useProvider(s.provider);
    const result = await aiGuard({ db: db(), env: capped, familyId: FAMILY }, call());
    // The provider was called once: the result names that failure, not the budget.
    expect(result).toEqual({ ok: false, reason: 'network' });
    expect(s.count()).toBe(1);
    expect(await usageRows()).toEqual([
      expect.objectContaining({
        feature: 'feedback',
        cost: worstCaseMicros(['mock-1'], 1000, 1000),
      }),
    ]);
  });

  it('meters what a failed call billed, and nothing for an unbilled error', async () => {
    useProvider(
      new MockProvider({ '*': { error: 'refusal', billed: { inputTokens: 50, outputTokens: 5 } } }),
    );
    await aiGuard({ db: db(), env: aiEnv(), familyId: FAMILY }, call());
    useProvider(new MockProvider({ '*': { error: 'bad_request' } }));
    await aiGuard({ db: db(), env: aiEnv(), familyId: FAMILY }, call());
    expect(await usageRows()).toEqual([
      expect.objectContaining({ feature: 'feedback', calls: 2, cost: 55 }),
    ]);
  });

  it('turns a thrown non-provider error into a failure', async () => {
    const broken: TextProvider = {
      name: 'broken',
      generateJson: async (): Promise<ProviderResult<never>> => {
        throw new Error('boom');
      },
    };
    useProvider(broken);
    const result = await aiGuard({ db: db(), env: aiEnv(), familyId: FAMILY }, call());
    expect(result).toEqual({ ok: false, reason: 'unknown' });
    expect(new AiCallError('timeout').retryable).toBe(false);
  });
});

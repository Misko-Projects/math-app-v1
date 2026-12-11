import type { Db } from '../db/client';
import type { Env } from '../env';
import { reserve, settle } from './budget';
import {
  type AiFeature,
  type FeatureConfig,
  featureStatus,
  monthlyBudgetMicros,
  worstCaseMicros,
} from './config';
import { modelStatus } from './model-status';
import { type Provider, providerFor } from './providers';
import { AiCallError, type ProviderResult } from './types';

// aiGuard (07 §1): every AI call goes through it. In order: the family's feature flag, the
// feature's availability (configuration and key), the monthly budget (an atomic reservation of the
// call's worst-case cost), the call under a deadline (feedback 6 s, others 30 s) with one retry
// with backoff only on 429 / 5xx / network errors, then metering of what was billed. Any failure
// returns null so the caller falls back to its deterministic content; nothing is thrown.

export const TIMEOUT_MS: Record<AiFeature, number> = {
  feedback: 6_000,
  summary: 30_000,
  vision: 30_000,
};

const BACKOFF_MS = 300;

export interface GuardContext {
  db: Db;
  env: Env;
  familyId: string;
  /** Wall clock (ms epoch); injectable for the month's turn in tests. */
  now?: () => number;
  /** Tests only: a shorter deadline than the feature's TIMEOUT_MS. */
  timeoutMs?: number;
}

export interface GuardCall<T> {
  feature: AiFeature;
  /** The family's switch for this feature (07 §8.6); off makes no call and meters nothing. */
  enabled: boolean;
  /** Characters of system prompt + input, for the worst-case reservation. */
  inputChars: number;
  maxTokens: number;
  /**
   * False: one attempt only, never a second request with the same input. A photo (#24) is sent
   * once, as the parent was told, even after a failure that is worth retrying.
   */
  retry?: boolean;
  run(provider: Provider, signal: AbortSignal): Promise<ProviderResult<T>>;
}

export type GuardResult<T> =
  | { ok: true; value: T; model: string }
  | { ok: false; reason: 'disabled' | 'unavailable' | 'budget' | AiCallError['kind'] };

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Runs `run` until it settles or the deadline passes, whichever is first. */
async function withDeadline<T>(
  run: (signal: AbortSignal) => Promise<T>,
  remainingMs: number,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new AiCallError('timeout'));
    }, remainingMs);
  });
  try {
    return await Promise.race([run(controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

function meterFeatureFor(config: FeatureConfig, model: string | null): string {
  return model !== null && config.fallbackModel !== null && model === config.fallbackModel
    ? `${config.feature}.fallback`
    : config.feature;
}

export async function aiGuard<T>(ctx: GuardContext, call: GuardCall<T>): Promise<GuardResult<T>> {
  if (!call.enabled) return { ok: false, reason: 'disabled' };
  const status = featureStatus(ctx.env, call.feature);
  if (!status.ok) return { ok: false, reason: 'unavailable' };
  const config = status.config;
  const now = ctx.now ?? Date.now;

  const models = [config.model, ...(config.fallbackModel ? [config.fallbackModel] : [])];
  const worst = worstCaseMicros(models, call.inputChars, call.maxTokens);
  const cap = monthlyBudgetMicros(ctx.env);
  const provider = providerFor(config, modelStatus(ctx.db, now));

  const started = now();
  const deadline = started + (ctx.timeoutMs ?? TIMEOUT_MS[call.feature]);
  let lastKind: AiCallError['kind'] = 'unknown';

  for (let attempt = 1; attempt <= 2; attempt++) {
    const reservation = await reserve(ctx.db, {
      familyId: ctx.familyId,
      feature: call.feature,
      micros: worst,
      capMicros: cap,
      now: now(),
    });
    // On the retry, the first attempt already reached the provider: report its failure, so a
    // caller never reads "budget" as "no provider was called".
    if (!reservation) return { ok: false, reason: attempt === 1 ? 'budget' : lastKind };

    try {
      const result = await withDeadline(
        (signal) => call.run(provider, signal),
        Math.max(1, deadline - now()),
      );
      await settle(ctx.db, reservation, {
        usage: result.usage,
        keepReserve: false,
        meterFeature: meterFeatureFor(config, result.usage.model),
      });
      return { ok: true, value: result.value, model: result.usage.model };
    } catch (error) {
      const failure = error instanceof AiCallError ? error : new AiCallError('unknown');
      lastKind = failure.kind;
      // A call that timed out, lost its connection, or failed in a way the adapter cannot classify
      // (a reply body that broke after its headers, say) may still be billed: its usage never
      // arrived, so the worst case stays booked. Otherwise meter what the provider reported (a
      // refusal or malformed reply is billed; an HTTP error answer is not).
      const billingUnknown =
        (failure.kind === 'timeout' || failure.kind === 'network' || failure.kind === 'unknown') &&
        failure.usage === null;
      await settle(ctx.db, reservation, {
        usage: failure.usage,
        keepReserve: billingUnknown,
        meterFeature: meterFeatureFor(config, failure.usage?.model ?? null),
      });
      // Only the provider's failure kind is logged: never the request, the reply or a key.
      console.warn(`ai ${call.feature}: ${failure.kind}`);
      const backoff = BACKOFF_MS * attempt + Math.floor(Math.random() * 200);
      if (call.retry === false || !failure.retryable || attempt === 2) break;
      if (deadline - now() < backoff + 500) break;
      await sleep(backoff);
    }
  }
  return { ok: false, reason: lastKind };
}

import type { Env } from '../env';
import type { Usage } from './types';

// Provider and model per feature (07 §1), read from wrangler vars, plus the price table the budget
// needs. Feature code asks for a feature; it never names a provider or a model.

export type AiFeature = 'feedback' | 'summary' | 'vision';
export type ProviderName = 'openai' | 'anthropic' | 'mock';

/** USD per million tokens. `cacheWrite` only for providers that bill cache writes (Anthropic). */
export interface ModelPrice {
  input: number;
  cachedInput: number;
  cacheWrite?: number;
  output: number;
}

/**
 * Prices checked 2026-12-06: OpenAI model pages on developers.openai.com; Claude from the
 * claude-api skill's model table (cache reads 0.1×, writes 1.25× input). A model missing here is
 * treated as unavailable, because the budget cap could not be enforced for it.
 */
export const MODEL_PRICES: Readonly<Record<string, ModelPrice>> = {
  'gpt-6.2-sol': { input: 2, cachedInput: 0.1, output: 10 },
  'gpt-6.1-sol': { input: 2, cachedInput: 0.1, output: 10 },
  'claude-opus-5-5': { input: 4, cachedInput: 0.2, cacheWrite: 5, output: 20 },
  'claude-haiku-5-5': { input: 0.1, cachedInput: 0.01, cacheWrite: 0.125, output: 0.5 },
  // MockProvider (tests, CI, e2e). Priced so budget tests exercise real arithmetic; never billed.
  'mock-1': { input: 1, cachedInput: 1, output: 1 },
};

export const DEFAULT_MONTHLY_BUDGET_USD = 10;

/** Owner's rule (07 §1): never `gpt-6-sol` (or a snapshot of it), as a default or a fallback. */
const FORBIDDEN_MODEL = /^gpt-6-sol(?:$|-)/i;
const MODEL_ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;

const KEY_FOR: Record<ProviderName, keyof Env | null> = {
  openai: 'OPENAI_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY',
  mock: null,
};

const VARS: Record<
  AiFeature,
  { provider: keyof Env; model: keyof Env; fallback: keyof Env | null }
> = {
  feedback: {
    provider: 'AI_FEEDBACK_PROVIDER',
    model: 'AI_FEEDBACK_MODEL',
    fallback: 'AI_FEEDBACK_FALLBACK_MODEL',
  },
  summary: {
    provider: 'AI_SUMMARY_PROVIDER',
    model: 'AI_SUMMARY_MODEL',
    fallback: 'AI_SUMMARY_FALLBACK_MODEL',
  },
  vision: { provider: 'AI_VISION_PROVIDER', model: 'AI_VISION_MODEL', fallback: null },
};

export interface FeatureConfig {
  feature: AiFeature;
  provider: ProviderName;
  model: string;
  /** Used only by OpenAIProvider's model-availability fallback; null for other providers. */
  fallbackModel: string | null;
  /** The provider key; null for the mock provider. Never log or return it. */
  apiKey: string | null;
}

export type FeatureStatus =
  | { ok: true; config: FeatureConfig }
  | { ok: false; reason: 'no_key' | 'invalid_config' };

function readVar(env: Env, name: keyof Env | null): string {
  if (name === null) return '';
  const value = env[name];
  return typeof value === 'string' ? value.trim() : '';
}

function isUsableModel(model: string): boolean {
  return MODEL_ID.test(model) && !FORBIDDEN_MODEL.test(model) && model in MODEL_PRICES;
}

/**
 * Validates the feature's configuration and reports whether it can run. Invalid configuration
 * (an unknown provider, `AI_VISION_PROVIDER=openai`, `gpt-6-sol`, an unpriced model) makes the
 * feature unavailable rather than failing the Worker: every AI feature is optional (07 §0).
 */
export function featureStatus(env: Env, feature: AiFeature): FeatureStatus {
  const vars = VARS[feature];
  const provider = readVar(env, vars.provider).toLowerCase();
  if (provider !== 'openai' && provider !== 'anthropic' && provider !== 'mock') {
    return { ok: false, reason: 'invalid_config' };
  }
  // A child's photo is personal data: it must never reach OpenAI (07 §0, §8.0).
  if (feature === 'vision' && provider === 'openai') return { ok: false, reason: 'invalid_config' };

  const model = readVar(env, vars.model);
  if (!isUsableModel(model)) return { ok: false, reason: 'invalid_config' };

  let fallbackModel: string | null = null;
  if (provider === 'openai') {
    const fallback = readVar(env, vars.fallback);
    if (fallback !== '') {
      if (!isUsableModel(fallback)) return { ok: false, reason: 'invalid_config' };
      if (fallback !== model) fallbackModel = fallback;
    }
  }

  const keyVar = KEY_FOR[provider];
  const apiKey = keyVar === null ? null : readVar(env, keyVar);
  if (keyVar !== null && !apiKey) return { ok: false, reason: 'no_key' };

  return { ok: true, config: { feature, provider, model, fallbackModel, apiKey } };
}

/** `AI_MONTHLY_BUDGET_USD` in micro-dollars. Missing → the default; unreadable → 0 (fail closed). */
export function monthlyBudgetMicros(env: Env): number {
  const raw = typeof env.AI_MONTHLY_BUDGET_USD === 'string' ? env.AI_MONTHLY_BUDGET_USD.trim() : '';
  if (raw === '') return DEFAULT_MONTHLY_BUDGET_USD * 1_000_000;
  const usd = Number(raw);
  if (!Number.isFinite(usd) || usd < 0) return 0;
  return Math.floor(usd * 1_000_000);
}

/** The billed cost of a call in micro-dollars ($/Mtok × tokens = µ$). */
export function costMicros(
  model: string,
  tokens: { uncachedInput: number; cacheRead: number; cacheWrite: number; output: number },
): number {
  const price = MODEL_PRICES[model];
  if (!price) throw new Error('unpriced model');
  return Math.ceil(
    tokens.uncachedInput * price.input +
      tokens.cacheRead * price.cachedInput +
      tokens.cacheWrite * (price.cacheWrite ?? price.input) +
      tokens.output * price.output,
  );
}

/**
 * The most a call can cost: every input character as one token (real text averages about four
 * characters per token) at the full input price, plus `maxTokens` of output (reasoning included).
 * aiGuard reserves this against the budget before the call.
 */
export function worstCaseMicros(models: string[], inputChars: number, maxTokens: number): number {
  let worst = 0;
  for (const model of models) {
    const price = MODEL_PRICES[model];
    if (!price) throw new Error('unpriced model');
    const input = Math.max(price.input, price.cacheWrite ?? 0);
    worst = Math.max(worst, Math.ceil(inputChars * input + maxTokens * price.output));
  }
  return worst;
}

export function usageFor(
  model: string,
  tokens: { uncachedInput: number; cacheRead: number; cacheWrite: number; output: number },
): Usage {
  return {
    model,
    inputTokens: tokens.uncachedInput + tokens.cacheRead + tokens.cacheWrite,
    cachedInputTokens: tokens.cacheRead + tokens.cacheWrite,
    outputTokens: tokens.output,
    costMicros: costMicros(model, tokens),
  };
}

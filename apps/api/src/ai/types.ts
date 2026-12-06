import type { ZodType } from 'zod';

// The provider layer's contracts (07 §1). Feature code sees only these types: which provider and
// model run comes from configuration (config.ts), never from the feature.

/** What one provider call consumed, priced with the model's rates (config.ts). */
export interface Usage {
  /** The model that actually ran (the fallback model after a model-availability fallback). */
  model: string;
  /** Every input token, including cached ones. */
  inputTokens: number;
  /** The part of `inputTokens` read from or written to the provider's prompt cache. */
  cachedInputTokens: number;
  /** Output tokens, including reasoning or thinking tokens. */
  outputTokens: number;
  /** The billed cost in micro-dollars (1 USD = 1,000,000). */
  costMicros: number;
}

export type Effort = 'low' | 'medium' | 'high';

export interface TextRequest<T> {
  /** A stable system prompt (it is the cacheable prefix). */
  system: string;
  /** Structured input; providers send it as JSON text. Must already be whitelisted by the caller. */
  input: unknown;
  /** Generates the provider's JSON schema and validates the reply. */
  schema: ZodType<T>;
  /** The schema's name where a provider asks for one (OpenAI). */
  schemaName: string;
  /** Output cap, reasoning included. */
  maxTokens: number;
  effort?: Effort;
  signal?: AbortSignal;
}

export interface VisionRequest<T> {
  system: string;
  image: { mediaType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif'; data: Uint8Array };
  schema: ZodType<T>;
  schemaName: string;
  maxTokens: number;
  effort?: Effort;
  signal?: AbortSignal;
}

export interface ProviderResult<T> {
  value: T;
  usage: Usage;
}

export interface TextProvider {
  readonly name: string;
  generateJson<T>(req: TextRequest<T>): Promise<ProviderResult<T>>;
}

export interface VisionProvider {
  readonly name: string;
  analyzeImage<T>(req: VisionRequest<T>): Promise<ProviderResult<T>>;
}

/**
 * Why a call failed. `retryable` kinds are the only ones aiGuard retries (429 / 5xx / network).
 * `usage_limit` (out of credit or quota) is never retried.
 */
export type AiFailureKind =
  | 'timeout'
  | 'network'
  | 'rate_limited'
  | 'server'
  | 'model_unavailable'
  | 'usage_limit'
  | 'auth'
  | 'bad_request'
  | 'refusal'
  | 'incomplete'
  | 'invalid_output'
  | 'unknown';

const RETRYABLE: ReadonlySet<AiFailureKind> = new Set(['network', 'rate_limited', 'server']);

/**
 * A provider failure. Its message is only the kind: a provider's own error text (which could echo
 * the request or a key fragment) is never copied into it.
 */
export class AiCallError extends Error {
  readonly kind: AiFailureKind;
  readonly retryable: boolean;
  /** What the provider billed for this call, when it reported usage (e.g. a refusal). */
  readonly usage: Usage | null;

  constructor(kind: AiFailureKind, usage: Usage | null = null) {
    super(`AI call failed: ${kind}`);
    this.name = 'AiCallError';
    this.kind = kind;
    this.retryable = RETRYABLE.has(kind);
    this.usage = usage;
  }
}

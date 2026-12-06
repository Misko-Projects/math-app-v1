import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import { usageFor } from './config';
import type { ModelStatus } from './model-status';
import { AiCallError, type ProviderResult, type TextProvider, type TextRequest } from './types';

// OpenAIProvider (07 §1): text only, through the official SDK's Responses API with Structured
// Outputs generated from the Zod schema (`zodTextFormat`; verified on developers.openai.com,
// 2026-12-06). It never receives a photo: config validation rejects AI_VISION_PROVIDER=openai.
//
// The reply is parsed here (not by `responses.parse`) so a malformed or refused reply still
// reports its billed usage to aiGuard. aiGuard owns retries and the timeout (maxRetries 0).

export interface OpenAIProviderOptions {
  apiKey: string;
  model: string;
  /** One retry on this model after a model-availability error (07 §1); null for none. */
  fallbackModel: string | null;
  modelStatus: ModelStatus;
  /** Injected in tests; defaults to the runtime's fetch. */
  fetch?: typeof fetch;
}

/** Maps an SDK error to a failure kind without copying the provider's error text. */
export function openAiFailure(error: unknown): AiCallError {
  if (error instanceof AiCallError) return error;
  if (error instanceof OpenAI.APIUserAbortError) return new AiCallError('timeout');
  if (error instanceof OpenAI.APIConnectionTimeoutError) return new AiCallError('timeout');
  if (error instanceof OpenAI.APIConnectionError) return new AiCallError('network');
  if (error instanceof OpenAI.APIError) {
    const status = error.status ?? 0;
    const code = typeof error.code === 'string' ? error.code : '';
    if (status === 404) return new AiCallError('model_unavailable');
    if (status === 403 && (code.includes('model') || error.param === 'model')) {
      return new AiCallError('model_unavailable');
    }
    if (status === 429) {
      return new AiCallError(code === 'insufficient_quota' ? 'usage_limit' : 'rate_limited');
    }
    if (status === 401 || status === 403) return new AiCallError('auth');
    if (status >= 500) return new AiCallError('server');
    if (status === 400 || status === 422) return new AiCallError('bad_request');
    return new AiCallError('unknown');
  }
  return new AiCallError('unknown');
}

export class OpenAIProvider implements TextProvider {
  readonly name = 'openai';
  private readonly client: OpenAI;

  constructor(private readonly opts: OpenAIProviderOptions) {
    this.client = new OpenAI({
      apiKey: opts.apiKey,
      maxRetries: 0,
      ...(opts.fetch ? { fetch: opts.fetch } : {}),
    });
  }

  async generateJson<T>(req: TextRequest<T>): Promise<ProviderResult<T>> {
    const { model, fallbackModel, modelStatus } = this.opts;
    const primaryDown = fallbackModel !== null && (await modelStatus.isUnavailable(model));
    const first = primaryDown && fallbackModel !== null ? fallbackModel : model;
    try {
      return await this.call(first, req);
    } catch (error) {
      const failure = openAiFailure(error);
      if (failure.kind !== 'model_unavailable' || first !== model || fallbackModel === null) {
        throw failure;
      }
      // Model not found or no access: nothing was billed. Remember it for an hour, retry once.
      await modelStatus.markUnavailable(model);
      try {
        return await this.call(fallbackModel, req);
      } catch (fallbackError) {
        throw openAiFailure(fallbackError);
      }
    }
  }

  private async call<T>(model: string, req: TextRequest<T>): Promise<ProviderResult<T>> {
    const response = await this.client.responses.create(
      {
        model,
        instructions: req.system,
        input: JSON.stringify(req.input),
        reasoning: { effort: req.effort ?? 'low' },
        max_output_tokens: req.maxTokens,
        // No stored conversation state at OpenAI (07 §8.0: send and keep as little as possible).
        store: false,
        text: { format: zodTextFormat(req.schema, req.schemaName) },
      },
      req.signal ? { signal: req.signal } : undefined,
    );

    const cached = response.usage?.input_tokens_details?.cached_tokens ?? 0;
    const usage = usageFor(model, {
      uncachedInput: Math.max(0, (response.usage?.input_tokens ?? 0) - cached),
      cacheRead: cached,
      cacheWrite: 0,
      output: response.usage?.output_tokens ?? 0,
    });

    if (response.status !== 'completed') throw new AiCallError('incomplete', usage);
    let text: string | null = null;
    for (const item of response.output) {
      if (item.type !== 'message') continue;
      for (const content of item.content) {
        if (content.type === 'refusal') throw new AiCallError('refusal', usage);
        if (content.type === 'output_text' && text === null) text = content.text;
      }
    }
    if (text === null || text.trim() === '') throw new AiCallError('invalid_output', usage);

    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new AiCallError('invalid_output', usage);
    }
    const parsed = req.schema.safeParse(json);
    if (!parsed.success) throw new AiCallError('invalid_output', usage);
    return { value: parsed.data, usage };
  }
}

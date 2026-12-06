import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { usageFor } from './config';
import {
  AiCallError,
  type ProviderResult,
  type TextProvider,
  type TextRequest,
  type VisionProvider,
  type VisionRequest,
} from './types';

// AnthropicProvider (07 §1): vision (photo → avatar attributes, a later slice) and the text
// alternative for feedback and summaries. Official SDK with structured outputs
// (`output_config.format` from `zodOutputFormat`), per the claude-api skill. `stop_reason` is
// checked (refusal, max_tokens) before any content is read. No server-side refusal fallback: a
// refusal ends as the deterministic line, and a fallback model would sit outside the price table.

export interface AnthropicProviderOptions {
  apiKey: string;
  model: string;
  fetch?: typeof fetch;
}

export function anthropicFailure(error: unknown): AiCallError {
  if (error instanceof AiCallError) return error;
  if (error instanceof Anthropic.APIUserAbortError) return new AiCallError('timeout');
  if (error instanceof Anthropic.APIConnectionTimeoutError) return new AiCallError('timeout');
  if (error instanceof Anthropic.APIConnectionError) return new AiCallError('network');
  if (error instanceof Anthropic.APIError) {
    const status = error.status ?? 0;
    if (status === 404) return new AiCallError('model_unavailable');
    if (status === 402 || error.type === 'billing_error') return new AiCallError('usage_limit');
    if (status === 429) return new AiCallError('rate_limited');
    if (status === 401 || status === 403) return new AiCallError('auth');
    if (status >= 500) return new AiCallError('server'); // includes 529 overloaded
    if (status === 400 || status === 413 || status === 422) return new AiCallError('bad_request');
    return new AiCallError('unknown');
  }
  return new AiCallError('unknown');
}

/** Base64 for an image held in memory (works in workerd and Node). */
export function toBase64(data: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < data.length; i += chunk) {
    binary += String.fromCharCode(...data.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export class AnthropicProvider implements TextProvider, VisionProvider {
  readonly name = 'anthropic';
  private readonly client: Anthropic;

  constructor(private readonly opts: AnthropicProviderOptions) {
    this.client = new Anthropic({
      apiKey: opts.apiKey,
      maxRetries: 0,
      ...(opts.fetch ? { fetch: opts.fetch } : {}),
    });
  }

  generateJson<T>(req: TextRequest<T>): Promise<ProviderResult<T>> {
    return this.call(req, [{ type: 'text', text: JSON.stringify(req.input) }]);
  }

  /** The image is sent in memory and never stored (07 §4). */
  analyzeImage<T>(req: VisionRequest<T>): Promise<ProviderResult<T>> {
    return this.call(req, [
      {
        type: 'image',
        source: { type: 'base64', media_type: req.image.mediaType, data: toBase64(req.image.data) },
      },
      { type: 'text', text: 'Analyse this image as the instructions say.' },
    ]);
  }

  private async call<T>(
    req: Omit<TextRequest<T>, 'input'>,
    content: Anthropic.ContentBlockParam[],
  ): Promise<ProviderResult<T>> {
    const { model } = this.opts;
    let message: Anthropic.Message;
    try {
      message = await this.client.messages.create(
        {
          model,
          max_tokens: req.maxTokens,
          // The stable system prompt is the cacheable prefix.
          system: [{ type: 'text', text: req.system, cache_control: { type: 'ephemeral' } }],
          output_config: { effort: req.effort ?? 'low', format: zodOutputFormat(req.schema) },
          messages: [{ role: 'user', content }],
        },
        req.signal ? { signal: req.signal } : undefined,
      );
    } catch (error) {
      throw anthropicFailure(error);
    }

    const u = message.usage;
    const usage = usageFor(model, {
      uncachedInput: u.input_tokens ?? 0,
      cacheRead: u.cache_read_input_tokens ?? 0,
      cacheWrite: u.cache_creation_input_tokens ?? 0,
      output: u.output_tokens ?? 0,
    });

    if (message.stop_reason === 'refusal') throw new AiCallError('refusal', usage);
    if (message.stop_reason !== 'end_turn') throw new AiCallError('incomplete', usage);
    const text = message.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');
    if (text.trim() === '') throw new AiCallError('invalid_output', usage);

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

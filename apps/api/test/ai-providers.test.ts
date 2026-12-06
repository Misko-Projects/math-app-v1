import { env } from 'cloudflare:workers';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { aiFeedbackOutputSchema } from '@number-island/shared';
import { zodTextFormat } from 'openai/helpers/zod';
import { beforeEach, describe, expect, it } from 'vitest';
import { AnthropicProvider } from '../src/ai/anthropic';
import { MODEL_UNAVAILABLE_MS, modelStatus, resetModelStatusMemory } from '../src/ai/model-status';
import { OpenAIProvider } from '../src/ai/openai';
import { AiCallError, type TextRequest } from '../src/ai/types';
import { createDb } from '../src/db/client';
import {
  anthropicReply,
  jsonResponse,
  openAiError,
  openAiReply,
  stubFetch,
  VALID_TEXT_REPLY,
} from './ai-helpers';

// The real provider classes over the official SDKs, with a stub fetch: what goes on the wire,
// refusals and stop reasons, and the model-availability fallback (07 §1).

const KEY = 'sk-test-SECRET-key-value-0123456789';
const db = () => createDb(env.DB);

function request(): TextRequest<typeof VALID_TEXT_REPLY> {
  return {
    system: 'system prompt',
    input: { attemptNo: 1 },
    schema: aiFeedbackOutputSchema as never,
    schemaName: 'feedback',
    maxTokens: 1200,
    effort: 'low',
  };
}

function openAi(fetch: typeof globalThis.fetch, now?: () => number) {
  return new OpenAIProvider({
    apiKey: KEY,
    model: 'gpt-6.2-sol',
    fallbackModel: 'gpt-6.1-sol',
    modelStatus: modelStatus(db(), now),
    fetch,
  });
}

async function failureOf(promise: Promise<unknown>): Promise<AiCallError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(AiCallError);
    return error as AiCallError;
  }
  throw new Error('expected a failure');
}

beforeEach(() => resetModelStatusMemory());

describe('OpenAIProvider', () => {
  it('sends Structured Outputs generated from the same Zod schema that validates the reply', async () => {
    const stub = stubFetch(() => jsonResponse(openAiReply(JSON.stringify(VALID_TEXT_REPLY))));
    const result = await openAi(stub.fetch).generateJson(request());
    expect(result.value).toEqual(VALID_TEXT_REPLY);

    const body = JSON.parse(stub.sent[0]?.body ?? '{}');
    expect(stub.sent[0]?.url).toBe('https://api.openai.com/v1/responses');
    expect(body.model).toBe('gpt-6.2-sol');
    expect(body.store).toBe(false);
    expect(body.reasoning).toEqual({ effort: 'low' });
    expect(body.max_output_tokens).toBe(1200);
    const expected = zodTextFormat(aiFeedbackOutputSchema, 'feedback');
    expect(body.text.format).toEqual({
      type: 'json_schema',
      name: 'feedback',
      strict: true,
      schema: expected.schema,
    });
  });

  it('prices the call with cached input at the cached rate', async () => {
    const stub = stubFetch(() => jsonResponse(openAiReply(JSON.stringify(VALID_TEXT_REPLY))));
    const { usage } = await openAi(stub.fetch).generateJson(request());
    // 600 uncached × $2 + 400 cached × $0.10 + 200 output × $10 per Mtok, in micro-dollars.
    expect(usage).toEqual({
      model: 'gpt-6.2-sol',
      inputTokens: 1000,
      cachedInputTokens: 400,
      outputTokens: 200,
      costMicros: 1200 + 40 + 2000,
    });
  });

  it('turns a refusal, an incomplete reply and malformed JSON into failures that keep the usage', async () => {
    for (const [reply, kind] of [
      [openAiReply('', { refusal: true }), 'refusal'],
      [openAiReply('{"mode":"te', { status: 'incomplete' }), 'incomplete'],
      [openAiReply('not json'), 'invalid_output'],
      [openAiReply('{"mode":"text"}'), 'invalid_output'],
      [openAiReply(''), 'invalid_output'],
    ] as const) {
      const stub = stubFetch(() => jsonResponse(reply));
      const failure = await failureOf(openAi(stub.fetch).generateJson(request()));
      expect(failure.kind).toBe(kind);
      expect(failure.usage?.costMicros).toBeGreaterThan(0);
    }
  });

  it('maps HTTP errors without copying the provider text or the key', async () => {
    for (const [status, code, kind, retryable] of [
      [429, 'rate_limit_exceeded', 'rate_limited', true],
      [429, 'insufficient_quota', 'usage_limit', false],
      [500, null, 'server', true],
      [503, null, 'server', true],
      [400, 'invalid_value', 'bad_request', false],
      [401, 'invalid_api_key', 'auth', false],
    ] as const) {
      const stub = stubFetch(() => openAiError(status, code, `bad key ${KEY}`));
      const failure = await failureOf(openAi(stub.fetch).generateJson(request()));
      expect(failure.kind).toBe(kind);
      expect(failure.retryable).toBe(retryable);
      expect(failure.message).not.toContain(KEY);
      expect(failure.message).not.toContain('bad key');
      expect(stub.sent).toHaveLength(1);
    }
  });

  it('maps a network failure', async () => {
    const stub = stubFetch(() => {
      throw new TypeError('connection reset');
    });
    const failure = await failureOf(openAi(stub.fetch).generateJson(request()));
    expect(failure.kind).toBe('network');
    expect(failure.retryable).toBe(true);
  });

  it('falls back once on a 404 model error and remembers it for an hour', async () => {
    let t = Date.UTC(2026, 11, 6, 12);
    const now = () => t;
    const stub = stubFetch((sent) => {
      const model = JSON.parse(sent.body).model;
      return model === 'gpt-6.2-sol'
        ? openAiError(404, 'model_not_found')
        : jsonResponse(openAiReply(JSON.stringify(VALID_TEXT_REPLY), { model }));
    });
    const first = await openAi(stub.fetch, now).generateJson(request());
    expect(first.usage.model).toBe('gpt-6.1-sol');
    expect(stub.sent.map((s) => JSON.parse(s.body).model)).toEqual(['gpt-6.2-sol', 'gpt-6.1-sol']);

    // Within the hour (even from a new isolate: memory cleared, the D1 row remains).
    resetModelStatusMemory();
    t += MODEL_UNAVAILABLE_MS - 1000;
    await openAi(stub.fetch, now).generateJson(request());
    expect(stub.sent.map((s) => JSON.parse(s.body).model).slice(2)).toEqual(['gpt-6.1-sol']);

    // After the hour the primary is tried again.
    t += 2000;
    resetModelStatusMemory();
    await openAi(stub.fetch, now).generateJson(request());
    expect(stub.sent.map((s) => JSON.parse(s.body).model).slice(3)).toEqual([
      'gpt-6.2-sol',
      'gpt-6.1-sol',
    ]);
  });

  it('falls back on a 403 model-access error but not on another 403', async () => {
    const access = stubFetch((sent) =>
      JSON.parse(sent.body).model === 'gpt-6.2-sol'
        ? openAiError(403, 'model_access_denied')
        : jsonResponse(openAiReply(JSON.stringify(VALID_TEXT_REPLY))),
    );
    await openAi(access.fetch).generateJson(request());
    expect(access.sent).toHaveLength(2);

    resetModelStatusMemory();
    await env.DB.prepare('DELETE FROM ai_cache').run();
    const other = stubFetch(() => openAiError(403, 'unsupported_country'));
    const failure = await failureOf(openAi(other.fetch).generateJson(request()));
    expect(failure.kind).toBe('auth');
    expect(other.sent).toHaveLength(1);
  });
});

describe('AnthropicProvider', () => {
  const anthropic = (fetch: typeof globalThis.fetch) =>
    new AnthropicProvider({ apiKey: KEY, model: 'claude-opus-5-5', fetch });

  it('sends structured outputs from the Zod schema with a cacheable system prompt', async () => {
    const stub = stubFetch(() => jsonResponse(anthropicReply(JSON.stringify(VALID_TEXT_REPLY))));
    const result = await anthropic(stub.fetch).generateJson(request());
    expect(result.value).toEqual(VALID_TEXT_REPLY);
    const body = JSON.parse(stub.sent[0]?.body ?? '{}');
    expect(stub.sent[0]?.url).toBe('https://api.anthropic.com/v1/messages');
    expect(body.model).toBe('claude-opus-5-5');
    expect(body.system).toEqual([
      { type: 'text', text: 'system prompt', cache_control: { type: 'ephemeral' } },
    ]);
    expect(body.output_config.effort).toBe('low');
    expect(body.output_config.format).toEqual({
      type: 'json_schema',
      schema: zodOutputFormat(aiFeedbackOutputSchema).schema,
    });
    // 500 × $4 + 1000 cache reads × $0.20 + 100 × $20 per Mtok.
    expect(result.usage.costMicros).toBe(2000 + 200 + 2000);
  });

  it('checks stop_reason before reading content', async () => {
    for (const [reply, kind] of [
      [anthropicReply('', 'refusal'), 'refusal'],
      [anthropicReply('{"mode":', 'max_tokens'), 'incomplete'],
      [anthropicReply('nope'), 'invalid_output'],
    ] as const) {
      const stub = stubFetch(() => jsonResponse(reply));
      expect((await failureOf(anthropic(stub.fetch).generateJson(request()))).kind).toBe(kind);
    }
  });

  it('maps overload, billing and missing-model errors', async () => {
    for (const [status, type, kind] of [
      [529, 'overloaded_error', 'server'],
      [402, 'billing_error', 'usage_limit'],
      [404, 'not_found_error', 'model_unavailable'],
    ] as const) {
      const stub = stubFetch(() =>
        jsonResponse({ type: 'error', error: { type, message: `nope ${KEY}` } }, status),
      );
      const failure = await failureOf(anthropic(stub.fetch).generateJson(request()));
      expect(failure.kind).toBe(kind);
      expect(failure.message).not.toContain(KEY);
    }
  });

  it('sends an image in memory as base64 for vision', async () => {
    const stub = stubFetch(() => jsonResponse(anthropicReply(JSON.stringify(VALID_TEXT_REPLY))));
    await anthropic(stub.fetch).analyzeImage({
      ...request(),
      image: { mediaType: 'image/png', data: new Uint8Array([1, 2, 3]) },
    });
    const body = JSON.parse(stub.sent[0]?.body ?? '{}');
    expect(body.messages[0].content[0]).toEqual({
      type: 'image',
      source: { type: 'base64', media_type: 'image/png', data: 'AQID' },
    });
  });
});

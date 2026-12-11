import { sha256Hex } from '../lib/crypto';
import { canonicalJson } from './canonical';
import { usageFor } from './config';
import {
  AiCallError,
  type AiFailureKind,
  type ProviderResult,
  type TextProvider,
  type TextRequest,
  type VisionProvider,
  type VisionRequest,
} from './types';

// MockProvider (07 §1, §9): deterministic fixtures keyed by the hash of the request input. Every
// test and CI use it; it never touches the network. Selectable by configuration too
// (`AI_*_PROVIDER=mock`, model `mock-1`), which the client slice's golden journey 7a needs.

export const MOCK_MODEL = 'mock-1';

/** What a fixture makes the provider do. */
export type MockReply =
  | { value: unknown; inputTokens?: number; outputTokens?: number }
  /** A raw reply text (e.g. malformed JSON), validated like a provider's. */
  | { raw: string; inputTokens?: number; outputTokens?: number }
  /** Fails with this kind; `billed` makes it report usage (e.g. a refusal). */
  | { error: AiFailureKind; billed?: { inputTokens: number; outputTokens: number } }
  /** Waits (honouring the abort signal), then answers with `reply`. */
  | { delayMs: number; reply: MockReply };

export interface MockCall {
  system: string;
  input: unknown;
  schema: unknown;
  schemaName: string;
  maxTokens: number;
}

export function mockInputHash(input: unknown): Promise<string> {
  return sha256Hex(canonicalJson(input));
}

function wait(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new AiCallError('timeout'));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new AiCallError('timeout'));
    });
  });
}

/** The mock's weekly summary (07 §5 shape), which passes every output check; journey 7a shows it. */
/** The mock vision reply (#24, golden journey 7b): one face and a fixed look of creator ids. */
export const MOCK_LOOK = {
  skinTone: 's04',
  hairStyle: 'curly',
  hairColor: 'auburn',
  eyeColor: 'green',
  eyebrows: 'arched',
  glasses: 'round',
  freckles: true,
} as const;

export const MOCK_SUMMARY_HEADLINE = 'A steady week of maths for your child.';

function mockSummary(patterns: number) {
  return {
    headline: MOCK_SUMMARY_HEADLINE,
    highlights: [
      'Your child came back to play on more than one day, which is how skills stick.',
      'Your child kept trying when a question took a second go.',
      'Most of the time on the island went to maths questions.',
    ],
    watchFor:
      patterns > 0
        ? [
            'Your child sometimes repeats the same kind of slip. The game gives extra practice on it.',
          ]
        : [],
    tryAtHome: [
      'At dinner, count the forks and spoons together and ask how many in all.',
      'In the car, take turns saying the number that comes after one you choose.',
    ],
  };
}

/** A safe default line for an input without a fixture (07 §2 output shape). */
function defaultReply(input: unknown): MockReply {
  const req = (input ?? {}) as {
    mode?: string;
    phraseBank?: string[];
    child?: string;
    patternsNoticed?: unknown[];
  };
  if (req.child === 'your child') return { value: mockSummary(req.patternsNoticed?.length ?? 0) };
  if (req.mode === 'phrases' && Array.isArray(req.phraseBank) && req.phraseBank[0]) {
    return {
      value: {
        mode: 'phrases',
        phrases: [{ id: req.phraseBank[0] }],
        text: '',
        likelyMisconception: null,
        confidence: 0,
        revealsAnswer: false,
      },
    };
  }
  return {
    value: {
      mode: 'text',
      phrases: [],
      text: "Let's look again together.",
      likelyMisconception: null,
      confidence: 0,
      revealsAnswer: false,
    },
  };
}

export class MockProvider implements TextProvider, VisionProvider {
  readonly name = 'mock';
  readonly calls: MockCall[] = [];

  /** `fixtures` maps `mockInputHash(input)` (or `'*'` for any input) to a reply. */
  constructor(private readonly fixtures: Record<string, MockReply> = {}) {}

  async generateJson<T>(req: TextRequest<T>): Promise<ProviderResult<T>> {
    this.calls.push({
      system: req.system,
      input: req.input,
      schema: req.schema,
      schemaName: req.schemaName,
      maxTokens: req.maxTokens,
    });
    const hash = await mockInputHash(req.input);
    const reply = this.fixtures[hash] ?? this.fixtures['*'] ?? defaultReply(req.input);
    return this.answer(reply, req);
  }

  async analyzeImage<T>(req: VisionRequest<T>): Promise<ProviderResult<T>> {
    this.calls.push({
      system: req.system,
      input: { image: req.image.mediaType },
      schema: req.schema,
      schemaName: req.schemaName,
      maxTokens: req.maxTokens,
    });
    const reply = this.fixtures['*'] ?? { value: { people: 'one', look: MOCK_LOOK } };
    return this.answer(reply, req);
  }

  private async answer<T>(
    reply: MockReply,
    req: { schema: TextRequest<T>['schema']; signal?: AbortSignal },
  ): Promise<ProviderResult<T>> {
    if ('delayMs' in reply) {
      await wait(reply.delayMs, req.signal);
      return this.answer(reply.reply, req);
    }
    if ('error' in reply) {
      const billed = reply.billed
        ? usageFor(MOCK_MODEL, {
            uncachedInput: reply.billed.inputTokens,
            cacheRead: 0,
            cacheWrite: 0,
            output: reply.billed.outputTokens,
          })
        : null;
      throw new AiCallError(reply.error, billed);
    }
    const usage = usageFor(MOCK_MODEL, {
      uncachedInput: reply.inputTokens ?? 100,
      cacheRead: 0,
      cacheWrite: 0,
      output: reply.outputTokens ?? 20,
    });
    let json: unknown;
    if ('raw' in reply) {
      try {
        json = JSON.parse(reply.raw);
      } catch {
        throw new AiCallError('invalid_output', usage);
      }
    } else {
      json = reply.value;
    }
    const parsed = req.schema.safeParse(json);
    if (!parsed.success) throw new AiCallError('invalid_output', usage);
    return { value: parsed.data, usage };
  }
}

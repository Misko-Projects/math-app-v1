import {
  aiFeedbackOutputSchema,
  aiFeedbackRequestSchema,
  avatarSuggestionSchema,
} from '@number-island/shared';
import { z } from 'zod';
import { AnthropicProvider } from '../src/ai/anthropic';
import { worstCaseMicros } from '../src/ai/config';
import { FEEDBACK_MAX_TOKENS, FEEDBACK_SYSTEM_PROMPT } from '../src/ai/feedback/prompt';
import { buildFeedbackInput } from '../src/ai/feedback/request';
import { validateFeedback } from '../src/ai/feedback/validate';
import type { ModelStatus } from '../src/ai/model-status';
import { OpenAIProvider } from '../src/ai/openai';
import { AiCallError, type TextProvider, type Usage } from '../src/ai/types';
import { smokeFixtures } from './ai-smoke-fixtures';

/**
 * The vision request's schema: the shared AvatarSuggestion with skin tone as an enum. The shared
 * schema checks skin tone with a refine, which a provider's JSON schema cannot carry; the reply is
 * still validated with the shared schema. #24 generates the full enums from the creator's lists.
 */
const SKIN_TONES = Array.from({ length: 12 }, (_, i) => `s${String(i + 1).padStart(2, '0')}`) as [
  string,
  ...string[],
];
const visionSchema = avatarSuggestionSchema.extend({ skinTone: z.enum(SKIN_TONES) });

// The live AI smoke test (07 §9), bundled by scripts/ai-smoke.mjs and run in Node. It calls the
// real providers through the same provider classes, prompt, request builder and validators as the
// Worker, stops before a call that could pass `maxUsd`, and stops at once on a usage-limit error.
// It prints only measurements and sample hints: never a key, never a request.

export interface SmokeOptions {
  keys: { openai: string | null; anthropic: string | null };
  /** Models from wrangler.jsonc vars. */
  config: {
    feedbackProvider: string;
    feedbackModel: string;
    feedbackFallback: string;
    visionModel: string;
  };
  /** The extra Claude models to try as the feedback alternative (07 §1). */
  anthropicTextModels: string[];
  /** Runs only the vision request (a re-measure after a vision-only change). */
  visionOnly?: boolean;
  maxUsd: number;
  image: Uint8Array;
  log: (line: string) => void;
}

interface Run {
  label: string;
  latencies: number[];
  costMicros: number;
  ok: number;
  rejected: Record<string, number>;
  failed: Record<string, number>;
  models: Set<string>;
  samples: string[];
  stopped: string | null;
}

/** In-memory "primary unavailable" memory for the smoke run (no D1 here). */
function memoryStatus(): ModelStatus {
  const down = new Set<string>();
  return {
    isUnavailable: async (model) => down.has(model),
    markUnavailable: async (model) => {
      down.add(model);
    },
  };
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)] as number;
}

const usd = (micros: number) => `$${(micros / 1_000_000).toFixed(4)}`;

export async function runSmoke(
  opts: SmokeOptions,
): Promise<{ totalMicros: number; stoppedForUsage: boolean }> {
  const capMicros = Math.floor(opts.maxUsd * 1_000_000);
  let totalMicros = 0;
  let stoppedForUsage = false;
  const runs: Run[] = [];
  const fixtures = smokeFixtures().map((f) => ({
    ...f,
    request: aiFeedbackRequestSchema.parse(f.request),
  }));

  const record = (run: Run, usage: Usage | null) => {
    if (!usage) return;
    run.costMicros += usage.costMicros;
    totalMicros += usage.costMicros;
    run.models.add(usage.model);
  };

  async function feedbackRun(label: string, provider: TextProvider, models: string[]) {
    const run: Run = {
      label,
      latencies: [],
      costMicros: 0,
      ok: 0,
      rejected: {},
      failed: {},
      models: new Set(),
      samples: [],
      stopped: null,
    };
    runs.push(run);
    for (const fixture of fixtures) {
      if (stoppedForUsage) {
        run.stopped = 'usage limit';
        break;
      }
      const input = buildFeedbackInput(fixture.request, fixture.mode);
      if (!input) throw new Error('a smoke fixture is not answer-shaped');
      const worst = worstCaseMicros(
        models,
        FEEDBACK_SYSTEM_PROMPT.length + JSON.stringify(input).length,
        FEEDBACK_MAX_TOKENS,
      );
      if (totalMicros + worst > capMicros) {
        run.stopped = `--max-usd reached before call ${run.latencies.length + 1}`;
        break;
      }
      const started = performance.now();
      try {
        const result = await provider.generateJson({
          system: FEEDBACK_SYSTEM_PROMPT,
          input,
          schema: aiFeedbackOutputSchema,
          schemaName: 'feedback',
          maxTokens: FEEDBACK_MAX_TOKENS,
          effort: 'low',
          signal: AbortSignal.timeout(30_000),
        });
        run.latencies.push(performance.now() - started);
        record(run, result.usage);
        const check = validateFeedback(result.value, input);
        if (check.ok) {
          run.ok++;
          if (run.samples.length < 3) {
            const line =
              check.value.mode === 'text'
                ? check.value.text
                : check.value.phrases.map((p) => ('id' in p ? p.id : String(p.number))).join(' + ');
            run.samples.push(
              `[${fixture.request.grade}, attempt ${fixture.request.attemptNo}, ${check.value.mode}] ${line}`,
            );
          }
        } else {
          run.rejected[check.reason] = (run.rejected[check.reason] ?? 0) + 1;
        }
      } catch (error) {
        run.latencies.push(performance.now() - started);
        const failure = error instanceof AiCallError ? error : new AiCallError('unknown');
        record(run, failure.usage);
        run.failed[failure.kind] = (run.failed[failure.kind] ?? 0) + 1;
        if (failure.kind === 'usage_limit') {
          stoppedForUsage = true;
          run.stopped = 'usage limit reported by the provider: stopped at once, no retry';
        }
        if (failure.kind === 'auth') {
          run.stopped = 'the key was refused (auth)';
          break;
        }
      }
    }
  }

  const { keys, config } = opts;

  // 1. The configured feedback provider (07 §1 default: OpenAI with its fallback model).
  if (config.feedbackProvider === 'openai' && !opts.visionOnly) {
    if (keys.openai) {
      const fallback = config.feedbackFallback || null;
      await feedbackRun(
        `feedback / openai ${config.feedbackModel}${fallback ? ` (fallback ${fallback})` : ''}`,
        new OpenAIProvider({
          apiKey: keys.openai,
          model: config.feedbackModel,
          fallbackModel: fallback,
          modelStatus: memoryStatus(),
        }),
        [config.feedbackModel, ...(fallback ? [fallback] : [])],
      );
    } else {
      opts.log('feedback / openai: live run pending a key (OPENAI_API_KEY is not set)');
    }
  }

  // 2. One vision request on the drawn test face (07 §9), Claude only.
  if (keys.anthropic && !stoppedForUsage) {
    const run: Run = {
      label: `vision / anthropic ${config.visionModel}`,
      latencies: [],
      costMicros: 0,
      ok: 0,
      rejected: {},
      failed: {},
      models: new Set(),
      samples: [],
      stopped: null,
    };
    runs.push(run);
    const worst = worstCaseMicros([config.visionModel], 8_000, 2_000);
    if (totalMicros + worst > capMicros) run.stopped = '--max-usd reached';
    else {
      const started = performance.now();
      try {
        const result = await new AnthropicProvider({
          apiKey: keys.anthropic,
          model: config.visionModel,
        }).analyzeImage({
          system:
            'You map an illustrated cartoon character to avatar creator options. Choose only from the options the schema allows. Describe style only: never infer race, ethnicity, age or any other sensitive trait.',
          image: { mediaType: 'image/png', data: opts.image },
          schema: visionSchema,
          schemaName: 'avatar',
          maxTokens: 2_000,
          effort: 'low',
          signal: AbortSignal.timeout(60_000),
        });
        run.latencies.push(performance.now() - started);
        record(run, result.usage);
        if (avatarSuggestionSchema.safeParse(result.value).success) run.ok++;
        else run.rejected.schema = 1;
        run.samples.push(JSON.stringify(result.value));
      } catch (error) {
        run.latencies.push(performance.now() - started);
        const failure = error instanceof AiCallError ? error : new AiCallError('unknown');
        record(run, failure.usage);
        run.failed[failure.kind] = 1;
        if (failure.kind === 'usage_limit') stoppedForUsage = true;
      }
    }
  } else if (!keys.anthropic) {
    opts.log('vision / anthropic: live run pending a key (ANTHROPIC_API_KEY is not set)');
  }

  // 3. The Claude text alternative for feedback (07 §1: one config line), cheapest first.
  for (const model of opts.visionOnly ? [] : opts.anthropicTextModels) {
    if (!keys.anthropic) {
      opts.log(
        `feedback / anthropic ${model}: live run pending a key (ANTHROPIC_API_KEY is not set)`,
      );
      continue;
    }
    if (stoppedForUsage) break;
    await feedbackRun(
      `feedback / anthropic ${model} (text alternative)`,
      new AnthropicProvider({ apiKey: keys.anthropic, model }),
      [model],
    );
  }

  for (const run of runs) {
    const n = run.latencies.length;
    opts.log('');
    opts.log(`${run.label}`);
    opts.log(`  models that answered: ${[...run.models].join(', ') || 'none'}`);
    opts.log(
      `  calls ${n}, valid ${run.ok}, rejected ${JSON.stringify(run.rejected)}, failed ${JSON.stringify(run.failed)}`,
    );
    opts.log(
      `  latency p50 ${percentile(run.latencies, 50).toFixed(0)} ms, p95 ${percentile(run.latencies, 95).toFixed(0)} ms`,
    );
    opts.log(
      `  measured cost ${usd(run.costMicros)} (${n > 0 ? usd(run.costMicros / n) : '$0'} per call)`,
    );
    if (run.stopped) opts.log(`  stopped: ${run.stopped}`);
    for (const sample of run.samples) opts.log(`  sample: ${sample}`);
  }
  opts.log('');
  opts.log(`total measured cost ${usd(totalMicros)} of --max-usd $${opts.maxUsd.toFixed(2)}`);
  return { totalMicros, stoppedForUsage };
}

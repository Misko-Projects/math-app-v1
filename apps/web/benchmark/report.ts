// The benchmark's report: what was played (`inputs`), what was tried (`intervention`), what the
// numbers mean (`definitions`), the numbers pooled over the seeds (`rows`) and every run (`runs`).
// It holds no date, machine, path or commit, so the same inputs give the same bytes. It holds
// aggregates of invented children only, never an event log.

import { createHash } from 'node:crypto';
import { PROFILES, TIMING } from '@number-island/engine/sim';
import { type BenchmarkContent, bindContent } from './content';
import { playFamily, START } from './family';
import { BenchmarkError } from './guard';
import type { Intervention } from './intervention';
import {
  addCounts,
  COUNTS,
  type Counts,
  emptyCounts,
  LONG_STREAK,
  METRICS,
  type MetricId,
  RUN_DEFINITIONS,
  type RunFacts,
  rate,
  STALL_REQUESTS,
  STARTER_WORKSHOPS,
} from './metrics';
import { ASSUMPTIONS, POLICY_VERSION } from './policy';
import {
  type BenchmarkGrade,
  SCENARIO_SET_VERSION,
  type ScenarioChild,
  scenarioById,
} from './scenarios';

export const REPORT_TOOL = 'number-island-benchmark';
/** Raise it when the report's shape changes (a test fails until you do). */
export const REPORT_SCHEMA = 2;

export interface ReportInputs {
  /** `SCENARIO_SET_VERSION`, and a digest of the scenarios played. */
  scenarioSet: string;
  scenariosDigest: string;
  scenarios: string[];
  seeds: number[];
  days: number;
  /**
   * `POLICY_VERSION`, and a digest of the family's and the simulated learner's numbers and of the
   * first day, which seeds the plans.
   */
  policy: string;
  policyDigest: string;
  /** The hash of the learning content (03 §9.1), which seeds every plan. It leaves out game data. */
  content: string;
  /** A digest of the game data (recipes, unlocks, residents), before an intervention changed it. */
  gameData: string;
  /** A digest of `definitions`. */
  definitions: string;
}

export interface ReportRow {
  scenario: string;
  child: ScenarioChild['role'];
  grade: BenchmarkGrade;
  week: number;
  /** Added up over the seeds. */
  counts: Counts;
  /** `METRICS` of those counts; null where the denominator is 0. */
  metrics: Record<MetricId, number | null>;
}

export interface Report {
  tool: typeof REPORT_TOOL;
  schema: number;
  inputs: ReportInputs;
  intervention: {
    id: string;
    version: string;
    summary: string;
    /** A digest of the game data, skills and templates it played on. */
    playedContent: string;
  };
  definitions: typeof DEFINITIONS;
  rows: ReportRow[];
  runs: RunFacts[];
}

export const DEFINITIONS = {
  counts: COUNTS,
  metrics: METRICS,
  runs: RUN_DEFINITIONS,
  constants: {
    stallRequests: STALL_REQUESTS,
    longStreak: LONG_STREAK,
    starterWorkshops: STARTER_WORKSHOPS,
  },
} as const;

/** JSON with sorted keys, so the same value always gives the same text. */
export function stableJson(value: unknown, indent?: number): string {
  return JSON.stringify(
    value,
    (_key, v: unknown) =>
      v !== null && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
        : v,
    indent,
  );
}

export const digest = (value: unknown): string =>
  createHash('sha256').update(stableJson(value)).digest('hex').slice(0, 16);

/** What this checkout counts and divides by. */
export const DEFINITIONS_DIGEST = digest(DEFINITIONS);

export interface RunRequest {
  content: BenchmarkContent;
  scenarios: readonly string[];
  seeds: readonly number[];
  days: number;
  intervention: Intervention;
  onRun?(facts: RunFacts, done: number, total: number): void;
}

export async function runBenchmark(request: RunRequest): Promise<Report> {
  const { content: base, intervention, days } = request;
  // Read before the intervention runs: it may change the content it is given in place.
  const { contentVersion } = base;
  const gameData = digest(base.gameData);
  const content = intervention.content?.(base) ?? base;
  if (content.contentVersion !== contentVersion)
    throw new BenchmarkError(
      `intervention ${intervention.id} must keep contentVersion: it seeds every plan`,
    );
  bindContent(content);
  const scenarios = request.scenarios.map(scenarioById);
  const seeds = [...request.seeds];
  if (scenarios.length === 0 || seeds.length === 0)
    throw new BenchmarkError('nothing to play: name at least one scenario and one seed');
  if (new Set(request.scenarios).size !== scenarios.length || new Set(seeds).size !== seeds.length)
    throw new BenchmarkError('a scenario or a seed is named twice');

  const runs: RunFacts[] = [];
  const total = scenarios.length * seeds.length;
  for (const scenario of scenarios)
    for (const seed of seeds) {
      try {
        const { facts } = await playFamily({ content, scenario, seed, days, intervention });
        runs.push(facts);
        request.onRun?.(facts, runs.length, total);
      } catch (cause) {
        const why = cause instanceof Error ? cause.message : String(cause);
        throw new BenchmarkError(`${scenario.id}, seed ${seed}: ${why}`, { cause });
      }
    }

  const rows = scenarios.flatMap((scenario) => {
    const own = runs.filter((r) => r.scenario === scenario.id);
    return scenario.children.flatMap(({ role, grade }) =>
      Array.from({ length: own[0]?.children[role]?.weeks.length ?? 0 }, (_, i): ReportRow => {
        const counts = own.reduce((sum, r) => {
          const week = r.children[role]?.weeks[i];
          return week ? addCounts(sum, week) : sum;
        }, emptyCounts());
        return {
          scenario: scenario.id,
          child: role,
          grade,
          week: i + 1,
          counts,
          metrics: rates(counts),
        };
      }),
    );
  });
  return {
    tool: REPORT_TOOL,
    schema: REPORT_SCHEMA,
    inputs: {
      scenarioSet: SCENARIO_SET_VERSION,
      scenariosDigest: digest(scenarios),
      scenarios: scenarios.map((s) => s.id),
      seeds,
      days,
      policy: POLICY_VERSION,
      policyDigest: digest({ ASSUMPTIONS, PROFILES, TIMING, START }),
      content: contentVersion,
      gameData,
      definitions: DEFINITIONS_DIGEST,
    },
    intervention: {
      id: intervention.id,
      version: intervention.version,
      summary: intervention.summary,
      playedContent: digest([content.gameData, content.graph.skills, content.graph.templates]),
    },
    definitions: DEFINITIONS,
    rows,
    runs,
  };
}

export const rates = (counts: Counts): Record<MetricId, number | null> =>
  Object.fromEntries(
    (Object.keys(METRICS) as MetricId[]).map((id) => {
      const value = rate(id, counts);
      return [id, value === null ? null : Math.round(value * 1e6) / 1e6];
    }),
  ) as Record<MetricId, number | null>;

export const reportText = (report: Report): string => `${stableJson(report, 1)}\n`;

/** Reads a report file's text. Refuses what this version did not write. */
export function parseReport(text: string, name: string): Report {
  let value: Partial<Report> | null;
  try {
    value = JSON.parse(text) as Partial<Report> | null;
  } catch {
    throw new BenchmarkError(`${name} is not JSON`);
  }
  if (value?.tool !== REPORT_TOOL) throw new BenchmarkError(`${name} is not a benchmark report`);
  if (value.schema !== REPORT_SCHEMA)
    throw new BenchmarkError(
      `${name} has report schema ${String(value.schema)}; this version reads ${REPORT_SCHEMA}`,
    );
  return value as Report;
}

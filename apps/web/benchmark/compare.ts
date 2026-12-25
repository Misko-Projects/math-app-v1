// Compares two reports run by run: the same scenario and seed in both, so what differs is the code
// or the intervention and not the children. Two reports whose inputs differ are refused: their
// difference would mix the change with other families, other content or another way of counting.

import { BenchmarkError } from './guard';
import {
  type Counts,
  METRICS,
  type MetricDef,
  type MetricId,
  type RunFacts,
  rate,
  STALL_REQUESTS,
} from './metrics';
import { DEFINITIONS_DIGEST, type Report, type ReportInputs } from './report';

/** What two reports must share, and why each one matters. */
const MUST_MATCH: Readonly<Record<keyof ReportInputs, string>> = {
  scenarioSet: 'the scenario set version',
  scenariosDigest: 'what the scenarios hold',
  scenarios: 'the scenarios played',
  seeds: 'the seeds',
  days: 'the days played',
  policy: 'the policy version',
  policyDigest: "the policies' or the simulated learner's numbers, or the first day",
  content: 'the content hash',
  gameData: 'the game data (recipes, unlocks, residents)',
  definitions: 'the definitions (numerators and denominators)',
};

export interface CompareOptions {
  /**
   * Accept other game data: the recipes themselves are what is compared. The game data does not seed
   * the plans, so the runs still pair, and the comparison says that it differs.
   */
  allowGameData?: boolean;
}

/** Why two reports cannot be compared; empty when they can. */
export function refusals(a: Report, b: Report, options: CompareOptions = {}): string[] {
  const why: string[] = [];
  if (a.schema !== b.schema) why.push(`the report schema: ${a.schema} and ${b.schema}`);
  for (const [key, name] of Object.entries(MUST_MATCH) as [keyof ReportInputs, string][]) {
    if (key === 'gameData' && options.allowGameData) continue;
    const [x, y] = [JSON.stringify(a.inputs[key]), JSON.stringify(b.inputs[key])];
    if (x !== y) why.push(`${name}: ${x} and ${y}`);
  }
  for (const [name, report] of [
    ['first', a],
    ['second', b],
  ] as const) {
    // The rates are worked out here, from the counts, with this checkout's definitions.
    if (report.inputs.definitions !== DEFINITIONS_DIGEST)
      why.push(
        `the ${name} report's definitions: "${report.inputs.definitions}", and this checkout counts with "${DEFINITIONS_DIGEST}"`,
      );
    const has = new Set(report.runs.map(runKey));
    const missing = report.inputs.scenarios.flatMap((scenario) =>
      report.inputs.seeds.filter((seed) => !has.has(runKey({ scenario, seed }))),
    );
    const expected = report.inputs.scenarios.length * report.inputs.seeds.length;
    if (missing.length > 0 || report.runs.length !== expected)
      why.push(`the ${name} report's runs: ${report.runs.length}, and its inputs name ${expected}`);
  }
  return why;
}

const runKey = (r: Pick<RunFacts, 'scenario' | 'seed'>) => `${r.scenario}#${r.seed}`;

/** One number, seed by seed, in both reports. */
export interface Paired {
  scenario: string;
  /** `primary` or `sibling` with a week, or `family` for the whole run. */
  who: string;
  week: number | null;
  measure: string;
  label: string;
  unit: 'share' | 'mean' | 'minutes' | 'seconds' | 'count';
  /** Seeds where both reports have a value. Only these are in the means. */
  pairs: number;
  /** Seeds with a value in one report only (for example a workshop built in one of them). */
  onlyA: number;
  onlyB: number;
  meanA: number;
  meanB: number;
  /** The mean of B less A over the pairs, and its standard error. */
  diff: number;
  error: number | null;
  /** Seeds where B is higher, lower, the same. */
  up: number;
  down: number;
  same: number;
}

export interface Comparison {
  a: Report['intervention'];
  b: Report['intervention'];
  /** A's inputs, and B's but for the game data when that was allowed to differ. */
  inputs: ReportInputs;
  /** B's game data, when it is not A's. */
  otherGameData: string | null;
  measures: Paired[];
}

const mean = (values: readonly number[]) => values.reduce((s, v) => s + v, 0) / values.length;

/** The measures of a whole run on an evolving island. Null: it did not happen in the run. */
export const RUN_MEASURES: Readonly<
  Record<string, { label: string; unit: Paired['unit']; of(run: RunFacts): number | null }>
> = {
  firstWorkshopBuilt: {
    label: 'Runs that built a new workshop',
    unit: 'share',
    of: (r) => (r.firstWorkshop ? 1 : 0),
  },
  firstWorkshopRequests: {
    label: 'Family requests before the first new workshop',
    unit: 'count',
    of: (r) => r.firstWorkshop?.requests ?? null,
  },
  builds: { label: 'Buildings and levels built', unit: 'count', of: (r) => r.builds.length },
  waited: {
    label: 'Requests from unlocked to built (built ones that cost something)',
    unit: 'count',
    of: (r) => {
      const paid = r.builds.filter((b) => b.cost > 0);
      return paid.length === 0 ? null : mean(paid.map((b) => b.waited));
    },
  },
  unfinished: {
    label: 'Recipes unlocked and not built at the end',
    unit: 'count',
    of: (r) => r.unfinished.length,
  },
  relocked: {
    label: 'Recipes unlocked once and locked again at the end',
    unit: 'count',
    of: (r) => r.relocked.length,
  },
  stalled: {
    label: `Stalled runs (${STALL_REQUESTS} or more requests without a build)`,
    unit: 'share',
    of: (r) => (r.longestStall >= STALL_REQUESTS ? 1 : 0),
  },
  longestStall: {
    label: 'Longest row of requests without a build',
    unit: 'count',
    of: (r) => r.longestStall,
  },
  stoneLeft: {
    label: 'Stone in the Storehouse at the end',
    unit: 'count',
    of: (r) => (r.stock.length === 0 ? null : (r.stock.at(-1)?.materials.stone ?? 0)),
  },
  lightLeft: {
    label: 'Light in the Storehouse at the end',
    unit: 'count',
    of: (r) => (r.stock.length === 0 ? null : (r.stock.at(-1)?.materials.light ?? 0)),
  },
};

/** The measures of one child over the whole run, on an evolving island. */
export const CHILD_MEASURES: Readonly<
  Record<
    string,
    {
      label: string;
      unit: Paired['unit'];
      of(child: NonNullable<RunFacts['children']['primary']>): number | null;
    }
  >
> = {
  suitableSeen: {
    label: 'Runs with a card in a new workshop',
    unit: 'share',
    of: (c) => (c.firstSuitable ? 1 : 0),
  },
  suitableRequests: {
    label: 'Family requests before the first such card',
    unit: 'count',
    of: (c) => c.firstSuitable?.requests ?? null,
  },
  longestNoMatchStreak: {
    label: 'Longest row of menus without a match',
    unit: 'count',
    of: (c) => c.longestNoMatchStreak,
  },
  longNoMatchStreaks: {
    label: 'Long rows of menus without a match',
    unit: 'count',
    of: (c) => c.longNoMatchStreaks,
  },
  longestNoCreditStreak: {
    label: 'Longest row of requests without matching credit',
    unit: 'count',
    of: (c) => c.longestNoCreditStreak,
  },
};

const rounded = (n: number) => Math.round(n * 1e6) / 1e6 + 0;

/** Pairs two series, seed by seed; null when neither report has a value. */
export function pair(
  series: readonly (readonly [number | null, number | null])[],
): Omit<Paired, 'scenario' | 'who' | 'week' | 'measure' | 'label' | 'unit'> | null {
  const both = series.filter((p): p is [number, number] => p[0] !== null && p[1] !== null);
  const onlyA = series.filter(([x, y]) => x !== null && y === null).length;
  const onlyB = series.filter(([x, y]) => x === null && y !== null).length;
  if (both.length === 0) {
    if (onlyA + onlyB === 0) return null;
    return {
      pairs: 0,
      onlyA,
      onlyB,
      meanA: 0,
      meanB: 0,
      diff: 0,
      error: null,
      up: 0,
      down: 0,
      same: 0,
    };
  }
  const diffs = both.map(([x, y]) => rounded(y - x));
  const diff = mean(diffs);
  const n = diffs.length;
  const spread =
    n < 2 ? null : Math.sqrt(diffs.reduce((s, d) => s + (d - diff) ** 2, 0) / (n - 1) / n);
  return {
    pairs: n,
    onlyA,
    onlyB,
    meanA: rounded(mean(both.map(([x]) => x))),
    meanB: rounded(mean(both.map(([, y]) => y))),
    diff: rounded(diff),
    error: spread === null ? null : rounded(spread),
    up: diffs.filter((d) => d > 0).length,
    down: diffs.filter((d) => d < 0).length,
    same: diffs.filter((d) => d === 0).length,
  };
}

/** Compares two reports, B against A. Throws, naming every reason, when they do not match. */
export function compareReports(a: Report, b: Report, options: CompareOptions = {}): Comparison {
  const why = refusals(a, b, options);
  if (why.length > 0)
    throw new BenchmarkError(
      `these reports cannot be compared; they differ in\n${why.map((w) => `- ${w}`).join('\n')}`,
    );
  const measures: Paired[] = [];
  const add = (
    head: Pick<Paired, 'scenario' | 'who' | 'week' | 'measure' | 'label' | 'unit'>,
    series: [number | null, number | null][],
  ) => {
    const paired = pair(series);
    if (paired) measures.push({ ...head, ...paired });
  };
  const other = new Map(b.runs.map((r) => [runKey(r), r]));
  for (const scenario of a.inputs.scenarios) {
    const pairs = a.runs
      .filter((r) => r.scenario === scenario)
      .map((r) => [r, other.get(runKey(r)) as RunFacts] as const);
    // On a fixed island nothing is built or needed: only the weekly rates mean something there.
    const evolving = pairs.some(([x]) => x.stock.length > 0);
    for (const who of ['primary', 'sibling'] as const) {
      const first = pairs[0]?.[0].children[who];
      if (!first) continue;
      for (let i = 0; i < first.weeks.length; i += 1)
        for (const id of Object.keys(METRICS) as MetricId[]) {
          const def: MetricDef = METRICS[id];
          const of = (r: RunFacts) => rate(id, r.children[who]?.weeks[i] as Counts);
          add(
            { scenario, who, week: i + 1, measure: id, label: def.label, unit: def.unit },
            pairs.map(([x, y]) => [of(x), of(y)]),
          );
        }
      if (!evolving) continue;
      for (const [id, { label, unit, of }] of Object.entries(CHILD_MEASURES)) {
        const value = (r: RunFacts) => {
          const child = r.children[who];
          return child ? of(child) : null;
        };
        add(
          { scenario, who, week: null, measure: id, label, unit },
          pairs.map(([x, y]) => [value(x), value(y)]),
        );
      }
    }
    if (!evolving) continue;
    for (const [id, { label, unit, of }] of Object.entries(RUN_MEASURES))
      add(
        { scenario, who: 'family', week: null, measure: id, label, unit },
        pairs.map(([x, y]) => [of(x), of(y)]),
      );
  }
  return {
    a: a.intervention,
    b: b.intervention,
    inputs: a.inputs,
    otherGameData: a.inputs.gameData === b.inputs.gameData ? null : b.inputs.gameData,
    measures,
  };
}

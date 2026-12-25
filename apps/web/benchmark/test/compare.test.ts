import { describe, expect, it } from 'vitest';
import { compareReports, pair, RUN_MEASURES, refusals } from '../compare';
import { emptyCounts, type RunFacts } from '../metrics';
import {
  DEFINITIONS,
  DEFINITIONS_DIGEST,
  REPORT_SCHEMA,
  REPORT_TOOL,
  type Report,
} from '../report';
import { summarizeComparison } from '../summary';

const run = (seed: number, more: Partial<RunFacts> = {}): RunFacts => ({
  scenario: 'k-on-level/solo',
  seed,
  children: {
    primary: {
      weeks: [{ ...emptyCounts(), menus: 10, menusAllPier: seed }],
      longestNoMatchStreak: 0,
      longNoMatchStreaks: 0,
      longestNoCreditStreak: 0,
      firstSuitable: null,
    },
  },
  builds: [],
  unfinished: [],
  relocked: [],
  firstWorkshop: null,
  longestStall: 0,
  stock: [{ materials: {}, road: 0, residents: 0 }],
  ...more,
});

const report = (runs: RunFacts[], inputs: Partial<Report['inputs']> = {}): Report => ({
  tool: REPORT_TOOL,
  schema: REPORT_SCHEMA,
  inputs: {
    scenarioSet: '1',
    scenariosDigest: 's',
    scenarios: ['k-on-level/solo'],
    seeds: runs.map((r) => r.seed),
    days: 7,
    policy: '1',
    policyDigest: 'p',
    content: 'c',
    gameData: 'g',
    definitions: DEFINITIONS_DIGEST,
    ...inputs,
  },
  intervention: { id: 'none', version: '1', summary: '', playedContent: 'x' },
  definitions: DEFINITIONS,
  rows: [],
  runs,
});

describe('comparing two reports', () => {
  const base = report([run(1), run(2)]);

  it.each([
    ['scenarioSet', '2', 'the scenario set version'],
    ['scenariosDigest', 'other', 'what the scenarios hold'],
    ['scenarios', ['k-on-level/saver'], 'the scenarios played'],
    ['seeds', [1, 3], 'the seeds'],
    ['days', 14, 'the days played'],
    ['policy', '2', 'the policy version'],
    ['policyDigest', 'other', "the policies' or the simulated learner's numbers, or the first day"],
    ['content', 'other', 'the content hash'],
    ['gameData', 'other', 'the game data (recipes, unlocks, residents)'],
    ['definitions', 'other', 'the definitions (numerators and denominators)'],
  ] as const)('refuses another %s, naming it', (key, value, reason) => {
    const other = { ...base, inputs: { ...base.inputs, [key]: value } } as Report;
    expect(refusals(base, other).some((r) => r.startsWith(`${reason}: `))).toBe(true);
    expect(() => compareReports(base, other)).toThrow(reason);
    expect(() => compareReports(other, base)).toThrow(reason);
  });

  it('compares other game data only when asked, and says that it differs', () => {
    const recipes = report([run(1), run(2)], { gameData: 'other' });
    expect(refusals(base, recipes, { allowGameData: true })).toEqual([]);
    const compared = compareReports(base, recipes, { allowGameData: true });
    expect(compared).toMatchObject({ inputs: { gameData: 'g' }, otherGameData: 'other' });
    expect(summarizeComparison(compared)).toContain('**The game data differs:**');
    expect(summarizeComparison(compareReports(base, base))).not.toContain('game data differs');
    // It allows nothing else.
    const more = report([run(1), run(2)], { gameData: 'other', content: 'other' });
    expect(refusals(base, more, { allowGameData: true })).toHaveLength(1);
  });

  it('refuses two reports that agree on definitions this checkout does not have', () => {
    const old = report([run(1), run(2)], { definitions: 'old' });
    expect(refusals(old, old).map((r) => r.split(':')[0])).toEqual([
      "the first report's definitions",
      "the second report's definitions",
    ]);
    expect(() => compareReports(old, old)).toThrow('this checkout counts with');
  });

  it('names every difference at once', () => {
    const other = report([run(1), run(2)], { days: 14, content: 'other' });
    expect(refusals(base, other)).toHaveLength(2);
  });

  it('refuses a report whose runs are not the ones its inputs name', () => {
    const short = { ...base, runs: [run(1)] };
    expect(refusals(base, short)).toEqual(["the second report's runs: 1, and its inputs name 2"]);
    const twice = { ...base, runs: [run(1), run(1)] };
    expect(refusals(twice, base)[0]).toContain('the first report');
  });

  it('pairs by seed, whatever the order of the runs', () => {
    const built = { buildingId: 'weigh-station', day: 2, requests: 6, minutes: 9 };
    const b = report([
      run(1, { firstWorkshop: built, longestStall: 12 }),
      run(2, { longestStall: 3 }),
    ]);
    const { measures } = compareReports(base, b);
    expect(compareReports(base, { ...b, runs: [...b.runs].reverse() }).measures).toEqual(measures);
    const of = (id: string) => measures.find((m) => m.measure === id);
    expect(of('menusAllPier')).toMatchObject({ who: 'primary', week: 1, diff: 0, same: 2 });
    expect(of('stalled')).toMatchObject({ meanA: 0, meanB: 0.5, up: 1, down: 0, same: 1 });
    expect(of('longestStall')).toMatchObject({ diff: 7.5, pairs: 2 });
    // Built in one report only: there is no difference to take, and the table says so.
    expect(of('firstWorkshopRequests')).toMatchObject({ pairs: 0, onlyA: 0, onlyB: 1 });
    // Nothing to measure in either report: no line at all.
    expect(of('offeredMatch')).toBeUndefined();
    const text = summarizeComparison(compareReports(base, b));
    expect(text).toContain('only A 0, only B 1');
    expect(text).toContain('| 0.0% | 50.0% | +50.0 pts | 50.0 pts | 1 / 0 / 1 |');
    expect(text).toContain('2 seeds are too few to judge by');
    expect(text).not.toMatch(/undefined|NaN/);
  });
});

describe('the measures of a whole run', () => {
  const build = (waited: number, cost: number): RunFacts['builds'][number] => ({
    buildingId: 'weigh-station',
    level: 1,
    kind: 'workshop',
    cost,
    day: 1,
    week: 1,
    requests: 0,
    minutes: 0,
    waited,
  });

  it('the mean wait leaves out what costs nothing', () => {
    const waited = (...builds: RunFacts['builds']) => RUN_MEASURES.waited?.of(run(1, { builds }));
    expect(waited(build(0, 0), build(0, 0), build(2, 5), build(6, 9))).toBe(4);
    expect(waited(build(0, 0))).toBeNull();
  });

  it('are not there for a fixed island, where nothing can be built or needed', () => {
    const fixed = report([run(1, { stock: [] }), run(2, { stock: [] })]);
    const { measures } = compareReports(fixed, fixed);
    expect(measures.map((m) => m.measure)).toContain('menusAllPier');
    expect(measures.filter((m) => m.week === null)).toEqual([]);
    const evolving = compareReports(report([run(1)]), report([run(1)])).measures;
    const whole = new Set(evolving.filter((m) => m.week === null).map((m) => m.measure));
    expect([...whole]).toEqual(
      expect.arrayContaining(['stalled', 'builds', 'longestNoMatchStreak', 'suitableSeen']),
    );
  });
});

describe('pair', () => {
  it('works out the mean, the standard error and the counts of the differences', () => {
    // Differences 1, 2, 3, 0: mean 1.5, sample deviation 1.290994, over the root of 4.
    const result = pair([
      [1, 2],
      [1, 3],
      [1, 4],
      [1, 1],
    ]);
    expect(result).toMatchObject({ pairs: 4, meanA: 1, meanB: 2.5, diff: 1.5, up: 3, same: 1 });
    expect(result?.error).toBeCloseTo(0.645497, 5);
  });

  it('leaves out a seed only one report can measure, and counts it', () => {
    expect(
      pair([
        [null, 3],
        [2, null],
        [null, null],
        [1, 0],
      ]),
    ).toMatchObject({ pairs: 1, onlyA: 1, onlyB: 1, diff: -1, error: null, down: 1 });
    expect(pair([[null, null]])).toBeNull();
  });
});

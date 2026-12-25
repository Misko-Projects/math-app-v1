import { beforeAll, describe, expect, it } from 'vitest';
import { compareReports, refusals } from '../compare';
import { type BenchmarkContent, loadBenchmarkContent } from '../content';
import { type Intervention, loadIntervention, NO_INTERVENTION } from '../intervention';
import { COUNTS, METRICS, type MetricId } from '../metrics';
import {
  DEFINITIONS,
  digest,
  parseReport,
  REPORT_SCHEMA,
  type Report,
  type RunRequest,
  reportText,
  runBenchmark,
  stableJson,
} from '../report';
import { RUN_SETS, SCENARIO_SET_VERSION, SCENARIOS, scenarioById } from '../scenarios';
import { summarize, summarizeComparison } from '../summary';

let content: BenchmarkContent;
/** The fast set. */
let fast: Report;
const play = (over: Partial<RunRequest> = {}) =>
  runBenchmark({
    content,
    scenarios: RUN_SETS.fast.scenarios,
    seeds: RUN_SETS.fast.seeds,
    days: RUN_SETS.fast.days,
    intervention: NO_INTERVENTION,
    ...over,
  });
beforeAll(async () => {
  content = loadBenchmarkContent();
  fast = await play();
});

describe('a benchmark report', () => {
  it('is byte-identical when the same inputs are played again, on newly loaded content', async () => {
    const again = await play({ content: loadBenchmarkContent() });
    expect(reportText(again)).toBe(reportText(fast));
  });

  it('does not depend on what was played before it', async () => {
    const last = RUN_SETS.fast.scenarios.at(-1) as string;
    const alone = await play({ scenarios: [last] });
    expect(stableJson(alone.runs)).toBe(stableJson(fast.runs.filter((r) => r.scenario === last)));
  });

  it('another seed plays another family', async () => {
    const other = await play({ scenarios: ['k-on-level/solo'], seeds: [2] });
    const first = fast.runs.find((r) => r.scenario === 'k-on-level/solo');
    expect(stableJson(other.runs[0]?.children)).not.toBe(stableJson(first?.children));
  });

  it('separates menus on fixed islands from play on evolving ones, by child and week', () => {
    for (const scenario of fast.inputs.scenarios) {
      const { access, children } = scenarioById(scenario);
      const rows = fast.rows.filter((r) => r.scenario === scenario);
      expect(rows.map((r) => [r.child, r.grade, r.week])).toEqual(
        children.flatMap((c) => [
          [c.role, c.grade, 1],
          [c.role, c.grade, 2],
        ]),
      );
      const run = fast.runs.find((r) => r.scenario === scenario);
      for (const { counts, metrics } of rows) {
        expect(counts.menus, scenario).toBeGreaterThan(0);
        // Each menu had one card picked from it, and each pick was played.
        expect(counts.requests).toBe(counts.menus);
        expect(counts.requestsPier + counts.requestsThemed).toBe(counts.requests);
        // A strand check is played on the pier.
        expect(counts.strandChecks).toBeLessThanOrEqual(counts.requestsPier);
        expect(counts.buildMenus).toBe(access === 'evolving' ? counts.menus : 0);
        // Nothing to need on a fixed island: a dash, not 0%.
        if (access !== 'evolving')
          expect(metrics).toMatchObject({
            eligible: null,
            offeredMatch: null,
            workshopEligible: null,
            unitsMatch: null,
          });
      }
      if (access === 'evolving') {
        expect(run?.builds.length, scenario).toBeGreaterThan(0);
        expect(run?.stock).toHaveLength(2);
      } else expect(run).toMatchObject({ builds: [], stock: [], firstWorkshop: null });
    }
  });

  it('keeps every share between 0 and 1, and each part within its whole', () => {
    for (const { counts, metrics, scenario } of fast.rows) {
      for (const id of Object.keys(METRICS) as MetricId[]) {
        const value = metrics[id];
        if (METRICS[id].unit !== 'share' || value === null) continue;
        expect(value, `${scenario} ${id}`).toBeGreaterThanOrEqual(0);
        expect(value, `${scenario} ${id}`).toBeLessThanOrEqual(1);
      }
      expect(counts.eligibleMenusMatch).toBeLessThanOrEqual(counts.eligibleMenusAnyRecipe);
      expect(counts.picksMatch).toBeLessThanOrEqual(counts.eligibleMenusMatch);
      expect(counts.creditMatch).toBeLessThanOrEqual(counts.picksMatch);
      expect(counts.unitsMatch).toBeLessThanOrEqual(counts.eligibleUnits);
      expect(counts.eligibleUnits).toBeLessThanOrEqual(counts.units);
      expect(counts.menusNoStoneNoLight).toBeLessThanOrEqual(
        Math.min(counts.menusNoStone, counts.menusNoLight),
      );
    }
  });

  it('holds its definitions, and nothing of an event log, a machine or a date', () => {
    expect(fast.definitions).toEqual(DEFINITIONS);
    for (const row of fast.rows)
      expect(Object.keys(row.counts).sort()).toEqual(Object.keys(COUNTS).sort());
    const text = reportText(fast);
    // No ids (children, sessions, events), no paths, no dates.
    expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
    expect(text).not.toMatch(/"(?:ts|childId|familyId|deviceId|sessionId|name)":/);
    expect(text).not.toContain(process.cwd());
    expect(text).not.toMatch(/20\d\d-\d\d-\d\d/);
    expect(parseReport(text, 'fast.json')).toEqual(JSON.parse(text));
  });

  it('refuses to read another tool or schema', () => {
    expect(() => parseReport('{', 'x.json')).toThrow('x.json is not JSON');
    expect(() => parseReport('{}', 'x.json')).toThrow('x.json is not a benchmark report');
    expect(() => parseReport(reportText({ ...fast, schema: 99 }), 'x.json')).toThrow(
      'x.json has report schema 99',
    );
  });

  it('changes its shape only with a new schema: raise REPORT_SCHEMA, then this list', () => {
    const keys = (value: object | null | undefined) => Object.keys(value ?? {}).sort();
    const first = <T>(of: (run: Report['runs'][number]) => T | null | undefined) =>
      fast.runs.map(of).find((v) => v !== null && v !== undefined);
    expect({
      schema: REPORT_SCHEMA,
      report: keys(fast),
      inputs: keys(fast.inputs),
      intervention: keys(fast.intervention),
      row: keys(fast.rows[0]),
      run: keys(fast.runs[0]),
      child: keys(first((r) => r.children.primary)),
      build: keys(first((r) => r.builds[0])),
      open: keys(first((r) => r.unfinished[0])),
      firstWorkshop: keys(first((r) => r.firstWorkshop)),
      stock: keys(first((r) => r.stock[0])),
    }).toMatchInlineSnapshot(`
      {
        "build": [
          "buildingId",
          "cost",
          "day",
          "kind",
          "level",
          "minutes",
          "requests",
          "waited",
          "week",
        ],
        "child": [
          "firstSuitable",
          "longNoMatchStreaks",
          "longestNoCreditStreak",
          "longestNoMatchStreak",
          "weeks",
        ],
        "firstWorkshop": [
          "buildingId",
          "day",
          "minutes",
          "requests",
        ],
        "inputs": [
          "content",
          "days",
          "definitions",
          "gameData",
          "policy",
          "policyDigest",
          "scenarioSet",
          "scenarios",
          "scenariosDigest",
          "seeds",
        ],
        "intervention": [
          "id",
          "playedContent",
          "summary",
          "version",
        ],
        "open": [
          "buildingId",
          "level",
          "waited",
        ],
        "report": [
          "definitions",
          "inputs",
          "intervention",
          "rows",
          "runs",
          "schema",
          "tool",
        ],
        "row": [
          "child",
          "counts",
          "grade",
          "metrics",
          "scenario",
          "week",
        ],
        "run": [
          "builds",
          "children",
          "firstWorkshop",
          "longestStall",
          "relocked",
          "scenario",
          "seed",
          "stock",
          "unfinished",
        ],
        "schema": 2,
        "stock": [
          "materials",
          "residents",
          "road",
        ],
      }
    `);
  });

  it('is not summed up under other definitions than its own', () => {
    const old = { ...fast, inputs: { ...fast.inputs, definitions: 'old' } };
    expect(() => summarize(old)).toThrow('the report counts with the definitions "old"');
  });

  it('has a summary that names its inputs and labels the proxies', () => {
    const text = summarize(fast);
    expect(text).toContain(content.contentVersion);
    expect(text).toContain('Any recipe (proxy)');
    expect(text).toContain('modelled, not measured on children');
    for (const scenario of fast.inputs.scenarios) expect(text).toContain(`| ${scenario} |`);
    expect(text).not.toMatch(/undefined|NaN|\[object/);
  });
});

describe('interventions', () => {
  it('one changes the result and none of the inputs, so it compares with the baseline', async () => {
    const intervention = await loadIntervention('example-start-with-light');
    const some = { scenarios: ['k-on-level/solo'], seeds: [1, 2] };
    const base = await play(some);
    const tried = await play({ ...some, intervention });
    expect(tried.inputs).toEqual(base.inputs);
    expect(tried.intervention).toMatchObject({ id: 'example-start-with-light', version: '1' });
    expect(refusals(base, tried)).toEqual([]);
    const compared = compareReports(base, tried);
    expect(compared.measures.some((m) => m.diff !== 0)).toBe(true);
    expect(summarizeComparison(compared)).toContain('example-start-with-light');
    const same = compareReports(base, base);
    expect(same.measures.every((m) => m.diff === 0 && m.up + m.down === 0)).toBe(true);
  });

  const withFreeHomes = (base: BenchmarkContent): BenchmarkContent => ({
    ...base,
    gameData: {
      ...base.gameData,
      buildings: base.gameData.buildings.map((b) =>
        b.kind === 'home'
          ? { ...b, levels: b.levels.map((l) => ({ ...l, recipe: { stone: 1 } })) }
          : b,
      ) as typeof base.gameData.buildings,
    },
  });
  const freeHomes: Intervention = {
    id: 'free-homes',
    version: '1',
    summary: 'Homes cost one stone.',
    content: withFreeHomes,
  };

  it('the same recipes in the sources are refused, unless asked for, and play the same', async () => {
    const some = { scenarios: ['k-on-level/solo'] };
    const base = await play(some);
    const inSources = await play({ ...some, content: withFreeHomes(content) });
    // Recipes are no part of the content hash, so only the game data's own digest can tell.
    expect(inSources.inputs.content).toBe(base.inputs.content);
    expect(refusals(base, inSources)).toHaveLength(1);
    expect(refusals(base, inSources)[0]).toMatch(/^the game data/);
    expect(refusals(base, inSources, { allowGameData: true })).toEqual([]);
    const tried = await play({ ...some, intervention: freeHomes });
    expect(refusals(base, tried)).toEqual([]);
    expect(inSources.intervention.playedContent).toBe(tried.intervention.playedContent);
    expect(stableJson(inSources.runs)).toBe(stableJson(tried.runs));
  });

  it('other game data is played and has its own digest beside the hash of the sources', async () => {
    const some = { scenarios: ['k-on-level/solo'] };
    const base = await play(some);
    const free = await play({ ...some, intervention: freeHomes });
    expect(free.inputs).toEqual(base.inputs);
    expect(free.intervention.playedContent).not.toBe(base.intervention.playedContent);
    const homes = free.runs[0]?.builds.filter((b) => b.kind === 'home') ?? [];
    expect(homes.length).toBeGreaterThan(0);
    expect(homes.map((b) => b.cost)).toEqual(homes.map(() => 1));
  });

  it('one that changes the content in place still compares with the baseline', async () => {
    const some = { scenarios: ['k-on-level/solo'] };
    const base = await play(some);
    const inPlace: Intervention = {
      ...freeHomes,
      content: (given) => {
        given.gameData = withFreeHomes(given).gameData;
        return given;
      },
    };
    const tried = await play({ ...some, content: loadBenchmarkContent(), intervention: inPlace });
    expect(tried.inputs).toEqual(base.inputs);
    expect(refusals(base, tried)).toEqual([]);
    expect(tried.intervention.playedContent).not.toBe(base.intervention.playedContent);
  });

  it('refuses one that changes contentVersion, and an id that names no file', async () => {
    const intervention: Intervention = {
      ...NO_INTERVENTION,
      id: 'new-hash',
      content: (base) => ({ ...base, contentVersion: 'other' }),
    };
    await expect(play({ intervention })).rejects.toThrow('must keep contentVersion');
    await expect(loadIntervention('../policy')).rejects.toThrow('kebab-case');
    await expect(loadIntervention('no-such-one')).rejects.toThrow('no-such-one');
  });
});

describe('the scenario set', () => {
  it('holds every path for both grades and levels, and the fast set holds every path', () => {
    const paths = [
      'casual',
      'menus-full',
      'menus-starter',
      'saver',
      'sibling',
      'solo',
      'solo-unplaced',
      'unequal',
    ];
    const all = ['k', 'g2'].flatMap((g) =>
      ['on-level', 'advanced'].flatMap((l) => paths.map((p) => `${g}-${l}/${p}`)),
    );
    expect(SCENARIOS.map((s) => s.id).sort()).toEqual(all.sort());
    const fastPaths = new Set(RUN_SETS.fast.scenarios.map((id) => id.split('/')[1]));
    expect([...fastPaths].sort()).toEqual(paths);
  });

  it('changes only with a new version: raise SCENARIO_SET_VERSION, then this digest', () => {
    expect([SCENARIO_SET_VERSION, digest([SCENARIOS, RUN_SETS])]).toEqual([
      '1',
      '8d9ee691b1faa78c',
    ]);
  });
});

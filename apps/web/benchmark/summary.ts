// The short, readable side of a report and of a comparison: Markdown tables for a pull request.
// Every number here is in the JSON; nothing is worked out that the JSON does not define.

import type { Comparison, Paired } from './compare';
import { CHILD_MEASURES, RUN_MEASURES } from './compare';
import { BenchmarkError } from './guard';
import type { MetricId, RunFacts } from './metrics';
import { DEFINITIONS_DIGEST, type Report, type ReportRow } from './report';
import { scenarioById } from './scenarios';

const share = (v: number | null | undefined) =>
  v === null || v === undefined ? '–' : `${Math.round(v * 100)}%`;
const decimal = (v: number | null | undefined) =>
  v === null || v === undefined ? '–' : (Math.round(v * 10) / 10).toFixed(1);

function table(head: readonly string[], rows: readonly (readonly (string | number)[])[]): string {
  const line = (cells: readonly (string | number)[]) => `| ${cells.join(' | ')} |`;
  return [line(head), line(head.map((_, i) => (i === 0 ? '---' : '---:'))), ...rows.map(line)].join(
    '\n',
  );
}

const present = (values: readonly (number | null | undefined)[]) =>
  values.filter((v): v is number => v !== null && v !== undefined);

/** The middle value; the lower one of two. */
export function median(values: readonly number[]): number | null {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)] ?? null;
}

const average = (values: readonly number[]) =>
  values.length === 0 ? null : values.reduce((s, v) => s + v, 0) / values.length;

const who = (row: ReportRow) =>
  `${row.scenario}${row.child === 'sibling' ? ` (sibling, ${row.grade})` : ''}`;

const metricTable = (rows: readonly ReportRow[], columns: readonly [string, MetricId][]) => {
  const tenths = new Set<MetricId>([
    'itemTime',
    'reviewsDue',
    'sessionTime',
    'unitsPerRequest',
    'requestsPerSession',
  ]);
  return table(
    ['Scenario', 'Week', 'Menus', ...columns.map(([name]) => name)],
    rows.map((row) => [
      who(row),
      row.week,
      row.counts.menus,
      ...columns.map(([, id]) => (tenths.has(id) ? decimal : share)(row.metrics[id])),
    ]),
  );
};

export function summarize(report: Report): string {
  const { inputs, intervention, rows, runs } = report;
  // The columns are named after this checkout's definitions.
  if (inputs.definitions !== DEFINITIONS_DIGEST)
    throw new BenchmarkError(
      `the report counts with the definitions "${inputs.definitions}", and this checkout with "${DEFINITIONS_DIGEST}"`,
    );
  const isFixed = (scenario: string) => scenarioById(scenario).access !== 'evolving';
  const fixed = rows.filter((r) => isFixed(r.scenario));
  const evolving = rows.filter((r) => !isFixed(r.scenario));
  const families = inputs.scenarios
    .filter((s) => !isFixed(s))
    .map((s) => [s, runs.filter((r) => r.scenario === s)] as const);
  const n = inputs.seeds.length;

  const island = ([scenario, own]: readonly [string, RunFacts[]]) => {
    const of = (measure: string) => present(own.map((r) => RUN_MEASURES[measure]?.of(r)));
    const child = (role: 'primary' | 'sibling', measure: string) =>
      present(
        own.map((r) => {
          const c = r.children[role];
          return c ? CHILD_MEASURES[measure]?.of(c) : null;
        }),
      );
    const seen = (role: 'primary' | 'sibling') =>
      child(role, 'suitableSeen').length === 0
        ? '–'
        : `${child(role, 'suitableSeen').filter((v) => v === 1).length}/${n} (${median(child(role, 'suitableRequests')) ?? '–'})`;
    const stock = (week: number, material: 'stone' | 'light') =>
      decimal(average(present(own.map((r) => r.stock[week]?.materials[material] ?? 0))));
    return [
      scenario,
      `${of('firstWorkshopBuilt').filter((v) => v === 1).length}/${n} (${median(of('firstWorkshopRequests')) ?? '–'})`,
      seen('primary'),
      seen('sibling'),
      decimal(average(of('builds'))),
      decimal(average(of('waited'))),
      decimal(average(of('unfinished'))),
      decimal(average(of('relocked'))),
      `${of('stalled').filter((v) => v === 1).length}/${n}`,
      median(of('longestStall')) ?? '–',
      median(child('primary', 'longestNoMatchStreak')) ?? '–',
      ...(own[0]?.stock ?? []).map((_, w) => `${stock(w, 'stone')} / ${stock(w, 'light')}`),
    ];
  };
  const weeks = Math.max(0, ...runs.map((r) => r.stock.length));

  const parts = [
    `# Benchmark: ${intervention.id}`,
    `${intervention.summary} Scenario set ${inputs.scenarioSet}, policy ${inputs.policy}, content \`${inputs.content}\`, game data \`${inputs.gameData}\`, ${n} seeds (${inputs.seeds[0]} to ${inputs.seeds.at(-1)}), ${inputs.days} days. Intervention version ${intervention.version}. Definitions: docs/BENCHMARK.md.`,
  ];
  if (fixed.length > 0)
    parts.push(
      '## Menus on fixed islands',
      'Nothing is built. `menus-starter`: the workshops of the first day only. `menus-full`: every workshop stands.',
      metricTable(fixed, [
        ['All pier', 'menusAllPier'],
        ['Cards on the pier', 'cardsPier'],
        ['No stone', 'menusNoStone'],
        ['No light', 'menusNoLight'],
        ['Neither', 'menusNoStoneNoLight'],
      ]),
    );
  if (evolving.length > 0)
    parts.push(
      '## Menus and play on evolving islands',
      '`Match`, `picked` and `credit` are shares of the eligible menus, for the recipe closest to done. `Any recipe` is a proxy. The workshop columns are the same for the next new workshop.',
      metricTable(evolving, [
        ['All pier', 'menusAllPier'],
        ['Played on the pier', 'playedPier'],
        ['No stone', 'menusNoStone'],
        ['No light', 'menusNoLight'],
        ['Neither', 'menusNoStoneNoLight'],
        ['Eligible', 'eligible'],
        ['Match', 'offeredMatch'],
        ['Any recipe (proxy)', 'offeredAnyRecipe'],
        ['Picked', 'pickedMatch'],
        ['Credit', 'creditMatch'],
        ['Saving for a workshop', 'workshopEligible'],
        ['Card for it', 'workshopOffered'],
        ['Credit for it', 'workshopCredit'],
      ]),
      '## Islands',
      'Workshop columns: runs in which it happened, and the median family requests before it. Builds, unfinished and locked again: the mean over the runs. Waited: the mean over the runs that paid for a build. The menus in a row are the primary child’s. Stock: mean stone / light at the end of the week.',
      table(
        [
          'Scenario',
          'New workshop built',
          'First card in one',
          'Sibling’s first',
          'Builds',
          'Requests waited',
          'Unfinished',
          'Locked again',
          'Stalled runs',
          'Longest stall',
          'Menus in a row without a match',
          ...Array.from({ length: weeks }, (_, w) => `Stock week ${w + 1}`),
        ],
        families.map(island),
      ),
    );
  parts.push(
    '## Learning and time',
    'Item and session times are modelled, not measured on children.',
    metricTable(rows, [
      ['First try', 'firstTry'],
      ['Same template', 'sameTemplate'],
      ['Same item', 'sameItem'],
      ['Reviews due a session', 'reviewsDue'],
      ['Reviews done', 'reviewCoverage'],
      ['Requests a session', 'requestsPerSession'],
      ['Materials a request', 'unitsPerRequest'],
      ['Seconds an item', 'itemTime'],
      ['Minutes a session', 'sessionTime'],
    ]),
  );
  return `${parts.join('\n\n')}\n`;
}

const shown = (m: Paired, value: number, signed = false) => {
  const plus = signed && value > 0 ? '+' : '';
  // A difference of two shares is in points: 20% to 30% is +10.0 pts.
  return m.unit === 'share'
    ? `${plus}${(value * 100).toFixed(1)}${signed ? ' pts' : '%'}`
    : `${plus}${(Math.round(value * 100) / 100).toFixed(2)}`;
};

/** Differences this many standard errors from 0 are listed first. */
const CLEAR = 2;
/** With fewer seeds, two standard errors happen by chance far too often to mean anything. */
const ENOUGH_SEEDS = 10;

const isClear = (m: Paired) =>
  m.error !== null && m.diff !== 0 && Math.abs(m.diff) >= CLEAR * m.error;

export function summarizeComparison(c: Comparison): string {
  const line = (m: Paired) => [
    `${m.scenario} ${m.who}${m.week === null ? '' : `, week ${m.week}`}`,
    m.label,
    m.pairs === 0 ? '–' : shown(m, m.meanA),
    m.pairs === 0 ? '–' : shown(m, m.meanB),
    m.pairs === 0 ? '–' : shown(m, m.diff, true),
    m.error === null ? '–' : shown(m, m.error).replace('%', ' pts'),
    `${m.up} / ${m.down} / ${m.same}`,
    m.pairs + (m.onlyA + m.onlyB > 0 ? ` (only A ${m.onlyA}, only B ${m.onlyB})` : ''),
  ];
  const head = [
    'Where',
    'Measure',
    'A',
    'B',
    'B − A',
    'Standard error',
    'Up / down / same',
    'Seeds',
  ];
  const changed = c.measures.filter((m) => m.diff !== 0 || m.onlyA + m.onlyB > 0);
  const clear = changed.filter(isClear);
  const rest = changed.filter((m) => !isClear(m));
  const name = (i: Comparison['a']) =>
    `${i.id} (version ${i.version}, content played \`${i.playedContent}\`)`;
  return `${[
    '# Benchmark comparison',
    `A: ${name(c.a)}. B: ${name(c.b)}. Paired by scenario and seed: scenario set ${c.inputs.scenarioSet}, policy ${c.inputs.policy}, content \`${c.inputs.content}\`, ${c.inputs.seeds.length} seeds, ${c.inputs.days} days.`,
    ...(c.otherGameData === null
      ? []
      : [
          `**The game data differs:** A has \`${c.inputs.gameData}\`, B has \`${c.otherGameData}\`. The differences below include every recipe, unlock and resident that is not the same.`,
        ]),
    `${c.measures.length} measures: ${clear.length} differ by ${CLEAR} standard errors or more, ${rest.length} differ by less, ${c.measures.length - changed.length} are the same. ${c.inputs.seeds.length < ENOUGH_SEEDS ? `**${c.inputs.seeds.length} seeds are too few to judge by: use the full set.** ` : ''}With this many measures, about one in twenty of the unchanged ones looks clear by chance: read the ones you set out to change, and look for others that moved the wrong way.`,
    ...(clear.length > 0 ? ['## Clear differences', table(head, clear.map(line))] : []),
    ...(rest.length > 0 ? ['## Smaller differences', table(head, rest.map(line))] : []),
  ].join('\n\n')}\n`;
}

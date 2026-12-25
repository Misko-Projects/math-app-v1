// pnpm benchmark (docs/BENCHMARK.md): plays the scenario set on this checkout and compares reports.
// Reports go to benchmark-reports/ (git-ignored) and stay on this machine.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { compareReports } from './compare';
import { loadBenchmarkContent } from './content';
import { BenchmarkError } from './guard';
import { loadIntervention, NO_INTERVENTION } from './intervention';
import { parseReport, reportText, runBenchmark, stableJson } from './report';
import { RUN_SETS, SCENARIOS } from './scenarios';
import { summarize, summarizeComparison } from './summary';

const USAGE = `pnpm benchmark [run] [--set full|fast] [--intervention <id>] [--scenario <text>]... [--seeds <a-b>] [--out <name>]
pnpm benchmark compare <a.json> <b.json> [--allow-game-data] [--out <name>]
pnpm benchmark summary <report.json>

run       plays the set (full: every scenario) and writes <name>.json and <name>.md
          --intervention  a change in apps/web/benchmark/interventions/ (default: none)
          --scenario      only scenarios whose id holds this text (may repeat)
          --seeds         for example 1-40 (default: the set's)
compare   B against A, seed by seed; refuses reports with other inputs
          --allow-game-data  the recipes, unlocks or residents may differ: they are the change
summary   prints a report's tables again`;

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = join(ROOT, 'benchmark-reports');
/** Paths are named from where the command was typed. */
const from = process.env.INIT_CWD ?? process.cwd();

function save(name: string, json: string, markdown: string): void {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name))
    throw new BenchmarkError(`--out is a file name without a path, not "${name}"`);
  mkdirSync(OUT, { recursive: true });
  for (const [ext, text] of [
    ['json', json],
    ['md', markdown],
  ] as const) {
    const path = join(OUT, `${name}.${ext}`);
    writeFileSync(path, text);
    console.log(path);
  }
}

const read = (path: string) => parseReport(readFileSync(resolve(from, path), 'utf8'), path);

function seedsOf(text: string): number[] {
  const [, a, b] = /^(\d{1,4})(?:-(\d{1,4}))?$/.exec(text) ?? [];
  const first = Number(a);
  const last = Number(b ?? a);
  if (!(first >= 1 && last >= first)) throw new BenchmarkError(`--seeds is like 1-40, not ${text}`);
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

async function main(args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      set: { type: 'string', default: 'full' },
      intervention: { type: 'string', default: NO_INTERVENTION.id },
      scenario: { type: 'string', multiple: true, default: [] },
      seeds: { type: 'string' },
      out: { type: 'string' },
      'allow-game-data': { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  const [command = 'run', first, second, ...more] = positionals;
  if (values.help) {
    console.log(USAGE);
    return;
  }
  if (command === 'compare' && first && second && more.length === 0) {
    const comparison = compareReports(read(first), read(second), {
      allowGameData: values['allow-game-data'],
    });
    const text = summarizeComparison(comparison);
    if (values.out === undefined) console.log(text);
    else save(values.out, `${stableJson(comparison, 1)}\n`, text);
    return;
  }
  if (command === 'summary' && first && !second) {
    console.log(summarize(read(first)));
    return;
  }
  if (command !== 'run' || first) throw new BenchmarkError(USAGE);
  if (values.set !== 'full' && values.set !== 'fast')
    throw new BenchmarkError(`--set is full or fast, not ${values.set}`);
  const set = RUN_SETS[values.set];
  const wanted = values.scenario;
  // A named scenario is looked for in the whole set, so `--set fast` cannot hide it.
  const scenarios =
    wanted.length === 0
      ? set.scenarios
      : SCENARIOS.map((s) => s.id).filter((id) => wanted.some((w) => id.includes(w)));
  const intervention = await loadIntervention(values.intervention);
  const content = loadBenchmarkContent();
  const began = performance.now();
  const report = await runBenchmark({
    content,
    scenarios,
    seeds: values.seeds === undefined ? set.seeds : seedsOf(values.seeds),
    days: set.days,
    intervention,
    onRun: (facts, done, total) => {
      if (done % 20 === 0 || done === total)
        console.error(`${done}/${total} runs (${facts.scenario}, seed ${facts.seed})`);
    },
  });
  save(values.out ?? `${set.id}-${intervention.id}`, reportText(report), summarize(report));
  console.error(`${Math.round((performance.now() - began) / 1000)} s`);
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof BenchmarkError ? error.message : error);
  process.exitCode = 1;
});

#!/usr/bin/env node
// CI `stories (ui 2/2)`: proves that the `stories` entries of .github/workflows/ci.yml together run
// every test of the two browser projects, each test once. The ui-stories project is sharded by
// file (`--shard=1/2`, `--shard=2/2`); the web-fit file is split by test name (`-t "$FIT_SPLIT"`,
// the kindergarten sweep `-t "$FIT_K"`, the island's request cards `-t "$FIT_HUB"`, the portrait
// sweep `-t "$FIT_PORTRAIT"`, and the negative lookahead of all four). For each project this lists the whole project
// and each part with `vitest list`, and fails unless the parts are disjoint and their union is
// exactly the whole (same count, same names). Needs Chromium (the browser projects collect their
// tests in it), so it runs in a stories job, not in `verify`.
import { execFileSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

/**
 * Compares the tests of a whole project with those of its parts.
 * @param {string[]} whole test ids of the whole project
 * @param {Record<string, string[]>} parts test ids of each part, by part name
 * @returns {string[]} problems; empty when the parts are exactly the whole, each test once
 */
export function compareSplit(whole, parts) {
  const problems = [];
  const all = new Set(whole);
  if (all.size !== whole.length) problems.push('the whole list names a test twice');
  if (whole.length === 0) problems.push('the whole list is empty');
  const seen = new Map();
  for (const [name, ids] of Object.entries(parts)) {
    if (ids.length === 0) problems.push(`${name} runs no test`);
    for (const id of ids) {
      if (!all.has(id)) problems.push(`${name} runs a test the whole does not: ${id}`);
      if (seen.has(id)) problems.push(`${seen.get(id)} and ${name} both run: ${id}`);
      else seen.set(id, name);
    }
  }
  for (const id of whole) if (!seen.has(id)) problems.push(`no part runs: ${id}`);
  return problems;
}

/** The split pattern's complement, exactly as `stories (fit B)` passes it. */
export const complement = (pattern) => `^(?!.*(${pattern}))`;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * The groups of files `vitest list` can always import together: every file that mocks a module is
 * a group of its own, and the others are one.
 * @param {string[]} files
 * @param {(file: string) => string} source the text of a file
 */
export function listGroups(files, source) {
  const mocks = files.filter((f) => /\bvi\s*\.\s*(?:mock|doMock)\b/.test(source(f)));
  return [files.filter((f) => !mocks.includes(f)), ...mocks.map((f) => [f])].filter(
    (group) => group.length > 0,
  );
}

// The two texts below are known word for word, on purpose: when a package changes one of them, the
// check fails as it would without the fallback, and never passes something over.
/** What Vitest prints for a file that met a module another file left mocked (vitest#10886). */
const LEAKED =
  /^Error: Failed to import test file \S+\nCaused by: Error: Mock \S+ wasn't registered\. This is probably a Vitest error\. Please, open a new issue with reproduction\.\n ❯ \S+:\d+:\d+$/gm;
/** The notice of @cloudflare/vitest-pool-workers, which each start prints first, word for word. */
const NOTICE =
  /^=+\nWARNING: @cloudflare\/vitest-pool-workers has been renamed to @cloudflare\/vitest-plugin\.\nThis package will not receive future updates\.\nRun `npx @cloudflare\/codemods vitest:pool-workers-to-vitest-plugin` to migrate\.\n=+$/gm;

/**
 * Whether a failed `vitest list` met the leaked mock and nothing else: it ended by itself, and no
 * line of what it printed is about anything else.
 * @param {{ status?: number | null, stderr?: string }} failure
 */
export function onlyLeakedMocks({ status, stderr = '' }) {
  const said = stripVTControlCharacters(stderr).replace(NOTICE, '');
  return status === 1 && said.trim() !== '' && said.replace(LEAKED, '').trim() === '';
}

/** Runs `vitest list`; what it prints on stderr is shown, and is on the error when it fails. */
function runVitest(args) {
  const dir = mkdtempSync(join(tmpdir(), 'split-'));
  const [out, log] = [join(dir, 'list.json'), join(dir, 'stderr.log')];
  const stderr = openSync(log, 'w');
  const said = () => readFileSync(log, 'utf8');
  try {
    execFileSync('pnpm', ['exec', 'vitest', 'list', ...args, `--json=${out}`], {
      cwd: root,
      stdio: ['ignore', 'ignore', stderr],
    });
    return JSON.parse(readFileSync(out, 'utf8'));
  } catch (e) {
    throw Object.assign(e, { stderr: said() });
  } finally {
    closeSync(stderr);
    process.stderr.write(said());
  }
}

export function list(args, vitest = runVitest, source = (file) => readFileSync(file, 'utf8')) {
  const ids = (tests) => tests.map((t) => `${t.file} > ${t.name}`);
  try {
    return ids(vitest(args));
  } catch (e) {
    // While it lists, Vitest leaves a module that one file mocks mocked for the files the same page
    // imports next, and those fail (vitest#10886; a run takes the mocks away between files).
    if (!onlyLeakedMocks(e)) throw e;
  }
  // The same list, in groups where that cannot happen. Not always: each group starts Vitest again,
  // and the job is near its time limit. Vitest itself says which files a shard holds.
  console.log('a mocked module leaked while listing (vitest#10886): listing in groups instead');
  const files = vitest([...args, '--filesOnly']).map((t) => t.file);
  const named = args.filter((arg) => !arg.startsWith('--shard='));
  return ids(listGroups(files, source).flatMap((group) => vitest([...named, ...group])));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const split = process.env.FIT_SPLIT;
  const fitK = process.env.FIT_K;
  const fitHub = process.env.FIT_HUB;
  const fitPortrait = process.env.FIT_PORTRAIT;
  if (!split || !fitK || !fitHub || !fitPortrait) {
    throw new Error(
      'FIT_SPLIT, FIT_K, FIT_HUB or FIT_PORTRAIT is not set (they come from ci.yml env)',
    );
  }
  const checks = [
    {
      project: 'ui-stories',
      whole: ['--project', 'ui-stories'],
      parts: {
        'ui 1/2': ['--project', 'ui-stories', '--shard=1/2'],
        'ui 2/2': ['--project', 'ui-stories', '--shard=2/2'],
      },
    },
    {
      project: 'web-fit',
      whole: ['--project', 'web-fit'],
      parts: {
        'fit A': ['--project', 'web-fit', '-t', split],
        'fit B': [
          '--project',
          'web-fit',
          '-t',
          complement(`${split}|${fitK}|${fitHub}|${fitPortrait}`),
        ],
        'fit K': ['--project', 'web-fit', '-t', fitK],
        'fit H': ['--project', 'web-fit', '-t', fitHub],
        // The portrait entries run the same tests, each on its own seeds.
        portrait: ['--project', 'web-fit', '-t', fitPortrait],
      },
    },
  ];
  let failed = false;
  for (const c of checks) {
    const whole = list(c.whole);
    const parts = Object.fromEntries(Object.entries(c.parts).map(([k, a]) => [k, list(a)]));
    const counts = Object.entries(parts).map(([k, ids]) => `${k} ${ids.length}`);
    console.log(`${c.project}: whole ${whole.length} = ${counts.join(' + ')}`);
    const problems = compareSplit(whole, parts);
    for (const p of problems.slice(0, 20)) console.error(`  ${p}`);
    if (problems.length > 0) failed = true;
  }
  if (failed) process.exit(1);
}

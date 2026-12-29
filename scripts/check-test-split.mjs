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
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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

function list(args) {
  const out = join(mkdtempSync(join(tmpdir(), 'split-')), 'list.json');
  execFileSync('pnpm', ['exec', 'vitest', 'list', ...args, `--json=${out}`], {
    cwd: root,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  return JSON.parse(readFileSync(out, 'utf8')).map((t) => `${t.file} > ${t.name}`);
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

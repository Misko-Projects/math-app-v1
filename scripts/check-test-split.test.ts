import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { compareSplit, complement, list, listGroups } from './check-test-split.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ci = readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8');

describe('the stories split check (scripts/check-test-split.mjs)', () => {
  it('passes when the parts are exactly the whole, each test once', () => {
    expect(compareSplit(['a', 'b', 'c'], { A: ['a'], B: ['c', 'b'] })).toEqual([]);
  });

  it('fails when a test falls between the parts, is run twice, or is unknown', () => {
    expect(compareSplit(['a', 'b', 'c'], { A: ['a'], B: ['b'] })).toEqual(['no part runs: c']);
    expect(compareSplit(['a', 'b'], { A: ['a', 'b'], B: ['b'] })).toEqual(['A and B both run: b']);
    expect(compareSplit(['a'], { A: ['a'], B: ['x'] })).toEqual([
      'B runs a test the whole does not: x',
    ]);
  });

  it('fails when a part runs nothing (a renamed describe) or the whole is empty', () => {
    expect(compareSplit(['a'], { A: [], B: ['a'] })).toEqual(['A runs no test']);
    expect(compareSplit([], {})).toEqual(['the whole list is empty']);
  });

  it('the complement selects exactly the names the pattern does not', () => {
    const pattern = 'pier at|Road Crew';
    const names = ['every template fits the pier at 960x600 > x', 'Road Crew fits > y', 'z > w'];
    const a = names.filter((n) => new RegExp(pattern).test(n));
    const b = names.filter((n) => new RegExp(complement(pattern)).test(n));
    expect(a).toEqual(names.slice(0, 2));
    expect(b).toEqual(['z > w']);
  });

  it('ci.yml passes the fit halves the same pattern and complement the check lists', () => {
    expect(ci).toContain(`--project web-fit -t "$FIT_SPLIT"`);
    expect(ci).toContain(
      `--project web-fit -t "${complement('$FIT_SPLIT|$FIT_K|$FIT_HUB|$FIT_PORTRAIT')}"`,
    );
    expect(ci).toContain(`--project web-fit -t "$FIT_PORTRAIT"`);
    expect(ci).toMatch(/^ {2}FIT_PORTRAIT: "[^"]+"$/m);
    expect(ci).toContain(`--project web-fit -t "$FIT_K"`);
    expect(ci).toMatch(/^ {2}FIT_K: "[^"]+"$/m);
    expect(ci).toContain(`--project web-fit -t "$FIT_HUB"`);
    expect(ci).toMatch(/^ {2}FIT_HUB: "[^"]+"$/m);
    expect(ci).toMatch(/^ {10}- part: fit H\n {12}fit: H$/m);
    expect(ci).toContain(`--project ui-stories --shard=${'$'}{{ matrix.ui }}/2`);
    expect(ci).toMatch(/run: node scripts\/check-test-split\.mjs/);
    expect(ci).toMatch(/^ {2}FIT_SPLIT: "[^"]+"$/m);
  });

  it('the portrait entries play seeds 1 to 9 between them, each seed once (#260)', () => {
    const seeds = [...ci.matchAll(/^ {12}portrait: "([\d,]+)"$/gm)].flatMap((m) =>
      (m[1] ?? '').split(',').map(Number),
    );
    expect(seeds.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // The step's own env: the shard's seeds, and the local filters (VITE_FIT_ONLY, VITE_FIT_CASES)
    // empty, so each shard plays every template on its seeds.
    expect(ci).toMatch(
      /VITE_FIT_SEEDS: \$\{\{ matrix\.portrait \}\}\n(?: +#.*\n)* +VITE_FIT_ONLY: ""\n +VITE_FIT_CASES: ""\n +run: pnpm exec vitest run --project web-fit -t "\$FIT_PORTRAIT"/,
    );
  });

  it('lists every file that mocks a module apart from the others, and every file once', () => {
    const files: Record<string, string> = {
      a: "import { vi } from 'vitest'; vi.mocked(plan);",
      b: "vi.mock('../planRequests', async () => ({}));",
      c: "it('x', () => {});",
      d: "vi.doMock<object>('../planRequests');",
    };
    const source = (f: string) => files[f] ?? '';
    expect(listGroups(Object.keys(files), source)).toEqual([['a', 'c'], ['b'], ['d']]);
    expect(listGroups(['b'], source)).toEqual([['b']]);
    expect(listGroups([], source)).toEqual([]);
  });

  describe('when `vitest list` fails', () => {
    // As CI prints it, colours and all.
    const E = '\u001b';
    const notice = `\n=====\nWARNING: @cloudflare/vitest-pool-workers has been renamed to @cloudflare/vitest-plugin.\nThis package will not receive future updates.\nRun \`npx @cloudflare/codemods vitest:pool-workers-to-vitest-plugin\` to migrate.\n=====\n\n`;
    const leaked = (file: string) =>
      `${E}[31m${E}[1mError${E}[22m: Failed to import test file /w/${file}${E}[39m\n${E}[31m${E}[1mCaused by: Error${E}[22m: Mock /src/plan.ts wasn't registered. This is probably a Vitest error. Please, open a new issue with reproduction.${E}[39m\n${E}[90m ${E}[2m❯${E}[22m ../../src/plan.ts:${E}[2m2:65${E}[22m${E}[39m\n\n`;
    const failure = (stderr: string, status: number | null = 1) =>
      Object.assign(new Error('Command failed'), { status, stderr });

    const args = ['--project', 'web-fit', '--shard=1/2'];
    const source = (f: string) => (f === 'b' ? "vi.mock('../plan');" : '');

    /** `list()` where the first listing ends with `error`: its result, and each call of Vitest. */
    function listAfter(error: Error) {
      const calls: string[][] = [];
      const run = () =>
        list(
          args,
          (more: string[]) => {
            calls.push(more);
            if (calls.length === 1) throw error;
            if (more.includes('--filesOnly')) return ['a', 'b', 'c'].map((file) => ({ file }));
            return more.slice(2).map((file) => ({ file, name: 't' }));
          },
          source,
        );
      return { calls, run };
    }

    it('lists in groups after leaked mocks alone', () => {
      const log = vi.spyOn(console, 'log').mockImplementation(() => {});
      const { calls, run } = listAfter(failure(notice + leaked('b') + leaked('c')));
      expect(run()).toEqual(['a > t', 'c > t', 'b > t']);
      expect(calls).toEqual([
        args,
        [...args, '--filesOnly'],
        ['--project', 'web-fit', 'a', 'c'],
        ['--project', 'web-fit', 'b'],
      ]);
      log.mockRestore();
    });

    it.each([
      [
        'another error after the leaked mock',
        failure(`${leaked('b')}Error: browser page crashed\n`),
      ],
      ['another error before it', failure(`Error: browser page crashed\n${leaked('b')}`)],
      [
        'the notice with one word changed',
        failure(notice.replace('renamed', 'moved') + leaked('b')),
      ],
      [
        'another error inside the notice of the package',
        failure(notice.replace('Run ', 'Error: browser page crashed\nRun ') + leaked('b')),
      ],
      [
        'more words on a line of the report',
        failure(leaked('b').replace('reproduction.', 'reproduction. Error: browser page crashed')),
      ],
      [
        'another file that fails for its own reason',
        failure(
          `${leaked('b')}Error: Failed to import test file /w/c\nCaused by: SyntaxError: no\n ❯ c:1:1\n`,
        ),
      ],
      ['a signal', failure(leaked('b'), null)],
      ['only another error', failure('Error: browser page crashed\n')],
      ['no word of why', failure(notice)],
    ])('fails with the first error and lists nothing more: %s', (_, error) => {
      const { calls, run } = listAfter(error);
      expect(run).toThrow(error);
      expect(calls).toHaveLength(1);
    });
  });
});

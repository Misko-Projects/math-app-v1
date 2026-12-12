// node --test e2e/soak/accept.test.mjs (pnpm soak:test): the acceptance (accept.mjs) on fixture run
// files, in a copy of the script beside its own out/ directory.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./accept.mjs', import.meta.url));
let dir;
let out;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'soak-accept-'));
  out = join(dir, 'out');
  mkdirSync(out);
  copyFileSync(SCRIPT, join(dir, 'accept.mjs'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** One run file: its session spends `mathMs` of `activeMs` on math. */
function run(pass, name, { kind = 'tour', mathMs = 80, activeMs = 100, errors = 0 } = {}) {
  const tour = kind === 'tour';
  const file = {
    pass,
    run: `${pass}-${name}`,
    kind,
    cpuThrottle: 4,
    startedAt: new Date(0).toISOString(),
    load: { before: [1] },
    console: Array.from({ length: errors }, () => ({ type: 'error', text: 'boom' })),
    pageErrors: [],
    heap: [],
    notes: tour
      ? [
          { what: 'meta', data: { accept: true } },
          { what: 'routed', data: { wanted: name, playedIn: name, matched: true } },
        ]
      : [],
    accept: { firstProblem: tour ? [{ at: 2, ms: 1200 }] : [], answerable: [3] },
    events: [
      { type: 'session.started', ts: 1, payload: { sessionId: 's' } },
      {
        type: 'session.ended',
        ts: 101,
        payload: { sessionId: 's', mathMs, activeMs, items: 8, reason: 'child-exit' },
      },
    ],
  };
  writeFileSync(join(out, `${pass}-${name}.json`), JSON.stringify(file));
}

const accept = (pass = 'accept') =>
  spawnSync(process.execPath, [join(dir, 'accept.mjs'), pass], { encoding: 'utf8' });

test('a returning session at 70% passes; below it misses', () => {
  run('accept', 'K-bakery', { mathMs: 70 });
  assert.equal(accept().status, 0);
  run('accept', 'K-market', { mathMs: 69 });
  const r = accept();
  assert.equal(r.status, 1);
  assert.match(r.stdout, /K-market .*MISS: density 69% < 70%/);
});

test('a first day under the bar is reported, not gated; with errors it misses', () => {
  run('accept', 'K-bakery');
  run('accept', 'first-run-K', { kind: 'first-run', mathMs: 61 });
  const r = accept();
  assert.equal(r.status, 0);
  assert.match(r.stdout, /first-run-K .* 61% .*\| reported \|/);
  assert.match(r.stdout, /RESULT: PASS/);
  run('accept', 'first-run-2', { kind: 'first-run', errors: 1 });
  assert.equal(accept().status, 1);
});

test('first runs alone gate nothing: a miss', () => {
  run('accept', 'first-run-K', { kind: 'first-run' });
  assert.equal(accept().status, 1);
});

test('a run file of the pass that cannot be read fails the pass, it is not dropped', () => {
  run('accept', 'K-bakery');
  writeFileSync(join(out, 'accept-accept-K-market.json'), '{"pass":"accept",');
  const r = accept();
  assert.equal(r.status, 1);
  assert.match(r.stdout, /accept-accept-K-market\.json/);
  assert.match(r.stdout, /RESULT: MISS/);
});

test("an unreadable file of another pass whose name starts with this one's is not this pass's", () => {
  run('accept', 'accept-K-bakery');
  writeFileSync(join(out, 'accept-before-accept-K-market.json'), '{"pass":"accept-before",');
  assert.equal(accept().status, 0);
  writeFileSync(join(out, 'accept-accept-K-market.json'), '{"pass":"accept",');
  assert.equal(accept().status, 1);
});

test('a pass named report-* reads its own run files', () => {
  run('report-baseline', 'K-bakery');
  run('accept', 'K-market', { mathMs: 10 });
  assert.equal(accept('report-baseline').status, 0);
});

test("another pass's files are not this pass's (accept-before is not accept)", () => {
  run('accept', 'K-bakery');
  run('accept-before', 'K-market', { mathMs: 10 });
  assert.equal(accept().status, 0);
});

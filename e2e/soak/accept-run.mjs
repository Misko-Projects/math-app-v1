// `pnpm soak:accept` (#34): the acceptance pass, then its report. It passes only when this
// invocation's runs all completed and every row passes: the pass's run files from an earlier
// invocation are removed first, so they can never stand in for runs that did not happen now, and
// a Playwright failure (a run stuck, a server that did not start) fails it even when the report
// built from the rest would pass.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PASS = 'accept';
const OUT = fileURLToPath(new URL('./out/', import.meta.url));
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

let stale = [];
try {
  // Only this pass's own run files (the pass each records): another pass named `accept-…`
  // keeps its files.
  stale = readdirSync(OUT).filter((f) => {
    if (!f.startsWith(`${PASS}-`) || !f.endsWith('.json')) return false;
    try {
      return JSON.parse(readFileSync(`${OUT}${f}`, 'utf8')).pass === PASS;
    } catch {
      return false;
    }
  });
} catch {
  // No `out` yet: nothing earlier to remove.
}
for (const f of stale) rmSync(`${OUT}${f}`);

const play = spawnSync('pnpm', ['soak', '--grep', 'accept tour|first-run'], {
  cwd: ROOT,
  stdio: 'inherit',
  env: { ...process.env, SOAK_PASS: PASS },
});
const report = spawnSync(
  process.execPath,
  [fileURLToPath(new URL('./accept.mjs', import.meta.url)), PASS],
  {
    cwd: ROOT,
    stdio: 'inherit',
  },
);
if (play.status !== 0) {
  console.error(
    `soak:accept: the runs did not all complete (playwright exit ${play.status ?? play.signal}): MISS`,
  );
}
process.exit(play.status === 0 && report.status === 0 ? 0 : 1);

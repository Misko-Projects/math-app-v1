// The acceptance of the game-feel pass (#34), from the app's own telemetry in a pass's run files
// (`e2e/soak/out/<pass>-*.json`, written by `soak.spec.ts`):
//
// - math density: `session.ended.mathMs / activeMs` of the run's session (04 §7, §7a: item spans
//   over active time), at least 70% (01, 05 §8), for every accept tour (a returning session);
// - first problem: the app's own measure, tap on a request -> its first widget mounted
//   (`island/firstProblem.ts`, a `first-problem` performance measure; 05 §2), at most 10 s, for
//   every accept tour;
// - first runs (a child's first day) are played and reported with where their time went, not
//   gated: a first day is the onboarding session (05 §10), it ends at the first build (04 §7a). A
//   first run with errors still misses;
// - reported beside them, not gated: tap -> first item answerable, and session.started -> first
//   item answerable (01 / 09 journey 4 read "first math interaction"), each flagged over 10 s;
// - errors: console errors, page errors (uncaught exceptions; Playwright reports unhandled
//   rejections there too) and the probe's own unhandled-rejection and error events, per run, and
//   every console warning class once. A soak run (`soak <grade>`) passes with zero errors.
//
// Usage: node e2e/soak/accept.mjs [pass]   (default `accept`; exit 1 when anything misses)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('./out/', import.meta.url));
const pass = process.argv[2] ?? 'accept';
const DENSITY = 0.7;
const FIRST_PROBLEM_MS = 10_000;

// This pass's run files: the pass each records, never a name prefix (`accept-before` is another;
// a report file records none). A file that cannot be read is a miss: it may be a run of this pass
// cut off while written, and it must never drop out of a passing table. Its pass is read from its
// name, as soak.spec names a run (`<pass>-<kind>-…`): `accept-before-accept-K-market` is not `accept`'s.
const KINDS = ['tour', 'accept', 'plain', 'first-run', 'soak'];
const ownName = (f) => KINDS.some((k) => f.startsWith(`${pass}-${k}-`));
const unreadable = [];
const runs = readdirSync(OUT)
  .filter((f) => f.startsWith(`${pass}-`) && f.endsWith('.json'))
  .sort()
  .map((f) => {
    try {
      return JSON.parse(readFileSync(`${OUT}${f}`, 'utf8'));
    } catch {
      if (ownName(f)) unreadable.push(f);
      else console.error(`unreadable run file ${f}: not this pass's by its name, skipped`);
      return null;
    }
  })
  .filter((r) => r !== null && r.pass === pass);
for (const f of unreadable) console.error(`unreadable run file ${f}: MISS`);
if (runs.length === 0) {
  console.error(`no run files for pass "${pass}" in ${OUT}`);
  process.exit(1);
}

/** A measured number: finite, else the run has no measure (a miss, never a pass). */
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const s1 = (ms) => (ms === null || ms === undefined ? 'n/a' : `${(ms / 1000).toFixed(1)} s`);
const pct = (x) => (x === null ? 'n/a' : `${Math.round(x * 100)}%`);
const isAcceptTour = (r) =>
  r.kind === 'tour' && r.notes.some((n) => n.what === 'meta' && n.data?.accept === true);

/** The run's own session: the first one started after the run began, and its end. */
function session(run) {
  const began = Date.parse(run.startedAt) - 60_000;
  const started = run.events.find((e) => e.type === 'session.started' && e.ts >= began);
  if (!started) return { started: null, ended: null };
  const ended = run.events.find(
    (e) => e.type === 'session.ended' && e.payload.sessionId === started.payload.sessionId,
  );
  return { started, ended: ended ?? null };
}

/** Console errors, page errors and the probe's rejection/error events. */
function errorsOf(run) {
  return [
    ...run.console.filter((c) => c.type === 'error').map((c) => `console: ${c.text}`),
    ...run.pageErrors.map((e) => `page: ${e.text}`),
    ...(run.accept?.rejections ?? []).map((r) => `${r.kind}: ${r.text}`),
  ];
}

const warningClass = (text) =>
  text
    .replace(/https?:\/\/\S+/g, '<url>')
    .replace(/\d+/g, '#')
    .slice(0, 100);

const rows = [];
const soaks = [];
const warnings = new Map();
let failed = unreadable.length > 0;

for (const run of runs) {
  for (const c of run.console.filter((x) => x.type === 'warning')) {
    const k = warningClass(c.text);
    warnings.set(k, (warnings.get(k) ?? 0) + 1);
  }
  const errors = errorsOf(run);
  if (run.kind === 'soak') {
    const ends = run.events.filter((e) => e.type === 'session.ended');
    const heap = run.heap.map((h) => h.cdp).filter((x) => x !== null);
    soaks.push({
      run: run.run,
      cpu: run.cpuThrottle,
      load: run.load.before[0]?.toFixed(2),
      minutes: run.notes.find((n) => n.what === 'soak')?.data?.minutes ?? null,
      sessions: run.notes.find((n) => n.what === 'soak')?.data?.sessions ?? null,
      sessionsEnded: ends.length,
      heapMB: heap.length
        ? `${(heap[0] / 1e6).toFixed(1)} → ${(heap.at(-1) / 1e6).toFixed(1)}`
        : 'n/a',
      errors,
    });
    if (errors.length > 0 || !run.notes.some((n) => n.what === 'soak')) failed = true;
    continue;
  }
  const first = run.kind === 'first-run';
  if (!first && !isAcceptTour(run)) continue;
  const { started, ended } = session(run);
  const mathMs = num(ended?.payload.mathMs);
  const activeMs = num(ended?.payload.activeMs);
  const density = mathMs !== null && activeMs !== null && activeMs > 0 ? mathMs / activeMs : null;
  const fp = started ? run.accept.firstProblem.find((m) => m.at >= started.ts) : undefined;
  const after = (t) => (t === undefined ? undefined : run.accept.answerable.find((a) => a >= t));
  const fpAnswerable = fp ? after(fp.at) : undefined;
  const tapAnswerable = fp && fpAnswerable !== undefined ? fpAnswerable - fp.at : null;
  const startAnswerable = started ? (after(started.ts) ?? null) : null;
  const routed = run.notes.find((n) => n.what === 'routed')?.data;
  const advanced = run.notes.find((n) => n.what === 'meta')?.data?.advanced;
  const row = {
    run: run.run.slice(pass.length + 1),
    played: routed ? routed.playedIn : first ? 'placement + first day' : '?',
    child: advanced === true ? 'advanced' : advanced === false ? 'not advanced' : '?',
    density,
    items: ended?.payload.items ?? null,
    activeMs,
    mathMs,
    end: ended?.payload.reason ?? 'no session.ended',
    tapMount: num(fp?.ms),
    tapAnswerable,
    sessionAnswerable: started && startAnswerable !== null ? startAnswerable - started.ts : null,
    errors: errors.length,
    cpu: run.cpuThrottle,
    load: run.load.before[0]?.toFixed(2),
    misses: [],
  };
  if (first) {
    // Where a first session's time goes: onboarding (start -> first placement box), placement
    // (-> its last box answered; `placement.completed` may be the grade prior written on entry),
    // the first day's rest, build and sunset (-> session.ended).
    const done = run.events.findLast(
      (e) => e.type === 'placement.probe' && started && e.ts >= started.ts,
    );
    const boxAt = startAnswerable;
    row.split =
      started && ended
        ? {
            onboarding: boxAt !== null ? boxAt - started.ts : null,
            placement: boxAt !== null && done ? done.ts - boxAt : null,
            play: done ? ended.ts - done.ts : null,
          }
        : null;
  }
  if (first) {
    if (errors.length > 0) row.misses.push(`${errors.length} errors`);
  } else {
    if (density === null || density < DENSITY) row.misses.push(`density ${pct(density)} < 70%`);
    if (routed?.matched !== true) row.misses.push('no request card for its workshop');
    if (row.tapMount === null || row.tapMount > FIRST_PROBLEM_MS)
      row.misses.push(`first problem ${s1(row.tapMount)} > 10 s`);
  }
  row.first = first;
  if (row.misses.length > 0) failed = true;
  rows.push(row);
}

// Nothing gated is no pass: a pass of first runs alone measures no returning session.
const gated = rows.filter((r) => !r.first).length + soaks.length;
if (gated === 0) failed = true;

const out = [];
out.push(`# Acceptance, pass "${pass}" (#34)`, '');
out.push(
  'Gated, on every returning session (the accept tours): math density ≥ 70%',
  "(session.ended.mathMs / activeMs) and tap → first widget ≤ 10 s (the app's first-problem",
  'measure). Reported, not gated: tap → first answerable, session start → first answerable (⚠ over',
  '10 s).',
  '',
  "Child: the child seeded. Advanced is the grade's advanced child; not advanced is one seeded as the",
  "workshop's own spec seeds it (Lantern Grove, Ten-Boat Dock): for an advanced kindergartner the",
  'planner routes every card elsewhere, so those two are not the advanced child playing.',
  '',
);
const header = [
  '| run | child | played in | density | math / active | items | first problem (tap → widget) | tap → answerable | session → answerable | end | errors | CPU | load | result |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
];
const flag = (ms) => (ms !== null && ms > FIRST_PROBLEM_MS ? `${s1(ms)} ⚠` : s1(ms));
const line = (r, ok) =>
  `| ${r.run} | ${r.child} | ${r.played} | ${pct(r.density)} | ${s1(r.mathMs)} / ${s1(r.activeMs)} | ${r.items ?? 'n/a'} | ${s1(r.tapMount)} | ${flag(r.tapAnswerable)} | ${flag(r.sessionAnswerable)} | ${r.end} | ${r.errors} | ${r.cpu}× | ${r.load} | ${r.misses.length ? `MISS: ${r.misses.join('; ')}` : ok} |`;
out.push(...header);
for (const r of rows.filter((x) => !x.first)) out.push(line(r, 'pass'));
const firsts = rows.filter((r) => r.first);
if (firsts.length > 0) {
  out.push(
    '',
    '## First runs (reported, not gated)',
    '',
    'A first day is the onboarding session: it ends at the first build; reported, not held to the 70%',
    'bar. A first run with errors still misses.',
    '',
    ...header,
  );
  for (const r of firsts) out.push(line(r, 'reported'));
  out.push(
    '',
    'Where each first session went: onboarding (start → first box), placement, play.',
    '',
  );
  for (const r of firsts.filter((x) => x.split))
    out.push(
      `- ${r.run}: onboarding ${s1(r.split.onboarding)}, placement ${s1(r.split.placement)}, play ${s1(r.split.play)}`,
    );
}
if (soaks.length > 0) {
  out.push(
    '',
    '## Soak runs (errors: console errors, page errors, unhandled rejections, error events)',
    '',
  );
  out.push(
    '| run | CPU | load | minutes | sessions (ended) | heap MB | errors |',
    '|---|---|---|---|---|---|---|',
  );
  for (const s of soaks)
    out.push(
      `| ${s.run} | ${s.cpu}× | ${s.load} | ${s.minutes} | ${s.sessions} (${s.sessionsEnded}) | ${s.heapMB} | ${s.errors.length} |`,
    );
  for (const s of soaks) for (const e of s.errors) out.push(`- ${s.run}: ${e}`);
}
out.push('', '## Console warning classes (each once, with its count)', '');
if (warnings.size === 0) out.push('- none');
for (const [k, n] of warnings) out.push(`- ${n}× ${k}`);
if (gated === 0)
  out.push('', 'No returning session or soak run in this pass: nothing gated (a miss).');
if (unreadable.length > 0) {
  out.push('', '## Unreadable run files (each a miss)', '');
  for (const f of unreadable) out.push(`- ${f}`);
}
out.push('', failed ? 'RESULT: MISS' : 'RESULT: PASS');

const text = out.join('\n');
writeFileSync(`${OUT}report-accept-${pass}.md`, `${text}\n`);
writeFileSync(
  `${OUT}report-accept-${pass}.json`,
  JSON.stringify({ rows, soaks, warnings: [...warnings] }, null, 1),
);
console.log(text);
process.exit(failed ? 1 : 0);

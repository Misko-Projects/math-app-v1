// The item loop (#34 slice 2), from the run files of one or more passes: math density under the
// old reading (answer phase only) and the new one (the item span, 04 §7a), the app's own number,
// prompt → answerable, time locked after a wrong try, the guide on wrong tries, and the praise
// lines by format. Reads `out/<pass>-*.json`; prints a markdown table.
//
//   node e2e/soak/itemloop.mjs before after
//
// The screen states come from the probe's marks (`pier:<phase>:<cue>[:hint][:f=<format>:w]`); a
// run recorded before the format was in the marks reports no praise-by-format.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('./out/', import.meta.url));
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const manifest = JSON.parse(readFileSync(`${ROOT}apps/web/public/audio/manifest.json`, 'utf8'));
const keyOf = new Map(
  Object.entries(manifest.clips).map(([k, v]) => [v.file, k.replace(/#\d+$/, '')]),
);
/** The engine's counting formats (`packages/engine/src/items/praise.ts`). */
const COUNTING = new Set(['tap-count', 'make-set', 'tenframe-fill', 'coin-count']);
/** The feedback screen counts this long at most under the new reading (`itemSpan.ts`). */
const GRACE = 1500;
const ITEM_PHASES = new Set(['prompt', 'answer', 'checking', 'hint', 'lesson', 'turn', 'feedback']);

const median = (xs) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const sec = (ms) => (ms === null ? '–' : `${(ms / 1000).toFixed(1)} s`);
const pct = (a, b) => (b > 0 ? `${Math.round((100 * a) / b)}%` : '–');

const parse = (s) => {
  if (!s.startsWith('pier:')) return null;
  const [, phase, cue] = s.split(':');
  const f = /:f=([a-z0-9-]+)/.exec(s)?.[1] ?? null;
  return { phase, cue, format: f, widget: s.endsWith(':w') };
};

function measure(r) {
  const marks = r.probe.marks;
  const lastSound = Math.max(0, ...r.probe.sounds.map((x) => x.end ?? x.t));
  const end = Math.max(marks.at(-1)?.t ?? 0, lastSound);
  const spans = marks.map((m, i) => ({
    s: m.s,
    p: parse(m.s),
    from: m.t,
    to: marks[i + 1]?.t ?? end,
  }));

  let oldMs = 0;
  let newMs = 0;
  for (const sp of spans) {
    if (!sp.p || !sp.p.widget || !ITEM_PHASES.has(sp.p.phase)) continue;
    const d = sp.to - sp.from;
    if (sp.p.phase === 'answer' || sp.p.phase === 'turn') oldMs += d;
    newMs += sp.p.phase === 'feedback' ? Math.min(d, GRACE + 2500) : d;
  }

  // Prompt → answerable: an item starts when the screen enters it (after feedback, or from outside
  // the workshop); it is answerable at the first `answer` mark from then.
  const ready = [];
  const locked = [];
  let start = null;
  let wrongAt = null;
  let prev = null;
  for (const sp of spans) {
    const p = sp.p;
    const fresh =
      p?.widget &&
      (p.phase === 'prompt' || p.phase === 'answer') &&
      p.cue === 'none' &&
      (!prev || prev.phase === 'feedback' || prev.phase === 'loading' || !prev.widget);
    if (fresh) start = sp.from;
    if (p?.phase === 'answer' && start !== null) {
      ready.push(sp.from - start);
      start = null;
    }
    // Locked after a wrong try: from the look-again cue showing to the widget taking input again.
    const cueNew = p?.cue === 'again' && prev?.cue !== 'again';
    if (cueNew && p.phase === 'answer') locked.push(0);
    else if (cueNew) wrongAt = sp.from;
    if (p?.phase === 'answer' && wrongAt !== null) {
      locked.push(sp.from - wrongAt);
      wrongAt = null;
    }
    prev = p ?? { phase: 'out', cue: 'none', widget: false };
  }

  // Praise lines by the format on screen when they started.
  const praise = { counting: 0, other: 0, countedAfterOther: 0, keptOnFirst: 0, byKey: {} };
  let formatsKnown = false;
  for (const snd of r.probe.sounds) {
    const key = snd.file ? keyOf.get(snd.file) : null;
    if (!key?.startsWith('fb.correct.')) continue;
    const at = [...spans].reverse().find((sp) => sp.from <= snd.t && sp.p?.format);
    const fmt = at?.p?.format ?? null;
    if (fmt) formatsKnown = true;
    praise.byKey[key] = (praise.byKey[key] ?? 0) + 1;
    if (fmt && COUNTING.has(fmt)) praise.counting += 1;
    else if (fmt) {
      praise.other += 1;
      if (key === 'fb.correct.2') praise.countedAfterOther += 1;
    }
  }

  // The guide's reactions, from the script's item logs.
  let wrongSeen = 0;
  let wrongReacted = 0;
  let firstTries = 0;
  let firstRight = 0;
  for (const n of r.notes.filter((x) => x.what === 'request-end')) {
    for (const it of n.data?.items ?? []) {
      wrongSeen += it.reacted?.wrongSeen ?? 0;
      wrongReacted += it.reacted?.wrong ?? 0;
      if (it.phase === 'answer' && it.tries?.length) {
        firstTries += 1;
        if (it.tries[0]) firstRight += 1;
      }
    }
  }

  const ended = r.events.filter((e) => e.type === 'session.ended').map((e) => e.payload);
  const activeMs = ended.reduce((a, e) => a + (e.activeMs ?? 0), 0);
  const appMath = ended.reduce((a, e) => a + (e.mathMs ?? 0), 0);
  return {
    run: r.run,
    activeMs,
    appMath,
    oldMs,
    newMs,
    ready: median(ready),
    locked: median(locked),
    nLocked: locked.length,
    wrongSeen,
    wrongReacted,
    firstTries,
    firstRight,
    praise: formatsKnown ? praise : null,
  };
}

const passes = process.argv.slice(2);
const files = readdirSync(OUT).filter(
  (n) => n.endsWith('.json') && n !== 'soak.json' && passes.some((p) => n.startsWith(`${p}-`)),
);
const rows = files.sort().map((n) => measure(JSON.parse(readFileSync(`${OUT}${n}`, 'utf8'))));

console.log(
  '| run | active | density: app | old reading (answer phase) | new reading (item span) | 1st try right | prompt→answerable (med) | locked after wrong (med, n) | guide on wrong | praise: counting line after non-counting / non-counting praise |',
);
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const x of rows) {
  const a = x.activeMs;
  const praise = x.praise
    ? `${x.praise.countedAfterOther} / ${x.praise.other} (${Object.entries(x.praise.byKey)
        .sort()
        .map(([k, v]) => `${k.slice(11)}×${v}`)
        .join(' ')})`
    : 'not recorded';
  console.log(
    `| ${x.run} | ${a ? sec(a) : '–'} | ${a ? pct(x.appMath, a) : '–'} | ${a ? pct(x.oldMs, a) : sec(x.oldMs)} | ${a ? pct(x.newMs, a) : sec(x.newMs)} | ${x.firstRight}/${x.firstTries} | ${sec(x.ready)} | ${sec(x.locked)}, ${x.nLocked} | ${x.wrongReacted}/${x.wrongSeen} | ${praise} |`,
  );
}

#!/usr/bin/env node
// `pnpm soak:report`: measures the run files of the scripted play-through (#34) in
// e2e/soak/out/*.json and writes e2e/soak/out/soak.json (every number) and soak.md (the tables).
// Optional argument: a pass name to keep only that pass's runs (e.g. `measured`).
//
// Every time here is a difference of two readings of the page's own clock (performance.now) taken
// by the probe; nothing is asserted. What each number means is written beside it in soak.md.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('./out/', import.meta.url));
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const onlyPass = process.argv[2] ?? null;

const manifest = JSON.parse(readFileSync(`${ROOT}apps/web/public/audio/manifest.json`, 'utf8'));
/** Clip file → narration key. */
const keyOf = new Map(
  Object.entries(manifest.clips).map(([k, v]) => [v.file, k.replace(/#\d+$/, '')]),
);
// A spoken number, also under a voice prefix (`guide:num.23`, `glim:num.23`).
const isNumberKey = (k) => /^(?:[a-z]+:)?(num|den|ord|time|money)\./.test(k ?? '');

const FPS30 = 1000 / 30;
const round = (x) => (x === null || x === undefined || Number.isNaN(x) ? null : Math.round(x));
const pct = (xs, p) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};

/** The kind of moment a screen state is, for frame times and silences. */
function kindOf(s) {
  if (s.startsWith('pier:')) {
    const [, phase, cue] = s.split(':');
    if (phase === 'answer' || phase === 'turn') return 'answering';
    if (phase === 'feedback') return cue === 'right' ? 'celebration' : 'feedback';
    if (phase === 'hint' || s.includes(':hint')) return 'hint';
    if (cue === 'right') return 'celebration';
    return `workshop-${phase}`;
  }
  if (s === 'parade') return 'parade';
  if (s === 'construction') return 'construction';
  if (s === 'sunset') return 'sunset';
  if (s.startsWith('home')) return s;
  return s.startsWith('page:') ? 'transition' : s;
}
/** States in which the child can do something (a tap does something). */
const interactive = (s) =>
  /^pier:(answer|turn|feedback)/.test(s) ||
  /^(home|book|build-sheet|decor|plots|tap-to-start|jar-moment|arrival)$/.test(s) ||
  s.startsWith('page:');

/** The marks as spans: [{ s, from, to }]. */
function spans(marks, end) {
  return marks.map((m, i) => ({ s: m.s, from: m.t, to: marks[i + 1]?.t ?? end }));
}

/** Frame statistics over the frames whose end falls in [from, to). */
function frameStats(frames, ranges) {
  const dts = [];
  for (let i = 0; i < frames.length; i += 2) {
    const t = frames[i];
    if (ranges.some(([a, b]) => t >= a && t < b)) dts.push(frames[i + 1]);
  }
  if (dts.length === 0) return null;
  // Every interval counts, stalls included (the probe restarts its baseline when the page is
  // hidden, so a long interval is a visible stall); those of 1 s or more are also counted apart.
  return {
    frames: dts.length,
    worst: round(Math.max(...dts)),
    p95: round(pct(dts, 95)),
    below30ms: round(dts.filter((d) => d > FPS30).reduce((s, d) => s + d, 0)),
    longStalls: dts.filter((d) => d >= 1000).length,
  };
}

function measureRun(f) {
  const marks = f.probe.marks;
  const end = Math.max(marks.at(-1)?.t ?? 0, ...f.notes.map((n) => n.t));
  const sp = spans(marks, end);
  const taps = f.probe.taps;
  const notes = f.notes;
  const out = {
    run: f.run,
    kind: f.kind,
    grade: f.grade,
    workshop: f.workshop,
    pass: f.pass,
    cpuThrottle: f.cpuThrottle ?? null,
    load: f.load,
    onLevel: notes.find((n) => n.what === 'meta')?.data?.onLevel ?? null,
    // Where the island sent the tour's request: a different place is a finding, and the run's
    // measurements are of that place, not of the intended workshop.
    routed: notes.find((n) => n.what === 'routed')?.data ?? null,
    requests: [],
    console: {
      errors: f.console.filter((c) => c.type === 'error').length + f.pageErrors.length,
      warnings: f.console.filter(
        (c) => c.type === 'warning' && !c.text.includes('Service Worker registration blocked'),
      ).length,
      texts: [
        ...new Set(
          [...f.console, ...f.pageErrors.map((e) => ({ type: 'pageerror', ...e }))]
            .filter((c) => !c.text.includes('Service Worker registration blocked'))
            .map((c) => `${c.type}: ${c.text.slice(0, 160)}`),
        ),
      ],
    },
    heap: f.heap,
    // Play only: the festival setup's seeded session starts (soak.spec festivalOn, ids
    // `soak-day-*`) end as abandoned with no active time; counted in seededSessions instead.
    seededSessions: f.events.filter(
      (e) => e.type === 'session.ended' && String(e.payload.sessionId).startsWith('soak-day-'),
    ).length,
    sessions: f.events
      .filter(
        (e) => e.type === 'session.ended' && !String(e.payload.sessionId).startsWith('soak-day-'),
      )
      .map((e) => ({
        sessionId: e.payload.sessionId,
        activeMs: e.payload.activeMs,
        mathMs: e.payload.mathMs,
        items: e.payload.items,
        reason: e.payload.reason,
      })),
    flows: {},
    frames: {},
    narration: {},
    sfx: {},
    dumps: f.dumps,
  };

  // ---- each request: tap → first problem, its items, the hints ----
  const starts = notes.filter((n) => n.what === 'request-start');
  const ends = notes.filter((n) => n.what === 'request-end');
  starts.forEach((start, i) => {
    const endNote = ends[i];
    const tap = [...taps].filter((t) => t.t <= start.t).at(-1);
    const after = (pred) => marks.find((m) => m.t >= (tap?.t ?? start.t) && pred(m.s));
    const widget = after((s) => s.startsWith('pier:') && s.endsWith(':w'));
    const answerable = after((s) => /^pier:(answer|turn)/.test(s));
    const inPier = after((s) => s.startsWith('pier:'));
    const reqSpans = sp.filter((x) => x.from >= start.t && x.from < (endNote?.t ?? end));
    const log = endNote?.data ?? { items: [], end: 'stuck' };
    // The guide's cheer and the parade are not timed here: the probe has no animation start and
    // end for them, and the screen spans around them depend on when the script taps.
    const hints = [];
    for (let k = 0; k < reqSpans.length; k += 1) {
      const x = reqSpans[k];
      if (/^pier:checking/.test(x.s) && /:(again|onward)/.test(reqSpans[k + 1]?.s ?? '')) {
        let len = 0;
        for (
          let j = k + 1;
          j < reqSpans.length &&
          !/^pier:answer/.test(reqSpans[j].s) &&
          !/^pier:feedback/.test(reqSpans[j].s);
          j += 1
        )
          len += reqSpans[j].to - reqSpans[j].from;
        hints.push(len);
      }
    }
    const items = log.items.filter((it) => it.phase === 'answer');
    out.requests.push({
      workshop: log.workshop,
      end: log.end,
      stuck: log.stuck ?? null,
      tapToWidgetMs: tap && widget ? round(widget.t - tap.t) : null,
      tapToAnswerableMs: tap && answerable ? round(answerable.t - tap.t) : null,
      tapToWorkshopMs: tap && inPier ? round(inPier.t - tap.t) : null,
      items: items.length,
      lessonTurns: log.items.length - items.length,
      wrongFirst: items.filter((it) => it.tries[0] === false).length,
      plannedWrong: items.filter((it) => it.plannedWrong).length,
      opaque: [...new Set(items.filter((it) => it.opaque).map((it) => it.format))],
      unanswerable: [...new Set(items.filter((it) => it.unanswerable).map((it) => it.format))],
      formats: [...new Set(items.map((it) => it.format))],
      reacted: items.reduce(
        (s, it) => ({
          right: s.right + it.reacted.right,
          rightSeen: s.rightSeen + it.reacted.rightSeen,
          wrong: s.wrong + it.reacted.wrong,
          wrongSeen: s.wrongSeen + it.reacted.wrongSeen,
        }),
        { right: 0, rightSeen: 0, wrong: 0, wrongSeen: 0 },
      ),
      hintMs: { n: hints.length, median: round(pct(hints, 50)), max: round(Math.max(0, ...hints)) },
      requestMs: endNote ? round(endNote.t - start.t) : null,
    });
  });

  // ---- flows: the length of each flow state ----
  for (const name of ['construction', 'sunset', 'arrival', 'jar-moment', 'book', 'home:busy']) {
    const xs = sp.filter((x) => x.s === name).map((x) => x.to - x.from);
    if (xs.length)
      out.flows[name] = {
        n: xs.length,
        total: round(xs.reduce((a, b) => a + b, 0)),
        max: round(Math.max(...xs)),
      };
  }

  // ---- frames per kind of moment ----
  const byKind = {};
  for (const x of sp) {
    const k = kindOf(x.s);
    byKind[k] = byKind[k] ?? [];
    byKind[k].push([x.from, x.to]);
  }
  for (const [k, ranges] of Object.entries(byKind)) {
    const st = frameStats(f.probe.frames, ranges);
    if (st) out.frames[k] = st;
  }
  out.frames.all = frameStats(f.probe.frames, [[0, Number.POSITIVE_INFINITY]]);

  // ---- narration: lines, overlaps, cut lines, silences ----
  const voice = f.probe.sounds
    .filter((s) => s.bus === 'voice')
    .map((s) => ({
      ...s,
      key: s.file ? keyOf.get(s.file) : (s.text ?? null),
      stopEnd: s.stopAt ?? s.end ?? (s.dur ? s.t + s.dur : s.t),
    }))
    .sort((a, b) => a.t - b.t);
  // A line: clips scheduled back to back (each within 60 ms of the previous clip's end, either
  // side). A clip that starts well before the previous one ends is another line playing over it,
  // so it starts a new line and the overlap below can see it.
  const lines = [];
  for (const v of voice) {
    const last = lines.at(-1);
    const vEnd = v.dur ? v.t + v.dur : (v.end ?? v.t);
    if (last && Math.abs(v.t - last.plannedEnd) < 60) {
      last.clips.push(v);
      last.plannedEnd = Math.max(last.plannedEnd, vEnd);
    } else lines.push({ t: v.t, plannedEnd: vEnd, clips: [v] });
  }
  for (const l of lines) {
    const stopped = l.clips.map((c) => c.stopAt).filter((x) => x !== null && x !== undefined);
    l.cutAt = stopped.length ? Math.min(...stopped) : null;
    l.actualEnd = l.cutAt !== null && l.cutAt < l.plannedEnd - 80 ? l.cutAt : l.plannedEnd;
    l.cut = l.cutAt !== null && l.cutAt < l.plannedEnd - 80;
    l.keys = l.clips.map((c) => c.key);
  }
  const overlaps = [];
  for (let i = 1; i < lines.length; i += 1) {
    const a = lines[i - 1];
    const b = lines[i];
    if (b.t < a.actualEnd - 80)
      overlaps.push({ at: round(b.t), ms: round(a.actualEnd - b.t), a: a.keys[0], b: b.keys[0] });
  }
  // Cut lines and what cut them: a tap in the 400 ms before the cut (the child moved on), else a
  // new line starting within 100 ms of it, else unknown. A tap after the cut is not its cause.
  const cut = lines
    .filter((l) => l.cut)
    .map((l) => ({
      at: round(l.t),
      key: l.keys[0],
      heardMs: round(l.cutAt - l.t),
      plannedMs: round(l.plannedEnd - l.t),
      byTap: taps.some((t) => t.t <= l.cutAt && t.t >= l.cutAt - 400),
      cause: taps.some((t) => t.t <= l.cutAt && t.t >= l.cutAt - 400)
        ? 'tap'
        : lines.some((o) => o !== l && Math.abs(o.t - l.cutAt) < 100)
          ? 'new line'
          : 'unknown',
      state: sp.find((x) => x.from <= l.cutAt && x.to > l.cutAt)?.s ?? null,
    }));
  // Silences: in a state that takes no taps, no line playing for more than 3 s.
  const busy = lines.map((l) => [l.t, l.actualEnd]);
  const silences = [];
  for (const x of sp) {
    if (interactive(x.s) || x.to - x.from < 3000) continue;
    let cursor = x.from;
    for (const [a, b] of busy) {
      if (b <= cursor || a >= x.to) continue;
      if (a - cursor > 3000)
        silences.push({ state: x.s, at: round(cursor), ms: round(a - cursor) });
      cursor = Math.max(cursor, b);
    }
    if (x.to - cursor > 3000)
      silences.push({ state: x.s, at: round(cursor), ms: round(x.to - cursor) });
  }
  out.narration = {
    lines: lines.length,
    speechFallback: voice.filter((v) => v.kind === 'speech').length,
    overlaps,
    cut,
    silences,
    lineMs: {
      median: round(
        pct(
          lines.map((l) => l.actualEnd - l.t),
          50,
        ),
      ),
      max: round(Math.max(0, ...lines.map((l) => l.actualEnd - l.t))),
    },
    voiceBusGain: [...new Set(voice.map((v) => v.busGain).filter((x) => x !== null))],
  };

  // ---- effects: how many, their levels, and those over a spoken number ----
  const sfx = f.probe.sounds.filter((s) => s.bus === 'sfx').sort((a, b) => a.t - b.t);
  const effects = [];
  // An effect: its sources started within 120 ms; it lasts until its last source ends (later
  // notes and tails included), so one already sounding when a number starts is still over it.
  const endOf = (s) => s.stopAt ?? s.end ?? (s.dur ? s.t + s.dur : s.t);
  for (const s of sfx) {
    const last = effects.at(-1);
    if (last && s.t - last.t < 120) {
      last.sources += 1;
      last.end = Math.max(last.end, endOf(s));
    } else effects.push({ t: s.t, end: endOf(s), sources: 1, busGain: s.busGain });
  }
  const during = (e, a, b) => e.t < b && e.end > a;
  const numberClips = voice.filter((v) => isNumberKey(v.key));
  const overNumber = effects.filter((e) => numberClips.some((c) => during(e, c.t, c.stopEnd)));
  const overVoice = effects.filter((e) => lines.some((l) => during(e, l.t, l.actualEnd)));
  out.sfx = {
    effects: effects.length,
    overVoice: overVoice.length,
    overNumber: overNumber.map((e) => ({
      at: round(e.t),
      state: sp.find((x) => x.from <= e.t && x.to > e.t)?.s ?? null,
    })),
    sfxBusGain: [...new Set(sfx.map((s) => s.busGain).filter((x) => x !== null))],
    musicNotes: f.probe.sounds.filter((s) => s.bus === 'music').length,
    musicBusGain: [
      ...new Set(
        f.probe.sounds
          .filter((s) => s.bus === 'music')
          .map((s) => s.busGain)
          .filter((x) => x !== null),
      ),
    ],
    unrouted: f.probe.sounds.filter((s) => s.bus === 'other').length,
  };
  out.notes = notes
    .filter((n) =>
      ['build', 'decorate', 'jar', 'festival', 'boxes', 'soak', 'stuck', 'sunset-end'].includes(
        n.what,
      ),
    )
    .map((n) => ({ what: n.what, data: n.data }));
  return out;
}

// ---------------- the tables ----------------
const files = readdirSync(OUT).filter((n) => n.endsWith('.json') && n !== 'soak.json');
const runs = files
  .map((n) => JSON.parse(readFileSync(`${OUT}${n}`, 'utf8')))
  .filter((f) => f.probe && (!onlyPass || f.pass === onlyPass))
  .map(measureRun)
  .sort((a, b) => a.run.localeCompare(b.run));
writeFileSync(`${OUT}soak.json`, JSON.stringify(runs, null, 1));

const fmt = (x) =>
  x === null || x === undefined
    ? '–'
    : typeof x === 'number'
      ? Math.abs(x) >= 1000
        ? `${(x / 1000).toFixed(1)} s`
        : `${x} ms`
      : String(x);
const md = [];
md.push(`# Scripted play-through (#34): measurements${onlyPass ? ` (${onlyPass})` : ''}`, '');
md.push(
  `Runs: ${runs.length}. Generated ${new Date().toISOString()}. Times on the page's clock; tablet profile 960×600; CPU slowed: ${[...new Set(runs.map((r) => `${r.cpuThrottle ?? '?'}×`))].map((c) => `${c} (${runs.filter((r) => `${r.cpuThrottle ?? '?'}×` === c).length} runs)`).join(', ')}. Input: Playwright pointer actions (mouse-type pointer events on a touch-capable profile), not touch events.`,
  '',
);
md.push('## Per request', '');
md.push(
  '| run | cpu | lvl | played in | tap→widget | tap→answerable | items (wrong 1st / opaque) | hint med/max | guide right/wrong | voice lines / cut / overlap / silences>3s | sfx (over number) | frames p95 / worst / <30fps / stalls ≥1 s | console e/w |',
);
md.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of runs) {
  const rq = r.requests[0];
  const n = r.narration;
  const fr = r.frames.all;
  md.push(
    `| ${r.run} | ${r.cpuThrottle ?? '?'}× | ${r.onLevel === null ? '' : r.onLevel ? 'on' : 'off'} | ${r.routed ? (r.routed.playedIn === r.routed.wanted ? r.routed.playedIn : `**${r.routed.playedIn}** (not ${r.routed.wanted})`) : (rq?.workshop ?? '–')} | ${fmt(rq?.tapToWidgetMs)} | ${fmt(rq?.tapToAnswerableMs)} | ${rq ? `${rq.items} (${rq.wrongFirst} / ${rq.opaque.join(',') || '–'})${rq.unanswerable.length ? ` unans: ${rq.unanswerable.join(',')}` : ''}${rq.end !== 'summary' ? ` **${rq.end}**` : ''}` : '–'} | ${rq ? `${fmt(rq.hintMs.median)} / ${fmt(rq.hintMs.max)}` : '–'} | ${rq ? `${rq.reacted.right}/${rq.reacted.rightSeen} · ${rq.reacted.wrong}/${rq.reacted.wrongSeen}` : '–'} | ${n.lines} / ${n.cut.length} / ${n.overlaps.length} / ${n.silences.length} | ${r.sfx.effects} (${r.sfx.overNumber.length}) | ${fr ? `${fmt(fr.p95)} / ${fmt(fr.worst)} / ${fmt(fr.below30ms)} / ${fr.longStalls}` : '–'} | ${r.console.errors}/${r.console.warnings} |`,
  );
}
md.push('', '## Frames by moment (all runs pooled per kind of run)', '');
md.push(
  '| kind | moment | frames | p95 | worst | time below 30 fps |',
  '|---|---|---|---|---|---|',
);
const pooled = {};
for (const r of runs)
  for (const [k, v] of Object.entries(r.frames)) {
    if (!v) continue;
    const key = `${r.kind}|${k}`;
    pooled[key] = pooled[key] ?? { frames: 0, p95: [], worst: 0, below30ms: 0 };
    const p = pooled[key];
    p.frames += v.frames;
    p.p95.push(v.p95);
    p.worst = Math.max(p.worst, v.worst ?? 0);
    p.below30ms += v.below30ms ?? 0;
  }
for (const [key, p] of Object.entries(pooled).sort()) {
  const [kind, k] = key.split('|');
  md.push(
    `| ${kind} | ${k} | ${p.frames} | ${fmt(pct(p.p95, 50))} (median of runs) | ${fmt(p.worst)} | ${fmt(p.below30ms)} |`,
  );
}
md.push('', '## Sessions (math density, 04 §7: mathMs / activeMs as the app records it)', '');
md.push(
  '| run | sessions | active | math | density | items | end |',
  '|---|---|---|---|---|---|---|',
);
// The festival setup's seeded sessions are already out of r.sessions (measureRun); counted here.
const seeded = runs.reduce((a, r) => a + r.seededSessions, 0);
for (const r of runs)
  for (const s of r.sessions) {
    md.push(
      `| ${r.run} (${r.kind}) | | ${fmt(s.activeMs)} | ${fmt(s.mathMs)} | ${s.activeMs ? `${Math.round((100 * s.mathMs) / s.activeMs)}%` : '–'} | ${s.items} | ${s.reason} |`,
    );
  }
if (seeded > 0)
  md.push('', `Left out: ${seeded} seeded sessions (festival setup; no active time, no play).`);
md.push('', '## Plain sessions and the soak: every request', '');
md.push(
  '| run | # | workshop | tap→widget | tap→answerable | items | wrong 1st | opaque | end |',
  '|---|---|---|---|---|---|---|---|---|',
);
for (const r of runs.filter((x) => x.kind === 'plain' || x.kind === 'soak'))
  r.requests.forEach((q, i) => {
    md.push(
      `| ${r.run} | ${i + 1} | ${q.workshop} | ${fmt(q.tapToWidgetMs)} | ${fmt(q.tapToAnswerableMs)} | ${q.items} | ${q.wrongFirst} | ${q.opaque.join(',') || '–'} | ${q.end} |`,
    );
  });
md.push('', '## Heap and console', '');
for (const r of runs.filter((x) => x.kind === 'soak' || x.kind === 'plain'))
  md.push(
    `- ${r.run}: heap ${r.heap.map((h) => `${h.at} ${h.cdp ? `${(h.cdp / 1048576).toFixed(1)} MB` : '?'}`).join(' → ')}; console errors ${r.console.errors}, warnings ${r.console.warnings}`,
  );
md.push('', '## Console texts (all runs)', '');
const texts = new Map();
for (const r of runs)
  for (const t of r.console.texts) texts.set(t, [...(texts.get(t) ?? []), r.run]);
for (const [t, rs] of texts)
  md.push(`- ${t} — ${rs.length} run(s): ${rs.slice(0, 4).join(', ')}${rs.length > 4 ? '…' : ''}`);
md.push('', '## Flows', '');
for (const r of runs)
  if (Object.keys(r.flows).length || r.notes.length)
    md.push(
      `- ${r.run}: ${Object.entries(r.flows)
        .map(([k, v]) => `${k} ${fmt(v.max)}`)
        .join(', ')} ${r.notes.map((n) => `${n.what}=${JSON.stringify(n.data)}`).join(' ')}`,
    );
md.push('', '## Machine load (1/5/15 min) before and after each run', '');
for (const r of runs)
  md.push(
    `- ${r.run}: ${r.load.before.map((x) => x.toFixed(2)).join('/')} → ${(r.load.after ?? []).map((x) => x.toFixed(2)).join('/')}; busiest: ${r.load.top}`,
  );
writeFileSync(`${OUT}soak.md`, `${md.join('\n')}\n`);
console.log(`soak report: ${runs.length} runs → ${OUT}soak.md`);

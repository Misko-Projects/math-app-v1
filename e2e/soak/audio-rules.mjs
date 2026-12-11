// The report's audio rules, kept apart so a fixture can check them (audio-rules.test.mjs).
// A sound from the probe: { t (start, scheduled), dur, end, stopAt, ... } in page milliseconds.

/** When a sound stopped sounding: its stop, else its natural end, else start + length. */
export const endOf = (s) => s.stopAt ?? s.end ?? (s.dur ? s.t + s.dur : s.t);

/**
 * Sounds that were heard. A clip scheduled ahead and stopped at or before its start (a line
 * cancelled while its later clips were pending) never played: it is no line, no overlap, no
 * number spoken. A sound with no known stop (still sounding when the run ended) did play.
 */
export const played = (sounds) =>
  sounds.filter((s) => s.stopAt === null || s.stopAt === undefined || s.stopAt > s.t);

/**
 * Lines from played voice clips, sorted by start. A clip within 60 ms of the previous clip's
 * planned end (either side) continues the line; one starting well before it ends is another line
 * playing over it. A line is cut when one of its clips stopped more than 80 ms before the line's
 * planned end.
 */
export function groupLines(clips) {
  const lines = [];
  for (const v of [...clips].sort((a, b) => a.t - b.t)) {
    const last = lines.at(-1);
    const vEnd = v.dur ? v.t + v.dur : (v.end ?? v.t);
    if (last && Math.abs(v.t - last.plannedEnd) < 60) {
      last.clips.push(v);
      last.plannedEnd = Math.max(last.plannedEnd, vEnd);
    } else lines.push({ t: v.t, plannedEnd: vEnd, clips: [v] });
  }
  for (const l of lines) {
    const stopped = l.clips.map((c) => c.stopAt).filter((x) => x !== null && x !== undefined);
    const cutAt = stopped.length ? Math.min(...stopped) : null;
    l.cut = cutAt !== null && cutAt < l.plannedEnd - 80;
    l.cutAt = l.cut ? cutAt : null;
    l.actualEnd = l.cut ? cutAt : l.plannedEnd;
  }
  return lines;
}

/** A line that starts more than 80 ms before any earlier line has ended plays over it. */
export function overlaps(lines) {
  const out = [];
  let open = null; // the earlier line that ends last
  for (const b of lines) {
    if (open && b.t < open.actualEnd - 80) out.push({ a: open, b, ms: open.actualEnd - b.t });
    if (!open || b.actualEnd > open.actualEnd) open = b;
  }
  return out;
}

/**
 * Effects from played sfx sources, sorted by start. A source starting within 120 ms of the
 * previous source belongs to the same effect (a chime's notes at 0, 75 and 150 ms are one effect);
 * an effect lasts until its last source ends.
 */
export function groupEffects(sources) {
  const effects = [];
  let prev = null;
  for (const s of [...sources].sort((a, b) => a.t - b.t)) {
    const last = effects.at(-1);
    if (last && prev && s.t - prev.t < 120) {
      last.sources += 1;
      last.end = Math.max(last.end, endOf(s));
    } else effects.push({ t: s.t, end: endOf(s), sources: 1, busGain: s.busGain });
    prev = s;
  }
  return effects;
}

/** Whether an effect sounds at some moment in [a, b). */
export const during = (e, a, b) => e.t < b && e.end > a;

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

const stopOf = (c) => (c.stopAt === null || c.stopAt === undefined ? null : c.stopAt);

/**
 * Lines from ALL voice clips, played or not, so a cancelled line keeps its whole plan. Clips that
 * share a playback instance (`group`, the line's gain, recorded by the probe) are one line. Without
 * it: a clip starting within 60 ms of a line's planned end continues that line (the closest one),
 * but a clip that played never continues a line already stopped before it started. A line is cut
 * when a clip of it was stopped more than 80 ms before the line's planned end; it ends (for
 * overlaps and silences) when its last played clip stopped sounding. A line with no played clip is
 * dropped: it was never heard.
 */
export function groupLines(clips) {
  const lines = [];
  const byGroup = new Map();
  for (const v of [...clips].sort((a, b) => a.t - b.t)) {
    const heard = played([v]).length === 1;
    const vEnd = v.dur ? v.t + v.dur : (v.end ?? v.t);
    let line = null;
    if (v.group !== null && v.group !== undefined) line = byGroup.get(v.group) ?? null;
    else {
      let best = Infinity;
      for (const l of lines) {
        if (l.group !== null) continue;
        const d = Math.abs(v.t - l.plannedEnd);
        const stoppedBefore = l.clips.some((c) => stopOf(c) !== null && stopOf(c) <= v.t);
        if (d < 60 && d < best && !(heard && stoppedBefore)) [line, best] = [l, d];
      }
    }
    if (line) {
      line.clips.push(v);
      line.plannedEnd = Math.max(line.plannedEnd, vEnd);
    } else {
      line = { t: v.t, plannedEnd: vEnd, clips: [v], group: v.group ?? null };
      lines.push(line);
      if (line.group !== null) byGroup.set(line.group, line);
    }
  }
  const out = [];
  for (const l of lines) {
    const heardClips = played(l.clips);
    if (heardClips.length === 0) continue;
    l.t = Math.min(...heardClips.map((c) => c.t));
    const stopped = l.clips.map(stopOf).filter((x) => x !== null);
    const cutAt = stopped.length ? Math.min(...stopped) : null;
    l.cut = cutAt !== null && cutAt < l.plannedEnd - 80;
    l.cutAt = l.cut ? cutAt : null;
    l.actualEnd = l.cut
      ? Math.min(l.plannedEnd, Math.max(cutAt, ...heardClips.map(endOf)))
      : l.plannedEnd;
    out.push(l);
  }
  return out.sort((a, b) => a.t - b.t);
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
 * Effects from played sfx sources, sorted by start. Sources that share a playback instance
 * (`group`, the effect's master gain, recorded by the probe) are one effect, however far apart
 * (a knock's two taps 150 ms apart). Without it, a source starting within 120 ms of the previous
 * source belongs to the same effect (a chime's notes at 0, 75 and 150 ms). An effect lasts until
 * its last source ends.
 */
export function groupEffects(sources) {
  const effects = [];
  const byGroup = new Map();
  let prev = null;
  for (const s of [...sources].sort((a, b) => a.t - b.t)) {
    const g = s.group ?? null;
    let e = g !== null ? (byGroup.get(g) ?? null) : null;
    if (g === null && prev && (prev.group ?? null) === null && s.t - prev.t < 120)
      e = effects.at(-1);
    if (e) {
      e.sources += 1;
      e.end = Math.max(e.end, endOf(s));
    } else {
      e = { t: s.t, end: endOf(s), sources: 1, busGain: s.busGain };
      effects.push(e);
      if (g !== null) byGroup.set(g, e);
    }
    prev = s;
  }
  return effects;
}

/** Whether an effect sounds at some moment in [a, b). */
export const during = (e, a, b) => e.t < b && e.end > a;

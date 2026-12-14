// Slow count-word clips (Refs #237). A count and its unit said as one clip ("12 tens",
// `word.tens-12`) sits mid-sentence between other clips, so one rendered much slower than the rest
// of its family sounds like a pause. Speech rendering varies from run to run; this flags a clip
// longer than SLOW_FACTOR times its family's median, so a slow render is caught when it lands.

/** How much longer than its family's median a count-word clip may be. */
export const SLOW_FACTOR = 1.5;

/** A count-word clip id: `word.<family>-<count>#0` ("word.small-cubes-7#0"). */
const COUNT_WORD = /^word\.([a-z]+(?:-[a-z]+)*)-(\d+)#0$/;

export interface SlowClip {
  id: string;
  family: string;
  durationMs: number;
  medianMs: number;
  limitMs: number;
}

const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? (s[mid] as number) : ((s[mid - 1] as number) + (s[mid] as number)) / 2;
};

/** The median clip length of each count-word family ("tens", "small-cubes"), in ms. */
export function countWordMedians(
  clips: Readonly<Record<string, { durationMs: number }>>,
): Map<string, number> {
  const families = new Map<string, number[]>();
  for (const [id, clip] of Object.entries(clips)) {
    const family = COUNT_WORD.exec(id)?.[1];
    if (!family) continue;
    const list = families.get(family) ?? [];
    list.push(clip.durationMs);
    families.set(family, list);
  }
  return new Map([...families].map(([family, list]) => [family, median(list)]));
}

/** Every count-word clip longer than SLOW_FACTOR times its family's median, longest first. */
export function slowCountClips(
  clips: Readonly<Record<string, { durationMs: number }>>,
): SlowClip[] {
  const medians = countWordMedians(clips);
  const out: SlowClip[] = [];
  for (const [id, clip] of Object.entries(clips)) {
    const family = COUNT_WORD.exec(id)?.[1];
    const medianMs = family ? medians.get(family) : undefined;
    if (!family || medianMs === undefined) continue;
    const limitMs = medianMs * SLOW_FACTOR;
    if (clip.durationMs > limitMs) {
      out.push({ id, family, durationMs: clip.durationMs, medianMs, limitMs });
    }
  }
  return out.sort((a, b) => b.durationMs - a.durationMs || a.id.localeCompare(b.id));
}

/** One report line per slow clip, for the render report. */
export function formatSlowClips(slow: readonly SlowClip[]): string[] {
  return slow.map(
    (s) =>
      `  slow clip ${s.id}: ${s.durationMs} ms, over ${SLOW_FACTOR}× the ${s.family} median of ${s.medianMs} ms; raise its line's take under gemini.takes in voices.yaml and render again (a new take is a new file name, so installed apps fetch it; overwriting the old file would not reach them)`,
  );
}

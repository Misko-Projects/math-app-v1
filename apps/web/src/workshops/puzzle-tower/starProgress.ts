// The Puzzle Tower's star (05 §4 W13, 04 §7b): a request there pays one piece of star decor
// (`reward.decor`), and the engine grants it when the request is played to its end, however each
// puzzle went (`../decorGrant`). So the star in the band's pocket is ONE thing being made: its
// outline is stitched as one thread, one run for every finished puzzle (right on any try, after
// hints, or worked through after a second wrong try: the runner's `done`), and it closes exactly
// when every puzzle is finished. Nothing here is a count a child reads: the thread is continuous.
// Pure.

export interface StarStitch {
  /** The finished puzzles, within the request's. */
  runs: number;
  /** The request's puzzles: the runs that close the outline. */
  total: number;
  /** How much of the outline is stitched, 0–1. */
  stitched: number;
  /** Every puzzle is finished: the outline is closed and the star is filled. */
  closed: boolean;
}

/** The star for `done` of `total` finished puzzles (`runner.progress()`). */
export function starStitch(done: number, total: number): StarStitch {
  const whole = Math.max(0, Math.floor(total));
  const runs = Math.min(Math.max(0, Math.floor(done)), whole);
  if (whole === 0) return { runs: 0, total: 0, stitched: 0, closed: false };
  return { runs, total: whole, stitched: runs / whole, closed: runs === whole };
}

/**
 * What the summary shows: the piece the request pays, only when it ended complete (the engine's
 * rule: `withDecorGrant` grants on `complete`); otherwise nothing is earned and the summary shows
 * the outline as far as it was stitched.
 */
export function earnedPiece(
  reason: string,
  decor: readonly string[] | undefined,
): string | null {
  return reason === 'complete' ? (decor?.[0] ?? null) : null;
}

/**
 * The summary's line: the new thing for the island only when the piece was earned; otherwise the
 * pier's plain "All done! Great playing!", which promises nothing.
 */
export function summaryLine(
  reason: string,
  decor: readonly string[] | undefined,
): 'ui.puzzle.done' | 'ui.pier.done' {
  return earnedPiece(reason, decor) ? 'ui.puzzle.done' : 'ui.pier.done';
}

// The weekly goal's "met" rule (05 §7, 02 §4.3): shared by the goals fold and the child app's
// write-time check, in a file of its own so the check pulls nothing else into the initial JS.
//
// Both functions read every copy of a week's shells (two tablets can each write one for the same
// request) and count a request once. Neither ever goes down when copies are added, in any order:
// - progress: the distinct requests with a copy in the week (each at its largest delta);
// - met: some copy reached the goal it was earned under, counting the distinct requests that have
//   a copy at or before it (ts, then event id). A copy that arrives later only adds requests to
//   those counts, so a week once met stays met, and the answer depends on the set, not the order.

/** One shell (a copy of one), as `weekMet` and `weekProgress` read it. */
export interface GoalShell {
  ts: number;
  id: string;
  delta: number;
  /** The request it is the shell of; absent, the shell is its own request. */
  requestId?: string | undefined;
  /** The goal the shell was earned under; absent on shells written before it was recorded. */
  target?: number | undefined;
}

/**
 * Walks the shells in (ts, event id) order counting each request once (at its largest delta so
 * far); stops when `stop(count, shell)` holds. Returns the last count.
 */
function walk(shells: readonly GoalShell[], stop: (n: number, s: GoalShell) => boolean): number {
  const best = new Map<string, number>();
  let n = 0;
  // Event ids are unique, so (ts, id) is a total order.
  for (const s of [...shells].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1))) {
    const k = s.requestId ?? s.id;
    const had = best.get(k) ?? 0;
    const d = Math.max(had, s.delta, 0);
    best.set(k, d);
    n += d - had;
    if (stop(n, s)) break;
  }
  return n;
}

/** The week's progress: each request once, at the largest delta of its copies. */
export const weekProgress = (shells: readonly GoalShell[]): number => walk(shells, () => false);

/**
 * Whether a week's shells met its goal: some copy, in (ts, event id) order, brought the count of
 * distinct requests so far to the goal it was earned under (`fallback` for a shell without one:
 * the grade's default, the only goal there was before shells recorded theirs, 02 §4.3). A week
 * once met stays met whatever the goal later becomes or whatever copies arrive; a goal changed
 * mid-week counts from the next shell.
 */
export function weekMet(shells: readonly GoalShell[], fallback: number): boolean {
  let met = false;
  walk(shells, (n, s) => (met = n >= (s.target ?? fallback)));
  return met;
}

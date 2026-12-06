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

const requestOf = (s: GoalShell) => s.requestId ?? `#${s.id}`;

/** The week's progress: each request once, at the largest delta of its copies. */
export function weekProgress(shells: readonly GoalShell[]): number {
  const best = new Map<string, number>();
  for (const s of shells) {
    const k = requestOf(s);
    best.set(k, Math.max(best.get(k) ?? 0, Math.max(0, s.delta)));
  }
  let n = 0;
  for (const d of best.values()) n += d;
  return n;
}

/**
 * Whether a week's shells met its goal: some copy, in (ts, event id) order, brought the count of
 * distinct requests so far to the goal it was earned under (`fallback` for a shell without one:
 * the grade's default, the only goal there was before shells recorded theirs, 02 §4.3). A week
 * once met stays met whatever the goal later becomes or whatever copies arrive; a goal changed
 * mid-week counts from the next shell.
 */
export function weekMet(shells: readonly GoalShell[], fallback: number): boolean {
  // Event ids are unique, so (ts, id) is a total order.
  const ordered = [...shells].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1));
  const best = new Map<string, number>();
  let count = 0;
  for (const s of ordered) {
    const k = requestOf(s);
    const had = best.get(k) ?? 0;
    const d = Math.max(had, Math.max(0, s.delta));
    best.set(k, d);
    count += d - had;
    if (count >= (s.target ?? fallback)) return true;
  }
  return false;
}

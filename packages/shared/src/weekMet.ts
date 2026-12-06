// The weekly goal's "met" rule (05 §7, 02 §4.3): shared by the goals fold and the child app's
// write-time check, in a file of its own so the check pulls nothing else into the initial JS.

/** One counted shell, as `weekMet` reads it. */
export interface GoalShell {
  ts: number;
  id: string;
  delta: number;
  /** The goal the shell was earned under; absent on shells written before it was recorded. */
  target?: number | undefined;
}

/**
 * Whether a week's shells met its goal: in (ts, event id) order, some shell brought the week's
 * count to the goal it was earned under (`fallback` for a shell without one: the grade's default,
 * the only goal there was before shells recorded theirs, 02 §4.3). A
 * week once met stays met whatever the goal later becomes; a goal changed mid-week counts from
 * the next shell.
 */
export function weekMet(shells: readonly GoalShell[], fallback: number): boolean {
  // Event ids are unique, so (ts, id) is a total order.
  const ordered = [...shells].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1));
  let count = 0;
  for (const s of ordered) {
    count += s.delta;
    if (count >= (s.target ?? fallback)) return true;
  }
  return false;
}

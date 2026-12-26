// The time of a placement, a move, an upgrade or an arrival (02 §4.3 "Moving a building"). Pure, so
// the benchmark's in-memory store times its events by the same rule (`benchmark/store.ts`).

import type { EventType } from '@number-island/shared';

/** The events a later one of them, or an arrival, is timed after. */
export const FOLLOWED: readonly EventType[] = [
  'building.placed',
  'building.moved',
  'building.upgraded',
];

/** Whether a write of these types goes by the buildings known (`writeTime`), not by the clock alone. */
export const followsBuildings = (types: readonly EventType[]): boolean =>
  types.some((t) => t === 'resident.arrived' || FOLLOWED.includes(t));

/**
 * The time a placement, a move, an upgrade or an arrival gets at clock time `at`, with the whole
 * batch it is written in: after every one of `known`, the `FOLLOWED` events this device holds. The
 * fold goes by time, and another tablet's clock may be ahead, so what a child does here could
 * otherwise come before what they saw.
 *
 * So the times one tablet gives these events never go back, even when its clock is put right: an
 * event of its own that is not synced yet is followed however far ahead it is. The fold's order
 * depends on that: the server stores all that is too far ahead at its limit, 24 h after it came in
 * (08 §4), and what then has one time keeps the order of the times given here (`compareEvents`).
 * After the sync the tablet holds the server's time, so a clock that was wrong once leads by no
 * more than those 24 h.
 */
export const writeTime = (at: number, known: Iterable<{ readonly ts: number }>): number => {
  let ts = at;
  for (const e of known) ts = Math.max(ts, e.ts + 1);
  return ts;
};

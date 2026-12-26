// The time of a placement, a move or an arrival (02 §4.3 "Moving a building"). Pure, so the
// benchmark's in-memory store times its events by the same rule (`benchmark/store.ts`).

import { type EventType, MAX_FUTURE_SKEW_MS } from '@number-island/shared';

/** The events that say where a building stands. */
export const PLACES: readonly EventType[] = ['building.placed', 'building.moved'];

/** Whether a write of these types goes by the places known (`writeTime`), not by the clock alone. */
export const timedByPlaces = (types: readonly EventType[]): boolean =>
  types.some((t) => t === 'resident.arrived' || PLACES.includes(t));

/**
 * The time a placement, a move or an arrival gets at clock time `at`, with the whole batch it is
 * written in: after the newest of `places`, the placements and moves this device knows. The fold
 * goes by time, and another tablet's clock may be ahead, so what a child does here could otherwise
 * come before what they saw. An event too far ahead for the server is left out: it is stored there
 * with the time it was received (08 §4), so a clock that was wrong once does not carry on in the
 * times written after it.
 */
export function writeTime(
  at: number,
  places: Iterable<{ readonly ts: number; readonly synced?: 0 | 1 }>,
): number {
  let ts = at;
  for (const e of places)
    if (e.synced === 1 || e.ts <= at + MAX_FUTURE_SKEW_MS) ts = Math.max(ts, e.ts + 1);
  return ts;
}

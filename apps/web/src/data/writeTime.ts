// The time of a placement, a move, an upgrade or an arrival (02 §4.3 "Moving a building"). Pure, so
// the benchmark's in-memory store times its events by the same rule (`benchmark/store.ts`).

import { type EventType, isBuildingType } from '@number-island/shared';

/** The events a later building event is timed after. */
export const FOLLOWED: readonly EventType[] = [
  'building.placed',
  'building.moved',
  'building.upgraded',
];

/** Whether one of these types goes by the buildings known (`writeTimes`), not by the clock alone. */
export const followsBuildings = (types: readonly EventType[]): boolean =>
  types.some(isBuildingType);

/**
 * The times of what is written in one go at clock time `at`. A placement, a move, an upgrade or an
 * arrival comes after every one of `known`, the `FOLLOWED` events this device holds. The fold goes
 * by time, and another tablet's clock may be ahead, so what a child does here could otherwise come
 * before what they saw. Every other type gets the clock's time, a cost written with a placement
 * too: ahead of the clock it could use up what is earned after it.
 *
 * So the times one tablet gives building events never go back, even when its clock is put right:
 * an event of its own that is not synced yet is followed however far ahead it is. The fold's order
 * depends on that: the server stores all that is too far ahead at its limit, 24 h after it came in
 * (08 §4), and what then has one time keeps the order of the times given here (`compareEvents`).
 * After the sync the tablet holds the server's time, so a clock that was wrong once leads by no
 * more than those 24 h.
 */
export function writeTimes(at: number, known: Iterable<{ readonly ts: number }>) {
  let after = at;
  for (const e of known) after = Math.max(after, e.ts + 1);
  return (type: EventType): number => (isBuildingType(type) ? after : at);
}

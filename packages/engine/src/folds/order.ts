// Event ordering shared by every projection (02 §4.3, 08 §4): folds are deterministic and
// order-independent given the same set, because they sort by one total order (`compareEvents`).

import type { AnyEventEnvelope, EventEnvelope, EventType } from '@number-island/shared';

/**
 * The time a fold uses for an event: its `ts`, which the server bounds (08 §4, `storedTime`).
 * `clientTs` never stands in for it: a device can set it, and the bound exists for its clock.
 */
export const eventTime = (e: Pick<AnyEventEnvelope, 'ts'>): number => e.ts;

/** When the device wrote an event, by its own clock: the server keeps that time when it bounds one. */
export const writtenAt = (e: Pick<AnyEventEnvelope, 'ts' | 'clientTs'>): number =>
  e.clientTs ?? e.ts;

/**
 * The types whose written time decides between equal `ts`: the building events, and every gain and
 * cost of the Storehouse (`material.produced`, `material.spent`), because a stock stops at 0 and
 * so depends on their order. More types than the server bounds in their own way
 * (`isBuildingType`): what it stored at one time before #358 can be any of these.
 */
const WRITTEN_ORDER: ReadonlySet<string> = new Set<EventType>([
  'building.placed',
  'building.moved',
  'building.upgraded',
  'resident.arrived',
  'material.produced',
  'material.spent',
]);
export const sortsByWrittenTime = (type: string): boolean => WRITTEN_ORDER.has(type);

/** An event's place in the order: compared by `ts`, then `written`, then `id`. */
export interface EventPosition {
  ts: number;
  written: number;
  id: string;
}

/**
 * The events the server bounds to one time keep the order their tablet wrote them in, when that
 * order matters (`sortsByWrittenTime`): their own time decides between equal `ts`, and never more. A
 * tablet times building events so that they never go back (`writeTime` in the app), whatever its
 * clock did in between, which ids do not promise.
 */
export const positionOf = (
  e: Pick<AnyEventEnvelope, 'id' | 'ts' | 'clientTs' | 'type'>,
): EventPosition => ({
  ts: e.ts,
  written: sortsByWrittenTime(e.type) ? writtenAt(e) : e.ts,
  id: e.id,
});

export function comparePositions(a: EventPosition, b: EventPosition): number {
  if (a.ts !== b.ts) return a.ts - b.ts;
  if (a.written !== b.written) return a.written - b.written;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export const compareEvents = (
  a: Parameters<typeof positionOf>[0],
  b: Parameters<typeof positionOf>[0],
): number => (a.ts !== b.ts ? a.ts - b.ts : comparePositions(positionOf(a), positionOf(b)));

/**
 * A sorted copy with each event id kept once. Copies of one event differ in time when the server
 * bounded it (08 §4); the server's copy (the one with `clientTs`) is kept, then the earlier one
 * (then the smaller JSON), so the choice never depends on input order.
 */
export function sortEvents<E extends AnyEventEnvelope>(events: readonly E[]): E[] {
  const byId = new Map<string, E>();
  for (const e of events) {
    const prev = byId.get(e.id);
    if (!prev || preferred(e, prev)) byId.set(e.id, e);
  }
  return [...byId.values()].sort(compareEvents);
}

function preferred(a: AnyEventEnvelope, b: AnyEventEnvelope): boolean {
  const ac = a.clientTs !== undefined;
  const bc = b.clientTs !== undefined;
  if (ac !== bc) return ac;
  const order = compareEvents(a, b);
  return order !== 0 ? order < 0 : JSON.stringify(a) < JSON.stringify(b);
}

/** Ids are compared case-insensitively (08 §4: the UUID grammar accepts either case). */
export const sameId = (a: string | null, b: string | null): boolean =>
  a !== null && b !== null && a.toLowerCase() === b.toLowerCase();

/** Narrows an envelope of any type (known or opaque) to a known event type. */
export function isEvent<T extends EventType>(
  e: AnyEventEnvelope,
  type: T,
): e is AnyEventEnvelope & EventEnvelope<T> {
  return e.type === type;
}

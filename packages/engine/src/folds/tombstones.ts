// Tombstones in the projection folds (08 §4). A `child.deleted` tombstone is permanent. Every fold
// handles it in order, so the full fold and the incremental fold agree: events before the
// tombstone apply as usual; at the tombstone, the child's personal data (production tags, project
// badges, mastery badges, weekly goals) and its attributions (`placedBy`) are dropped, while the
// shared island it helped build stays (buildings are never un-built, 02 §4.3); from then on, every
// event of that child is ignored. Child ids compare case-insensitively, and the per-child maps of
// the projections are keyed by the lower-case id.

import type { AnyEventEnvelope, EventEnvelope } from '@number-island/shared';
import { compareEvents, isEvent } from './order';

export const childKey = (childId: string): string => childId.toLowerCase();

/** The lower-case ids of every child with a tombstone in the events. */
export function tombstonedChildren(events: readonly AnyEventEnvelope[]): Set<string> {
  const out = new Set<string>();
  for (const e of events) if (isEvent(e, 'child.deleted')) out.add(childKey(e.payload.childId));
  return out;
}

/** The events with every event of a tombstoned child removed (the tombstones stay). */
export function withoutDeletedChildren<E extends AnyEventEnvelope>(events: readonly E[]): E[] {
  const deleted = tombstonedChildren(events);
  if (deleted.size === 0) return [...events];
  return events.filter((e) => e.childId === null || !deleted.has(childKey(e.childId)));
}

/**
 * The child who acted: the envelope's child, or for a family gift's opening the child it names
 * (`openedBy`, #25), so an opening written after that child's tombstone counts for no one.
 */
export function actorOf(e: AnyEventEnvelope): string | null {
  if (e.childId !== null) return e.childId;
  if (isEvent(e, 'gift.opened')) return e.payload.openedBy ?? null;
  return null;
}

/**
 * The `gift.opened` events the folds count: every one but those written after their opener's
 * tombstone (in the folds' order, ts then id). For readers of the raw log (the home's parcels,
 * the parent's list), so they agree with the island and collection folds.
 */
export function countedGiftOpenings(
  events: readonly AnyEventEnvelope[],
): EventEnvelope<'gift.opened'>[] {
  const tombstone = new Map<string, AnyEventEnvelope>();
  for (const e of events) {
    if (!isEvent(e, 'child.deleted')) continue;
    const k = childKey(e.payload.childId);
    const had = tombstone.get(k);
    if (!had || compareEvents(e, had) < 0) tombstone.set(k, e);
  }
  return events.filter((e): e is EventEnvelope<'gift.opened'> => {
    if (!isEvent(e, 'gift.opened')) return false;
    const by = actorOf(e);
    const t = by === null ? undefined : tombstone.get(childKey(by));
    return t === undefined || compareEvents(e, t) < 0;
  });
}

/** True when the event's child was tombstoned earlier in the fold. */
export const fromDeletedChild = (deleted: readonly string[] | undefined, e: AnyEventEnvelope) => {
  const actor = actorOf(e);
  return actor !== null && (deleted?.includes(childKey(actor)) ?? false);
};

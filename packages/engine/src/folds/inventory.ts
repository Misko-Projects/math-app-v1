// foldInventory (02 §4.3): the family-wide Storehouse. Each material is clamped at 0, so a
// concurrent sibling spend can at worst make a build "free", never negative.
//
// From the first `building.moved` of a log on, a building's level-1 price is charged once (#358):
// a tablet that does not know moves can show a paid building as displaced and take its price
// again. Only a cost that is certainly such a price is ever left out, and only when the building
// was paid for; every other cost is charged, an upgrade's always. A log without a move folds as
// it always did.

import type { AnyEventEnvelope, ChildId, InventoryState, Recipe } from '@number-island/shared';
import { movesOf } from './moves';
import { isEvent, sortEvents, writtenAt } from './order';
import { own } from './records';
import { childKey, fromDeletedChild } from './tombstones';

/** Private bookkeeping (02 §5.8). */
export type EngineInventoryState = InventoryState & {
  /** The lower-case ids of tombstoned children (08 §4). */
  _deleted?: string[];
  /** Set once a building was moved. */
  _moves?: true;
  /** The buildings placed so far, by instance id: whether one was paid for. */
  _paid?: Record<string, boolean>;
  /**
   * Placements whose price has not come yet, by building, device and the time they were written
   * (`priceKey`): whether the building had been placed before.
   */
  _unpaid?: Record<string, boolean>;
};

export function initInventory(): EngineInventoryState {
  return { materials: {}, producedByChild: {} };
}

const amounts = (r: Recipe): [string, number][] =>
  Object.entries(r)
    .filter((kv): kv is [string, number] => typeof kv[1] === 'number' && kv[1] > 0)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

/** The app writes a placement and its price in one batch: one tablet, one time by its own clock. */
const priceKey = (building: string, e: AnyEventEnvelope) =>
  `${building}|${e.deviceId}|${writtenAt(e)}`;

/** Charges a cost, as far as there is stock. */
function charge(state: EngineInventoryState, cost: Recipe): EngineInventoryState {
  const materials = { ...state.materials };
  for (const [m, n] of amounts(cost)) materials[m] = Math.max(0, (own(materials, m) ?? 0) - n);
  return { ...state, materials };
}

export function applyInventoryEvent(
  state: EngineInventoryState,
  e: AnyEventEnvelope,
): EngineInventoryState {
  if (fromDeletedChild(state._deleted, e)) return state;
  if (isEvent(e, 'material.produced')) {
    const produced = amounts(e.payload.materials);
    if (produced.length === 0) return state;
    const materials = { ...state.materials };
    for (const [m, n] of produced) materials[m] = (own(materials, m) ?? 0) + n;
    let producedByChild = state.producedByChild;
    if (e.childId !== null) {
      const key = childKey(e.childId);
      const mine: Recipe = { ...(own(state.producedByChild, key) ?? {}) };
      for (const [m, n] of produced) mine[m] = (own(mine, m) ?? 0) + n;
      producedByChild = { ...state.producedByChild, [key]: mine };
    }
    return { ...state, materials, producedByChild };
  }
  if (movesOf(e)) return state._moves ? state : { ...state, _moves: true };
  if (isEvent(e, 'building.placed')) {
    const id = e.payload.instanceId;
    const paid = own(state._paid, id);
    return {
      ...state,
      _paid: { ...state._paid, [id]: paid ?? false },
      _unpaid: { ...state._unpaid, [priceKey(id, e)]: paid !== undefined },
    };
  }
  if (isEvent(e, 'material.spent')) {
    const { materials: cost, purpose } = e.payload;
    const { kind, ref } = purpose;
    const paid = own(state._paid, ref);
    // For something else, or for the road, whose stones are a `build` too.
    if ((kind !== 'build' && kind !== 'project') || paid === undefined) return charge(state, cost);
    const key = priceKey(ref, e);
    const again = own(state._unpaid, key);
    const { [key]: _found, ...rest } = state._unpaid ?? {};
    const next = again === undefined ? state : { ...state, _unpaid: rest };
    // A `build` is a price by its kind. A `project` can be an upgrade: only one written with a
    // placement is a price, and only one after the first placement is a second price.
    if (state._moves && paid && (kind === 'build' || again)) return next;
    return charge({ ...next, _paid: { ...next._paid, [ref]: true } }, cost);
  }
  if (isEvent(e, 'child.deleted')) {
    const key = childKey(e.payload.childId);
    if (state._deleted?.includes(key)) return state;
    const { [key as ChildId]: _gone, ...rest } = state.producedByChild;
    return { ...state, producedByChild: rest, _deleted: [...(state._deleted ?? []), key].sort() };
  }
  return state;
}

export function foldInventory(events: readonly AnyEventEnvelope[]): EngineInventoryState {
  return sortEvents(events).reduce(applyInventoryEvent, initInventory());
}

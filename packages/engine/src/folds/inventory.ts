// foldInventory (02 §4.3): the family-wide Storehouse. Each material is clamped at 0, so a
// concurrent sibling spend can at worst make a build "free", never negative.
//
// From the first `building.moved` of a log on, a building's level-1 price is charged once (#358):
// a tablet that does not know moves can show a paid building as displaced and take its price
// again. Only a cost that is certainly such a price is ever left out (`isPrice`), and only when
// another was charged; every other cost is charged, an upgrade's always. A log without a move
// folds as it always did.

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
  /** The buildings placed so far, by instance id: whether the level-1 price was charged. */
  _paid?: Record<string, boolean>;
  /** Placements whose price has not come yet: when they were written, by instance and device id. */
  _unpaid?: Record<string, number>;
};

/**
 * How long after a placement its price can be written (ms). The app writes both at one time;
 * versions before #357 wrote the price straight after the placement.
 */
const PRICE_WITHIN = 10_000;

export function initInventory(): EngineInventoryState {
  return { materials: {}, producedByChild: {} };
}

const amounts = (r: Recipe): [string, number][] =>
  Object.entries(r)
    .filter((kv): kv is [string, number] => typeof kv[1] === 'number' && kv[1] > 0)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

const unpaidKey = (building: string, e: AnyEventEnvelope) => `${building}|${e.deviceId}`;

/** The state without the device's open placement of this building. */
function settled(state: EngineInventoryState, building: string, e: AnyEventEnvelope) {
  const key = unpaidKey(building, e);
  if (own(state._unpaid, key) === undefined) return state;
  const { [key]: _done, ...rest } = state._unpaid ?? {};
  return { ...state, _unpaid: rest };
}

/**
 * Whether a cost is certainly a building's level-1 price. A `build` is, by its kind, when its ref
 * is a building (a road stone is a `build` too). A `project` can be an upgrade: it is a price when
 * the same tablet placed the building just before, and has not upgraded it since.
 */
function isPrice(state: EngineInventoryState, e: AnyEventEnvelope): boolean {
  if (!isEvent(e, 'material.spent')) return false;
  const { kind, ref } = e.payload.purpose;
  if (kind === 'build') return own(state._paid, ref) !== undefined;
  if (kind !== 'project') return false;
  const placed = own(state._unpaid, unpaidKey(ref, e));
  return placed !== undefined && writtenAt(e) >= placed && writtenAt(e) - placed <= PRICE_WITHIN;
}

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
    return {
      ...state,
      _paid: { ...state._paid, [id]: own(state._paid, id) ?? false },
      _unpaid: { ...state._unpaid, [unpaidKey(id, e)]: writtenAt(e) },
    };
  }
  if (isEvent(e, 'building.upgraded')) return settled(state, e.payload.instanceId, e);
  if (isEvent(e, 'material.spent')) {
    const { materials: cost, purpose } = e.payload;
    if (!isPrice(state, e)) return charge(state, cost);
    const next = settled(state, purpose.ref, e);
    if (state._moves && own(state._paid, purpose.ref)) return next;
    return charge({ ...next, _paid: { ...next._paid, [purpose.ref]: true } }, cost);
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

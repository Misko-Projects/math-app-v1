// foldInventory (02 §4.3): the family-wide Storehouse. Each material is clamped at 0, so a
// concurrent sibling spend can at worst make a build "free", never negative.
//
// From the first `building.moved` of a log on, a building's level-1 price is charged once (#358):
// a tablet that does not know moves can show a paid building as displaced and take its price
// again. The log does not say which level a price is for, so it is read from its place: the first
// `material.spent` for a building after the same device placed it, and before it upgraded it.
// Such a price is left out only when the building was paid for already, with the same materials.
// Every other one is charged: a price may count twice, an upgrade is never free. A log without a
// move folds as it always did.

import type { AnyEventEnvelope, ChildId, InventoryState, Recipe } from '@number-island/shared';
import { isEvent, sortEvents } from './order';
import { own } from './records';
import { childKey, fromDeletedChild } from './tombstones';

/** Private bookkeeping (02 §5.8). */
export type EngineInventoryState = InventoryState & {
  /** The lower-case ids of tombstoned children (08 §4). */
  _deleted?: string[];
  /** Set once a building was moved. */
  _moves?: true;
  /** The level-1 price paid first for each building. */
  _prices?: Record<string, Recipe>;
  /** The placements whose price is still to come, as `<device id>|<building>`, in order. */
  _unpaid?: string[];
};

export function initInventory(): EngineInventoryState {
  return { materials: {}, producedByChild: {} };
}

const amounts = (r: Recipe): [string, number][] =>
  Object.entries(r)
    .filter((kv): kv is [string, number] => typeof kv[1] === 'number' && kv[1] > 0)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

const placement = (e: AnyEventEnvelope, building: string) => `${e.deviceId}|${building}`;

/** The state once no price is to come any more for that placement. */
function settled(state: EngineInventoryState, key: string): EngineInventoryState {
  if (!state._unpaid?.includes(key)) return state;
  const { _unpaid, ...rest } = state;
  const left = _unpaid.filter((k) => k !== key);
  return left.length > 0 ? { ...rest, _unpaid: left } : rest;
}

const sameAmounts = (a: Recipe, b: Recipe) =>
  JSON.stringify(amounts(a)) === JSON.stringify(amounts(b));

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
  if (isEvent(e, 'building.moved')) return state._moves ? state : { ...state, _moves: true };
  if (isEvent(e, 'building.placed')) {
    const key = placement(e, e.payload.instanceId);
    if (state._unpaid?.includes(key)) return state;
    return { ...state, _unpaid: [...(state._unpaid ?? []), key] };
  }
  if (isEvent(e, 'building.upgraded')) return settled(state, placement(e, e.payload.instanceId));
  if (isEvent(e, 'material.spent')) {
    const { materials: price, purpose } = e.payload;
    const key = placement(e, purpose.ref);
    const built = purpose.kind === 'build' || purpose.kind === 'project';
    let next = state;
    if (built && state._unpaid?.includes(key)) {
      next = settled(state, key);
      const first = own(state._prices, purpose.ref);
      if (!first) next = { ...next, _prices: { ...state._prices, [purpose.ref]: { ...price } } };
      else if (state._moves && sameAmounts(first, price)) return next;
    }
    const materials = { ...state.materials };
    for (const [m, n] of amounts(price)) materials[m] = Math.max(0, (own(materials, m) ?? 0) - n);
    return { ...next, materials };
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

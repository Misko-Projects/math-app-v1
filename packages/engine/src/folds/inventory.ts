// foldInventory (02 §4.3): the family-wide Storehouse. Each material is clamped at 0, so a
// concurrent sibling spend can at worst make a build "free", never negative.
//
// From the first `building.moved` of a log on, a building's level-1 price is charged once (#358):
// a tablet that does not know moves can show a paid building as displaced and take its price
// again. The log does not say which level a price is for, so it is read from what that device
// still owes for the building (`Bill`). A price is left out only when the device placed the
// building, owes no upgrade of it, and the building was paid for already with the same materials.
// Every other one is charged: a price may count twice, an upgrade is never free. A log without a
// move folds as it always did.

import type { AnyEventEnvelope, ChildId, InventoryState, Recipe } from '@number-island/shared';
import { movesOf } from './moves';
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
  /** What each device still owes, by `<device id>|<building>`; settled bills are dropped. */
  _bills?: Record<string, Bill>;
};

/** The costs to come for the events seen, in whatever order a clock put the two. */
interface Bill {
  /** 1: placed, its price is to come. Below 0: costs that came before what they are for. */
  price: number;
  /** Upgrades whose cost is to come. */
  upgrades: number;
}

export function initInventory(): EngineInventoryState {
  return { materials: {}, producedByChild: {} };
}

const amounts = (r: Recipe): [string, number][] =>
  Object.entries(r)
    .filter((kv): kv is [string, number] => typeof kv[1] === 'number' && kv[1] > 0)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

const billKey = (e: AnyEventEnvelope, building: string) => `${e.deviceId}|${building}`;
const billOf = (state: EngineInventoryState, key: string): Bill =>
  own(state._bills, key) ?? { price: 0, upgrades: 0 };

function withBill(state: EngineInventoryState, key: string, bill: Bill): EngineInventoryState {
  const { [key]: _old, ...others } = state._bills ?? {};
  const open = bill.price !== 0 || bill.upgrades !== 0;
  return { ...state, _bills: open ? { ...others, [key]: bill } : others };
}

/** The `ref` of a road stone's cost, which is for no building. */
const ROAD = 'road';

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
  if (movesOf(e)) return state._moves ? state : { ...state, _moves: true };
  if (isEvent(e, 'building.placed')) {
    const key = billKey(e, e.payload.instanceId);
    const { price, upgrades } = billOf(state, key);
    return withBill(state, key, { price: Math.min(price + 1, 1), upgrades });
  }
  if (isEvent(e, 'building.upgraded')) {
    // No price of a placement comes after an upgrade: a building placed again for nothing has none.
    const key = billKey(e, e.payload.instanceId);
    const { price, upgrades } = billOf(state, key);
    return withBill(state, key, { price: Math.min(price, 0), upgrades: upgrades + 1 });
  }
  if (isEvent(e, 'material.spent')) {
    const { materials: cost, purpose } = e.payload;
    let next = state;
    if (purpose.kind !== 'decor' && purpose.ref !== ROAD) {
      const key = billKey(e, purpose.ref);
      const { price, upgrades } = billOf(state, key);
      if (upgrades > 0) next = withBill(state, key, { price, upgrades: upgrades - 1 });
      else if (purpose.kind !== 'upgrade') {
        next = withBill(state, key, { price: price - 1, upgrades });
        const first = own(state._prices, purpose.ref);
        if (price === 1 && first && state._moves && sameAmounts(first, cost)) return next;
        if (price === 1 && !first)
          next = { ...next, _prices: { ...state._prices, [purpose.ref]: { ...cost } } };
      }
    }
    const materials = { ...state.materials };
    for (const [m, n] of amounts(cost)) materials[m] = Math.max(0, (own(materials, m) ?? 0) - n);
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

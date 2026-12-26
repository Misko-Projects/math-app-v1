// foldInventory (02 §4.3): the family-wide Storehouse. Each material is clamped at 0, so a
// concurrent sibling spend can at worst make a build "free", never negative.
//
// From the first `building.moved` of a log on, a building's level-1 price is charged once (#358):
// a tablet that does not know moves can show a paid building as displaced and take its price
// again. The log does not say which level a cost is for, but it holds a `building.upgraded` for
// every upgrade. So a cost is a second price only while the building has more costs than its
// first price and its upgrades explain (`secondPrices`), whatever order a clock put them in. When
// an upgrade shows up later than its cost, the cost left out is charged after all: a price may
// count twice, an upgrade is never free. A log without a move folds as it always did.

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
  /** What was written for each building, by instance id. */
  _bills?: Record<string, Bill>;
};

interface Bill {
  placed: number;
  upgraded: number;
  costs: number;
  /** The first cost no upgrade explained: the level-1 price. */
  price?: Recipe;
  /** Second prices found so far, each as much as `price`. */
  spared: number;
  /** What was charged for those that must count after all, as far as there was stock. */
  taken: Recipe[];
}

export function initInventory(): EngineInventoryState {
  return { materials: {}, producedByChild: {} };
}

const amounts = (r: Recipe): [string, number][] =>
  Object.entries(r)
    .filter((kv): kv is [string, number] => typeof kv[1] === 'number' && kv[1] > 0)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

const billOf = (state: EngineInventoryState, building: string): Bill =>
  own(state._bills, building) ?? { placed: 0, upgraded: 0, costs: 0, spared: 0, taken: [] };

const withBill = (state: EngineInventoryState, building: string, bill: Bill) => ({
  ...state,
  _bills: { ...state._bills, [building]: bill },
});

/** How many of a building's costs can only be second prices: each needs a second placement too. */
const secondPrices = ({ placed, upgraded, costs }: Bill) =>
  Math.min(placed - 1, costs - upgraded - 1);
/** How many are left out now. */
const leftOut = (bill: Bill) => bill.spared - bill.taken.length;

const sameAmounts = (a: Recipe, b: Recipe) =>
  JSON.stringify(amounts(a)) === JSON.stringify(amounts(b));

/** Charges a cost, as far as there is stock, and says what it took. */
function charge(state: EngineInventoryState, cost: Recipe) {
  const materials = { ...state.materials };
  const taken: Recipe = {};
  for (const [m, n] of amounts(cost)) {
    const had = own(materials, m) ?? 0;
    materials[m] = Math.max(0, had - n);
    taken[m] = Math.min(had, n);
  }
  return { state: { ...state, materials }, taken };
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
    const bill = billOf(state, e.payload.instanceId);
    return withBill(state, e.payload.instanceId, { ...bill, placed: bill.placed + 1 });
  }
  if (isEvent(e, 'building.upgraded')) {
    const old = billOf(state, e.payload.instanceId);
    const bill = { ...old, upgraded: old.upgraded + 1 };
    if (!bill.price || leftOut(bill) === 0 || leftOut(bill) <= secondPrices(bill))
      return withBill(state, e.payload.instanceId, bill);
    const { state: charged, taken } = charge(state, bill.price);
    return withBill(charged, e.payload.instanceId, { ...bill, taken: [...bill.taken, taken] });
  }
  if (isEvent(e, 'material.spent')) {
    const { materials: cost, purpose } = e.payload;
    if (purpose.kind === 'decor') return charge(state, cost).state;
    const old = billOf(state, purpose.ref);
    const bill = { ...old, costs: old.costs + 1 };
    if (!bill.price && bill.costs > bill.upgraded) bill.price = { ...cost };
    if (state._moves && leftOut(bill) < secondPrices(bill)) {
      const back = bill.taken.at(-1);
      if (back) {
        // One that had to count is explained now: what was taken for it goes back.
        const materials = { ...state.materials };
        for (const [m, n] of amounts(back)) materials[m] = (own(materials, m) ?? 0) + n;
        const next = { ...bill, taken: bill.taken.slice(0, -1) };
        return charge(withBill({ ...state, materials }, purpose.ref, next), cost).state;
      }
      if (purpose.kind !== 'upgrade' && bill.price && sameAmounts(bill.price, cost))
        return withBill(state, purpose.ref, { ...bill, spared: bill.spared + 1 });
    }
    return charge(withBill(state, purpose.ref, bill), cost).state;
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

// foldInventory (02 §4.3): the family-wide Storehouse. Each material is clamped at 0, so a
// concurrent sibling spend can at worst make a build "free", never negative.
//
// From the first `building.moved` of a log on, a building's level-1 price is charged once (#358):
// a tablet that does not know moves can show a paid building as displaced and take its price
// again. Only a `build` cost can be told to be such a price. The costs of a shared project all
// look alike (`project`, an upgrade's too), so none of them is left out. A log without a move folds
// as it always did: a cost that sorts before the gain it was paid from, because the tablets' clocks
// differ, is charged only as far as there is stock (02 §4.3 "One price").
//
// The units of a material are all alike, so whose a cost takes is a convention: the oldest first
// (#369; 02 §4.3 "Who made it"). A shared project names the makers of what it was paid with.

import type {
  AnyEventEnvelope,
  ChildId,
  InventoryState,
  MaterialId,
  Recipe,
} from '@number-island/shared';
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
  /** The buildings whose level-1 price was charged, by instance id. */
  _paid?: Record<string, true>;
  /** The units in stock, oldest first, in runs by who made them (null: nobody the log names). */
  _lots?: Record<MaterialId, Lot[]>;
};

type Lot = [maker: ChildId | null, units: number];

export function initInventory(): EngineInventoryState {
  return { materials: {}, producedByChild: {}, projectMakers: {} };
}

const amounts = (r: Recipe): [string, number][] =>
  Object.entries(r)
    .filter((kv): kv is [string, number] => typeof kv[1] === 'number' && kv[1] > 0)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

const mapValues = <V>(rec: Record<string, V>, f: (v: V) => V): Record<string, V> =>
  Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, f(v)]));

/** What a road stone's cost is for: a `build` too, but of no building (`ROAD_REF` in the app). */
const ROAD = 'road';

/** The stock without `cost`, as far as there is any, oldest units first, and who made those. */
function take(state: EngineInventoryState, cost: Recipe) {
  const makers = new Set<ChildId>();
  const materials = { ...state.materials };
  const _lots = { ...state._lots };
  for (const [m, n] of amounts(cost)) {
    let owed = n;
    materials[m] = Math.max(0, (own(materials, m) ?? 0) - n);
    _lots[m] = (own(_lots, m) ?? []).flatMap(([maker, units]): Lot[] => {
      const used = Math.min(owed, units);
      owed -= used;
      if (used > 0 && maker !== null) makers.add(maker);
      return used < units ? [[maker, units - used]] : [];
    });
  }
  return { left: { materials, _lots }, makers: [...makers] };
}

/**
 * The children who made what `cost` would take from the stock now, each once (in the order of
 * their ids, which compares nobody). Paid for a project, it would add exactly these to its makers.
 */
export const makersFor = (state: InventoryState, cost: Recipe): ChildId[] =>
  take(state, cost).makers.sort();

/** Charges a cost, as far as there is stock; `project` is the shared project it pays for. */
function charge(state: EngineInventoryState, cost: Recipe, project?: string): EngineInventoryState {
  const { left, makers } = take(state, cost);
  const next = { ...state, ...left };
  if (project === undefined) return next;
  const all = new Set([...(own(state.projectMakers, project) ?? []), ...makers]);
  return { ...next, projectMakers: { ...state.projectMakers, [project]: [...all].sort() } };
}

export function applyInventoryEvent(
  state: EngineInventoryState,
  e: AnyEventEnvelope,
): EngineInventoryState {
  if (fromDeletedChild(state._deleted, e)) return state;
  if (isEvent(e, 'material.produced')) {
    const produced = amounts(e.payload.materials);
    if (produced.length === 0) return state;
    const maker = e.childId === null ? null : childKey(e.childId);
    const materials = { ...state.materials };
    const _lots = { ...state._lots };
    for (const [m, n] of produced) {
      materials[m] = (own(materials, m) ?? 0) + n;
      const lots = own(_lots, m) ?? [];
      const last = lots.at(-1);
      _lots[m] =
        last?.[0] === maker ? [...lots.slice(0, -1), [maker, last[1] + n]] : [...lots, [maker, n]];
    }
    let producedByChild = state.producedByChild;
    if (maker !== null) {
      const mine: Recipe = { ...(own(state.producedByChild, maker) ?? {}) };
      for (const [m, n] of produced) mine[m] = (own(mine, m) ?? 0) + n;
      producedByChild = { ...state.producedByChild, [maker]: mine };
    }
    return { ...state, materials, producedByChild, _lots };
  }
  if (movesOf(e)) return state._moves ? state : { ...state, _moves: true };
  if (isEvent(e, 'material.spent')) {
    const { materials: cost, purpose } = e.payload;
    if (purpose.kind === 'project') return charge(state, cost, purpose.ref);
    // The price of a home or a workshop is known by what it is for alone, wherever it sorts.
    if (purpose.kind !== 'build' || purpose.ref === ROAD) return charge(state, cost);
    if (own(state._paid, purpose.ref)) return state._moves ? state : charge(state, cost);
    return charge({ ...state, _paid: { ...state._paid, [purpose.ref]: true } }, cost);
  }
  if (isEvent(e, 'child.deleted')) {
    const key = childKey(e.payload.childId);
    if (state._deleted?.includes(key)) return state;
    const { [key as ChildId]: _gone, ...rest } = state.producedByChild;
    return {
      ...state,
      producedByChild: rest,
      projectMakers: mapValues(state.projectMakers, (ids) => ids.filter((id) => id !== key)),
      // What they made stays in the Storehouse, as nobody's.
      _lots: mapValues(state._lots ?? {}, (lots) =>
        lots.map(([maker, units]): Lot => [maker === key ? null : maker, units]),
      ),
      _deleted: [...(state._deleted ?? []), key].sort(),
    };
  }
  return state;
}

export function foldInventory(events: readonly AnyEventEnvelope[]): EngineInventoryState {
  return sortEvents(events).reduce(applyInventoryEvent, initInventory());
}

// Who made what lies in the Storehouse now (#369; 02 §4.3 "Who made it"), by the inventory fold's own
// rule. Apart from the fold: no part of the app's first script.

import type { ChildId, InventoryState, MaterialId, Recipe } from '@number-island/shared';
import { type EngineInventoryState, take } from './inventory';
import { own } from './records';

/**
 * The children who made what `cost` would take from the stock now, each once (in the order of
 * their ids, which compares nobody). Paid as a project's first price, it would name exactly these.
 */
export const makersFor = (state: InventoryState, cost: Recipe): ChildId[] =>
  take(state, cost).makers;

/** How many of the units in stock these requests made. */
export const unitsLeft = (
  state: InventoryState,
  requests: readonly string[],
  material: MaterialId,
): number =>
  (own((state as EngineInventoryState)._lots ?? {}, material) ?? [])
    .filter(([, , request]) => request !== null && requests.includes(request))
    .reduce((sum, [, units]) => sum + units, 0);

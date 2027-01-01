// The Lighthouse pilot (#369), no part of the first script (02 §6a). The island loads it with its
// menu while the Lighthouse is not built, and keeps it for the stay (`hub.lamp`). So it is there
// before a request ends, or that request's box has no plan: nothing waits for it, and nothing is
// added to a box that shows. Without it every card and line is the general one.

import type { UnlockFacts } from '@number-island/engine/shell';
import type { GameData, InventoryState, IslandState, Recipe } from '@number-island/shared';
import type { DataStore } from '@/data/store';
import { LighthousePlan } from './LighthousePlan';
import { LighthouseReveal } from './LighthouseReveal';
import { type Delivery, deliveryOf, openPlan, reasonFor } from './rules';

export function createLamp(
  store: Pick<DataStore, 'island' | 'inventory'>,
  gameData: GameData,
  learners: UnlockFacts,
) {
  const plan = (island: IslandState, inventory: InventoryState) =>
    openPlan({ gameData, island, inventory, learners });
  /** What `brought` did for the Lighthouse, by this island and Storehouse. */
  const delivery = (
    island: IslandState,
    inventory: InventoryState,
    brought: Recipe,
  ): Delivery | null => deliveryOf(plan(island, inventory), inventory, brought);
  return {
    Plan: LighthousePlan,
    Reveal: LighthouseReveal,
    delivery,
    /** The same by what is stored now, for a request that has just been written. */
    delivered: async (brought: Recipe) =>
      delivery(await store.island(), await store.inventory(), brought),
    /** The one card of a new menu that says why, or null. */
    reason: (
      island: IslandState,
      inventory: InventoryState,
      ...menu: Parameters<typeof reasonFor> extends [unknown, ...infer Menu] ? Menu : never
    ) => reasonFor(plan(island, inventory), ...menu),
  };
}

export type Lamp = ReturnType<typeof createLamp>;

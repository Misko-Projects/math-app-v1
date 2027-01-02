// The Lighthouse pilot (#369), no part of the first script (02 §6a). The island fetches it as it plans
// its menu while the Lighthouse is not built, and keeps it for the stay (`hub.lamp`). Nothing waits
// for it: a menu that is ready first asks in the general words, a request that ends first has a box
// without a plan, and nothing is added to what shows.

import type { UnlockFacts } from '@number-island/engine/shell';
import type {
  ChildId,
  GameData,
  InventoryState,
  IslandState,
  NarrationKey,
  Recipe,
} from '@number-island/shared';
import type { DataStore } from '@/data/store';
import { LighthousePlan } from './LighthousePlan';
import { LighthouseReveal } from './LighthouseReveal';
import { type Delivery, deliveryOf, openPlan, reasonFor } from './rules';

/** What a card says instead of its request's own words, by the request's id. */
export type Words = Partial<Record<string, NarrationKey>>;

type Menu = Parameters<typeof reasonFor> extends [unknown, ...infer Rest] ? Rest : never;

/** What a request did for the Lighthouse now, with the code that shows it (on any island). */
export type Shown = Delivery & { Plan: typeof LighthousePlan };

/** The same as it arrived. */
export interface Arrived extends Shown {
  /** By this island and Storehouse, for all that came; as it arrived while they are not read. */
  now(
    island: IslandState | undefined,
    inventory: InventoryState | undefined,
    brought: Recipe,
  ): Shown | null;
}

export interface Lamp {
  Reveal: typeof LighthouseReveal;
  /** What `brought` did, by what is stored now: for a request just written. Null if unknown. */
  delivered(brought: Recipe): Promise<Arrived | null>;
  /** The one card of a new menu that says why, if any: its words by its request's id. */
  words(island: IslandState, inventory: InventoryState, ...menu: Menu): Words;
}

/** With what the unlock rules read of the children; null when that cannot be read. */
export async function createLamp(
  store: Pick<DataStore, 'island' | 'inventory'>,
  gameData: GameData,
  facts: () => Promise<UnlockFacts>,
  childId: ChildId,
): Promise<Lamp | null> {
  const learners = await facts().catch(() => null);
  if (!learners) return null;
  const plan = (island: IslandState, inventory: InventoryState) =>
    openPlan({ gameData, island, inventory, learners });
  const delivery = (island: IslandState, inventory: InventoryState, brought: Recipe) => {
    const did = deliveryOf(plan(island, inventory), inventory, brought, childId);
    return did && { ...did, Plan: LighthousePlan };
  };
  return {
    Reveal: LighthouseReveal,
    delivered: async (brought) => {
      try {
        const arrived = delivery(await store.island(), await store.inventory(), brought);
        if (!arrived) return null;
        // The island asks at every render: the last answer is kept while nothing has changed.
        let asked: readonly unknown[] = [];
        let answer: Shown | null = arrived;
        return {
          ...arrived,
          now: (...by) => {
            const [island, inventory, all] = by;
            if (!island || !inventory) return answer;
            if (by.some((x, i) => x !== asked[i])) answer = delivery(island, inventory, all);
            asked = by;
            return answer;
          },
        };
      } catch {
        return null;
      }
    },
    words: (island, inventory, ...menu) => {
      const reason = reasonFor(plan(island, inventory), ...menu);
      return reason ? { [reason.requestId]: reason.line } : {};
    },
  };
}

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
  MaterialId,
  NarrationKey,
  Recipe,
} from '@number-island/shared';
import type { DataStore } from '@/data/store';
import { LighthousePlan } from './LighthousePlan';
import { StepReveal } from './LighthouseReveal';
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
  Reveal: typeof StepReveal;
  /** What `brought` did, by what is stored now: for a request just written. Null if unknown. */
  delivered(brought: Recipe): Promise<Arrived | null>;
  /** The one card of a new menu that says why, if any: its words by its request's id. */
  words(island: IslandState, inventory: InventoryState, ...menu: Menu): Promise<Words>;
}

/** `facts`: what the unlock rules read of the children now, asked for each time. */
export function createLamp(
  store: Pick<DataStore, 'island' | 'inventory'>,
  gameData: GameData,
  facts: () => Promise<UnlockFacts>,
  childId: ChildId,
): Lamp {
  /** All this child ever made, by this Storehouse. */
  const made = (inventory: InventoryState): Recipe =>
    inventory.producedByChild[childId.toLowerCase() as ChildId] ?? {};
  return {
    Reveal: StepReveal,
    delivered: async (brought) => {
      try {
        const [learners, land, stock] = await Promise.all([
          facts(),
          store.island(),
          store.inventory(),
        ]);
        const delivery = (
          island: IslandState,
          inventory: InventoryState,
          all: Recipe,
          since?: Recipe,
        ): Shown | null => {
          const card = openPlan({ gameData, island, inventory, learners });
          const did = deliveryOf(card, inventory, all, childId, since);
          return did && { ...did, Plan: LighthousePlan };
        };
        const arrived = delivery(land, stock, brought);
        if (!arrived) return null;
        const before = made(stock);
        // The island asks at every render: the last answer is kept while nothing has changed.
        let asked: readonly unknown[] = [];
        let answer: Shown | null = arrived;
        return {
          ...arrived,
          now: (...by) => {
            const [island, inventory, all] = by;
            if (!island || !inventory) return answer;
            if (by.some((x, i) => x !== asked[i])) {
              const since = Object.entries(made(inventory)).map(([m, n]) => [
                m,
                Math.max(0, (n ?? 0) - (before[m as MaterialId] ?? 0)),
              ]);
              answer = delivery(island, inventory, all, Object.fromEntries(since));
            }
            asked = by;
            return answer;
          },
        };
      } catch {
        return null;
      }
    },
    words: async (island, inventory, ...menu) => {
      try {
        const card = openPlan({ gameData, island, inventory, learners: await facts() });
        const reason = reasonFor(card, ...menu);
        return reason ? { [reason.requestId]: reason.line } : {};
      } catch {
        return {};
      }
    },
  };
}

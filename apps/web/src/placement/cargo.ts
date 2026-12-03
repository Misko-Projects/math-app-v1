// The boxes become materials (05 §10 step 5; Refs #26 slice 26b): what the child sorted in the
// placement adventure is what the first build is made of.
//
// - Every box of the placement counts once (each seed once, as the replay counts it) and gives one
//   unit, whatever the answer: right, wrong and "not yet" give the same cargo, so the materials
//   never tell a child how they did.
// - The units come in a fixed order: the first home's recipe dealt out in turns (Shell Cottage
//   level 1, 5 stone and 3 light: stone, light, stone, light, stone, light, stone, stone, again).
// - A newcomer's cargo is at least the first build's recipe once a box is sorted (`floor`), so one
//   day's round always pays for it, a round cut short by a frustration stop included.
// - Written, not derived: the Storehouse and the build rules read the engine's inventory fold,
//   which counts `material.produced`. One payment holds what is owed, the cargo less every earlier
//   payment of the placement (`requestId` = the placement id, `workshopId` null), read again
//   inside the payment's own transaction: a round that synced in from another tablet arrives with
//   its payment and owes nothing more.

import { isEvent } from '@number-island/engine/shell';
import type { AnyEventEnvelope, ChildId, MaterialId, Recipe } from '@number-island/shared';
import type { DataStore } from '@/data/store';

/** A recipe dealt out in turns, one unit of each material while it has some left. */
export function dealOrder(recipe: Recipe): MaterialId[] {
  // The most-needed material first (ties by id), whatever order the recipe lists them in.
  const left = Object.entries(recipe)
    .map(([id, n]) => [id as MaterialId, n ?? 0] as const)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const counts = left.map(([, n]) => n);
  const out: MaterialId[] = [];
  for (let more = true; more; ) {
    more = false;
    left.forEach(([id], i) => {
      if ((counts[i] ?? 0) <= 0) return;
      counts[i] = (counts[i] ?? 0) - 1;
      out.push(id);
      more = true;
    });
  }
  return out;
}

const total = (recipe: Recipe): number =>
  Object.values(recipe).reduce<number>((sum, n) => sum + (n ?? 0), 0);

/** How many boxes of this placement the log holds (each seed once). */
export function sortedBoxes(events: readonly AnyEventEnvelope[], placementId: string): number {
  const seeds = new Set<number>();
  for (const e of events)
    if (isEvent(e, 'placement.probe') && e.payload.placementId === placementId)
      seeds.add(e.payload.seed);
  return seeds.size;
}

export interface CargoRule {
  /** The order the units come in (`dealOrder` of the first home's recipe). */
  order: readonly MaterialId[];
  /** The least cargo once a box is sorted (a newcomer: the first build's recipe), in units. */
  floor: number;
}

/** What the sorted boxes of `placementId` give, in all. */
export function placementCargo(
  events: readonly AnyEventEnvelope[],
  placementId: string,
  rule: CargoRule,
): Recipe {
  const boxes = sortedBoxes(events, placementId);
  if (boxes === 0 || rule.order.length === 0) return {};
  const units = Math.max(boxes, rule.floor);
  const out: Recipe = {};
  for (let i = 0; i < units; i++) {
    const id = rule.order[i % rule.order.length] as MaterialId;
    out[id] = (out[id] ?? 0) + 1;
  }
  return out;
}

/** What the placement's payments have given so far. */
export function cargoPaid(events: readonly AnyEventEnvelope[], placementId: string): Recipe {
  const out: Recipe = {};
  for (const e of events) {
    if (!isEvent(e, 'material.produced')) continue;
    if (e.payload.requestId !== placementId || e.payload.workshopId !== null) continue;
    for (const [id, n] of Object.entries(e.payload.materials))
      out[id as MaterialId] = (out[id as MaterialId] ?? 0) + (n ?? 0);
  }
  return out;
}

/** What is still owed: the cargo less what was paid, per material (never below 0). */
export function cargoOwed(
  events: readonly AnyEventEnvelope[],
  placementId: string,
  rule: CargoRule,
): Recipe {
  const cargo = placementCargo(events, placementId, rule);
  const paid = cargoPaid(events, placementId);
  const out: Recipe = {};
  for (const [id, n] of Object.entries(cargo)) {
    const owed = (n ?? 0) - (paid[id as MaterialId] ?? 0);
    if (owed > 0) out[id as MaterialId] = owed;
  }
  return out;
}

/**
 * The cargo rule for a child: always the first home's order (so 13 units are exactly the
 * cottage's level 2: 8 stone and 5 light); the floor, a newcomer's first build, in units.
 */
export function cargoRule(firstHome: Recipe, floor: Recipe | null): CargoRule {
  return { order: dealOrder(firstHome), floor: floor ? total(floor) : 0 };
}

class PaidMeanwhile extends Error {}

/**
 * Pays what the placement's boxes still owe, as one `material.produced`; resolves what it paid
 * (empty when nothing was owed). The owed amount is read again inside the write's transaction:
 * if a payment or a box came in meanwhile (another tablet synced), it is worked out again.
 */
export async function payCargo(
  store: Pick<DataStore, 'events' | 'appendBatch' | 'db'>,
  childId: ChildId,
  placementId: string,
  rule: CargoRule,
  sessionId: string | null,
): Promise<Recipe> {
  for (let tries = 0; tries < 3; tries++) {
    const owed = cargoOwed(await store.events(), placementId, rule);
    if (Object.keys(owed).length === 0) return {};
    try {
      await store.appendBatch(
        [
          {
            type: 'material.produced',
            payload: { sessionId, requestId: placementId, workshopId: null, materials: owed },
          },
        ],
        {
          childId,
          guard: async () => {
            const now = await store.db.events
              .where('type')
              .anyOf('material.produced', 'placement.probe')
              .toArray();
            const again = cargoOwed(now as AnyEventEnvelope[], placementId, rule);
            if (JSON.stringify(again) !== JSON.stringify(owed)) throw new PaidMeanwhile();
          },
        },
      );
      return owed;
    } catch (e) {
      if (!(e instanceof PaidMeanwhile)) throw e;
    }
  }
  return {};
}

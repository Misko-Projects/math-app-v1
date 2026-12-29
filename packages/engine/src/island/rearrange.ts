// A free rearrangement for an island that is packed too tightly (05 §6 and 02 §5.6, "Rearranging
// the island"; #359): which buildings to move, and where to, so that every building still to come
// has a place again. It is for the island that no single move repairs; one building at a time is
// the Move screen's work (#358).
//
// - **Blocked** and **repaired** are the survey's words (`sites.ts`): blocked when its `outcome` is
//   `impossible`, repaired when it is `feasible`. `unknown` is neither. A building that is paid for
//   and lost its plots stands nowhere, so it is one still to come.
// - **Which plan:** the fewest buildings moved; of those the fewest plots travelled (columns plus
//   rows, over all of them); of those the first in one fixed order (the buildings as the game data
//   lists them, each building's nearest places first, then rows from the back, west to east). So
//   nothing is moved that need not be, and only the layout and the data decide, never what
//   happened when.
// - **All at once:** a place is free when it is clear after every move of the plan, so two
//   buildings may take each other's plots.
// - **Exact or nothing:** with k buildings lifted off the island, `packing` says whether they and
//   everything still to come fit. It goes through every choice of 1 building, of 2, and so on. A
//   plan is therefore proven to be the smallest, and a search that runs out of steps gives none.
//
// Pure and deterministic: the work is bounded by counted steps (`REARRANGE_BUDGET`), never by time.

import type { BuildingMove, Plot } from '@number-island/shared';
import { packing, type SiteOutcome, TAKEN } from './packing';
import { landOf, ordersTo, type SiteData, type SiteIsland, surveySites } from './sites';

export interface RearrangeBudget {
  /** The most steps of one search (one order, one choice of buildings). */
  search: number;
  /** The most steps in all: those of the searches, and one for each place tried. */
  total: number;
}
/** 02 §5.6 has what this finds and how long it takes. */
export const REARRANGE_BUDGET: RearrangeBudget = { search: 2_000, total: 30_000 };

export type Rearrangement =
  /** Every building still to come has a place. */
  | { kind: 'not-blocked' }
  /** The survey could not tell whether they do: nothing to repair is proven. */
  | { kind: 'unsettled' }
  /** Moving one building is enough to repair the island. */
  | { kind: 'one-move' }
  /** The moves that repair it, two or more, all to be made at once. */
  | { kind: 'plan'; moves: readonly BuildingMove[] }
  /** Blocked, and no plan was found: there is none, or the steps ran out. Which is not said. */
  | { kind: 'not-found' };

/** A building that stands. */
interface Standing {
  instanceId: string;
  plot: Plot;
  w: number;
  h: number;
}

/** Places tried between two pauses. */
const PAUSE = 64;

/**
 * Finds the rearrangement, a little at a time: it pauses after every search and inside long ones,
 * so a page can answer a finger in between. Where it pauses changes nothing. The first turn is the
 * survey of the island, as Build reads it: that one does not pause, and has the limits of its own
 * (`SITE_BUDGET`).
 */
export function* rearrange(
  data: SiteData,
  island: SiteIsland,
  budget: RearrangeBudget = REARRANGE_BUDGET,
): Generator<void, Rearrangement, void> {
  const survey = surveySites(data, island);
  if (survey.outcome === 'feasible') return { kind: 'not-blocked' };
  const orders = ordersTo(data, island, data.island.rings.length);
  if (survey.outcome === 'unknown' || orders === null) return { kind: 'unsettled' };
  let steps = survey.steps();
  yield;

  const [width, height] = data.island.grid;
  const lastRing = data.island.rings.length - 1;
  /** The last ring that is open: a building that stands moves on open land only. */
  const open = island.ringsUnlocked - 1;
  const standing: Standing[] = data.buildings.flatMap(({ id, footprint: [w, h] }) =>
    Object.entries(island.buildings)
      .filter(([, b]) => b.buildingId === id)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([instanceId, { plot }]) => ({ instanceId, plot, w, h })),
  );
  const built = new Set(Object.values(island.buildings).map((b) => b.buildingId));
  const toCome = data.buildings.filter((b) => !built.has(b.id));
  const cellsAt = (cell: number, { w, h }: Pick<Standing, 'w' | 'h'>): number[] => {
    const out: number[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push(cell + y * width + x);
    return out;
  };

  /** Whether the `lifted` buildings (on open land) and everything still to come fit on `ring`. */
  function* fit(ring: Uint8Array, lifted: readonly Standing[]): Generator<void, SiteOutcome, void> {
    let outcome: SiteOutcome = 'impossible';
    for (const order of orders ?? []) {
      const left = Math.min(budget.search, budget.total - steps);
      if (left <= 0) return 'unknown';
      const pieces = [
        ...toCome.map(({ id, footprint: [w, h] }) => ({
          id,
          w,
          h,
          limit: Math.min(order[id] ?? lastRing, lastRing),
        })),
        ...lifted.map(({ instanceId, w, h }) => ({ id: `moved ${instanceId}`, w, h, limit: open })),
      ];
      const found = yield* packing({ width, height, ring }, pieces, left);
      steps += found.steps;
      if (found.outcome === 'feasible') return 'feasible';
      if (found.outcome === 'unknown') outcome = 'unknown';
    }
    return outcome;
  }
  /** The land with these buildings lifted off it. */
  const without = (lifted: readonly Standing[]): Uint8Array => {
    const gone = new Set(lifted.map((b) => b.instanceId));
    const rest = Object.entries(island.buildings).filter(([id]) => !gone.has(id));
    return landOf(data, { ...island, buildings: Object.fromEntries(rest) }).ring;
  };
  const clear = (ring: Uint8Array, cells: readonly number[]) =>
    cells.every((c) => (ring[c] as number) <= open);

  /** The other places for each of `lifted`, the nearest first. */
  const placesFor = (lifted: readonly Standing[], ring: Uint8Array) =>
    lifted.map((b) => {
      const places: { cells: number[]; to: Plot; far: number }[] = [];
      for (let y = 0; y + b.h <= height; y++) {
        for (let x = 0; x + b.w <= width; x++) {
          const far = Math.abs(x - b.plot[0]) + Math.abs(y - b.plot[1]);
          const cells = cellsAt(y * width + x, b);
          if (far > 0 && clear(ring, cells)) places.push({ cells, to: [x, y], far });
        }
      }
      // Of the same distance, in the order they were found: rows from the back, west to east.
      return places.sort((p, q) => p.far - q.far);
    });

  for (let count = 1; count <= standing.length; count++) {
    const choices: {
      lifted: Standing[];
      ring: Uint8Array;
      places: ReturnType<typeof placesFor>;
    }[] = [];
    for (const lifted of choose(standing, count)) {
      const ring = without(lifted);
      const outcome = yield* fit(ring, lifted);
      yield;
      if (outcome === 'unknown') return { kind: 'not-found' };
      if (outcome === 'impossible') continue;
      if (count === 1) return { kind: 'one-move' };
      choices.push({ lifted, ring, places: placesFor(lifted, ring) });
    }
    if (choices.length === 0) continue;

    /** Layouts already shown to leave something without a place. */
    const dead = new Set<string>();
    for (let travelled = count; travelled <= count * (width + height); travelled++) {
      for (const { lifted, ring: start, places } of choices) {
        /** Places for the `i`th building on, `left` plots away in all. */
        function* put(
          i: number,
          left: number,
          ring: Uint8Array,
        ): Generator<void, readonly BuildingMove[] | 'unknown' | null, void> {
          const b = lifted[i];
          if (!b) {
            const key = String.fromCharCode(...ring);
            if (dead.has(key)) return null;
            const outcome = yield* fit(ring, []);
            yield;
            if (outcome === 'impossible') dead.add(key);
            return outcome === 'feasible' ? [] : outcome === 'unknown' ? 'unknown' : null;
          }
          const others = count - i - 1;
          for (const { cells, to, far } of places[i] ?? []) {
            // Every other one goes at least one plot, and the last one goes all that is left.
            if (far > left - others) break;
            if (others === 0 && far < left) continue;
            steps += 1;
            if (steps >= budget.total) return 'unknown';
            if (steps % PAUSE === 0) yield;
            if (!clear(ring, cells)) continue;
            const next = ring.slice();
            for (const c of cells) next[c] = TAKEN;
            const rest = yield* put(i + 1, left - far, next);
            if (rest === 'unknown') return rest;
            if (rest)
              return [{ instanceId: b.instanceId, from: [b.plot[0], b.plot[1]], to }, ...rest];
          }
          return null;
        }
        const moves = yield* put(0, travelled, start);
        if (moves === 'unknown') return { kind: 'not-found' };
        if (moves) return { kind: 'plan', moves };
      }
    }
  }
  return { kind: 'not-found' };
}

/** Every choice of `count` of the `items`, in their order. */
function* choose<T>(items: readonly T[], count: number, from = 0): Generator<T[], void, void> {
  if (count === 0) {
    yield [];
    return;
  }
  for (let i = from; i <= items.length - count; i++)
    for (const rest of choose(items, count - 1, i + 1)) yield [items[i] as T, ...rest];
}

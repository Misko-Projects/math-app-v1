// A reachable site for every building (05 §6 and 02 §5.6, "A place for every building"; #357).
// A family can move a building (#358) but should never have to, so a legal plot can be a trap:
// seven buildings on legal plots once left the Lighthouse no 2 × 2 site, and with it no way to the
// land beyond. This says, before a building is placed, which plots leave a place for everything
// still to come.
//
// - **What counts as possible.** Everything but the plots is taken to come in time: the road gets
//   as long as its open land allows, every skill is reached, residents move in, materials are
//   made. So "no place now" on a small island is no problem while the island can still grow.
// - **An expansion order** (`Limits`). A ring opens when its rule holds, so what the rule names,
//   and whatever those buildings themselves wait for, has to stand on the rings before it. The
//   rules offer alternatives (the Bridge second, or the Festival Stage second); each is one order.
// - **The plan.** The first order, as `island.yaml` lists them, that still has a place for every
//   building. A placement is safe when that order still has one after it. Keeping one named order,
//   not just any, means the plan never comes to depend on a later alternative (the Festival Stage
//   waits for a grade 2 skill, the Bridge does not) while the first one could have been kept; and
//   its next building always has a safe plot, which a rule that kept every order could not promise.
//
// This is for a family's own next placement only. The island fold never asks it: every event of
// the log, old or incoming, applies as 02 §4.3 says.
//
// Pure and deterministic: the work is bounded by counted steps (`SITE_BUDGET`), never by time.

import type { BuildingId, GameData, IslandState, Plot, UnlockRule } from '@number-island/shared';
import { fits, type Land, type Piece, packPieces, type SiteOutcome, TAKEN } from './packing';

export type { SiteOutcome } from './packing';

export type SiteData = Pick<GameData, 'buildings' | 'residents' | 'island'>;
export type SiteIsland = Pick<
  IslandState,
  'ringsUnlocked' | 'roadLength' | 'buildings' | 'residents'
>;

export interface SiteBudget {
  /** The most steps of one search (one order, one layout). */
  search: number;
  /** The most steps of all the searches for one building (every plot it fits on). */
  building: number;
}
/**
 * What a survey may spend. In 1,200 simulated games, played to help and to harm, the longest search
 * took 3,323 steps and the longest building 12,911; 02 §5.6 has the measured times.
 */
export const SITE_BUDGET: SiteBudget = { search: 6_000, building: 16_000 };

/** One expansion order: building → the last ring it may stand on. The others may stand anywhere. */
export type Limits = Readonly<Record<BuildingId, number>>;

/** Whether everything `a` asks for is asked for by `b` too, at least as early. */
const asksNoMore = (a: Limits, b: Limits) =>
  Object.entries(a).every(([id, limit]) => (b[id] ?? Number.POSITIVE_INFINITY) <= limit);

/** The alternatives that ask for no more than another one does, in their order. */
const leanest = (all: readonly Limits[]) =>
  all.filter(
    (l, i) => !all.some((o, k) => k !== i && asksNoMore(o, l) && (k < i || !asksNoMore(l, o))),
  );

/** Both at once: every pair of alternatives, each building at the earlier of its two limits. */
const both = (a: readonly Limits[], b: readonly Limits[]) =>
  leanest(
    a.flatMap((x) =>
      b.map((y) => {
        const out: Record<BuildingId, number> = { ...x };
        for (const [id, limit] of Object.entries(y)) out[id] = Math.min(out[id] ?? limit, limit);
        return out;
      }),
    ),
  );

const keyOf = (plot: Plot) => `${plot[0]},${plot[1]}`;

/**
 * What still has to be built for `rule` to hold while only the first `rings` rings are open, as
 * alternatives (none: it cannot hold then). Null when the rule is of a kind this cannot plan for
 * (two or more residents still to come): then nothing is known.
 */
function needsFor(
  data: SiteData,
  island: SiteIsland,
  rule: UnlockRule,
  rings: number,
): readonly Limits[] | null {
  const built = new Set(Object.values(island.buildings).map((b) => b.buildingId));
  const ringOf = new Map(
    data.island.rings.flatMap((r, i) => r.plots.map((p) => [keyOf(p), i] as const)),
  );
  let known = true;
  const need = (r: UnlockRule, waiting: readonly BuildingId[]): readonly Limits[] => {
    if ('all' in r) {
      return r.all.reduce<readonly Limits[]>((acc, part) => both(acc, need(part, waiting)), [{}]);
    }
    if ('any' in r) return leanest(r.any.flatMap((part) => need(part, waiting)));
    if ('building' in r) {
      // A level is only a matter of materials once the building stands.
      if (built.has(r.building)) return [{}];
      const def = data.buildings.find((b) => b.id === r.building);
      if (!def || waiting.includes(def.id)) return [];
      return both([{ [def.id]: rings - 1 }], need(def.unlock, [...waiting, def.id]));
    }
    if ('roadLength' in r) {
      if (island.roadLength >= r.roadLength) return [{}];
      // The road reaches a stone when its plot, and every plot before it, is on open land.
      for (const stone of data.island.road) {
        if ((ringOf.get(keyOf(stone.plot)) ?? rings) >= rings) return [];
        if (stone.n >= r.roadLength) return [{}];
      }
      return [];
    }
    if ('residentCount' in r) {
      const missing = r.residentCount - Object.keys(island.residents).length;
      if (missing <= 0) return [{}];
      if (missing > 1) {
        known = false;
        return [];
      }
      return leanest(
        data.residents.flatMap(({ id, arrival }) =>
          arrival.via === 'start' || id in island.residents ? [] : need(arrival.unlock, waiting),
        ),
      );
    }
    // `start`, and what a learner reaches by playing.
    return [{}];
  };
  const out = need(rule, []);
  return known ? out : null;
}

/** The orders in which rings can open up to `rings` of them; null when that is not known. */
export function ordersTo(
  data: SiteData,
  island: SiteIsland,
  rings: number,
): readonly Limits[] | null {
  let orders: readonly Limits[] = [{}];
  for (const [i, ring] of data.island.rings.slice(0, rings).entries()) {
    if (i < island.ringsUnlocked) continue;
    const need = needsFor(data, island, ring.unlock, i);
    if (need === null) return null;
    orders = both(orders, need);
  }
  return orders;
}

/** The land without the road's plots and the plots of the buildings that stand. */
export function landOf(data: SiteData, island: SiteIsland): Land {
  const [width, height] = data.island.grid;
  const ring = new Uint8Array(width * height).fill(TAKEN);
  const set = (x: number, y: number, value: number) => {
    if (x >= 0 && x < width && y >= 0 && y < height) ring[y * width + x] = value;
  };
  data.island.rings.forEach((r, i) => {
    for (const [x, y] of r.plots) set(x, y, i);
  });
  // Off every plot the road will ever use, laid or not.
  for (const s of data.island.road) set(s.plot[0], s.plot[1], TAKEN);
  for (const b of Object.values(island.buildings)) {
    const [w, h] = data.buildings.find((d) => d.id === b.buildingId)?.footprint ?? [1, 1];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) set(b.plot[0] + x, b.plot[1] + y, TAKEN);
  }
  return { width, height, ring };
}

/**
 * Whether a building has a place now, and why not when it has none.
 * - `open`: there is a place to offer (`offers`).
 * - `later`: nothing fits now, and there is a place once the island has grown.
 * - `held`: it fits, but every place it fits is one the plan needs for another building. Its own
 *   place in the plan is on land that is not open yet, so growing the island ends this too.
 * - `blocked`: proven: no place now, and none however the island grows.
 * - `unknown`: nothing fits now, and the search could not tell whether anything ever will.
 */
export type SiteState = 'open' | 'later' | 'held' | 'blocked' | 'unknown';

export interface SiteSurvey {
  /**
   * Whether every building still to come can get a place. `unknown` is not `impossible`: nothing
   * is refused and nothing is explained away because of it.
   */
  outcome: SiteOutcome;
  /** One plan that places them all (building → top-left plot), when `feasible`. */
  plan: Readonly<Record<BuildingId, Plot>> | null;
  /**
   * The buildings that have to stand on the land open now for the next ring to open, with what
   * they wait for themselves: the plan's; without a plan, those of the first way there is room
   * for. Null when no such way is known.
   */
  readonly opensNext: readonly BuildingId[] | null;
  /**
   * What placing `buildingId` on `plot` does to the plan: `feasible` keeps it, `impossible` is
   * proven to end it, `unknown` is neither. On an island without a plan it is never `impossible`:
   * no single placement is what blocks it, so nothing that was legal is taken away.
   * The plot must be a legal one (`legal`). The answer is the same whatever else was asked.
   */
  after(buildingId: BuildingId, plot: Plot): SiteOutcome;
  /** Every plot where the building fits now (05 §6), rows from the back, west to east. */
  legal(buildingId: BuildingId): readonly Plot[];
  /** Whether it has a place now, and why not when it has none. */
  state(buildingId: BuildingId): SiteState;
  /**
   * The plots to offer for it now: every legal one that does not end the plan, the proven ones
   * first, then the ones not settled. Without a plan, every legal one.
   */
  offers(buildingId: BuildingId): readonly Plot[];
  /** The steps spent so far. */
  steps(): number;
}

/**
 * Reads the island once and answers for every building still to come. Answers are worked out when
 * asked for and remembered. The plan and each building have at most `budget.building` steps, and
 * what they had no steps left for is `unknown`.
 */
export function surveySites(
  data: SiteData,
  island: SiteIsland,
  budget: SiteBudget = SITE_BUDGET,
): SiteSurvey {
  const land = landOf(data, island);
  const { width, height } = land;
  const lastRing = data.island.rings.length - 1;
  const built = new Set(Object.values(island.buildings).map((b) => b.buildingId));
  const toCome = data.buildings.filter((b) => !built.has(b.id));
  const defOf = (id: BuildingId) => data.buildings.find((b) => b.id === id);
  const cellOf = (plot: Plot) => plot[1] * width + plot[0];
  const plotOf = (cell: number): Plot => [cell % width, Math.floor(cell / width)];
  /** Steps left to spend. Each question has its own, so no answer depends on what else was asked. */
  interface Purse {
    left: number;
  }
  let spent = 0;

  const covered = (cell: number, [w, h]: readonly [number, number]): number[] => {
    const out: number[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push(cell + y * width + x);
    return out;
  };
  const search = (
    purse: Purse,
    on: Land,
    buildings: typeof toCome,
    order: Limits,
    last = lastRing,
  ) => {
    const pieces: Piece[] = buildings.map((b) => ({
      id: b.id,
      w: b.footprint[0],
      h: b.footprint[1],
      limit: Math.min(order[b.id] ?? last, last),
    }));
    const found = packPieces(on, pieces, Math.min(budget.search, purse.left));
    purse.left -= found.steps;
    spent += found.steps;
    return found;
  };
  /** The first order with a place for everything, or what is known when there is none. */
  const firstPlan = (
    purse: Purse,
    on: Land,
    buildings: typeof toCome,
    orders: readonly Limits[] | null,
  ) => {
    let outcome: SiteOutcome = orders === null ? 'unknown' : 'impossible';
    for (const order of orders ?? []) {
      const found = search(purse, on, buildings, order);
      if (found.places) return { outcome: 'feasible' as const, order, places: found.places };
      if (found.outcome === 'unknown') outcome = 'unknown';
    }
    return { outcome, order: null, places: null };
  };

  const main = firstPlan(
    { left: budget.building },
    land,
    toCome,
    ordersTo(data, island, data.island.rings.length),
  );
  type Places = ReadonlyMap<string, number>;
  const clearOf = (plans: readonly Places[], id: BuildingId, cells: readonly number[]) =>
    plans.some((plan) =>
      [...plan].every(([other, at]) => {
        const def = other === id ? undefined : defOf(other);
        return !def || covered(at, def.footprint).every((c) => !cells.includes(c));
      }),
    );

  /** The orders left once `id` stands that ask for no more than the plan's order did. */
  const ordersAfter = new Map<BuildingId, readonly Limits[] | null>();
  const keeping = (id: BuildingId, order: Limits): readonly Limits[] | null => {
    const known = ordersAfter.get(id);
    if (known !== undefined) return known;
    const { [id]: _placed, ...rest } = order;
    const stands = {
      buildingId: id,
      plot: [0, 0] as Plot,
      level: 1 as const,
      placedBy: null,
      ts: 0,
    };
    const next = { ...island, buildings: { ...island.buildings, [id]: stands } };
    const orders = ordersTo(data, next, data.island.rings.length);
    const out = orders?.filter((o) => asksNoMore(o, rest)) ?? null;
    ordersAfter.set(id, out);
    return out;
  };

  const legal = (id: BuildingId): readonly Plot[] => {
    const def = defOf(id);
    if (!def) return [];
    const out: Plot[] = [];
    for (let cell = 0; cell < land.ring.length; cell++) {
      if (fits(land, cell, def.footprint[0], def.footprint[1], island.ringsUnlocked - 1))
        out.push(plotOf(cell));
    }
    return out;
  };

  /**
   * The answers for one building, worked out plot by plot in the order of `legal` until the one
   * asked for is there, with steps of its own. So a plot's answer depends on the island and the
   * building only: a confirmation, which asks about one plot of a new survey, always repeats what
   * the preview of the same island said.
   */
  interface Answers {
    plots: readonly Plot[];
    outcomes: SiteOutcome[];
    purse: Purse;
    /** Plans found so far for the main order: a plot clear of one of them needs no search. */
    plans: Places[];
  }
  const answers = new Map<BuildingId, Answers>();
  /**
   * The first building still to come that is alike: the same size, and the same orders left once
   * it stands. An order left once `id` stands never names `id`, so two buildings with the same
   * orders are named in none of them. They can swap places in any plan, and one search does for both.
   */
  const firstOf = new Map<string, BuildingId>();
  const kindOf = new Map<BuildingId, string>();
  const alike = (id: BuildingId, order: Limits): BuildingId => {
    if (kindOf.size === 0) {
      for (const b of toCome) {
        const kind = JSON.stringify([b.footprint, keeping(b.id, order)]);
        kindOf.set(b.id, kind);
        if (!firstOf.has(kind)) firstOf.set(kind, b.id);
      }
    }
    return firstOf.get(kindOf.get(id) ?? '') ?? id;
  };
  const answersFor = (id: BuildingId): Answers => {
    let known = answers.get(id);
    if (!known) {
      known = {
        plots: legal(id),
        outcomes: [],
        purse: { left: budget.building },
        plans: main.places ? [main.places] : [],
      };
      answers.set(id, known);
    }
    return known;
  };
  const settle = (id: BuildingId, order: Limits, cells: readonly number[], of: Answers) => {
    if (clearOf(of.plans, id, cells)) return 'feasible';
    const ring = land.ring.slice();
    for (const c of cells) ring[c] = TAKEN;
    const rest = toCome.filter((b) => b.id !== id);
    const found = firstPlan(of.purse, { width, height, ring }, rest, keeping(id, order));
    // With this building where it was tried, it is a plan for the island as it is now: unless
    // it leans on land the placement itself opens early (a shared project).
    if (found.places && asksNoMore(order, { ...found.order, [id]: -1 }))
      of.plans.push(new Map(found.places).set(id, cells[0] as number));
    return found.outcome;
  };
  const after = (buildingId: BuildingId, plot: Plot): SiteOutcome => {
    if (main.order === null || !defOf(buildingId)) return 'unknown';
    const id = alike(buildingId, main.order);
    const def = defOf(id) as (typeof toCome)[number];
    const of = answersFor(id);
    const at = of.plots.findIndex((p) => p[0] === plot[0] && p[1] === plot[1]);
    for (let i = of.outcomes.length; i <= at; i++) {
      const cells = covered(cellOf(of.plots[i] as Plot), def.footprint);
      of.outcomes.push(settle(id, main.order, cells, of));
    }
    return of.outcomes[at] ?? 'unknown';
  };

  /** Whether this one building can ever stand, whatever becomes of the others. */
  const ever = (id: BuildingId): SiteOutcome => {
    const def = defOf(id);
    if (!def) return 'unknown';
    let outcome: SiteOutcome = 'impossible';
    const purse = { left: budget.building };
    // With each number of rings: only what opens them, what it waits for, and the building.
    for (let rings = island.ringsUnlocked; rings <= data.island.rings.length; rings++) {
      const opened = ordersTo(data, island, rings);
      const unlocked = needsFor(data, island, def.unlock, rings);
      const orders = opened && unlocked && both(both(opened, unlocked), [{ [id]: rings - 1 }]);
      if (orders === null) outcome = 'unknown';
      for (const order of orders ?? []) {
        const needed = toCome.filter((b) => b.id in order);
        const found = search(purse, land, needed, order, rings - 1).outcome;
        if (found === 'feasible') return 'feasible';
        if (found === 'unknown') outcome = 'unknown';
      }
    }
    return outcome;
  };

  /** Without a plan: what the first way to the next ring needs that has a place for all of it. */
  const firstWay = (): readonly BuildingId[] | null => {
    if (island.ringsUnlocked > lastRing) return null;
    const purse = { left: budget.building };
    for (const order of ordersTo(data, island, island.ringsUnlocked + 1) ?? []) {
      const needed = toCome.filter((b) => b.id in order);
      if (search(purse, land, needed, order).places) return needed.map((b) => b.id);
    }
    return null;
  };
  let way: readonly BuildingId[] | null | undefined;

  const states = new Map<BuildingId, SiteState>();
  const stateOf = (id: BuildingId): SiteState => {
    const plots = legal(id);
    if (plots.length > 0) {
      const open = main.order === null || plots.some((p) => after(id, p) !== 'impossible');
      return open ? 'open' : 'held';
    }
    const can = main.order === null ? ever(id) : 'feasible';
    return can === 'feasible' ? 'later' : can === 'impossible' ? 'blocked' : 'unknown';
  };

  return {
    outcome: main.outcome,
    plan:
      main.places && Object.fromEntries([...main.places].map(([id, cell]) => [id, plotOf(cell)])),
    get opensNext() {
      if (way === undefined) {
        const { order } = main;
        way = order
          ? toCome.map((b) => b.id).filter((id) => (order[id] ?? lastRing) < island.ringsUnlocked)
          : firstWay();
      }
      return way;
    },
    after,
    legal,
    state: (id) => {
      const state = states.get(id) ?? stateOf(id);
      states.set(id, state);
      return state;
    },
    offers: (id) => {
      const plots = legal(id);
      if (main.order === null) return plots;
      const of = (outcome: SiteOutcome) => plots.filter((p) => after(id, p) === outcome);
      return [...of('feasible'), ...of('unknown')];
    },
    steps: () => spent,
  };
}

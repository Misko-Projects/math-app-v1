// A free rearrangement for an island packed too tightly (05 §6, 02 §5.6; #359), on the live game
// data and through the real island fold: the two layouts of the issue, layouts that need more, and
// random games. Longer runs of the same games are in the pull request.

import type { BuildingId, BuildingMove, GameData, Plot } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { displacedPlacements, foldIsland } from '../src/folds/island';
import { packPieces } from '../src/island/packing';
import {
  REARRANGE_BUDGET,
  type RearrangeBudget,
  type Rearrangement,
  rearrange,
} from '../src/island/rearrange';
import { landOf, ordersTo, type SiteIsland, surveySites } from '../src/island/sites';
import { createRng, type Rng } from '../src/rng';
import { fixtureGameData } from './fixture';
import { DENSE, Family, puzzleWorld, SEVEN } from './support/island-play';

const game = fixtureGameData();
type Layout = readonly (readonly [BuildingId, Plot])[];

/** What it ends with. */
function plan(island: SiteIsland, budget?: RearrangeBudget, data = game): Rearrangement {
  const search = rearrange(data, island, budget);
  for (;;) {
    const { value, done } = search.next();
    if (done) return value;
  }
}

/** Every plot a building fits on now, the building itself lifted off. */
const placesOf = (island: SiteIsland, instanceId: string, data = game): readonly Plot[] => {
  const { [instanceId]: b, ...buildings } = island.buildings;
  if (!b) throw new Error(`${instanceId} does not stand`);
  return surveySites(data, { ...island, buildings }, { search: 0, building: 0 }).legal(
    b.buildingId,
  );
};
const has = (plots: readonly Plot[], plot: Plot) =>
  plots.some((p) => p[0] === plot[0] && p[1] === plot[1]);

function moved<I extends SiteIsland>(island: I, moves: readonly BuildingMove[]): I {
  const buildings = { ...island.buildings };
  for (const { instanceId, from, to } of moves) {
    const b = buildings[instanceId];
    if (!b) throw new Error(`${instanceId} does not stand`);
    expect(b.plot, instanceId).toEqual(from);
    buildings[instanceId] = { ...b, plot: to };
  }
  return { ...island, buildings };
}
const outcome = (island: SiteIsland) => surveySites(game, island).outcome;
/** Every building of the list where it fits once all of them have moved. */
const legal = (after: SiteIsland, moves: readonly BuildingMove[]) =>
  moves.every((m) => has(placesOf(after, m.instanceId), m.to));

/** Every single move there is on the island. */
const singleMoves = (island: SiteIsland): BuildingMove[] =>
  Object.entries(island.buildings).flatMap(([instanceId, { plot }]) =>
    placesOf(island, instanceId)
      .filter((to) => !has([plot], to))
      .map((to) => ({ instanceId, from: plot, to })),
  );

/** The layout, built through the fold: each building unlocked and on a legal plot in its turn. */
function build(layout: Layout, road: number): Family {
  const f = new Family(game);
  let left = [...layout];
  while (left.length > 0) {
    f.road(road);
    const can = new Set(f.unlocked().map((b) => b.id));
    const none = { search: 0, building: 0 };
    const next = left.find(
      ([id, plot]) => can.has(id) && has(surveySites(game, f.island, none).legal(id), plot),
    );
    if (!next) throw new Error(`cannot be reached: ${left.map(([id]) => id).join(', ')}`);
    f.build(...next);
    left = left.filter((x) => x !== next);
  }
  f.road(road);
  expect(f.island.roadLength).toBe(road);
  return f;
}

/** Everything a plan promises, on the island it was made for. */
function expectPlan(island: SiteIsland, found: Rearrangement): readonly BuildingMove[] {
  if (found.kind !== 'plan') throw new Error(`no plan: ${found.kind}`);
  const { moves } = found;
  expect(new Set(moves.map((m) => m.instanceId)).size).toBe(moves.length);
  for (const { from, to } of moves) expect(to).not.toEqual(from);
  const after = moved(island, moves);
  expect(legal(after, moves)).toBe(true);
  expect(outcome(after)).toBe('feasible');
  // Leaving out any of them is not enough: what is left cannot be made, or repairs nothing.
  for (let some = 1; some < 2 ** moves.length - 1; some++) {
    const part = moves.filter((_, i) => some & (1 << i));
    const then = moved(island, part);
    if (legal(then, part)) expect(outcome(then)).not.toBe('feasible');
  }
  return moves;
}

/** Whether the moves can be made one after another, each to plots that are free at that moment. */
function inTurn(island: SiteIsland, moves: readonly BuildingMove[]): boolean {
  if (moves.length === 0) return true;
  return moves.some(
    (m) =>
      has(placesOf(island, m.instanceId), m.to) &&
      inTurn(
        moved(island, [m]),
        moves.filter((x) => x !== m),
      ),
  );
}

describe('the two layouts of the issue', () => {
  it('the seven buildings (#357): one move is enough', () => {
    const { island } = build(SEVEN, 100);
    expect(outcome(island)).toBe('impossible');
    expect(plan(island)).toEqual({ kind: 'one-move' });
  });

  it('the dense one: no single move gives the Lighthouse a site; two moves repair the island', () => {
    const { island } = build(DENSE, 100);
    const sites = surveySites(game, island);
    expect(sites.outcome).toBe('impossible');
    expect(sites.state('lighthouse')).toBe('blocked');
    const singles = singleMoves(island);
    expect(singles).toHaveLength(104);
    for (const move of singles) {
      const after = surveySites(game, moved(island, [move]));
      expect(after.legal('lighthouse'), JSON.stringify(move)).toEqual([]);
      expect(after.outcome).toBe('impossible');
    }
    const moves = expectPlan(island, plan(island));
    expect(moves).toEqual([
      { instanceId: 'ten-boat-dock', from: [5, 0], to: [6, 0] },
      { instanceId: 'builders-yard', from: [4, 1], to: [4, 0] },
    ]);
    expect(surveySites(game, moved(island, moves)).offers('lighthouse')).toEqual([
      [4, 2],
      [5, 2],
    ]);
  });
});

/** Two that need each other's plots: neither can go first. */
const SWAP: Layout = [
  ['shell-cottage', [3, 4]],
  ['lantern-grove', [1, 4]],
  ['clock-tower', [8, 2]],
  ['builders-yard', [1, 2]],
  ['brick-factory', [4, 1]],
  ['ten-boat-dock', [4, 5]],
  ['road-crew', [6, 2]],
  ['driftwood-hut', [3, 2]],
  ['burrow-house', [9, 1]],
  ['market', [1, 1]],
  ['bakery', [7, 1]],
  ['treasure-beach', [5, 3]],
  ['puzzle-tower', [9, 2]],
  ['weigh-station', [3, 3]],
];
/** Three of which none can go last or first on its own. */
const RING: Layout = [
  ['shell-cottage', [3, 4]],
  ['road-crew', [6, 3]],
  ['lantern-grove', [7, 1]],
  ['market', [8, 3]],
  ['bakery', [1, 3]],
  ['ten-boat-dock', [3, 5]],
  ['garden-terraces', [1, 4]],
  ['practice-pier', [5, 1]],
  ['rhythm-orchard', [1, 1]],
  ['storehouse', [3, 2]],
  ['treasure-beach', [5, 2]],
];
/** No arrangement at all while the island is this small. */
const FULL: Layout = [
  ...RING,
  ['burrow-house', [1, 6]],
  ['driftwood-hut', [9, 2]],
  ['weigh-station', [3, 1]],
];
/** Five buildings have to move. */
const FIVE: Layout = [
  ['shell-cottage', [3, 4]],
  ['storehouse', [1, 2]],
  ['rhythm-orchard', [3, 0]],
  ['practice-pier', [8, 2]],
  ['lantern-grove', [8, 0]],
  ['road-crew', [7, 7]],
  ['clock-tower', [7, 0]],
  ['treasure-beach', [4, 3]],
  ['market', [7, 3]],
  ['brick-factory', [5, 1]],
  ['builders-yard', [1, 0]],
  ['bakery', [4, 5]],
  ['garden-terraces', [1, 4]],
  ['weigh-station', [4, 7]],
  ['puzzle-tower', [3, 2]],
];

describe('layouts that need more', () => {
  it('two and three buildings that can only move at once', () => {
    for (const [name, layout, road, ids] of [
      ['swap', SWAP, 96, ['brick-factory', 'driftwood-hut']],
      ['ring', RING, 72, ['road-crew', 'ten-boat-dock', 'practice-pier']],
    ] as const) {
      const { island } = build(layout, road);
      const moves = expectPlan(island, plan(island));
      expect(moves.map((m) => m.instanceId).sort(), name).toEqual([...ids].sort());
      expect(inTurn(island, moves), name).toBe(false);
    }
  });

  it('not found is not impossible: five moves repair an island the steps do not reach', () => {
    const { island } = build(FIVE, 1000);
    expect(plan(island)).toEqual({ kind: 'not-found' });
    const more = { ...REARRANGE_BUDGET, total: 150_000 };
    expect(expectPlan(island, plan(island, more))).toHaveLength(5);
  });

  it('an island with no arrangement at all gets the same answer', () => {
    const { island } = build(FULL, 96);
    expect(plan(island)).toEqual({ kind: 'not-found' });
    // Even with every building lifted, not everything fits.
    const last = game.island.rings.length - 1;
    for (const order of ordersTo(game, island, last + 1) ?? [{}]) {
      const pieces = game.buildings.map(({ id, footprint: [w, h] }) => {
        const limit = id in island.buildings ? island.ringsUnlocked - 1 : (order[id] ?? last);
        return { id, w, h, limit: Math.min(limit, last) };
      });
      const land = landOf(game, { ...island, buildings: {} });
      expect(packPieces(land, pieces, 50_000).outcome).toBe('impossible');
    }
  });
});

describe('what counts as blocked', () => {
  it('nothing to do while everything has a place', () => {
    expect(plan(new Family(game).island)).toEqual({ kind: 'not-blocked' });
    expect(plan(build(SEVEN.slice(0, 6), 100).island)).toEqual({ kind: 'not-blocked' });
  });

  it('what the survey cannot tell is neither blocked nor repaired', () => {
    const data: GameData = structuredClone(game);
    const last = data.island.rings.at(-1);
    if (!last) throw new Error('no rings');
    last.unlock = { residentCount: 40 };
    const { island } = build(DENSE, 100);
    expect(surveySites(data, island).outcome).toBe('unknown');
    expect(plan(island, undefined, data)).toEqual({ kind: 'unsettled' });

    // Out of steps, not out of rules: this island may well be blocked.
    const puzzle = puzzleWorld(game, 'shell-cottage');
    const at = (plot: Plot): SiteIsland => {
      const cottage = {
        buildingId: 'shell-cottage',
        plot,
        level: 1 as const,
        placedBy: null,
        ts: 0,
      };
      const buildings = { 'shell-cottage': cottage };
      return { ringsUnlocked: 1, roadLength: 0, buildings, residents: {} };
    };
    expect(surveySites(puzzle, at([5, 3])).outcome).toBe('impossible');
    expect(surveySites(puzzle, at([0, 0])).outcome).toBe('unknown');
    expect(plan(at([0, 0]), undefined, puzzle)).toEqual({ kind: 'unsettled' });
  });

  it('a building off the grid covers no plot, so lifting it frees none', () => {
    const [def] = game.buildings;
    const [width] = game.island.grid;
    if (!def) throw new Error('no buildings');
    const sizes = { off: [1, 1], tall: [1, 2], small: [1, 1], 'to-come': [2, 1] };
    const plots: Plot[] = [
      [0, 1],
      [0, 2],
      [1, 1],
      [4, 1],
      [6, 1],
    ];
    const data: GameData = {
      ...game,
      island: { ...game.island, rings: [{ unlock: { start: true }, plots }], road: [] },
      buildings: Object.entries(sizes).map(([id, footprint]) => ({
        ...def,
        id,
        footprint: footprint as unknown as (typeof def)['footprint'],
        unlock: { start: true as const },
      })),
    };
    const at = (id: string, plot: Plot) => ({
      [id]: { buildingId: id, plot, level: 1 as const, placedBy: null, ts: 0 },
    });
    // The log takes any plot. One past the end of a row is not the first one of the next row.
    const buildings = { ...at('off', [width, 0]), ...at('tall', [0, 1]), ...at('small', [1, 1]) };
    const island: SiteIsland = { ringsUnlocked: 1, roadLength: 0, buildings, residents: {} };
    expect(surveySites(data, island).outcome).toBe('impossible');
    expect(plan(island, undefined, data)).toEqual({ kind: 'not-found' });
  });

  it('a building that lost its plots needs a place too, and is never one that moves', () => {
    const f = build(DENSE, 100);
    // As another tablet placed it: on plots that were taken by then.
    f.build('lighthouse', [4, 1]);
    expect(displacedPlacements(f.island).map((d) => d.buildingId)).toEqual(['lighthouse']);
    const moves = expectPlan(f.island, plan(f.island));
    expect(moves.map((m) => m.instanceId)).toEqual(['ten-boat-dock', 'builders-yard']);
    const after = surveySites(game, moved(f.island, moves));
    expect(after.plan).toHaveProperty('lighthouse');
    f.move(...moves);
    expect(f.island.buildings).toMatchObject({
      'ten-boat-dock': { plot: [6, 0] },
      'builders-yard': { plot: [4, 0] },
    });
  });
});

describe('the same layout, the same plan', () => {
  it('whatever the order, the times and the hands it was built by', () => {
    const f = build(DENSE, 100);
    const found = plan(f.island);
    // The same events, arriving in another order.
    expect(plan(foldIsland([...f.events].reverse(), game))).toEqual(found);
    // The same places, built in another order at other times and to other levels.
    const entries = Object.entries(f.island.buildings).reverse();
    const buildings = Object.fromEntries(
      entries.map(([id, b], i) => [id, { ...b, ts: 1e12 - i, placedBy: null, level: 3 as const }]),
    );
    expect(plan({ ...f.island, buildings })).toEqual(found);
    // And made by moves instead of placements.
    f.move({ instanceId: 'burrow-house', from: [4, 5], to: [5, 5] });
    expect(f.island.buildings['burrow-house']?.plot).toEqual([5, 5]);
    f.move({ instanceId: 'burrow-house', from: [5, 5], to: [4, 5] });
    expect(plan(f.island)).toEqual(found);
  });

  it('with fewer steps it finds the same or nothing, never something else', () => {
    const { island } = build(DENSE, 100);
    const found = plan(island);
    const kinds = new Set<string>();
    for (const search of [1, 2, 4, 20])
      for (const total of [0, 1, 40, 150, 200, 230, 400]) {
        const got = plan(island, { search, total });
        kinds.add(got.kind);
        if (got.kind !== 'not-found') expect(got, `${search}, ${total}`).toEqual(found);
      }
    expect(kinds).toEqual(new Set(['plan', 'not-found']));
  });
});

/** A random game on legal plots, as before #357: each island on the way that has no plan. */
function* blockedIslands(rng: Rng, fast: boolean): Generator<Family> {
  const f = new Family(game);
  for (let turn = 0; turn < 40; turn++) {
    f.road(fast ? 1000 : turn * 12);
    const { legal: fits } = surveySites(game, f.island, { search: 0, building: 0 });
    const can = f.unlocked().filter((b) => fits(b.id).length > 0);
    if (can.length === 0) continue;
    const { id } = rng.pick(can);
    f.build(id, rng.pick(fits(id)));
    if (outcome(f.island) === 'impossible') yield f;
  }
}

describe('random games', () => {
  const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);
  /** The blocked islands of a seed's game with what the search says of each, worked out once. */
  const games = new Map<number, { island: SiteIsland; got: Rearrangement }[]>();
  const gameOf = (seed: number) => {
    const known = games.get(seed);
    if (known) return known;
    const islands = blockedIslands(createRng(seed), seed % 2 === 0);
    const all = Array.from(islands, ({ island }) => ({ island, got: plan(island) }));
    games.set(seed, all);
    return all;
  };

  // A case for each seed: all of them in one took over 5 s on a slow runner.
  it.each(SEEDS)(
    'seed %i: a plan is legal, repairs the island and moves nothing in vain; one move is said only when one is enough',
    (seed) => {
      for (const { island, got } of gameOf(seed)) {
        if (got.kind === 'not-blocked' || got.kind === 'unsettled') throw new Error(got.kind);
        if (got.kind === 'not-found') continue;
        const one = singleMoves(island).some((m) => outcome(moved(island, [m])) === 'feasible');
        expect(got.kind === 'one-move').toBe(one);
        if (got.kind === 'plan') expectPlan(island, got);
      }
    },
  );

  it('the seeds give plenty of both', () => {
    const kinds = SEEDS.flatMap((seed) => gameOf(seed).map(({ got }) => got.kind));
    // Far from what these seeds give, so that new game data does not break it.
    for (const kind of ['one-move', 'plan'])
      expect(kinds.filter((k) => k === kind).length, kind).toBeGreaterThan(5);
  });
});

describe('small worlds, against every arrangement there is', () => {
  const SIZES: readonly [number, number][] = [
    [1, 1],
    [2, 1],
    [1, 2],
    [2, 2],
    [3, 1],
  ];
  /** One ring, always open, with a road on some plots, and buildings of random sizes. */
  function world(rng: Rng): { data: GameData; island: SiteIsland } | null {
    const grid = [rng.int(3, 4), 3] as const;
    const plots = Array.from({ length: grid[0] * grid[1] }, (_, i): Plot => {
      return [i % grid[0], Math.floor(i / grid[0])];
    });
    const def = game.buildings[0];
    if (!def) throw new Error('no buildings');
    const stands = rng.int(2, 4);
    const data: GameData = {
      ...game,
      island: {
        ...game.island,
        grid: grid as unknown as GameData['island']['grid'],
        rings: [{ unlock: { start: true }, plots }],
        road: rng.int(0, 1) ? [{ n: 1, plot: rng.pick(plots) }] : [],
      },
      buildings: Array.from({ length: stands + rng.int(1, 2) }, (_, i) => ({
        ...def,
        id: `b${i}`,
        footprint: rng.pick(SIZES) as (typeof def)['footprint'],
        unlock: { start: true as const },
      })),
    };
    let island: SiteIsland = { ringsUnlocked: 1, roadLength: 0, buildings: {}, residents: {} };
    for (const { id } of data.buildings.slice(0, stands)) {
      const free = surveySites(data, island, { search: 0, building: 0 }).legal(id);
      if (free.length === 0) return null;
      const b = { buildingId: id, plot: rng.pick(free), level: 1 as const, placedBy: null, ts: 0 };
      island = { ...island, buildings: { ...island.buildings, [id]: b } };
    }
    return { data, island };
  }

  /** The best of all arrangements: the fewest moved, then the fewest plots travelled. */
  function best(data: GameData, island: SiteIsland): [moved: number, travelled: number] | null {
    let found: [number, number] | null = null;
    const ids = Object.keys(island.buildings);
    const go = (i: number, at: SiteIsland, count: number, far: number): void => {
      if (found && (count > found[0] || (count === found[0] && far >= found[1]))) return;
      const id = ids[i];
      if (id === undefined) {
        if (surveySites(data, at).outcome === 'feasible') found = [count, far];
        return;
      }
      const b = island.buildings[id];
      if (!b) return;
      for (const plot of surveySites(data, at, { search: 0, building: 0 }).legal(b.buildingId)) {
        const d = Math.abs(plot[0] - b.plot[0]) + Math.abs(plot[1] - b.plot[1]);
        const buildings = { ...at.buildings, [id]: { ...b, plot } };
        go(i + 1, { ...at, buildings }, count + (d > 0 ? 1 : 0), far + d);
      }
    };
    go(0, { ...island, buildings: {} }, 0, 0);
    return found;
  }

  it('a search cut off among the places gives no plan, not a longer one', () => {
    const [def] = game.buildings;
    if (!def) throw new Error('no buildings');
    const sizes = [
      [1, 3],
      [2, 1],
      [2, 2],
      [3, 1],
      [3, 2],
      [1, 2],
    ];
    const plots = Array.from({ length: 20 }, (_, i): Plot => [i % 5, Math.floor(i / 5)]);
    const data: GameData = {
      ...game,
      island: {
        ...game.island,
        grid: [5, 4] as unknown as GameData['island']['grid'],
        rings: [{ unlock: { start: true }, plots }],
        road: [],
      },
      buildings: sizes.map((footprint, i) => ({
        ...def,
        id: `b${i}`,
        footprint: footprint as unknown as (typeof def)['footprint'],
        unlock: { start: true as const },
      })),
    };
    const at = (id: string, plot: Plot) => ({
      [id]: { buildingId: id, plot, level: 1 as const, placedBy: null, ts: 0 },
    });
    const buildings = { ...at('b0', [2, 1]), ...at('b1', [0, 1]) };
    const island: SiteIsland = { ringsUnlocked: 1, roadLength: 0, buildings, residents: {} };
    expect(plan(island, undefined, data).kind).toBe('plan');
    expect(plan(island, { search: 12, total: 30_000 }, data)).toEqual({ kind: 'not-found' });
  });

  it('it finds the fewest moves, and of those the shortest', () => {
    const seen: Record<string, number> = {};
    let cutOff = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const w = world(createRng(seed));
      if (!w) continue;
      const got = plan(w.island, undefined, w.data);
      const want = best(w.data, w.island);
      const kind = want === null ? 'not-found' : (['not-blocked', 'one-move'][want[0]] ?? 'plan');
      expect(got.kind, `world ${seed}`).toBe(kind);
      if (got.kind === 'plan') {
        const far = got.moves.map(
          ({ from, to }) => Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]),
        );
        expect([got.moves.length, far.reduce((a, b) => a + b, 0)], `world ${seed}`).toEqual(want);
      }
      // A single search that is cut off never leads to another plan, only to none.
      for (const search of [1, 2, 3, 5, 8]) {
        const less = plan(w.island, { search, total: 30_000 }, w.data);
        if (less.kind !== 'not-found') expect(less, `world ${seed}, ${search}`).toEqual(got);
        else if (got.kind === 'plan') cutOff += 1;
      }
      seen[kind] = (seen[kind] ?? 0) + 1;
    }
    for (const kind of ['not-blocked', 'one-move', 'plan', 'not-found'])
      expect(seen[kind] ?? 0, kind).toBeGreaterThan(10);
    expect(cutOff).toBeGreaterThan(10);
  });
});

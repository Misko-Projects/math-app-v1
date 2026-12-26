// A reachable site for every building (05 §6, 02 §5.6; #357), on the live game data and through
// the real island fold: the issue's seven buildings, whole games played by the survey's offers in
// every order, at every stage of the road, and what it says when there is no plan.

import type { BuildingId, GameData, Plot } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { foldIsland } from '../src/folds/island';
import { SITE_BUDGET, type SiteSurvey, surveySites } from '../src/island/sites';
import { createRng, type Rng } from '../src/rng';
import { fixtureGameData } from './fixture';
import { CHILD_2, envelope } from './support/events';
import { Family, LEARNED, SEVEN } from './support/island-play';

const game = fixtureGameData();
/** Games per kind of family (each about 60 surveys); longer runs are in the pull request. */
const SEEDS = 15;
const ALL = game.buildings.map((b) => b.id);
const survey = (f: Family) => surveySites(game, f.island);
const has = (plots: readonly Plot[], plot: Plot) =>
  plots.some((p) => p[0] === plot[0] && p[1] === plot[1]);

/** The island of the issue: its first home, the road at 100, then `n` of the other buildings. */
function seven(n: number): Family {
  const f = new Family(game);
  const [home, ...rest] = SEVEN;
  if (!home) throw new Error('no layout');
  f.build(...home);
  f.road(100);
  for (const [id, plot] of rest.slice(0, n)) f.build(id, plot);
  return f;
}

/** Builds what the plan names, where it names it, as soon as it can be: a plan is no promise
 *  unless this ends with every building standing. */
function follow(f: Family, plan: SiteSurvey['plan']) {
  if (!plan) throw new Error('no plan to follow');
  for (let round = 0; round < ALL.length; round++) {
    f.road(1000);
    for (const b of f.unlocked()) {
      const plot = plan[b.id];
      if (plot && has(survey(f).legal(b.id), plot)) f.build(b.id, plot);
    }
  }
  expect(Object.keys(f.island.buildings).sort()).toEqual([...ALL].sort());
}

describe('the seven buildings (#357)', () => {
  it('each step was legal; the last of them is the one that ends the plan', () => {
    const after = SEVEN.slice(1).map(([id, plot], i) => {
      const s = survey(seven(i));
      expect(has(s.legal(id), plot), `${id} was legal`).toBe(true);
      return [id, s.after(id, plot), has(s.offers(id), plot)];
    });
    expect(after).toEqual([
      ['ten-boat-dock', 'feasible', true],
      ['storehouse', 'feasible', true],
      ['lantern-grove', 'feasible', true],
      ['builders-yard', 'feasible', true],
      ['brick-factory', 'feasible', true],
      ['puzzle-tower', 'impossible', false],
    ]);
  });

  it('the Puzzle Tower has other places, and from every one the whole town can be built', () => {
    const offers = survey(seven(5)).offers('puzzle-tower');
    expect(offers.length).toBeGreaterThan(0);
    for (const plot of offers) {
      const f = seven(5);
      f.build('puzzle-tower', plot);
      expect(survey(f).outcome).toBe('feasible');
      follow(f, survey(f).plan);
    }
  });

  it('once it is built like that: proven impossible, and nothing that was legal is taken away', () => {
    const f = seven(6);
    const s = survey(f);
    expect(s.outcome).toBe('impossible');
    expect(s.plan).toBeNull();
    expect(s.state('lighthouse')).toBe('blocked');
    expect(s.legal('lighthouse')).toEqual([]);
    for (const b of f.unlocked().filter((x) => x.id !== 'lighthouse')) {
      const legal = s.legal(b.id);
      expect(s.offers(b.id), b.id).toEqual(legal);
      for (const p of legal) expect(s.after(b.id, p), b.id).toBe('unknown');
      // What waits for land that will still open is not called blocked.
      if (legal.length === 0) expect(s.state(b.id), b.id).not.toBe('open');
    }
    // The next legal one still goes up, as it did before.
    const [plot] = s.offers('road-crew');
    f.build('road-crew', plot as Plot);
    expect(f.stands('road-crew')).toBe(true);
  });

  it('the fold knows nothing of this: the whole log applies, in any order of arrival', () => {
    const { events, island } = seven(6);
    expect(Object.keys(foldIsland(events, game).buildings)).toHaveLength(SEVEN.length);
    expect(foldIsland([...events].reverse(), game).buildings).toEqual(island.buildings);
  });
});

interface Play {
  /** Learner rules never reached. */
  never?: readonly BuildingId[];
  /** Asked for before anything else, in this order, as soon as they are unlocked. */
  first?: readonly BuildingId[];
  /** The road's length at the start of a turn. */
  road: (turn: number) => number;
  /** Picks one of the offers. */
  pick: (f: Family, id: BuildingId, offers: readonly Plot[]) => Plot;
}

/** A whole game: each turn the family asks for a building it could buy, and takes an offer. */
function play(
  rng: Rng,
  how: Play,
): { f: Family; order: BuildingId[]; held: number; steps: number } {
  const f = new Family(game);
  const never = new Set(how.never ?? []);
  /** The turn on which the family's learner rules let it have each building. */
  const ready = new Map(ALL.map((id) => [id, rng.int(0, 30)]));
  const order: BuildingId[] = [];
  let [held, steps] = [0, 0];
  const goal = ALL.length - never.size;
  for (let turn = 0; turn < 250 && order.length < goal; turn++) {
    f.road(how.road(turn));
    const want = f
      .unlocked(LEARNED)
      .filter((b) => !never.has(b.id) && (ready.get(b.id) as number) <= turn);
    if (want.length === 0) continue;
    const s = survey(f);
    // Every step since the first empty sandbar was one the survey offered: the plan still stands.
    expect(s.outcome, `turn ${turn}, after ${order.join(', ')}`).toBe('feasible');
    for (const b of want) {
      const state = s.state(b.id);
      expect(['open', 'later', 'held'], `${b.id} on an island with a plan`).toContain(state);
      if (state === 'held') held += 1;
    }
    const b =
      how.first
        ?.map((id) => want.find((w) => w.id === id && s.state(id) === 'open'))
        .find(Boolean) ?? rng.pick(want);
    const offers = s.offers(b.id);
    steps = Math.max(steps, s.steps());
    expect(offers.every((p) => s.after(b.id, p) === 'feasible')).toBe(true);
    if (offers.length === 0) continue;
    f.build(b.id, how.pick(f, b.id, offers));
    order.push(b.id);
  }
  return { f, order, held, steps };
}

const ROADS: Record<string, Play['road']> = {
  'only when nothing else is left (from turn 60)': (t) => (t < 60 ? 0 : 1000),
  'slowly, by ones': (t) => t,
  'to 20, then to 100 late': (t) => (t < 3 ? 6 : t < 40 ? 20 : 100),
  'at once to 100, then to 1,000': (t) => (t < 20 ? 100 : 1000),
};
const anywhere =
  (rng: Rng): Play['pick'] =>
  (_f, _id, offers) =>
    rng.pick(offers);
/** The most harmful of the offers: the one that leaves the fewest places for the large ones. */
const spiteful: Play['pick'] = (f, id, offers) => {
  let worst = offers[0] as Plot;
  let least = Number.POSITIVE_INFINITY;
  for (const plot of offers) {
    const stands = { buildingId: id, plot, level: 1 as const, placedBy: null, ts: 0 };
    const next = { ...f.island, buildings: { ...f.island.buildings, [id]: stands } };
    const s = surveySites(game, next, { search: 0, building: 0 });
    const left = ['lighthouse', 'east-bridge'].reduce((n, x) => n + s.legal(x).length, 0);
    if (left < least) [worst, least] = [plot, left];
  }
  return worst;
};

describe('a family that takes what it is offered builds the whole town', () => {
  for (const [name, road] of Object.entries(ROADS)) {
    it(`in any order, the road laid ${name}`, () => {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const rng = createRng(seed).fork(name);
        const { order } = play(rng, { road, pick: anywhere(rng) });
        expect([...order].sort(), `seed ${seed}`).toEqual([...ALL].sort());
      }
    }, 60_000);
  }

  it('choosing the most harmful offer every time, within the search budget', () => {
    let most = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const { order, steps } = play(createRng(seed), {
        road: Object.values(ROADS)[seed % 4] as Play['road'],
        pick: spiteful,
      });
      expect(order, `seed ${seed}`).toHaveLength(ALL.length);
      most = Math.max(most, steps);
    }
    expect(most).toBeLessThan(SITE_BUDGET.building);
  }, 60_000);

  it('Garden Terraces last of all, after every expansion', () => {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const rng = createRng(seed).fork('garden');
      const { f, order } = play(rng, {
        never: ['garden-terraces'],
        road: ROADS['slowly, by ones'] as Play['road'],
        pick: anywhere(rng),
      });
      expect(order, `seed ${seed}`).toHaveLength(ALL.length - 1);
      expect(f.island.ringsUnlocked).toBe(game.island.rings.length);
      const [plot] = survey(f).offers('garden-terraces');
      expect(plot, `seed ${seed}: a place for the garden`).toBeDefined();
    }
  }, 60_000);

  it('both late orders: the Bridge before the Festival Stage, and after it', () => {
    const firsts = { 'east-bridge': 0, 'festival-stage': 0 };
    for (const second of ['east-bridge', 'festival-stage'] as const) {
      const other = second === 'east-bridge' ? 'festival-stage' : 'east-bridge';
      for (let seed = 1; seed <= SEEDS; seed++) {
        const rng = createRng(seed).fork(second);
        const { order } = play(rng, {
          first: ['lighthouse', second],
          road: ROADS['slowly, by ones'] as Play['road'],
          pick: anywhere(rng),
        });
        expect(order, `seed ${seed}, ${second} first`).toHaveLength(ALL.length);
        if (order.indexOf(second) < order.indexOf(other)) firsts[second] += 1;
      }
    }
    expect(firsts['east-bridge']).toBeGreaterThan(3);
    expect(firsts['festival-stage']).toBeGreaterThan(3);
  }, 60_000);

  it('a family without grade 2 skills never waits for the Festival Stage to build the Bridge', () => {
    // These wait for grade 1–3 skills (05 §4, buildings.yaml).
    const never = ['market', 'garden-terraces', 'bakery', 'clock-tower', 'festival-stage'];
    for (let seed = 1; seed <= SEEDS; seed++) {
      const rng = createRng(seed).fork('kindergarten');
      const { order } = play(rng, {
        never,
        road: ROADS['slowly, by ones'] as Play['road'],
        pick: anywhere(rng),
      });
      expect(order, `seed ${seed}`).toHaveLength(ALL.length - never.length);
    }
  }, 60_000);
});

describe('what it says about a building without a place', () => {
  it('a small island is crowded, not blocked: there is a place once it grows', () => {
    const start = survey(new Family(game));
    expect(start.outcome).toBe('feasible');
    // The sandbar holds one home (island.yaml).
    expect(start.offers('shell-cottage')).toEqual([[3, 4]]);
    expect(start.state('storehouse')).toBe('later');
    expect(start.state('road-crew')).toBe('later');
  });

  it('held: it fits, but its room is another building’s until the island grows', () => {
    // The road at 100, no shared project yet: the large sites left are the projects'.
    let held = 0;
    for (let seed = 1; seed <= 40 && held === 0; seed++) {
      const rng = createRng(seed).fork('held');
      const f = new Family(game);
      f.build('shell-cottage', [3, 4]);
      f.road(100);
      for (const b of rng.shuffle(f.unlocked().filter((x) => x.id !== 'lighthouse'))) {
        const s = survey(f);
        if (s.state(b.id) === 'held') {
          held += 1;
          expect(s.legal(b.id).length).toBeGreaterThan(0);
          expect(s.offers(b.id)).toEqual([]);
          // Its own place in the plan is on land that is not open yet.
          const at = s.plan?.[b.id] as Plot;
          expect(has(s.legal(b.id), at)).toBe(false);
          continue;
        }
        const offers = s.offers(b.id);
        if (offers.length > 0) f.build(b.id, rng.pick(offers));
      }
    }
    expect(held).toBeGreaterThan(0);
  });

  it('two tablets, each on its own a plan, together none: found once they have synced', () => {
    // Six buildings stand on both tablets. Apart, one adds the Road Crew, the other the Tower.
    const apart = (id: BuildingId, plot: Plot) => {
      const f = seven(5);
      expect(has(survey(f).offers(id), plot), `${id} was offered`).toBe(true);
      f.build(id, plot);
      expect(survey(f).outcome).toBe('feasible');
      return f;
    };
    let found = 0;
    const base = survey(seven(5));
    const crews = base.offers('road-crew');
    const towers = base.offers('puzzle-tower');
    for (const crew of crews) {
      for (const tower of towers) {
        const both = seven(5);
        both.build('road-crew', crew);
        if (!has(survey(both).legal('puzzle-tower'), tower)) continue; // they overlap
        if (survey(both).after('puzzle-tower', tower) !== 'impossible') continue;
        found += 1;
        if (found > 1) continue;
        const here = apart('road-crew', crew);
        apart('puzzle-tower', tower);
        const n = here.events.length + 1;
        const theirs = envelope(
          n + 1000,
          'building.placed',
          { instanceId: 'puzzle-tower', buildingId: 'puzzle-tower', plot: [tower[0], tower[1]] },
          (here.events.at(-1)?.ts ?? 0) + 1,
          CHILD_2,
        );
        const merged = foldIsland([...here.events, theirs], game);
        // Both stand: they share no plot. Together they leave the Lighthouse none.
        expect(merged.buildings['road-crew']).toBeDefined();
        expect(merged.buildings['puzzle-tower']).toBeDefined();
        const s = surveySites(game, merged);
        expect(s.outcome).toBe('impossible');
        for (const b of game.buildings.filter((x) => !(x.id in merged.buildings)))
          expect(s.offers(b.id), b.id).toEqual(s.legal(b.id));
      }
    }
    expect(found).toBeGreaterThan(0);
  });
});

describe('unknown is never impossible', () => {
  const broke = { search: 1, building: 3 };
  it('out of steps, no plot is refused and no building is called blocked', () => {
    for (const n of [0, 3, 5, 6]) {
      const f = seven(n);
      const s = surveySites(game, f.island, broke);
      const whole = survey(f);
      for (const b of f.unlocked()) {
        // What it does settle in three steps is right; what it does not is offered.
        const offers = s.offers(b.id);
        for (const p of whole.offers(b.id)) expect(has(offers, p), `${n}: ${b.id}`).toBe(true);
        if (s.state(b.id) === 'blocked') expect(whole.state(b.id)).toBe('blocked');
        if (s.state(b.id) === 'held') expect(whole.state(b.id)).toBe('held');
      }
      // The plan and each building asked about have steps of their own, and no more.
      expect(s.steps()).toBeLessThanOrEqual(broke.building * (1 + f.unlocked().length));
    }
  });

  it('with no steps at all, every legal plot is offered', () => {
    const f = seven(6);
    const s = surveySites(game, f.island, { search: 0, building: 0 });
    expect(s.outcome).toBe('unknown');
    expect(s.state('lighthouse')).toBe('unknown');
    for (const b of f.unlocked()) expect(s.offers(b.id)).toEqual(s.legal(b.id));
  });

  it('a ring rule it cannot plan for (two residents to come) leaves everything open', () => {
    const data: GameData = structuredClone(game);
    const last = data.island.rings.at(-1);
    if (!last) throw new Error('no rings');
    last.unlock = { residentCount: 40 };
    const f = seven(5);
    const s = surveySites(data, f.island);
    expect(s.outcome).toBe('unknown');
    expect(s.offers('puzzle-tower')).toEqual(s.legal('puzzle-tower'));
  });
});

describe('the same island, the same answer', () => {
  it('does not depend on the order of the buildings in the state, or on what was asked before', () => {
    const f = seven(5);
    const { buildings } = f.island;
    const turned = {
      ...f.island,
      buildings: Object.fromEntries(Object.entries(buildings).reverse()),
    };
    const [a, b] = [survey(f), surveySites(game, turned)];
    for (const x of f.unlocked().reverse()) b.state(x.id);
    for (const x of f.unlocked()) {
      expect(b.state(x.id), x.id).toBe(a.state(x.id));
      expect(new Set(b.offers(x.id).map(String))).toEqual(new Set(a.offers(x.id).map(String)));
    }
    expect(b.plan).toEqual(a.plan);
  });

  /** One row of three plots, a building of two plots and one of one: only the middle is a trap. */
  const row = (): GameData => ({
    ...structuredClone(game),
    island: {
      ...structuredClone(game.island),
      grid: [3, 1] as unknown as GameData['island']['grid'],
      rings: [
        {
          unlock: { start: true },
          plots: [
            [0, 0],
            [1, 0],
            [2, 0],
          ],
        },
      ],
      road: [],
    },
    buildings: [
      {
        ...(game.buildings[0] as GameData['buildings'][number]),
        id: 'big',
        footprint: [2, 1],
        unlock: { start: true },
      },
      {
        ...(game.buildings[0] as GameData['buildings'][number]),
        id: 'small',
        footprint: [1, 1],
        unlock: { start: true },
      },
    ],
  });

  it('buildings that share a search get the answers they would get on their own', () => {
    // Backwards, another building of each kind is the one that is searched for.
    const backwards = { ...game, buildings: [...game.buildings].reverse() };
    for (const count of [2, 4, 6]) {
      const { island } = seven(count);
      const one = surveySites(game, island);
      const other = surveySites(backwards, island);
      for (const b of game.buildings.filter((x) => !(x.id in island.buildings))) {
        const legal = one.legal(b.id);
        expect(other.legal(b.id)).toEqual(legal);
        for (const plot of legal)
          expect(other.after(b.id, plot), `${b.id} on ${plot}`).toBe(one.after(b.id, plot));
      }
    }
  });

  it('at every budget, a fresh confirmation accepts what the preview offered, and no question changes another', () => {
    const empty = { ringsUnlocked: 1, roadLength: 0, buildings: {}, residents: {} };
    const small = [0, 1, 2, 3, 4, 5, 6, 8, 12].map((steps) => ({
      data: row(),
      island: empty,
      steps,
    }));
    const live = [2, 9, 30].map((steps) => ({ data: game, island: seven(5).island, steps }));
    const seen = new Set<string>();
    for (const { data, island, steps } of [...small, ...live]) {
      const budget = { search: steps, building: steps };
      const ask = () => surveySites(data, island, budget);
      // The preview asks about every building; a confirmation asks about one plot of one.
      const preview = ask();
      for (const b of data.buildings) preview.state(b.id);
      for (const b of data.buildings.filter((x) => !(x.id in island.buildings))) {
        const offers = preview.offers(b.id);
        for (const plot of preview.legal(b.id)) {
          const name = `${steps} steps, ${b.id} on ${plot}`;
          const fresh = ask().after(b.id, plot);
          seen.add(fresh);
          expect(preview.after(b.id, plot), name).toBe(fresh);
          if (preview.outcome === 'feasible')
            expect(has(offers, plot), name).toBe(fresh !== 'impossible');
        }
        expect(ask().state(b.id), `${steps} steps, ${b.id}`).toBe(preview.state(b.id));
      }
    }
    expect([...seen].sort()).toEqual(['feasible', 'impossible', 'unknown']);
  });
});

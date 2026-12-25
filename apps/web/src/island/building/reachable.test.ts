// @vitest-environment node
// A reachable site for every building (05 §6; #357), over the real store and the compiled game
// data: the issue's seven buildings through the build actions, what a refusal costs, two tablets
// that sync, and an island that is blocked already. The search itself is tested in the engine
// (packages/engine/test/island-sites.test.ts).

import { surveySites } from '@number-island/engine';
import { islandFacts, type UnlockFacts } from '@number-island/engine/shell';
import type { AnyEventEnvelope, BuildingId, IslandState, Plot } from '@number-island/shared';
import { afterEach, describe, expect, it } from 'vitest';
import type { DataStore } from '@/data/store';
import { CHILD_G2, CHILD_K, fixtureContent, profile, testEnv } from '@/data/store.test-support';
import { layout, layoutCases } from '@/festival/layouts.test-support';
import { layNextStone, placeBuilding } from './actions';
import { type BuildCard, buildCards, freeAnchors, growthHint } from './rules';

const { gameData } = fixtureContent();
const open: DataStore[] = [];
afterEach(() => {
  for (const s of open.splice(0)) s.close();
});

/** A family that has reached every skill. */
const factsOf = (island: IslandState): UnlockFacts => ({
  ...islandFacts(island),
  skillAtLeast: () => true,
  skillKindAtLeast: () => true,
  maxGrade: '2',
  maxMasteredCount: 10,
});

async function family(materials = { stone: 400, light: 200, plank: 10 }) {
  const store = await testEnv().open();
  open.push(store);
  await store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await store.putProfile(profile(CHILD_G2, '2', 'Ben'));
  await store.append(
    'material.produced',
    { sessionId: 's1', requestId: 'r1', workshopId: 'practice-pier', materials },
    { childId: CHILD_K },
  );
  return store;
}

/** The build sheet's cards, as the island screen makes them. */
async function cardsOf(store: DataStore) {
  const island = await store.island();
  return buildCards(
    gameData,
    island,
    await store.inventory(),
    factsOf(island),
    surveySites(gameData, island),
  );
}
async function cardOf(store: DataStore, id: BuildingId): Promise<BuildCard> {
  const card = (await cardsOf(store)).find((c) => c.building.id === id);
  if (!card) throw new Error(`no card for ${id}`);
  return card;
}
const put = async (store: DataStore, id: BuildingId, plot: Plot, child = CHILD_K) =>
  placeBuilding(store, child, gameData, await cardOf(store, id), plot);

/** The first six of the issue's seven buildings, with the road at 100. */
async function sixBuildings(store: DataStore) {
  expect(await put(store, 'shell-cottage', [3, 4])).toMatchObject({ ok: true });
  while ((await store.island()).roadLength < 100)
    expect((await layNextStone(store, CHILD_K, gameData)).ok).toBe(true);
  for (const [id, plot] of [
    ['ten-boat-dock', [4, 5]],
    ['storehouse', [2, 1]],
    ['lantern-grove', [4, 1]],
    ['builders-yard', [6, 1]],
    ['brick-factory', [8, 1]],
  ] as [BuildingId, Plot][])
    expect(await put(store, id, plot), id).toMatchObject({ ok: true });
}

const count = async (store: DataStore) => (await store.events()).length;
const placedBy = (store: DataStore, instanceId: BuildingId) =>
  store
    .events()
    .then((all) =>
      all.filter(
        (e) =>
          e.type === 'building.placed' &&
          (e.payload as { instanceId: string }).instanceId === instanceId,
      ),
    ) as Promise<AnyEventEnvelope[]>;

describe('the seven buildings (#357)', () => {
  it('the Puzzle Tower is refused where it would end the plan, at no cost, and goes elsewhere', async () => {
    const store = await family();
    await sixBuildings(store);
    const tower = await cardOf(store, 'puzzle-tower');
    expect(tower.state).toBe('ready');
    // It fits there, and is not offered there.
    expect(tower.anchors).toContainEqual([2, 3]);
    const offers = surveySites(gameData, await store.island()).offers('puzzle-tower');
    expect(offers).not.toContainEqual([2, 3]);
    const [before, had] = [await count(store), (await store.inventory()).materials];
    expect(await put(store, 'puzzle-tower', [2, 3])).toEqual({ ok: false, reason: 'held' });
    expect(await count(store)).toBe(before);
    expect((await store.inventory()).materials).toEqual(had);
    // On any place it is offered the paid-for Lighthouse keeps its Build action, and goes up.
    expect(await put(store, 'puzzle-tower', offers[0] as Plot)).toMatchObject({ ok: true });
    const lighthouse = await cardOf(store, 'lighthouse');
    expect(lighthouse).toMatchObject({ state: 'ready', noRoom: null });
    const [site] = surveySites(gameData, await store.island()).offers('lighthouse');
    expect(await put(store, 'lighthouse', site as Plot)).toMatchObject({ ok: true });
    expect((await cardsOf(store)).map((c) => c.building.id)).toContain('reef-house');
  });

  it('an island built like that before: the Lighthouse says why, and the rest is as it was', async () => {
    const store = await family();
    await sixBuildings(store);
    // The seventh came from an older version of the app: the log takes it as it is.
    await store.append(
      'building.placed',
      { instanceId: 'puzzle-tower', buildingId: 'puzzle-tower', plot: [2, 3] },
      { childId: CHILD_K },
    );
    const island = await store.island();
    expect(island.buildings['puzzle-tower']?.plot).toEqual([2, 3]);
    const lighthouse = await cardOf(store, 'lighthouse');
    expect(lighthouse.needs.every((n) => n.missing === 0)).toBe(true);
    expect(lighthouse).toMatchObject({ state: 'no-room', noRoom: 'blocked', anchors: [] });
    // Everything that could be built before still can, wherever it fits.
    const survey = surveySites(gameData, island);
    const plain = buildCards(gameData, island, await store.inventory(), factsOf(island));
    const ready = plain.filter((c) => c.state === 'ready' && c.instanceId === null);
    expect(ready.length).toBeGreaterThan(2);
    for (const c of ready) {
      expect((await cardOf(store, c.building.id)).state, c.building.id).toBe('ready');
      expect(survey.offers(c.building.id), c.building.id).toEqual(c.anchors);
    }
    const crew = ready.find((c) => c.building.id === 'road-crew');
    expect(await put(store, 'road-crew', crew?.anchors.at(-1) as Plot)).toMatchObject({ ok: true });
  });

  it('a building that can never get a place says so before the family gathers for it', async () => {
    const store = await family({ stone: 400, light: 200, plank: 0 });
    await sixBuildings(store);
    expect((await cardOf(store, 'lighthouse')).state).toBe('short');
    await store.append(
      'building.placed',
      { instanceId: 'puzzle-tower', buildingId: 'puzzle-tower', plot: [2, 3] },
      { childId: CHILD_K },
    );
    expect(await cardOf(store, 'lighthouse')).toMatchObject({
      state: 'no-room',
      noRoom: 'blocked',
    });
  });
});

describe('two tablets (#357)', () => {
  it('a placement that arrives while the child chooses is counted before theirs is written', async () => {
    const store = await family();
    await sixBuildings(store);
    const island = await store.island();
    const survey = surveySites(gameData, island);
    // A pair that is fine one at a time, does not overlap, and together ends the plan.
    const pair = survey.offers('road-crew').flatMap((crew) => {
      const stands = {
        buildingId: 'road-crew',
        plot: [crew[0], crew[1]] as Plot,
        level: 1 as const,
        placedBy: null,
        ts: 0,
      };
      const next = surveySites(gameData, {
        ...island,
        buildings: { ...island.buildings, 'road-crew': stands },
      });
      const fits = next.legal('puzzle-tower').map(String);
      return survey
        .offers('puzzle-tower')
        .filter((p) => fits.includes(String(p)) && next.after('puzzle-tower', p) === 'impossible')
        .map((tower) => ({ crew, tower }));
    })[0];
    if (!pair) throw new Error('no such pair on this island');
    const tower = await cardOf(store, 'puzzle-tower');
    // The sibling's tablet built the Road Crew; its event arrives by sync.
    await store.append(
      'building.placed',
      { instanceId: 'road-crew', buildingId: 'road-crew', plot: [pair.crew[0], pair.crew[1]] },
      { childId: CHILD_G2 },
    );
    const before = await count(store);
    expect(await placeBuilding(store, CHILD_K, gameData, tower, pair.tower)).toEqual({
      ok: false,
      reason: 'held',
    });
    expect(await count(store)).toBe(before);

    // Had both been written apart, both would stand, and the cards would say what is blocked.
    await store.append(
      'building.placed',
      {
        instanceId: 'puzzle-tower',
        buildingId: 'puzzle-tower',
        plot: [pair.tower[0], pair.tower[1]],
      },
      { childId: CHILD_K },
    );
    const merged = await store.island();
    expect(Object.keys(merged.buildings)).toEqual(
      expect.arrayContaining(['road-crew', 'puzzle-tower']),
    );
    expect(await placedBy(store, 'puzzle-tower')).toHaveLength(1);
    expect(surveySites(gameData, merged).outcome).toBe('impossible');
    expect((await cardsOf(store)).some((c) => c.noRoom === 'blocked')).toBe(true);
  });
});

describe('the cards and the survey read one rule for what fits', () => {
  it('the legal plots are the ones `freeAnchors` gives, on every seeded layout', () => {
    const footprints = new Map(gameData.buildings.map((b) => [b.footprint.join('x'), b]));
    for (const { seed, rings, count: n } of layoutCases(gameData)) {
      const buildings = layout(gameData, seed, rings, n);
      const island = { ringsUnlocked: rings, buildings, roadLength: 0, residents: {} };
      const survey = surveySites(gameData, island, { search: 0, total: 0 });
      for (const b of footprints.values())
        expect(survey.legal(b.id), `seed ${seed}, ${rings} rings, ${n} buildings`).toEqual(
          freeAnchors(gameData, island, b.footprint),
        );
    }
  });

  it('what makes the island bigger next: the first of the ways there are', async () => {
    const store = await family();
    const first = await store.island();
    expect(growthHint(gameData, first, factsOf(first))).toEqual({ kind: 'residents', count: 1 });
    await put(store, 'shell-cottage', [3, 4]);
    const shore = await store.island();
    expect(growthHint(gameData, shore, factsOf(shore))).toEqual({ kind: 'road', length: 20 });
    const bigger = { ...shore, ringsUnlocked: 3, roadLength: 20 };
    expect(growthHint(gameData, bigger, factsOf(bigger))).toEqual({
      kind: 'building',
      buildingId: 'lighthouse',
      level: 1,
    });
    const whole = { ...shore, ringsUnlocked: gameData.island.rings.length };
    expect(growthHint(gameData, whole, factsOf(whole))).toBeNull();
  });
});

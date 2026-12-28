// @vitest-environment node
// Moving a building from the Move screen (05 §6 "Moving a building"; #358), over the real store and
// the compiled game data: which places are offered, what is a required repair, and what a move or a
// refusal writes. What tablets do with moves that cross is in ../building/moves.test.ts.

import { surveySites } from '@number-island/engine';
import type { BuildingId, Plot } from '@number-island/shared';
import { afterEach, describe, expect, it } from 'vitest';
import type { DataStore } from '@/data/store';
import { CHILD_G2, CHILD_K, fixtureContent, profile, testEnv } from '@/data/store.test-support';
import { decorItems } from '../decorate/rules';
import { moveBuilding } from './actions';
import {
  blockedOn,
  canRepair,
  freePlaces,
  isRepair,
  type MovePlace,
  movedTo,
  surveyMoves,
} from './rules';

const { gameData } = fixtureContent();
const open: DataStore[] = [];
afterEach(() => {
  for (const s of open.splice(0)) s.close();
});

/** The issue's island: seven buildings on legal plots that leave the Lighthouse no place. */
const SEVEN: [BuildingId, Plot][] = [
  ['shell-cottage', [3, 4]],
  ['ten-boat-dock', [4, 5]],
  ['storehouse', [2, 1]],
  ['lantern-grove', [4, 1]],
  ['builders-yard', [6, 1]],
  ['brick-factory', [8, 1]],
  ['puzzle-tower', [2, 3]],
];

async function family(buildings: readonly [BuildingId, Plot][], roadLength = 100) {
  const env = testEnv();
  const store = await env.open();
  open.push(store);
  await store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await store.putProfile(profile(CHILD_G2, '2', 'Ben'));
  const by = { childId: CHILD_K };
  const made = { sessionId: 's1', requestId: 'r1', workshopId: 'practice-pier' as const };
  await store.append('material.produced', { ...made, materials: { stone: 40, light: 20 } }, by);
  for (const [id, plot] of buildings)
    await store.append('building.placed', { instanceId: id, buildingId: id, plot }, by);
  await store.append(
    'resident.arrived',
    { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
    by,
  );
  await store.append('road.extended', { to: roadLength }, by);
  return Object.assign(store, { env });
}

const plots = (list: readonly { plot: Plot }[]) => list.map((p) => String(p.plot));
/** Every building's places, as the survey ends. */
async function placesOn(store: DataStore) {
  const all: Record<string, readonly MovePlace[]> = {};
  for (const fact of surveyMoves(surveySites, gameData, await store.island()))
    if (fact?.kind === 'building') all[fact.instanceId] = fact.places;
  return all;
}
const count = async (store: DataStore) => (await store.events()).length;
const placeOf = async (store: DataStore, id: string) => (await store.island()).buildings[id]?.plot;

/** The move writes nothing at all, and says why. */
async function expectRefused(
  store: DataStore,
  why: string,
  ...[id, from, to]: [string, Plot, Plot]
) {
  const [before, island, stock] = [
    await count(store),
    await store.island(),
    await store.inventory(),
  ];
  expect(await moveBuilding(store, gameData, id, from, to), `${id} to ${to}`).toEqual({
    ok: false,
    reason: why,
    before: island,
  });
  expect(await count(store)).toBe(before);
  expect(await store.island()).toEqual(island);
  expect(await store.inventory()).toEqual(stock);
}

describe('the places a building may move to', () => {
  it('on the blocked island: the four buildings whose move gives the Lighthouse a place', async () => {
    const store = await family(SEVEN);
    const island = await store.island();
    const blocked = blockedOn(surveySites, gameData, island);
    expect(blocked).toContain('lighthouse');
    const all = await placesOn(store);
    const repairs = Object.entries(all)
      .filter(([, places]) => canRepair(places))
      .map(([id, places]) => [id, plots(places.filter(isRepair))]);
    expect(Object.fromEntries(repairs)).toEqual({
      'lantern-grove': ['4,0', '4,2'],
      'builders-yard': ['6,0', '6,2'],
      'brick-factory': ['8,0', '8,2'],
      'puzzle-tower': ['1,2', '1,1', '1,5', '1,0'],
    });
    for (const [id, places] of Object.entries(all)) {
      expect(places.length, id).toBeGreaterThan(0);
      for (const { plot, helps, whole } of places) {
        // What a place promises holds on the island after the move, for each building it names.
        const after = surveySites(gameData, movedTo(island, id, plot));
        expect(whole, `${id} to ${plot}`).toBe(after.outcome === 'feasible');
        for (const b of blocked)
          expect(helps.includes(b), `${id} to ${plot}: ${b}`).toBe(
            ['open', 'later', 'held'].includes(after.state(b)),
          );
        // The building shown can be built at once.
        if (helps[0]) expect(after.state(helps[0])).toBe('open');
      }
    }
  });

  it('on an island with a plan nothing is a repair, and no place offered ends the plan', async () => {
    const store = await family(SEVEN.slice(0, 6));
    const island = await store.island();
    expect(surveySites(gameData, island).outcome).toBe('feasible');
    const all = await placesOn(store);
    let refused = 0;
    for (const [id, places] of Object.entries(all)) {
      const from = island.buildings[id]?.plot as Plot;
      const far = places.map(({ plot }) => (plot[0] - from[0]) ** 2 + (plot[1] - from[1]) ** 2);
      expect(far, id).toEqual([...far].sort((a, b) => a - b));
      expect(canRepair(places)).toBe(false);
      for (const plot of freePlaces(gameData, island, id)) {
        const { outcome } = surveySites(gameData, movedTo(island, id, plot));
        expect(plots(places).includes(String(plot)), `${id} to ${plot}`).toBe(
          outcome !== 'impossible',
        );
        if (outcome === 'impossible') refused += 1;
      }
    }
    expect(refused).toBeGreaterThan(0);
  });

  it('asks about the building the child waits for next, and does one place a step', async () => {
    const store = await family(SEVEN);
    const island = await store.island();
    let asked = 0;
    const counting = ((...args: Parameters<typeof surveySites>) => {
      asked += 1;
      return surveySites(...args);
    }) as typeof surveySites;
    const order: string[] = [];
    let waits: string | undefined;
    const steps = surveyMoves(counting, gameData, island, (left) => left.find((i) => i === waits));
    for (;;) {
      const before = asked;
      const { value, done } = steps.next();
      if (done) break;
      expect(asked - before).toBeLessThanOrEqual(1);
      if (value?.kind !== 'building') continue;
      order.push(value.instanceId);
      waits = 'puzzle-tower';
    }
    expect(order[1]).toBe('puzzle-tower');
    expect([...order].sort()).toEqual(Object.keys(island.buildings).sort());
  });
});

describe('moving a building', () => {
  it('repairs the issue’s island: Lantern Grove goes back a row, over its own old place, for free', async () => {
    const store = await family(SEVEN);
    const [before, had, stock] = [
      await count(store),
      await store.island(),
      await store.inventory(),
    ];
    expect(await moveBuilding(store, gameData, 'lantern-grove', [4, 1], [4, 0])).toMatchObject({
      ok: true,
    });
    expect(await count(store)).toBe(before + 1);
    expect((await store.events()).at(-1)).toMatchObject({
      type: 'building.moved',
      childId: null,
      payload: { moves: [{ instanceId: 'lantern-grove', from: [4, 1], to: [4, 0] }] },
    });
    const island = await store.island();
    expect(island.buildings).toEqual({
      ...had.buildings,
      'lantern-grove': { ...had.buildings['lantern-grove'], plot: [4, 0] },
    });
    expect(island.residents).toEqual(had.residents);
    expect(await store.inventory()).toMatchObject(stock);
    expect(surveySites(gameData, island).offers('lighthouse').length).toBeGreaterThan(0);
    // The same after a reload.
    store.close();
    const again = await store.env.open();
    open.push(again);
    expect(await again.island()).toEqual(island);
    expect(await again.inventory()).toMatchObject(stock);
  });

  it('refuses the road, closed land, the sea and another building, and writes nothing', async () => {
    const store = await family(SEVEN);
    const { island: land } = gameData;
    const { ringsUnlocked } = await store.island();
    const stone = land.road.find((s) =>
      land.rings
        .slice(0, ringsUnlocked)
        .some((r) => r.plots.some((p) => String(p) === String(s.plot))),
    );
    const closed = land.rings[ringsUnlocked]?.plots[0];
    if (!stone || !closed) throw new Error('the island has no road or no closed land');
    for (const to of [stone.plot, closed, [40, 40], [2, 1]] as Plot[])
      await expectRefused(store, 'taken', 'shell-cottage', [3, 4], to);
    // Free under its first plot, taken under another: the Yard would stand on the Factory.
    await expectRefused(store, 'taken', 'builders-yard', [6, 1], [7, 1]);
  });

  it('refuses a move that would end the plan, and no other place it did not offer', async () => {
    const store = await family(SEVEN.slice(0, 6));
    const island = await store.island();
    const all = await placesOn(store);
    let held = 0;
    for (const [id, places] of Object.entries(all))
      for (const plot of freePlaces(gameData, island, id)) {
        if (plots(places).includes(String(plot))) continue;
        held += 1;
        await expectRefused(store, 'held', id, island.buildings[id]?.plot as Plot, plot);
      }
    expect(held).toBeGreaterThan(0);
  });

  it('refuses a building that is not where the child saw it, or does not stand', async () => {
    const store = await family(SEVEN);
    await expectRefused(store, 'stale', 'lantern-grove', [4, 2], [4, 0]);
    await expectRefused(store, 'stale', 'lantern-grove', [4, 1], [4, 1]);
    await expectRefused(store, 'stale', 'lighthouse', [4, 1], [4, 0]);
  });

  it('pressed twice at once writes one move', async () => {
    const store = await family(SEVEN);
    const before = await count(store);
    const press = () => moveBuilding(store, gameData, 'lantern-grove', [4, 1], [4, 0]);
    expect(await Promise.all([press(), press()])).toMatchObject([
      { ok: true },
      { ok: false, reason: 'stale' },
    ]);
    expect(await count(store)).toBe(before + 1);
  });

  it('refuses a place another tablet built on after the child saw it free', async () => {
    const store = await family(SEVEN);
    const other = await family([]);
    const e = await other.append(
      'building.placed',
      { instanceId: 'driftwood-hut', buildingId: 'driftwood-hut', plot: [5, 0] },
      { childId: CHILD_G2 },
    );
    const { familyId } = await store.device();
    const id = '019c0000-0000-7000-8000-0000000000aa';
    await store.ingest([{ ...e, id, familyId }], { source: 'server' });
    expect(await placeOf(store, 'driftwood-hut')).toEqual([5, 0]);
    await expectRefused(store, 'taken', 'lantern-grove', [4, 1], [4, 0]);
  });

  it('a decoration where the building goes is back in the tray, and stands again when it leaves', async () => {
    const store = await family(SEVEN);
    const owned = gameData.decor.find((d) => String(d.footprint) === '1,1');
    if (!owned) throw new Error('no small decoration');
    const collection = { decorOwned: { [owned.id]: 1 } };
    const id = `${owned.id}-1`;
    await store.append(
      'decor.placed',
      { instanceId: id, decorId: owned.id, pos: [4, 3] },
      { childId: CHILD_K },
    );
    const at = async () =>
      decorItems(gameData, await store.island(), collection).find((i) => i.instanceId === id)?.pos;
    expect(await at()).toEqual([4, 3]);
    expect(await moveBuilding(store, gameData, 'lantern-grove', [4, 1], [4, 2])).toMatchObject({
      ok: true,
    });
    expect(await at()).toBeNull();
    expect(await moveBuilding(store, gameData, 'lantern-grove', [4, 2], [4, 0])).toMatchObject({
      ok: true,
    });
    expect(await at()).toEqual([4, 3]);
  });
});

import { rearrange, surveySites } from '@number-island/engine';
import type { BuildingId, BuildingMove, Plot } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import type { DataStore } from '@/data/store';
import { placeBuilding } from '@/island/building/actions';
import { type BuildCard, buildCards } from '@/island/building/rules';
import { rearrangeBuildings } from '@/island/move/actions';
import { DENSE, LEARNED } from '../../../packages/engine/test/support/island-play';
import {
  type Device,
  newDevice,
  pair,
  setupFamily,
  snapshot,
  storeContent,
  syncAll,
  workerFetch,
} from './harness';

// Rearranging a blocked island (02 §5.6; #359) through the real S01 API: the dense island is
// repaired on one device and the Lighthouse built on the other, once and at its price. What can
// cross the write is in src/island/move/rearrange.test.ts.

const CHILD = '019a0000-0000-7000-8000-00000000c001';

async function planOn(store: DataStore): Promise<readonly BuildingMove[]> {
  const steps = rearrange(storeContent().gameData, await store.island());
  for (;;) {
    const { value, done } = steps.next();
    if (!done) continue;
    if (value.kind !== 'plan') throw new Error(`no plan: ${value.kind}`);
    return value.moves;
  }
}

async function cardOf(store: DataStore, id: BuildingId): Promise<BuildCard> {
  const { gameData } = storeContent();
  const island = await store.island();
  const facts = {
    buildings: Object.fromEntries(
      Object.values(island.buildings).map((b) => [b.buildingId, b.level]),
    ),
    roadLength: island.roadLength,
    residentCount: Object.keys(island.residents).length,
    ...LEARNED,
  } as Parameters<typeof buildCards>[3];
  const sites = surveySites(gameData, island);
  const cards = buildCards(gameData, island, await store.inventory(), facts, sites);
  const card = cards.find((c) => c.building.id === id);
  if (!card) throw new Error(`no card for ${id}`);
  return card;
}

/** A paired laptop and tablet with the dense island. The laptop can lose the reply to a push. */
async function denseFamily() {
  const fam = await setupFamily();
  const lose = { next: false, lost: 0 };
  const laptop = await newDevice('laptop', {
    sync: {
      fetch: async (path: string, init: RequestInit) => {
        const reply = await workerFetch(path, init);
        if (!lose.next || init.method !== 'POST') return reply;
        lose.next = false;
        lose.lost++;
        throw new TypeError('the connection was lost');
      },
    },
  });
  await laptop.store.adoptFamily(fam);
  const tablet = await newDevice('tablet');
  await tablet.store.adoptFamily(await pair(fam.cookie));

  const { store } = laptop;
  const mine = { childId: CHILD };
  const materials = { stone: 200, light: 60, plank: 60 };
  const made = { sessionId: 's1', requestId: 'r1', workshopId: 'practice-pier' as const };
  await store.append('material.produced', { ...made, materials }, mine);
  const [home, ...rest] = DENSE;
  const stands = (id: BuildingId, [x, y]: Plot) =>
    store.append('building.placed', { instanceId: id, buildingId: id, plot: [x, y] }, mine);
  if (home) await stands(...home);
  await store.append(
    'resident.arrived',
    { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
    mine,
  );
  await store.append('road.extended', { to: 100 }, mine);
  for (const [id, plot] of rest) await stands(id, plot);
  await syncAll(laptop, tablet);
  return { laptop, tablet, lose };
}

const same = async (a: Device, b: Device) =>
  expect(await snapshot(b.store)).toEqual(await snapshot(a.store));

describe('rearranging a blocked island (#359)', () => {
  it('is repaired on one device, and the Lighthouse is built once on the other', async () => {
    const { gameData } = storeContent();
    const { laptop, tablet, lose } = await denseFamily();
    const lighthouse = await cardOf(tablet.store, 'lighthouse');
    expect(lighthouse).toMatchObject({ state: 'no-room', noRoom: 'blocked' });
    const before = await snapshot(tablet.store);

    const moves = await planOn(laptop.store);
    expect(await planOn(tablet.store)).toEqual(moves);
    expect(await rearrangeBuildings(laptop.store, gameData, moves)).toMatchObject({ ok: true });
    // The server takes the event, the laptop does not hear of it and sends it again.
    lose.next = true;
    await laptop.sync.syncNow('manual');
    expect(lose.lost).toBe(1);
    expect((await laptop.store.unsynced()).map((e) => e.type)).toEqual(['building.moved']);
    await syncAll(laptop, tablet);
    await same(laptop, tablet);

    // One event more, and nothing else changed but where two buildings stand.
    const after = await snapshot(tablet.store);
    expect(after.events).toHaveLength(before.events.length + 1);
    const { buildings } = before.island;
    for (const { instanceId, to } of moves)
      expect(after.island.buildings[instanceId]).toEqual({ ...buildings[instanceId], plot: to });
    for (const [id, b] of Object.entries(buildings))
      if (!moves.some((m) => m.instanceId === id)) expect(after.island.buildings[id]).toEqual(b);
    expect(Object.keys(after.island.buildings)).toEqual(Object.keys(buildings));
    for (const part of ['collection', 'goals', 'skills'] as const)
      expect(after[part], part).toEqual(before[part]);
    for (const part of ['materials', 'producedByChild'] as const)
      expect(after.inventory[part], part).toEqual(before.inventory[part]);
    for (const part of ['residents', 'roadLength', 'projects', 'decor', 'milestones'] as const)
      expect(after.island[part], part).toEqual(before.island[part]);

    // The Lighthouse at the price it had, on the tablet; then it is there for both.
    const card = await cardOf(tablet.store, 'lighthouse');
    expect(card).toMatchObject({ state: 'ready', recipe: lighthouse.recipe, paid: false });
    const [plot] = surveySites(gameData, after.island).offers('lighthouse');
    if (!plot) throw new Error('no place for the Lighthouse');
    expect((await placeBuilding(tablet.store, CHILD, gameData, card, plot)).ok).toBe(true);
    await syncAll(tablet, laptop);
    await same(tablet, laptop);
    expect(await placeBuilding(laptop.store, CHILD, gameData, card, plot)).toEqual({
      ok: false,
      reason: 'stale',
    });
    const { materials } = await laptop.store.inventory();
    for (const [m, n] of Object.entries(before.inventory.materials))
      expect(materials[m] ?? 0, m).toBe((n ?? 0) - (lighthouse.recipe[m] ?? 0));
    for (const id of ['reef-house', 'east-bridge'] as const)
      expect((await cardOf(laptop.store, id)).state, id).not.toBe('locked');

    // Opened again: the same island.
    const again = await tablet.reload();
    await same(laptop, again);
  });

  it('the same plan made on both devices while apart: one island, nothing lost', async () => {
    const { gameData } = storeContent();
    const { laptop, tablet } = await denseFamily();
    const before = await laptop.store.island();
    const moves = await planOn(laptop.store);
    for (const { store } of [tablet, laptop])
      expect(await rearrangeBuildings(store, gameData, moves)).toMatchObject({ ok: true });
    await syncAll(laptop, tablet);
    await same(laptop, tablet);
    const { buildings } = await tablet.store.island();
    expect(Object.keys(buildings).sort()).toEqual(Object.keys(before.buildings).sort());
    for (const { instanceId, to } of moves) expect(buildings[instanceId]?.plot).toEqual(to);
  });
});

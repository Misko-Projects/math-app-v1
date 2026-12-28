// Tickets → arrivals (05 §4 W9), through the chain the island already has: the tower's tickets go
// to the Storehouse (`material.produced`), the tower's next level costs them (game data), and the
// level's Clockfish comes by the ferry (`resident.arrived`, `via: 'ferry'`) when the island's own
// upgrade is built. The summary's ferry (`ferryState`) reads the same `buildCards` the Build sheet
// offers. The build and upgrade writes across two devices are covered in
// `island/building/building.test.ts` ("two devices spend the same materials while apart") and the
// engine folds (`folds.test.ts`: "upgrades only raise the level", "an upgrade whose clock ran ahead
// of its placement still applies"); the case below adds the same upgrade written on two devices.

import { foldInventory, foldIsland, islandFacts } from '@number-island/engine/shell';
import type { AnyEventEnvelope, EventPayloads, EventType, Recipe } from '@number-island/shared';
import { afterEach, describe, expect, it } from 'vitest';
import type { DataStore } from '@/data/store';
import {
  CHILD_G2,
  CHILD_K,
  FAMILY,
  fixtureContent,
  profile,
  testEnv,
} from '@/data/store.test-support';
import { settleResidents, upgradeBuilding } from '@/island/building/actions';
import { buildCards } from '@/island/building/rules';
import { ferryState, TOWER_BUILDING } from './ferry';

const { gameData } = fixtureContent();
const OTHER_DEVICE = '019a0000-0000-7000-8000-00000000d0f9';

const open: DataStore[] = [];
afterEach(() => {
  for (const s of open.splice(0)) s.close();
});

/** A family whose tower stands at level 1. */
async function towerFamily() {
  const env = testEnv();
  const store = await env.open();
  open.push(store);
  await store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await store.putProfile(profile(CHILD_G2, '2', 'Ben'));
  await store.append(
    'building.placed',
    { instanceId: TOWER_BUILDING, buildingId: TOWER_BUILDING, plot: [1, 2] },
    { childId: CHILD_G2 },
  );
  // As the island does after every build: level 1's Clockfish is already there.
  await settleResidents(store, CHILD_G2, gameData);
  return { env, store };
}

/** What a tower request writes at its end: its tickets (and whatever else) into the Storehouse. */
const made = (store: DataStore, materials: Recipe) =>
  store.append(
    'material.produced',
    { sessionId: 's1', requestId: 'r1', workshopId: 'clock-tower', materials },
    { childId: CHILD_G2 },
  );

const ferryNow = async (store: DataStore) =>
  ferryState(gameData, await store.island(), await store.inventory());

async function towerCard(store: DataStore) {
  const island = await store.island();
  const card = buildCards(gameData, island, await store.inventory(), islandFacts(island)).find(
    (c) => c.building.id === TOWER_BUILDING,
  );
  if (!card) throw new Error('no tower card');
  return card;
}

const recipe = (level: 2 | 3) => {
  const def = gameData.buildings.find((b) => b.id === TOWER_BUILDING)?.levels[level - 1];
  if (!def) throw new Error(`no tower level ${level}`);
  return def.recipe;
};
const levelResident = (level: 2 | 3) => {
  const unlock = gameData.buildings
    .find((b) => b.id === TOWER_BUILDING)
    ?.levels[level - 1]?.unlocks.find((u) => u.startsWith('resident:'));
  if (!unlock) throw new Error(`level ${level} brings nobody`);
  return unlock.slice('resident:'.length);
};

let n = 0;
function fromOtherDevice<T extends EventType>(
  type: T,
  payload: EventPayloads[T],
  ts: number,
): AnyEventEnvelope {
  n += 1;
  return {
    id: `019c0000-0000-7000-8000-f9${n.toString(16).padStart(10, '0')}`,
    familyId: FAMILY,
    childId: CHILD_K,
    deviceId: OTHER_DEVICE,
    ts,
    type,
    v: 1,
    payload,
    contentVersion: 'server',
  } as AnyEventEnvelope;
}

describe('tickets bring the Clockfish by the ferry (05 §4 W9; #31)', () => {
  it('the game data: the tower’s next levels cost tickets, and each brings a Clockfish by the ferry', () => {
    for (const level of [2, 3] as const) {
      expect(recipe(level).ticket ?? 0).toBeGreaterThan(0);
      const resident = gameData.residents.find((r) => r.id === levelResident(level));
      expect(resident?.arrival).toMatchObject({
        via: 'ferry',
        unlock: { building: TOWER_BUILDING, level },
      });
    }
  });

  it('tickets made at the tower are in the Storehouse; level 2 spends them and its Clockfish arrives, in order', async () => {
    const { env, store } = await towerFamily();
    env.clock.advance(1_000);
    const need = recipe(2);
    await made(store, { ticket: (need.ticket ?? 0) - 1 });
    // One ticket short: the Build sheet does not offer the level, and the ferry is out.
    expect((await towerCard(store)).state).toBe('short');
    expect(await ferryNow(store)).toBe('out');
    await made(store, { ...need, ticket: 1 });
    expect((await store.inventory()).materials.ticket).toBe(need.ticket);
    expect(await ferryNow(store)).toBe('waiting');

    const before = (await store.events()).length;
    expect(await upgradeBuilding(store, CHILD_G2, gameData, await towerCard(store))).toMatchObject({
      ok: true,
      level: 2,
    });
    const written = (await store.events()).slice(before);
    // The thing built, then its cost, then who it brings (02 §5 "Building").
    expect(written.map((e) => e.type)).toEqual([
      'building.upgraded',
      'material.spent',
      'resident.arrived',
    ]);
    expect(written[1]?.payload).toEqual({
      materials: need,
      purpose: { kind: 'upgrade', ref: TOWER_BUILDING },
    });
    expect(written[2]?.payload).toEqual({
      residentId: levelResident(2),
      homeInstanceId: null,
      via: 'ferry',
    });
    expect((await store.inventory()).materials.ticket).toBe(0);
    expect((await store.island()).residents[levelResident(2)]).toBeDefined();
    // Level 3 is not paid for yet: the ferry is out again.
    expect(await ferryNow(store)).toBe('out');
  });

  it('level 3 brings the last Clockfish; at the top level the ferry stays out', async () => {
    const { store } = await towerFamily();
    await made(store, recipe(2));
    await upgradeBuilding(store, CHILD_G2, gameData, await towerCard(store));
    await made(store, recipe(3));
    expect(await ferryNow(store)).toBe('waiting');
    await upgradeBuilding(store, CHILD_G2, gameData, await towerCard(store));
    const last = (await store.events()).at(-1);
    expect(last?.type).toBe('resident.arrived');
    expect(last?.payload).toMatchObject({ residentId: levelResident(3), via: 'ferry' });
    expect((await store.island()).buildings[TOWER_BUILDING]?.level).toBe(3);
    // More tickets than any level costs: nothing is left to build, so nothing is promised.
    await made(store, { ticket: 99, stone: 99, light: 99 });
    expect(await ferryNow(store)).toBe('out');
  });

  it('the ferry reads every material of the recipe, not tickets alone, and waits only for a standing tower', async () => {
    const { store } = await towerFamily();
    await made(store, { ticket: 999 });
    // Tickets galore, but level 2 also needs stone: not offered, so the ferry is out.
    expect(Object.keys(recipe(2)).filter((m) => m !== 'ticket').length).toBeGreaterThan(0);
    expect(await ferryNow(store)).toBe('out');
    // No tower on the island at all: nothing to upgrade.
    const env = testEnv();
    const bare = await env.open();
    open.push(bare);
    await bare.append(
      'material.produced',
      {
        sessionId: 's',
        requestId: 'r',
        workshopId: 'clock-tower',
        materials: { ticket: 99, stone: 99, light: 99 },
      },
      { childId: CHILD_K },
    );
    expect(await ferryNow(bare)).toBe('out');
  });

  it('the same upgrade written on two devices while apart: one level, one arrival, the cache equals a full fold', async () => {
    const { store } = await towerFamily();
    const need = recipe(2);
    const paid = await made(store, need);
    // The sibling's tablet saw the same Storehouse and built the same level while offline.
    const theirs = [
      fromOtherDevice('building.upgraded', { instanceId: TOWER_BUILDING, level: 2 }, paid.ts + 1),
      fromOtherDevice(
        'material.spent',
        { materials: need, purpose: { kind: 'upgrade', ref: TOWER_BUILDING } },
        paid.ts + 2,
      ),
      fromOtherDevice(
        'resident.arrived',
        { residentId: levelResident(2), homeInstanceId: null, via: 'ferry' },
        paid.ts + 3,
      ),
    ];
    await upgradeBuilding(store, CHILD_G2, gameData, await towerCard(store));
    await store.ingest(theirs, { source: 'server' });
    const events = await store.events();
    const island = await store.island();
    expect(island.buildings[TOWER_BUILDING]?.level).toBe(2);
    expect(Object.keys(island.residents).filter((id) => id === levelResident(2))).toHaveLength(1);
    expect(island.residents).toEqual(foldIsland(events, gameData).residents);
    const inventory = await store.inventory();
    expect(inventory).toEqual(foldInventory(events));
    for (const count of Object.values(inventory.materials)) expect(count).toBeGreaterThanOrEqual(0);
    // Replayed in the other order, the island is the same.
    expect(foldIsland([...events].reverse(), gameData).buildings).toEqual(
      foldIsland(events, gameData).buildings,
    );
  });
});

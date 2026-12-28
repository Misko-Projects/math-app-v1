// @vitest-environment node
// Moved buildings in the family's log (02 §4.3 "Moving a building"; #358), over the real store and
// the compiled game data: tablets that move apart and sync, the time a placement or a move gets,
// a removed child, and what a move does to the land, the Storehouse and the decorations. The
// fold's rules one by one are in packages/engine/src/folds/moves.test.ts.

import { surveySites } from '@number-island/engine';
import {
  displacedPlacements,
  foldInventory,
  foldIsland,
  unappliedMoves,
} from '@number-island/engine/shell';
import {
  type AnyEventEnvelope,
  type BuildingId,
  type BuildingMove,
  MAX_FUTURE_SKEW_MS,
  type Plot,
  storedTime,
} from '@number-island/shared';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, describe, expect, it } from 'vitest';
import { createDb } from '@/data/db';
import { createDataStore, type DataStore } from '@/data/store';
import {
  CHILD_G2,
  CHILD_K,
  FAMILY,
  fixtureContent,
  profile,
  testClock,
  testEnv,
  testIds,
} from '@/data/store.test-support';
import { placeDecor } from '../decorate/actions';
import { decorAnchors, decorItems } from '../decorate/rules';
import { layNextStone, placeBuilding, ROAD_REF, upgradeBuilding } from './actions';
import { buildCards, ROAD_STONE_COST } from './rules';

const { gameData } = fixtureContent();
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 20, 15);
const open: DataStore[] = [];
afterEach(() => {
  for (const s of open.splice(0)) s.close();
});

type Tablet = DataStore & { clock: ReturnType<typeof testClock> };

/** A tablet of the family, its clock `ahead` of the server's. */
async function tablet(name: string, ahead = 0, newId = testIds(name)): Promise<Tablet> {
  const clock = testClock(NOW + ahead);
  const store = await createDataStore({
    db: createDb({ name, indexedDB: new IDBFactory(), IDBKeyRange }),
    content: fixtureContent(),
    now: clock.now,
    newId,
  });
  open.push(store);
  const { deviceId } = await store.device();
  await store.adoptFamily({ familyId: FAMILY, deviceId, deviceToken: name });
  await store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await store.putProfile(profile(CHILD_G2, '2', 'Ben'));
  return Object.assign(store, { clock });
}

/** The server's log: one copy of every event, no time too far ahead (08 §4, `storedTime`). */
function server() {
  const log = new Map<string, AnyEventEnvelope>();
  return {
    /** One request: `most` events at most, oldest first, as the app pushes them. */
    async sync(store: DataStore, receivedAt = NOW, most = 500) {
      for (const e of await store.unsynced(most)) {
        const ts = storedTime(e, receivedAt);
        log.set(e.id, ts === e.ts ? e : { ...e, ts, clientTs: e.ts });
      }
      await store.ingest([...log.values()], { source: 'server' });
    },
  };
}

const stands = (store: DataStore, id: BuildingId, plot: Plot, childId = CHILD_K) =>
  store.append('building.placed', { instanceId: id, buildingId: id, plot }, { childId });
const move = (store: DataStore, ...moves: BuildingMove[]) =>
  store.append('building.moved', { moves }, { childId: null });
const plotOf = async (store: DataStore, id: BuildingId) =>
  (await store.island()).buildings[id]?.plot;
const gather = (store: DataStore) =>
  store.append(
    'material.produced',
    {
      sessionId: 's1',
      requestId: 'r1',
      workshopId: 'practice-pier',
      materials: { stone: 400, light: 200, plank: 10 },
    },
    { childId: CHILD_K },
  );

async function expectFolded(store: DataStore) {
  const events = await store.events();
  expect(await store.island()).toEqual(foldIsland(events, gameData));
  expect(await store.inventory()).toEqual(foldInventory(events));
}

describe('tablets that move buildings apart', () => {
  it('end with one island, and the tablet whose move does not hold can say so', async () => {
    const [a, b, relay] = [await tablet('a'), await tablet('b'), server()];
    await stands(a, 'shell-cottage', [3, 4]);
    await stands(a, 'road-crew', [5, 4]);
    for (const s of [a, b]) await relay.sync(s);
    // Both move the cottage; `b` also moves the Road Crew to where `a` builds.
    a.clock.advance(1_000);
    await move(a, { instanceId: 'shell-cottage', from: [3, 4], to: [3, 5] });
    await stands(a, 'storehouse', [7, 5]);
    b.clock.advance(2_000);
    await move(b, { instanceId: 'shell-cottage', from: [3, 4], to: [2, 6] });
    await move(b, { instanceId: 'road-crew', from: [5, 4], to: [7, 5] });
    for (const s of [a, b, a]) await relay.sync(s);
    const island = await a.island();
    expect(await b.island()).toEqual(island);
    expect(island.buildings['shell-cottage']?.plot).toEqual([2, 6]);
    expect(island.buildings['road-crew']?.plot).toEqual([5, 4]);
    expect(island.buildings.storehouse?.plot).toEqual([7, 5]);
    const [ofA, ofB] = [(await a.device()).deviceId, (await b.device()).deviceId];
    expect(
      unappliedMoves(island).map(({ instanceId, deviceId, why }) => ({
        instanceId,
        deviceId,
        why,
      })),
    ).toEqual([
      { instanceId: 'shell-cottage', deviceId: ofA, why: 'moved' },
      { instanceId: 'road-crew', deviceId: ofB, why: 'taken' },
    ]);
    for (const s of [a, b]) await expectFolded(s);
  });

  it('a move is never a child’s, and a stored one that cannot be read does no harm', async () => {
    const env = testEnv();
    const store = await env.open();
    await stands(store, 'shell-cottage', [3, 4]);
    const moves = [{ instanceId: 'shell-cottage', from: [3, 4] as Plot, to: [2, 6] as Plot }];
    await expect(
      store.append('building.moved', { moves }, { childId: CHILD_K }),
    ).rejects.toMatchObject({ code: 'invalid_event' });
    // A version that did not know the type could store any payload under it.
    const row = (await store.db.events.toArray())[0];
    if (!row) throw new Error('no event');
    const id = '019c0000-0000-7000-8000-0000000000aa';
    await store.db.events.add({ ...row, id, childId: null, type: 'building.moved', payload: {} });
    await store.db.projections.clear();
    store.close();
    const again = await env.open();
    open.push(again);
    expect(await plotOf(again, 'shell-cottage')).toEqual([3, 4]);
    expect(await again.island()).not.toHaveProperty('_moved');
    await expectFolded(again);
  });

  it('a move made before the tablet was paired is its own afterwards', async () => {
    const store = await testEnv().open();
    open.push(store);
    await gather(store);
    await stands(store, 'shell-cottage', [3, 4]);
    await move(store, { instanceId: 'shell-cottage', from: [3, 4], to: [2, 6] });
    const deviceId = '019a0000-0000-7000-8000-0000000000d9';
    await store.adoptFamily({ familyId: FAMILY, deviceId, deviceToken: 'token' });
    await expectFolded(store);
    // Another tablet builds where the cottage was moved to.
    const other = await tablet('b');
    other.clock.set(Date.UTC(2026, 11, 21));
    await stands(other, 'storehouse', [2, 6]);
    await store.ingest(await other.events(), { source: 'server' });
    const island = await store.island();
    expect(island.buildings['shell-cottage']?.plot).toEqual([3, 4]);
    expect(unappliedMoves(island)).toMatchObject([
      { instanceId: 'shell-cottage', deviceId, why: 'taken' },
    ]);
    await expectFolded(store);
  });

  it('a removed child takes their building along; the others in the list still move', async () => {
    for (const first of ['tombstone', 'move'] as const) {
      const store = await tablet('a');
      await stands(store, 'shell-cottage', [3, 4]);
      await stands(store, 'road-crew', [5, 4], CHILD_G2);
      const list = () =>
        move(
          store,
          { instanceId: 'shell-cottage', from: [3, 4], to: [2, 6] },
          { instanceId: 'road-crew', from: [5, 4], to: [3, 4] },
        );
      const remove = async () => {
        store.clock.advance(1_000);
        const id = `019c0000-0000-7000-8000-00000000000${first === 'move' ? 1 : 2}`;
        const tomb = { id, familyId: FAMILY, childId: null, deviceId: FAMILY, v: 1 };
        await store.ingest(
          [
            {
              ...tomb,
              ts: store.clock.now(),
              type: 'child.deleted',
              payload: { childId: CHILD_G2 },
              contentVersion: 'server',
            },
          ],
          { source: 'server' },
        );
        store.clock.advance(1_000);
      };
      if (first === 'move') {
        await list();
        expect(await plotOf(store, 'road-crew')).toEqual([3, 4]);
        await remove();
      } else {
        await remove();
        await list();
      }
      const island = await store.island();
      expect(Object.keys(island.buildings), first).toEqual(['shell-cottage']);
      expect(island.buildings['shell-cottage']?.plot, first).toEqual([2, 6]);
      await expectFolded(store);
    }
  });

  it('road stones are charged each time after a move too: the fold knows their cost by its name', async () => {
    const store = await tablet('a');
    expect(gameData.buildings.map((b) => b.id)).not.toContain(ROAD_REF);
    await gather(store);
    await stands(store, 'shell-cottage', [3, 4]);
    await move(store, { instanceId: 'shell-cottage', from: [3, 4], to: [2, 6] });
    const stone = async () => (await store.inventory()).materials.stone ?? 0;
    const before = await stone();
    for (let n = 1; n <= 3; n++) {
      store.clock.advance(1_000);
      expect(await layNextStone(store, CHILD_K, gameData)).toMatchObject({ ok: true, to: n });
      expect(await stone()).toBe(before - n * ROAD_STONE_COST);
    }
    const refs = (await store.events()).flatMap((e) =>
      e.type === 'material.spent' ? [(e.payload as { purpose: unknown }).purpose] : [],
    );
    expect(refs).toEqual(Array(3).fill({ kind: 'build', ref: ROAD_REF }));
  });

  it('a move that comes in late, before prices already charged, folds the Storehouse again', async () => {
    const [a, b, relay] = [await tablet('a'), await tablet('b'), server()];
    await gather(a);
    await stands(a, 'shell-cottage', [3, 4]);
    for (const s of [a, b]) await relay.sync(s);
    b.clock.advance(1_000);
    await move(b, { instanceId: 'shell-cottage', from: [3, 4], to: [2, 6] });
    // Meanwhile the Storehouse is paid for twice, as an older version of the app may do.
    a.clock.advance(2_000);
    const price = {
      materials: { stone: 9 },
      purpose: { kind: 'build', ref: 'storehouse' },
    } as const;
    for (const plot of [
      [5, 4],
      [7, 4],
    ] as Plot[]) {
      await stands(a, 'storehouse', plot);
      await a.append('material.spent', price, { childId: CHILD_K });
      a.clock.advance(1_000);
    }
    expect((await a.inventory()).materials.stone).toBe(400 - 18);
    for (const s of [b, a, b]) await relay.sync(s);
    for (const s of [a, b]) {
      expect((await s.inventory()).materials.stone).toBe(400 - 9);
      await expectFolded(s);
    }
  });
});

describe('the time of a placement and a move', () => {
  const card = async (store: DataStore, id: BuildingId) => {
    const facts = {
      buildings: {},
      roadLength: 0,
      residentCount: 0,
      skillAtLeast: () => true,
      skillKindAtLeast: () => true,
      maxGrade: '2' as const,
      maxMasteredCount: 10,
    };
    const found = buildCards(gameData, await store.island(), await store.inventory(), facts).find(
      (c) => c.building.id === id,
    );
    if (!found) throw new Error(`no card for ${id}`);
    return found;
  };

  it('is after what the child sees from a tablet whose clock is ahead; the cost keeps the clock’s', async () => {
    const [ahead, store, relay] = [await tablet('a', HOUR), await tablet('b'), server()];
    await gather(store);
    await stands(ahead, 'road-crew', [3, 4]);
    await relay.sync(ahead);
    await relay.sync(store);
    const before = new Set((await store.events()).map((e) => e.id));
    // The child moves the Road Crew they see, and builds a home on the plots it left.
    await move(store, { instanceId: 'road-crew', from: [3, 4], to: [2, 6] });
    expect(await plotOf(store, 'road-crew')).toEqual([2, 6]);
    expect(
      await placeBuilding(store, CHILD_K, gameData, await card(store, 'shell-cottage'), [3, 4]),
    ).toMatchObject({ ok: true });
    const written = (await store.events()).filter((e) => !before.has(e.id));
    expect(written.map((e) => [e.type, e.ts - NOW])).toEqual([
      ['material.spent', 0],
      ['building.moved', HOUR + 1],
      ['building.placed', HOUR + 2],
      ['resident.arrived', HOUR + 3],
    ]);
    expect(await store.island()).toMatchObject({
      buildings: { 'road-crew': { plot: [2, 6] }, 'shell-cottage': { plot: [3, 4] } },
      residents: { hobb: { homeInstanceId: 'shell-cottage' } },
    });
    for (const s of [store, ahead]) await relay.sync(s);
    expect(await ahead.island()).toEqual(await store.island());
    // Everything else keeps the tablet's own time.
    expect((await store.append('island.named', { name: 'Cove' }, { childId: CHILD_K })).ts).toBe(
      NOW,
    );
  });

  it('follows an event just inside the 24 hours by a millisecond at a time, then the clock again', async () => {
    const [ahead, store, relay] = [
      await tablet('a', MAX_FUTURE_SKEW_MS),
      await tablet('b'),
      server(),
    ];
    const far = await stands(ahead, 'shell-cottage', [3, 4]);
    expect(far.ts).toBe(NOW + MAX_FUTURE_SKEW_MS);
    await relay.sync(ahead);
    await relay.sync(store);
    let from: Plot = [3, 4];
    for (let i = 1; i <= 20; i++) {
      // The least that can pass: the placement came by a sync, and each move is a write of its own.
      store.clock.advance(1);
      const to: Plot = i % 2 ? [3, 5] : [3, 4];
      const e = await move(store, { instanceId: 'shell-cottage', from, to });
      expect(e.ts).toBe(far.ts + i);
      expect(await plotOf(store, 'shell-cottage')).toEqual(to);
      from = to;
    }
    // The server takes them as they are: none is more than 24 h ahead of it by now.
    await relay.sync(store, store.clock.now());
    expect((await store.events()).filter((e) => 'clientTs' in e)).toEqual([]);
    expect(await plotOf(store, 'shell-cottage')).toEqual(from);
    store.clock.advance(MAX_FUTURE_SKEW_MS + HOUR);
    const later = await move(store, { instanceId: 'shell-cottage', from, to: [2, 6] });
    expect(later.ts).toBe(store.clock.now());
  });

  it('one tablet 23 hours ahead, one 25: the move stays after the placement it follows', async () => {
    const [a, b, c, relay] = [
      await tablet('a', 23 * HOUR),
      await tablet('b', 25 * HOUR),
      await tablet('c'),
      server(),
    ];
    await stands(a, 'shell-cottage', [3, 4]);
    for (const s of [a, b]) await relay.sync(s);
    await move(b, { instanceId: 'shell-cottage', from: [3, 4], to: [3, 6] });
    await stands(b, 'road-crew', [3, 4]);
    const before = await b.island();
    for (const s of [b, a, c]) await relay.sync(s);
    const log = await b.events();
    expect(log.map((e) => [e.type, e.ts - NOW])).toEqual([
      ['building.placed', 23 * HOUR],
      ['building.moved', 24 * HOUR],
      ['building.placed', 24 * HOUR],
    ]);
    for (const s of [a, b, c]) {
      const island = await s.island();
      expect(displacedPlacements(island)).toEqual([]);
      expect(unappliedMoves(island)).toEqual([]);
      for (const id of ['shell-cottage', 'road-crew'])
        expect(island.buildings[id]?.plot, id).toEqual(before.buildings[id]?.plot);
      await expectFolded(s);
    }
    expect(before.buildings['shell-cottage']?.plot).toEqual([3, 6]);
  });

  it('an upgrade on a tablet with a right clock follows a placement from one days ahead', async () => {
    const [far, near, relay] = [await tablet('a', 60 * HOUR), await tablet('b'), server()];
    await gather(near);
    for (const s of [near, far]) await relay.sync(s);
    const id = 'shell-cottage';
    expect(await placeBuilding(far, CHILD_K, gameData, await card(far, id), [3, 4])).toMatchObject({
      ok: true,
    });
    await relay.sync(far);
    near.clock.advance(HOUR);
    await relay.sync(near, NOW + HOUR);
    const stock = (await near.inventory()).materials;
    const next = await card(near, id);
    expect(await upgradeBuilding(near, CHILD_G2, gameData, next)).toMatchObject({ level: 2 });
    const written = (await near.events()).filter(
      (e) => e.ts > NOW + HOUR || e.type === 'material.spent',
    );
    // The upgrade after the placement, the arrival it brings after that; the costs by the clock.
    expect(written.slice(-2).map((e) => [e.type, e.ts - NOW - 24 * HOUR])).toEqual([
      ['building.upgraded', 1],
      ['resident.arrived', 2],
    ]);
    expect(written.filter((e) => e.type === 'material.spent').map((e) => e.ts - NOW)).toEqual([
      0,
      HOUR,
    ]);
    for (const s of [near, far]) await relay.sync(s, NOW + HOUR);
    for (const s of [near, far]) {
      expect((await s.island()).buildings[id]).toMatchObject({ plot: [3, 4], level: 2 });
      for (const [m, n] of Object.entries(next.recipe))
        expect((await s.inventory()).materials[m], m).toBe((stock[m] ?? 0) - (n ?? 0));
      await expectFolded(s);
    }
    expect(await far.island()).toEqual(await near.island());
  });

  it('an upgrade’s cost reads the clock after the upgrade, as before #358: a gain in between still pays', async () => {
    // Every event this tablet writes takes 1 ms, so each reading of the clock shows.
    let write = () => {};
    const ids = testIds('b');
    const [ahead, store, relay] = [
      await tablet('a'),
      await tablet('b', 0, () => {
        write();
        return ids();
      }),
      server(),
    ];
    write = () => store.clock.advance(1);
    const id = 'shell-cottage';
    await stands(ahead, id, [3, 4]);
    // Just the recipe of level 2, earned 1 ms after the upgrade starts by this tablet's clock.
    const made = { sessionId: 's1', requestId: 'r1', workshopId: 'practice-pier' as const };
    const materials = { stone: 8, light: 5 };
    store.clock.set(NOW + 1_000);
    ahead.clock.set(NOW + 1_001);
    await ahead.append('material.produced', { ...made, materials }, { childId: CHILD_K });
    for (const s of [ahead, store]) await relay.sync(s, NOW + 1_000);
    const next = await card(store, id);
    expect(next.recipe).toEqual(materials);
    expect(await upgradeBuilding(store, CHILD_G2, gameData, next)).toMatchObject({ level: 2 });
    const times = (await store.events())
      .filter((e) => e.type === 'building.upgraded' || e.type === 'material.spent')
      .map((e) => [e.type, e.ts - NOW]);
    expect(times).toEqual([
      ['building.upgraded', 1_000],
      ['material.spent', 1_002],
    ]);
    for (const s of [store, ahead]) await relay.sync(s, NOW + 2_000);
    for (const s of [store, ahead]) {
      expect((await s.island()).buildings[id]?.level).toBe(2);
      expect((await s.inventory()).materials).toEqual({ stone: 0, light: 0 });
      await expectFolded(s);
    }
  });

  it('as before #358, a known limit and not a wish: an upgrade paid from what a faster clock earned costs nothing', async () => {
    const [ahead, store, relay] = [await tablet('a', HOUR), await tablet('b'), server()];
    const id = 'shell-cottage';
    // Just enough for the cottage (5 stone, 3 light) and its level 2 (8 and 5).
    const made = { sessionId: 's1', requestId: 'r1', workshopId: 'practice-pier' as const };
    const materials = { stone: 13, light: 8 };
    await ahead.append('material.produced', { ...made, materials }, { childId: CHILD_K });
    ahead.clock.advance(1_000);
    expect(
      await placeBuilding(ahead, CHILD_K, gameData, await card(ahead, id), [3, 4]),
    ).toMatchObject({ ok: true });
    for (const s of [ahead, store]) await relay.sync(s);
    const left = { stone: 8, light: 5 };
    expect((await store.inventory()).materials).toEqual(left);
    const next = await card(store, id);
    expect(next.recipe).toEqual(left);
    expect(await upgradeBuilding(store, CHILD_G2, gameData, next)).toMatchObject({ level: 2 });
    for (const s of [store, ahead]) await relay.sync(s);

    // The rule before #358: every event at its tablet's own time, every cost as far as there is stock.
    const { deviceId } = await store.device();
    const before = (await store.events()).map((e) =>
      e.deviceId === deviceId ? { ...e, ts: NOW } : e,
    );
    const stock: Record<string, number> = {};
    for (const e of before.sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1))) {
      if (e.type !== 'material.produced' && e.type !== 'material.spent') continue;
      const sign = e.type === 'material.produced' ? 1 : -1;
      for (const [m, n] of Object.entries((e.payload as { materials: object }).materials))
        stock[m] = Math.max(0, (stock[m] ?? 0) + sign * n);
    }
    expect(stock).toEqual(left);
    expect(foldIsland(before, gameData).buildings[id]?.level).toBe(2);
    for (const s of [store, ahead]) {
      expect((await s.island()).buildings[id]?.level).toBe(2);
      expect((await s.inventory()).materials).toEqual(stock);
      await expectFolded(s);
    }
  });

  it('a clock three days ahead, put right before the first sync: all it wrote keeps its order', async () => {
    // Each id comes before the last one, so only the times can keep the order.
    let n = 0xffff;
    const falling = () => `019b0000-0000-7000-8000-${(n--).toString(16).padStart(12, '0')}`;
    const [store, other, relay] = [
      await tablet('a', 72 * HOUR, falling),
      await tablet('b'),
      server(),
    ];
    const id = 'shell-cottage';
    await gather(other);
    await relay.sync(other);
    await stands(store, id, [3, 4]);
    store.clock.set(NOW);
    await move(store, { instanceId: id, from: [3, 4], to: [3, 5] });
    await store.append('building.upgraded', { instanceId: id, level: 2 }, { childId: CHILD_K });
    await move(store, { instanceId: id, from: [3, 5], to: [2, 6] });
    const before = await store.island();
    expect(before.buildings[id]).toMatchObject({ plot: [2, 6], level: 2 });
    // Two requests, a second apart; what is written between them goes last too.
    await relay.sync(store, NOW, 2);
    await stands(store, 'road-crew', [5, 4]);
    await relay.sync(store, NOW + 1_000);
    await relay.sync(other, NOW + 1_000);
    const log = (await other.events()).filter((e) => e.type !== 'material.produced');
    expect(log.map((e) => [e.type, e.ts - NOW - 24 * HOUR])).toEqual([
      ['building.placed', 0],
      ['building.moved', 0],
      ['building.upgraded', 1_000],
      ['building.moved', 1_000],
      ['building.placed', 1_000],
    ]);
    for (const s of [store, other]) {
      expect((await s.island()).buildings).toMatchObject({
        [id]: { plot: [2, 6], level: 2 },
        'road-crew': { plot: [5, 4] },
      });
      expect(unappliedMoves(await s.island())).toEqual([]);
      await expectFolded(s);
    }
    expect(await store.island()).toEqual(await other.island());
    expect(await store.inventory()).toEqual(await other.inventory());
    // From now on the clock leads by a day at most, and is right again after that.
    for (const s of [store, other]) {
      const e = await move(s, { instanceId: id, from: [2, 6], to: [3, 5] });
      expect(e.ts).toBe(NOW + 24 * HOUR + 1_001);
    }
    store.clock.set(NOW + 25 * HOUR);
    expect((await move(store, { instanceId: id, from: [3, 5], to: [3, 4] })).ts).toBe(
      NOW + 25 * HOUR,
    );
  });
});

describe('what a move changes on the island', () => {
  it('the Lantern Grove one plot up makes room for the Lighthouse again (#357)', async () => {
    const store = await testEnv().open();
    open.push(store);
    await gather(store);
    await stands(store, 'shell-cottage', [3, 4]);
    await store.append(
      'resident.arrived',
      { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
      { childId: CHILD_K },
    );
    while ((await store.island()).roadLength < 100)
      expect((await layNextStone(store, CHILD_K, gameData)).ok).toBe(true);
    for (const [id, plot] of [
      ['ten-boat-dock', [4, 5]],
      ['storehouse', [2, 1]],
      ['lantern-grove', [4, 1]],
      ['builders-yard', [6, 1]],
      ['brick-factory', [8, 1]],
      ['puzzle-tower', [2, 3]],
    ] as [BuildingId, Plot][])
      await stands(store, id, plot);
    const blocked = await store.island();
    expect(surveySites(gameData, blocked).outcome).toBe('impossible');
    const { 'lantern-grove': grove, ...others } = blocked.buildings;
    expect(
      surveySites(gameData, { ...blocked, buildings: others }).offers('lantern-grove'),
    ).toContainEqual([4, 0]);
    const { materials } = await store.inventory();
    await move(store, { instanceId: 'lantern-grove', from: [4, 1], to: [4, 0] });
    const island = await store.island();
    expect(island.buildings['lantern-grove']).toEqual({ ...grove, plot: [4, 0] });
    const survey = surveySites(gameData, island);
    expect(survey.outcome).toBe('feasible');
    expect(survey.offers('lighthouse').length).toBeGreaterThan(0);
    // Nothing else changed: the stock, who lives here, the road, the land.
    expect((await store.inventory()).materials).toEqual(materials);
    expect({ ...island, buildings: 0, _moved: 0, _unapplied: 0 }).toEqual({
      ...blocked,
      buildings: 0,
      _moved: 0,
      _unapplied: 0,
    });
    expect(displacedPlacements(island)).toEqual([]);
    await expectFolded(store);
  });

  it('a decoration under a moved building is in the tray, and stands again when the move is undone', async () => {
    const store = await tablet('a');
    await stands(store, 'shell-cottage', [3, 4]);
    await store.append(
      'resident.arrived',
      { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
      { childId: CHILD_K },
    );
    const items = async () => decorItems(gameData, await store.island(), await store.collection());
    const piece = async () => {
      const [first] = await items();
      if (!first) throw new Error('no decor');
      return first;
    };
    const item = await piece();
    const [pos] = decorAnchors(gameData, await store.island(), await items(), item);
    if (!pos) throw new Error('no plot for it');
    expect(await placeDecor(store, gameData, CHILD_K, item.instanceId, pos)).toBe('ok');
    expect((await piece()).pos).toEqual(pos);
    const count = await store.db.events.count();
    await move(store, { instanceId: 'shell-cottage', from: [3, 4], to: pos });
    expect((await piece()).pos).toBeNull();
    await move(store, { instanceId: 'shell-cottage', from: pos, to: [3, 4] });
    expect((await piece()).pos).toEqual(pos);
    // Two moves, and no event about the piece.
    expect(await store.db.events.count()).toBe(count + 2);
  });
});

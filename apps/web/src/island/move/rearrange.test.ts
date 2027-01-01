// @vitest-environment node
// Rearranging a blocked island (05 §6, 02 §5.6 "Rearranging the island"; #359), over the real store
// and the compiled game data: the dense island is repaired and the Lighthouse built, what stops a
// plan that is no good any more, and every way another tablet's events can cross it. How a plan is
// found is in packages/engine/test/island-rearrange.test.ts; the same through the real server is in
// apps/web/sync-test/rearrange.test.ts.

import { rearrange, surveySites } from '@number-island/engine';
import { displacedPlacements, unappliedMoves } from '@number-island/engine/shell';
import type { AnyEventEnvelope, BuildingId, BuildingMove, Plot } from '@number-island/shared';
import Dexie from 'dexie';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DataStore } from '@/data/store';
import { CHILD_G2, CHILD_K, FAMILY, fixtureContent, testIds } from '@/data/store.test-support';
import { DENSE, puzzleWorld, SEVEN } from '../../../../../packages/engine/test/support/island-play';
import { layNextStone, placeBuilding, upgradeBuilding } from '../building/actions';
import {
  cardOf,
  closeTablets,
  expectFolded,
  NOW,
  server,
  type Tablet,
  tablet,
} from '../building/tablets.test-support';
import { changeDecor } from '../decorate/actions';
import { decorAnchors, decorItems } from '../decorate/rules';
import { moveBuilding, rearrangeBuildings } from './actions';

const { gameData } = fixtureContent();
afterEach(() => {
  vi.restoreAllMocks();
  closeTablets();
});

type Layout = readonly (readonly [BuildingId, Plot])[];
const DOCK: BuildingMove = { instanceId: 'ten-boat-dock', from: [5, 0], to: [6, 0] };
const YARD: BuildingMove = { instanceId: 'builders-yard', from: [4, 1], to: [4, 0] };

const gather = (store: DataStore) =>
  store.append(
    'material.produced',
    {
      sessionId: 's1',
      requestId: 'r1',
      workshopId: 'practice-pier',
      materials: { stone: 500, light: 300, plank: 60, gem: 20 },
    },
    { childId: CHILD_K },
  );
const stands = (store: DataStore, id: BuildingId, plot: Plot, childId = CHILD_K) =>
  store.append(
    'building.placed',
    { instanceId: id, buildingId: id, plot: [plot[0], plot[1]] },
    { childId },
  );
const move = (store: DataStore, ...moves: BuildingMove[]) =>
  store.append('building.moved', { moves }, { childId: null });
const arrives = (store: DataStore, ...events: AnyEventEnvelope[]) =>
  store.ingest(events, { source: 'server' });
const plotOf = async (store: DataStore, id: string) => (await store.island()).buildings[id]?.plot;
const count = (store: DataStore) => store.db.events.count();
const surveyOf = async (store: DataStore) => surveySites(gameData, await store.island());

/** What `rearrange` ends with on the island as the store has it. */
async function search(store: DataStore) {
  const steps = rearrange(gameData, await store.island());
  for (;;) {
    const { value, done } = steps.next();
    if (done) return value;
  }
}
async function planOn(store: DataStore): Promise<readonly BuildingMove[]> {
  const found = await search(store);
  if (found.kind !== 'plan') throw new Error(`no plan: ${found.kind}`);
  return found.moves;
}

/** The layout on one tablet, as its log would have it, all built by `CHILD_K`. */
async function lay(store: DataStore, layout: Layout, roadLength = 100) {
  const [home, ...rest] = layout;
  if (!home) throw new Error('no layout');
  await gather(store);
  await stands(store, ...home);
  await store.append(
    'resident.arrived',
    { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
    { childId: CHILD_K },
  );
  await store.append('road.extended', { to: roadLength }, { childId: CHILD_K });
  for (const [id, plot] of rest) await stands(store, id, plot);
}

/** Two tablets that both have the dense island, a second later. */
async function dense(): Promise<{ a: Tablet; b: Tablet; relay: ReturnType<typeof server> }> {
  const [a, b, relay] = [await tablet('a'), await tablet('b'), server()];
  await lay(a, DENSE);
  for (const s of [a, b]) {
    await relay.sync(s);
    s.clock.advance(1_000);
  }
  return { a, b, relay };
}

/** Everything the family has but for where buildings stand and the folds' notes on moves. */
async function owned(store: DataStore) {
  const [island, stock] = [await store.island(), await store.inventory()];
  const { _moved, _unapplied, ...rest } = island as typeof island & Record<string, unknown>;
  const buildings = Object.entries(island.buildings).map(([id, b]) => [id, { ...b, plot: null }]);
  return {
    ...rest,
    buildings: Object.fromEntries(buildings),
    materials: stock.materials,
    producedByChild: stock.producedByChild,
    collection: await store.collection(),
    goals: await store.goals(),
  };
}

/** Syncs until nothing is left to send; then all tablets show one island and one Storehouse. */
async function settle(relay: ReturnType<typeof server>, ...stores: DataStore[]) {
  for (const s of [...stores, ...stores]) await relay.sync(s);
  const [first] = stores;
  if (!first) return;
  for (const s of stores) {
    expect(await s.island()).toEqual(await first.island());
    expect(await s.inventory()).toEqual(await first.inventory());
    await expectFolded(s);
  }
}

/** The plan is refused for this reason and nothing at all is written. */
async function expectRefused(store: DataStore, moves: readonly BuildingMove[], reason: string) {
  const [events, island, stock] = [
    await count(store),
    await store.island(),
    await store.inventory(),
  ];
  expect(await rearrangeBuildings(store, gameData, moves)).toEqual({ ok: false, reason });
  expect(await count(store)).toBe(events);
  expect(await store.island()).toEqual(island);
  expect(await store.inventory()).toEqual(stock);
}
async function expectWritten(store: DataStore, moves: readonly BuildingMove[]) {
  expect(await rearrangeBuildings(store, gameData, moves)).toMatchObject({ ok: true });
  for (const { instanceId, to } of moves) expect(await plotOf(store, instanceId)).toEqual(to);
}

describe('the dense island, played with the app’s own actions', () => {
  it('two tablets get there apart; the plan repairs it, and the Lighthouse is built once at its price', async () => {
    const disk = new IDBFactory();
    const [a, b, relay] = [await tablet('a', 0, testIds('a'), disk), await tablet('b'), server()];
    const place = async (store: Tablet, id: BuildingId) => {
      const plot = DENSE.find(([x]) => x === id)?.[1] as Plot;
      store.clock.advance(1_000);
      const built = await placeBuilding(store, CHILD_K, gameData, await cardOf(store, id), plot);
      expect(built, id).toMatchObject({ ok: true });
    };
    await gather(a);
    await place(a, 'shell-cottage');
    while ((await a.island()).roadLength < 100)
      expect((await layNextStone(a, CHILD_K, gameData)).ok).toBe(true);
    await place(a, 'ten-boat-dock');
    for (const s of [a, b]) await relay.sync(s);
    // Apart, each builds only where Build offers it: `b` the Lantern Grove, `a` all the others.
    await place(b, 'lantern-grove');
    for (const [id] of DENSE.slice(2)) if (id !== 'lantern-grove') await place(a, id);
    for (const s of [a, b]) expect((await surveyOf(s)).outcome).toBe('feasible');
    await settle(relay, a, b);
    expect((await surveyOf(a)).outcome).toBe('impossible');

    // A level, and a decoration where the Builder's Yard will go.
    const dock = await cardOf(a, 'ten-boat-dock');
    expect(await upgradeBuilding(a, CHILD_G2, gameData, dock)).toMatchObject({ level: 2 });
    const items = async () => decorItems(gameData, await a.island(), await a.collection());
    const [item] = await items();
    if (!item) throw new Error('no decoration');
    expect(decorAnchors(gameData, await a.island(), await items(), item)).toContainEqual([4, 0]);
    const put = { act: 'put', instanceId: item.instanceId, plot: [4, 0] as Plot } as const;
    expect((await changeDecor(a, gameData, CHILD_K, put)).ok).toBe(true);
    await settle(relay, a, b);

    // Why each card cannot be built. Only a lack of space is something a plan can change.
    const lighthouse = await cardOf(a, 'lighthouse');
    expect(lighthouse).toMatchObject({ state: 'no-room', noRoom: 'blocked' });
    expect(await cardOf(a, 'lighthouse', false)).toMatchObject({ state: 'locked', noRoom: null });
    expect(await cardOf(a, 'reef-house')).toMatchObject({ state: 'locked', noRoom: null });
    expect(await cardOf(a, 'east-bridge')).toMatchObject({ state: 'locked', noRoom: null });

    const moves = await planOn(a);
    expect(moves).toEqual([DOCK, YARD]);
    expect(await planOn(b)).toEqual(moves);
    const [before, events] = [await owned(a), await count(a)];
    await expectWritten(a, moves);
    expect(await count(a)).toBe(events + 1);
    expect(await owned(a)).toEqual(before);
    expect((await items()).find((i) => i.instanceId === item.instanceId)?.pos).toBeNull();
    expect(await search(a)).toEqual({ kind: 'not-blocked' });

    // The Lighthouse, for its normal price, on either tablet and only once.
    const card = await cardOf(a, 'lighthouse');
    expect(card).toMatchObject({ state: 'ready', recipe: lighthouse.recipe, paid: false });
    const [plot] = (await surveyOf(a)).offers('lighthouse');
    a.clock.advance(1_000);
    expect(await placeBuilding(a, CHILD_K, gameData, card, plot as Plot)).toMatchObject({
      ok: true,
    });
    await settle(relay, a, b);
    expect(await placeBuilding(b, CHILD_G2, gameData, card, plot as Plot)).toEqual({
      ok: false,
      reason: 'stale',
    });
    const { materials } = await b.inventory();
    for (const [m, n] of Object.entries(before.materials))
      expect(materials[m] ?? 0, m).toBe((n ?? 0) - (lighthouse.recipe[m] ?? 0));
    const bought = (await b.events()).filter((e) => e.type === 'material.spent');
    expect(bought.filter((e) => JSON.stringify(e.payload).includes('lighthouse'))).toHaveLength(1);
    // What waited for it opens.
    for (const id of ['reef-house', 'east-bridge'])
      expect((await cardOf(b, id)).state, id).not.toBe('locked');

    // Opened again, with every projection folded from the log: the same island.
    const island = await a.island();
    await a.db.projections.clear();
    a.close();
    const again = await tablet('a', 0, testIds('z'), disk);
    expect(await again.island()).toEqual(island);
    await expectFolded(again);
  });

  it('short of materials is not a lack of space', async () => {
    const store = await tablet('a');
    await stands(store, 'shell-cottage', [3, 4]);
    expect((await surveyOf(store)).outcome).toBe('feasible');
    expect(await cardOf(store, 'ten-boat-dock')).toMatchObject({ state: 'short', noRoom: null });
    expect(await search(store)).toEqual({ kind: 'not-blocked' });
  });

  it('the seven buildings (#357): one move is enough', async () => {
    const store = await tablet('a');
    await lay(store, SEVEN);
    expect(await search(store)).toEqual({ kind: 'one-move' });
  });
});

describe('what happened between the plan and the write', () => {
  it('pressed twice: one event', async () => {
    const { a } = await dense();
    const events = await count(a);
    const both = await Promise.all([
      rearrangeBuildings(a, gameData, [DOCK, YARD]),
      rearrangeBuildings(a, gameData, [DOCK, YARD]),
    ]);
    expect(both).toMatchObject([{ ok: true }, { ok: false, reason: 'stale' }]);
    expect(await count(a)).toBe(events + 1);
    await expectRefused(a, [DOCK, YARD], 'stale');
  });

  it('what does not touch the plan does not stop it', async () => {
    const { a, b, relay } = await dense();
    const moves = await planOn(a);
    const dock = await cardOf(b, 'ten-boat-dock');
    await upgradeBuilding(b, CHILD_G2, gameData, dock);
    await layNextStone(b, CHILD_G2, gameData);
    await stands(b, 'driftwood-hut', [5, 5]);
    await relay.sync(b);
    await relay.sync(a);
    await expectWritten(a, moves);
    await settle(relay, a, b);
    expect(await a.island()).toMatchObject({
      roadLength: 110,
      buildings: { 'ten-boat-dock': { level: 2, plot: [6, 0] }, 'driftwood-hut': { plot: [5, 5] } },
    });
  });

  for (const [name, reason, then] of [
    [
      'a building of the plan was moved',
      'stale',
      (b: Tablet) => move(b, { ...DOCK, to: [6, 7] }, { ...YARD, to: [4, 0] }),
    ],
    ['another tablet made the same plan', 'stale', (b: Tablet) => move(b, DOCK, YARD)],
    ['a building stands on one of its places', 'taken', (b: Tablet) => stands(b, 'market', [8, 0])],
    [
      'it was repaired in another way',
      'mended',
      (b: Tablet) =>
        move(
          b,
          { instanceId: 'practice-pier', from: [2, 5], to: [3, 7] },
          { instanceId: 'clock-tower', from: [1, 3], to: [1, 1] },
          { instanceId: 'lantern-grove', from: [2, 2], to: [1, 4] },
        ),
    ],
    [
      'buildings came that leave too little room even so',
      'held',
      async (b: Tablet) => {
        await stands(b, 'driftwood-hut', [5, 3]);
        await stands(b, 'treasure-beach', [5, 7]);
        await stands(b, 'market', [8, 7]);
      },
    ],
  ] as const)
    it(`${name}: ${reason}, and a new plan is made of the island as it is`, async () => {
      const { a, b, relay } = await dense();
      const moves = await planOn(a);
      await then(b);
      await relay.sync(b);
      await relay.sync(a);
      await expectRefused(a, moves, reason);
      const next = await search(a);
      expect(['plan', 'one-move', 'not-blocked', 'not-found']).toContain(next.kind);
      if (next.kind === 'plan') await expectWritten(a, next.moves);
      await settle(relay, a, b);
      expect(displacedPlacements(await a.island())).toEqual([]);
    });

  it('what the survey cannot settle after the moves is not a repair: held', async () => {
    const puzzle = puzzleWorld(gameData, 'shell-cottage');
    const store = await tablet('a');
    await stands(store, 'shell-cottage', [5, 3]);
    const cottage: BuildingMove = { instanceId: 'shell-cottage', from: [5, 3], to: [0, 0] };
    expect(await rearrangeBuildings(store, puzzle, [cottage])).toEqual({
      ok: false,
      reason: 'held',
    });
    expect(await count(store)).toBe(1);
    // Were it written, nobody could tell. Nor is it known then that nothing needs repair.
    await move(store, cottage);
    expect(surveySites(puzzle, await store.island()).outcome).toBe('unknown');
    const back: BuildingMove = { instanceId: 'shell-cottage', from: [0, 0], to: [5, 3] };
    expect(await rearrangeBuildings(store, puzzle, [back])).toEqual({ ok: false, reason: 'held' });
    expect(await count(store)).toBe(2);
  });

  it('a plan or a move changed after the call: what was asked for is what is checked and written', async () => {
    const { a } = await dense();
    const events = await count(a);
    const dock = { ...DOCK, to: [12, 0] as [number, number] };
    const refused = rearrangeBuildings(a, gameData, [dock, YARD]);
    dock.to[0] = 6;
    expect(await refused).toEqual({ ok: false, reason: 'taken' });
    const to: [number, number] = [12, 0];
    const single = moveBuilding(a, gameData, 'ten-boat-dock', [5, 0], to);
    to[0] = 6;
    expect(await single).toEqual({ ok: false, reason: 'taken' });
    expect(await count(a)).toBe(events);

    const written = rearrangeBuildings(a, gameData, [dock, YARD]);
    dock.to[0] = 12;
    expect(await written).toMatchObject({ ok: true });
    expect(await plotOf(a, 'ten-boat-dock')).toEqual([6, 0]);
  });

  it('the child who built one of them was removed: stale', async () => {
    const a = await tablet('a');
    await lay(
      a,
      DENSE.filter(([id]) => id !== 'builders-yard'),
    );
    await stands(a, 'builders-yard', [4, 1], CHILD_G2);
    const moves = await planOn(a);
    expect(moves).toEqual([DOCK, YARD]);
    a.clock.advance(1_000);
    await arrives(a, tombstone(CHILD_G2, a.clock.now()));
    await expectRefused(a, moves, 'stale');
  });

  it('a sibling’s building that arrives while it is written: before it or after it, never between', async () => {
    for (const first of ['sync', 'write'] as const) {
      const { a, b, relay } = await dense();
      const placed = await stands(b, 'market', [8, 0]);
      const write = () => rearrangeBuildings(a, gameData, [DOCK, YARD]);
      if (first === 'sync') {
        const arrival = arrives(a, placed);
        expect(await write()).toEqual({ ok: false, reason: 'taken' });
        await arrival;
      } else {
        // It arrives while the event is being written.
        let arrival: Promise<unknown> | undefined;
        const add = a.db.events.add.bind(a.db.events);
        vi.spyOn(a.db.events, 'add').mockImplementationOnce((row) => {
          arrival = Dexie.ignoreTransaction(() => arrives(a, placed));
          return add(row);
        });
        const result = write();
        expect(await result).toMatchObject({ ok: true });
        expect(arrival).toBeDefined();
        await arrival;
      }
      await settle(relay, a, b);
    }
  });
});

const tombstone = (childId: string, ts: number): AnyEventEnvelope => ({
  id: '019c0000-0000-7000-8000-000000000001',
  familyId: FAMILY,
  childId: null,
  deviceId: FAMILY,
  v: 1,
  ts,
  type: 'child.deleted',
  payload: { childId },
  contentVersion: 'server',
});

describe('an interrupted write', () => {
  it('leaves nothing, whichever table fails; the next press writes it all', async () => {
    const disk = new IDBFactory();
    const a = await tablet('a', 0, testIds('a'), disk);
    await lay(a, DENSE);
    const [island, events] = [await a.island(), await count(a)];
    // The write reaches the table and is lost there.
    const off = () => Promise.reject(new Error('switched off')) as never;
    const { events: log, projections } = a.db;
    const [add, put] = [log.add.bind(log), projections.bulkPut.bind(projections)];
    for (const fail of [
      () => vi.spyOn(log, 'add').mockImplementation((row) => add(row).then(off) as never),
      () =>
        vi
          .spyOn(projections, 'bulkPut')
          .mockImplementation(((rows: never) => put(rows).then(off)) as never),
    ]) {
      const spy = fail();
      await expect(rearrangeBuildings(a, gameData, [DOCK, YARD])).rejects.toThrow('switched off');
      expect(spy).toHaveBeenCalled();
      spy.mockRestore();
      expect(await count(a)).toBe(events);
      expect(await a.island()).toEqual(island);
    }
    a.close();
    const again = await tablet('a', 2_000, testIds('z'), disk);
    expect(await again.island()).toEqual(island);
    await expectWritten(again, [DOCK, YARD]);
    again.close();
    const last = await tablet('a', 4_000, testIds('y'), disk);
    expect(await plotOf(last, 'builders-yard')).toEqual([4, 0]);
    await expectFolded(last);
  });
});

describe('two tablets apart', () => {
  /** `a` makes the plan and `b` does something else, one of them first; then both sync. */
  async function cross(planFirst: boolean, other: (b: Tablet) => Promise<unknown>) {
    const { a, b, relay } = await dense();
    const before = await owned(a);
    (planFirst ? b : a).clock.advance(1_000);
    await expectWritten(a, [DOCK, YARD]);
    await other(b);
    await settle(relay, a, b);
    const island = await a.island();
    /** Where the three stand, and what stands nowhere. */
    const at = [
      ...['ten-boat-dock', 'builders-yard'].map((id) => String(island.buildings[id]?.plot)),
      displacedPlacements(island).map((d) => d.buildingId),
    ];
    return { a, b, relay, island, before, at };
  }
  /** When the island is blocked again, the next plan is found and holds. */
  async function repairAgain({ a, b, relay }: Awaited<ReturnType<typeof cross>>) {
    expect((await surveyOf(a)).outcome).toBe('impossible');
    a.clock.advance(5_000);
    await expectWritten(a, await planOn(a));
    await settle(relay, a, b);
    expect((await surveyOf(b)).outcome).toBe('feasible');
  }

  it('both make the same plan: one layout, nothing lost, nothing charged, nothing to explain', async () => {
    for (const first of [true, false]) {
      const { a, island, before, at } = await cross(first, (b) =>
        rearrangeBuildings(b, gameData, [DOCK, YARD]),
      );
      expect(at).toEqual(['6,0', '4,0', []]);
      expect(await owned(a)).toEqual(before);
      expect(unappliedMoves(island)).toEqual([]);
      expect((await surveyOf(a)).outcome).toBe('feasible');
    }
  });

  it('they make different plans that mix: the island can be blocked again, and the next search says what helps', async () => {
    const others: BuildingMove[] = [
      { instanceId: 'rhythm-orchard', from: [7, 1], to: [6, 1] },
      { instanceId: 'bakery', from: [7, 3], to: [4, 3] },
      { instanceId: 'puzzle-tower', from: [9, 1], to: [9, 2] },
    ];
    for (const first of [true, false]) {
      const crossed = await cross(first, async (b) => {
        expect(await rearrangeBuildings(b, gameData, others)).toMatchObject({ ok: true });
      });
      for (const { instanceId, to } of [DOCK, YARD, ...others])
        expect(crossed.island.buildings[instanceId]?.plot).toEqual(to);
      expect(displacedPlacements(crossed.island)).toEqual([]);
      expect(await owned(crossed.a)).toEqual(crossed.before);
      expect((await surveyOf(crossed.b)).outcome).toBe('impossible');
      expect(await search(crossed.b)).toEqual({ kind: 'one-move' });
    }
  });

  it('they make different plans that do not mix: the later one, or the first when that has no room', async () => {
    // Another repair of the same island, as an older version of the app might choose it.
    const others: BuildingMove[] = [
      { instanceId: 'builders-yard', from: [4, 1], to: [4, 2] },
      { instanceId: 'ten-boat-dock', from: [5, 0], to: [6, 7] },
    ];
    for (const first of [true, false]) {
      const { a, before, at } = await cross(first, async (b) => {
        expect(await rearrangeBuildings(b, gameData, others)).toMatchObject({ ok: true });
      });
      // The later one wins, whole.
      expect(at).toEqual(first ? ['6,7', '4,2', []] : ['6,0', '4,0', []]);
      expect(await owned(a)).toEqual(before);
    }
    // Two that get in each other's way: the later one does not apply at all.
    const crossed = await cross(true, (b) =>
      move(
        b,
        { instanceId: 'weigh-station', from: [0, 0], to: [4, 0] },
        { instanceId: 'clock-tower', from: [1, 3], to: [1, 1] },
      ),
    );
    expect(crossed.at).toEqual(['6,0', '4,0', []]);
    expect(crossed.island.buildings).toMatchObject({
      'weigh-station': { plot: [0, 0] },
      'clock-tower': { plot: [1, 3] },
    });
    expect(await owned(crossed.a)).toEqual(crossed.before);
    expect(unappliedMoves(crossed.island).map((m) => [m.instanceId, m.why])).toEqual([
      ['clock-tower', 'taken'],
      ['weigh-station', 'taken'],
    ]);
  });

  it('a building placed before it on one of its places: no part of the plan holds, and a new one is found', async () => {
    const crossed = await cross(false, (b) => stands(b, 'market', [8, 0]));
    expect(crossed.at).toEqual(['5,0', '4,1', []]);
    expect(crossed.island.buildings.market?.plot).toEqual([8, 0]);
    expect(unappliedMoves(crossed.island).map((m) => [m.instanceId, m.why])).toEqual([
      ['builders-yard', 'taken'],
      ['ten-boat-dock', 'taken'],
    ]);
    await repairAgain(crossed);
  });

  it('a building placed after it goes up where one can go back; where none can, it waits, paid for', async () => {
    const back = await cross(true, (b) => stands(b, 'driftwood-hut', [4, 0]));
    expect(back.at).toEqual(['6,0', '4,1', []]);
    expect(back.island.buildings['driftwood-hut']?.plot).toEqual([4, 0]);
    await repairAgain(back);

    const none = await cross(true, (b) => stands(b, 'driftwood-hut', [8, 0]));
    expect(none.at).toEqual(['6,0', '4,0', ['driftwood-hut']]);
    expect(await cardOf(none.a, 'driftwood-hut')).toMatchObject({ paid: true, recipe: {} });
  });

  it('one of its buildings moved or upgraded on the other tablet, or one of its places decorated', async () => {
    const earlier = await cross(false, (b) => move(b, { ...DOCK, to: [5, 7] }));
    expect(earlier.at).toEqual(['6,0', '4,0', []]);
    const later = await cross(true, (b) => move(b, { ...DOCK, to: [5, 7] }));
    expect(later.at).toEqual(['5,7', '4,0', []]);
    const grown = await cross(true, async (b) =>
      upgradeBuilding(b, CHILD_G2, gameData, await cardOf(b, 'ten-boat-dock')),
    );
    expect(grown.at).toEqual(['6,0', '4,0', []]);
    expect(grown.island.buildings['ten-boat-dock']?.level).toBe(2);
    let id = '';
    const decorated = await cross(true, async (b) => {
      const [item] = decorItems(gameData, await b.island(), await b.collection());
      id = item?.instanceId ?? '';
      const put = { act: 'put', instanceId: id, plot: [4, 0] as Plot } as const;
      expect((await changeDecor(b, gameData, CHILD_G2, put)).ok).toBe(true);
    });
    expect(decorated.at).toEqual(['6,0', '4,0', []]);
    const items = decorItems(gameData, decorated.island, await decorated.a.collection());
    expect(items.find((i) => i.instanceId === id)).toMatchObject({ pos: null });
  });

  it('delivered twice, and to a tablet that gets it before the buildings: the same island', async () => {
    const { a, b, relay } = await dense();
    await expectWritten(a, [DOCK, YARD]);
    const log = await a.events();
    const moved = log.filter((e) => e.type === 'building.moved');
    await arrives(b, ...moved, ...moved);
    await arrives(b, ...moved);
    const c = await tablet('c');
    await arrives(c, ...moved);
    expect((await c.island()).buildings).toEqual({});
    await arrives(c, ...[...log].reverse());
    await arrives(c, ...log);
    await settle(relay, a, b, c);
    expect((await c.events()).filter((e) => e.type === 'building.moved')).toHaveLength(1);
    expect(moved[0]?.ts).toBe(NOW + 1_000);
  });
});

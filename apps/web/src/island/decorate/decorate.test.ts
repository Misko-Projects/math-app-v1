// @vitest-environment node
// Decorate mode over the real store and the compiled game data (#22 part 4): what a family may
// place, the decor cap on one device and across two, where a piece fits, and the time cap.

import { foldCollection, foldIsland } from '@number-island/engine/shell';
import type {
  AnyEventEnvelope,
  ChildId,
  EventPayloads,
  EventType,
  Plot,
} from '@number-island/shared';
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
import { createNonMathTime } from '../hub';
import { changeDecor } from './actions';
import { decorAnchors, decorInstanceId, decorItems, NON_MATH_SHARE, nonMathLeft } from './rules';
import type { DecorAct, DecorChange } from './state';

const { gameData } = fixtureContent();
const OTHER_DEVICE = '019a0000-0000-7000-8000-00000000d002';

const open: DataStore[] = [];
afterEach(() => {
  for (const s of open.splice(0)) s.close();
});

async function family() {
  const env = testEnv();
  const store = await env.open();
  open.push(store);
  await store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await store.putProfile(profile(CHILD_G2, '2', 'Ben'));
  // The first shore is open: a home, and its resident.
  await store.append(
    'building.placed',
    { instanceId: 'shell-cottage', buildingId: 'shell-cottage', plot: [3, 4] },
    { childId: CHILD_K },
  );
  await store.append(
    'resident.arrived',
    { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
    { childId: CHILD_K },
  );
  return { env, store };
}

let n = 0;
function fromOtherDevice<T extends EventType>(
  type: T,
  payload: EventPayloads[T],
  ts: number,
  childId: string,
): AnyEventEnvelope {
  n += 1;
  return {
    id: `019c0000-0000-7000-8000-${n.toString(16).padStart(12, '0')}`,
    familyId: FAMILY,
    childId,
    deviceId: OTHER_DEVICE,
    ts,
    type,
    v: 1,
    payload,
    contentVersion: 'server',
  } as AnyEventEnvelope;
}

const itemsOf = async (store: DataStore) =>
  decorItems(gameData, await store.island(), await store.collection());
const standing = async (store: DataStore) =>
  (await itemsOf(store)).filter((i) => i.pos !== null).map((i) => i.instanceId);

/** Makes a change: 'ok', or why it was refused. */
const change = async (store: DataStore, childId: string, act: DecorAct) => {
  const r = await changeDecor(store, gameData, childId as ChildId, act);
  return r.ok ? 'ok' : r.why;
};
const place = (store: DataStore, childId: string, instanceId: string, plot: Plot) =>
  change(store, childId, { act: 'put', instanceId, plot });
const away = (store: DataStore, childId: string, instanceId: string) =>
  change(store, childId, { act: 'away', instanceId });

const BENCH = decorInstanceId('shell-bench', 1);
const POT = decorInstanceId('flower-pot', 1);

describe('the decor a family owns (05 §6)', () => {
  it('starts with one of each starter piece, all in the tray', async () => {
    const { store } = await family();
    const items = await itemsOf(store);
    const starters = gameData.decor.filter((d) => d.source === 'starter');
    expect(starters.length).toBeGreaterThan(0);
    expect(items.map((i) => i.instanceId)).toEqual(starters.map((d) => decorInstanceId(d.id, 1)));
    expect(items.every((i) => i.pos === null)).toBe(true);
  });

  it('a request that earned a decor adds a piece of it (collection.unlocked)', async () => {
    const { store } = await family();
    const [puzzle] = gameData.decor.filter((d) => d.source === 'puzzle');
    if (!puzzle) throw new Error('no puzzle decor in the game data');
    expect((await itemsOf(store)).some((i) => i.def.id === puzzle.id)).toBe(false);
    for (let i = 0; i < 2; i += 1)
      await store.append(
        'collection.unlocked',
        { kind: 'decor', id: puzzle.id },
        { childId: CHILD_K },
      );
    expect(
      (await itemsOf(store)).filter((i) => i.def.id === puzzle.id).map((i) => i.instanceId),
    ).toEqual([decorInstanceId(puzzle.id, 1), decorInstanceId(puzzle.id, 2)]);
  });
});

describe('placing, moving and putting away', () => {
  it('a piece goes on a free plot, moves to another, and comes back to the tray', async () => {
    const { store } = await family();
    const items = await itemsOf(store);
    const bench = items.find((i) => i.instanceId === BENCH);
    if (!bench) throw new Error('no bench');
    const [a, b] = decorAnchors(gameData, await store.island(), items, bench);
    if (!a || !b) throw new Error('no free plots');

    expect(await place(store, CHILD_K, BENCH, a)).toBe('ok');
    expect((await itemsOf(store)).find((i) => i.instanceId === BENCH)?.pos).toEqual(a);
    expect(await place(store, CHILD_G2, BENCH, b)).toBe('ok');
    expect((await itemsOf(store)).find((i) => i.instanceId === BENCH)?.pos).toEqual(b);
    expect(await away(store, CHILD_K, BENCH)).toBe('ok');
    expect(await standing(store)).toEqual([]);
    expect(await away(store, CHILD_K, BENCH)).toBe('gone');
    // Placed again after it was put away.
    expect(await place(store, CHILD_K, BENCH, a)).toBe('ok');
    expect(await standing(store)).toEqual([BENCH]);

    const types = (await store.events()).map((e) => e.type).filter((t) => t.startsWith('decor.'));
    expect(types).toEqual(['decor.placed', 'decor.moved', 'decor.removed', 'decor.placed']);
  });

  it('never on the road, on a building, on water or on another piece', async () => {
    const { store } = await family();
    const island = await store.island();
    const items = await itemsOf(store);
    const bench = items.find((i) => i.instanceId === BENCH);
    if (!bench) throw new Error('no bench');
    const free = decorAnchors(gameData, island, items, bench).map((p) => p.join());
    const road = gameData.island.road.map((s) => s.plot.join());
    const land = gameData.island.rings
      .slice(0, island.ringsUnlocked)
      .flatMap((r) => r.plots)
      .map((p) => p.join());
    expect(free.length).toBeGreaterThan(0);
    for (const p of free) {
      expect(road).not.toContain(p);
      expect(land).toContain(p);
      expect(p).not.toBe('3,4');
    }
    // A plot off the land, the home's plot and a road plot are all refused; nothing is written.
    const before = (await store.events()).length;
    const roadPlot = gameData.island.road[0]?.plot as [number, number];
    for (const plot of [[11, 7], [3, 4], roadPlot] as [number, number][])
      expect(await place(store, CHILD_K, BENCH, plot)).toBe('taken');
    expect((await store.events()).length).toBe(before);

    const [a] = decorAnchors(gameData, island, items, bench);
    if (!a) throw new Error('no free plot');
    await place(store, CHILD_K, BENCH, a);
    expect(await place(store, CHILD_K, POT, a)).toBe('taken');
    const pot = (await itemsOf(store)).find((i) => i.instanceId === POT);
    if (!pot) throw new Error('no pot');
    expect(
      decorAnchors(gameData, await store.island(), await itemsOf(store), pot).map((p) => p.join()),
    ).not.toContain(a.join());
  });
});

describe('taking the last change back (#285)', () => {
  /** A family with a bench, two free plots for it, and its changes. */
  async function withBench() {
    const { env, store } = await family();
    const items = await itemsOf(store);
    const bench = items.find((i) => i.instanceId === BENCH);
    if (!bench) throw new Error('no bench');
    const [a, b, c] = decorAnchors(gameData, await store.island(), items, bench);
    if (!a || !b || !c) throw new Error('no free plots');
    const make = async (act: DecorAct): Promise<DecorChange> => {
      const r = await changeDecor(store, gameData, CHILD_K, act);
      if (!r.ok) throw new Error(r.why);
      // Every piece the family owns is on the island or in the tray, once.
      const now = await itemsOf(store);
      expect(now.map((i) => i.instanceId)).toEqual(items.map((i) => i.instanceId));
      return r.change;
    };
    const put = (plot: Plot, instanceId = BENCH) => make({ act: 'put', instanceId, plot });
    /** Pressed `later` ms after the change: nobody presses in the same millisecond. */
    const undo = (made: DecorChange, later = 1) => {
      env.clock.advance(later);
      return change(store, CHILD_K, { act: 'undo', change: made });
    };
    const at = async () => (await itemsOf(store)).find((i) => i.instanceId === BENCH)?.pos;
    const log = async () =>
      (await store.events()).filter((e) => e.type.startsWith('decor.')).map((e) => e.type);
    const elsewhere = <T extends EventType>(type: T, payload: EventPayloads[T], later = 5_000) =>
      store.ingest([fromOtherDevice(type, payload, env.clock.now() + later, CHILD_G2)], {
        source: 'server',
      });
    return { env, store, a, b, c, make, put, undo, at, log, elsewhere };
  }

  it('a first placement goes back to the tray, a move to the old plot, a piece put away to its plot', async () => {
    const { a, b, make, put, undo, at, log } = await withBench();
    expect(await undo(await put(a))).toBe('ok');
    expect(await at()).toBeNull();
    await put(a);
    const moved = await put(b);
    expect(moved).toMatchObject({ from: a, to: b });
    expect(await undo(moved)).toBe('ok');
    expect(await at()).toEqual(a);
    expect(await undo(await make({ act: 'away', instanceId: BENCH }))).toBe('ok');
    expect(await at()).toEqual(a);
    expect(await log()).toEqual([
      'decor.placed',
      'decor.removed',
      'decor.placed',
      'decor.moved',
      'decor.moved',
      'decor.removed',
      'decor.placed',
    ]);
  });

  it('is too late when the clock went back: the event would count before the change', async () => {
    const { env, a, put, undo, at, log } = await withBench();
    const made = await put(a);
    env.clock.advance(-1_000);
    expect(await undo(made)).toBe('late');
    expect(await at()).toEqual(a);
    expect(await log()).toEqual(['decor.placed']);
    env.clock.advance(1_000);
    expect(await undo(made)).toBe('ok');
    expect(await at()).toBeNull();
  });

  it('is too late at the very time of the change, where the ids decide the order', async () => {
    // A server has bounded the change's time, and this tablet's clock stands on that time now.
    const { env, store, a, put, undo, at, log } = await withBench();
    const made = await put(a);
    const [placed] = await store.eventsOfType(['decor.placed']);
    if (!placed) throw new Error('not placed');
    const ts = placed.ts - 60_000;
    await store.ingest([{ ...placed, ts, clientTs: placed.ts } as AnyEventEnvelope], {
      source: 'server',
    });
    env.clock.advance(-60_000);
    expect((await store.eventsOfType(['decor.placed']))[0]?.ts).toBe(env.clock.now());
    expect(await undo(made, 0)).toBe('late');
    expect(await at()).toEqual(a);
    expect(await log()).toEqual(['decor.placed']);
  });

  it('two at once write one event', async () => {
    const { a, put, undo, log } = await withBench();
    const made = await put(a);
    expect((await Promise.all([undo(made), undo(made)])).sort()).toEqual(['late', 'ok']);
    expect(await log()).toEqual(['decor.placed', 'decor.removed']);
  });

  it('is too late once the old plot is taken: by a piece, or by a building', async () => {
    const { a, b, c, put, undo, at, log, elsewhere } = await withBench();
    await put(a);
    const first = await put(b);
    await put(a, POT);
    expect(await undo(first)).toBe('late');
    expect(await at()).toEqual(b);
    const second = await put(c);
    const small = gameData.buildings.find(
      (d) => d.id !== 'shell-cottage' && d.footprint[0] === 1 && d.footprint[1] === 1,
    );
    if (!small) throw new Error('no other 1 × 1 building in the game data');
    await elsewhere('building.placed', { instanceId: small.id, buildingId: small.id, plot: b });
    const before = await log();
    expect(await undo(second)).toBe('late');
    expect(await log()).toEqual(before);
  });

  it('never undoes what another tablet did to the piece since', async () => {
    const { a, b, c, put, undo, at, log, elsewhere } = await withBench();
    const placed = await put(a);
    await elsewhere('decor.moved', { instanceId: BENCH, pos: b });
    expect(await undo(placed)).toBe('late');
    // Also when it stands again where this child put it.
    await elsewhere('decor.moved', { instanceId: BENCH, pos: a }, 6_000);
    expect(await undo(placed)).toBe('late');
    await elsewhere('decor.removed', { instanceId: BENCH }, 7_000);
    expect(await undo(placed)).toBe('late');
    expect(await at()).toBeNull();
    // Put away here, and put out again there.
    await elsewhere('decor.placed', { instanceId: BENCH, decorId: 'shell-bench', pos: c }, 8_000);
    expect(await log()).toHaveLength(5);
  });

  it('is too late for a piece under a building', async () => {
    const { a, b, put, undo, at, elsewhere } = await withBench();
    await put(a);
    const moved = await put(b);
    const small = gameData.buildings.find(
      (d) => d.id !== 'shell-cottage' && d.footprint[0] === 1 && d.footprint[1] === 1,
    );
    if (!small) throw new Error('no other 1 × 1 building in the game data');
    await elsewhere('building.placed', { instanceId: small.id, buildingId: small.id, plot: b });
    expect(await at()).toBeNull();
    expect(await undo(moved)).toBe('late');
  });
});

describe('the decor cap (#22: "the decor cap is enforced")', () => {
  it('a piece the family does not own is refused, and one in the log is not on the island', async () => {
    const { store } = await family();
    const [a, b] = decorAnchors(
      gameData,
      await store.island(),
      await itemsOf(store),
      (await itemsOf(store))[0] as Awaited<ReturnType<typeof itemsOf>>[number],
    );
    if (!a || !b) throw new Error('no free plots');
    // The family owns one bench: there is no second one to place.
    expect(await place(store, CHILD_K, decorInstanceId('shell-bench', 2), a)).toBe('gone');
    // A fountain is earned by a project: not owned yet.
    expect(await place(store, CHILD_K, decorInstanceId('fountain', 1), a)).toBe('gone');
    // Events that claim more than the family owns do not show: the island keeps to the cap.
    await store.append(
      'decor.placed',
      { instanceId: decorInstanceId('shell-bench', 2), decorId: 'shell-bench', pos: a },
      { childId: CHILD_K },
    );
    await store.append(
      'decor.placed',
      { instanceId: 'made-up', decorId: 'shell-bench', pos: b },
      { childId: CHILD_K },
    );
    expect(await standing(store)).toEqual([]);
    expect(await place(store, CHILD_K, BENCH, a)).toBe('ok');
    expect(await standing(store)).toEqual([BENCH]);
  });

  it('two tablets that place the same owned piece while apart end with one of it', async () => {
    const { env, store } = await family();
    const items = await itemsOf(store);
    const bench = items.find((i) => i.instanceId === BENCH);
    if (!bench) throw new Error('no bench');
    const [a, b] = decorAnchors(gameData, await store.island(), items, bench);
    if (!a || !b) throw new Error('no free plots');
    // Ada places the bench here; Ben placed the same bench on his tablet a moment later.
    expect(await place(store, CHILD_K, BENCH, a)).toBe('ok');
    const mine = await store.events();
    const bens = fromOtherDevice(
      'decor.placed',
      { instanceId: BENCH, decorId: 'shell-bench', pos: b },
      env.clock.now() + 5_000,
      CHILD_G2,
    );
    // Whichever order the events arrive in, every device folds the same island: one bench, on
    // the plot of the later placement.
    for (const events of [
      [...mine, bens],
      [bens, ...mine],
    ]) {
      const island = foldIsland(events, gameData);
      const benches = decorItems(gameData, island, foldCollection(events, gameData)).filter(
        (i) => i.def.id === 'shell-bench',
      );
      expect(benches).toHaveLength(1);
      expect(benches[0]?.pos).toEqual(b);
      expect(Object.keys(island.decor)).toEqual([BENCH]);
    }
  });

  it('a piece a building was put on from another tablet is back in the tray, and can be placed again', async () => {
    const { env, store } = await family();
    const items = await itemsOf(store);
    const bench = items.find((i) => i.instanceId === BENCH);
    if (!bench) throw new Error('no bench');
    const [a] = decorAnchors(gameData, await store.island(), items, bench);
    if (!a) throw new Error('no free plot');
    await place(store, CHILD_K, BENCH, a);
    const small = gameData.buildings.find(
      (d) => d.id !== 'shell-cottage' && d.footprint[0] === 1 && d.footprint[1] === 1,
    );
    if (!small) throw new Error('no other 1 × 1 building in the game data');
    const events = [
      ...(await store.events()),
      fromOtherDevice(
        'building.placed',
        { instanceId: small.id, buildingId: small.id, plot: a },
        env.clock.now() + 5_000,
        CHILD_G2,
      ),
    ];
    const island = foldIsland(events, gameData);
    expect(Object.values(island.buildings).some((x) => x.plot.join() === a.join())).toBe(true);
    const after = decorItems(gameData, island, foldCollection(events, gameData));
    expect(after.find((i) => i.instanceId === BENCH)?.pos).toBeNull();
    const again = after.find((i) => i.instanceId === BENCH);
    if (!again) throw new Error('no bench');
    expect(decorAnchors(gameData, island, after, again).length).toBeGreaterThan(0);
  });
});

describe('the non-math time cap (05 §8)', () => {
  it('island time may be a quarter of the active time: nothing is left before the first request', () => {
    expect(NON_MATH_SHARE).toBe(0.25);
    // The session starts on the island: all of its time is island time.
    expect(nonMathLeft(0, 0)).toBe(0);
    expect(nonMathLeft(60_000, 60_000)).toBe(0);
    // Three minutes in a workshop after one on the island: a quarter of four minutes is used.
    expect(nonMathLeft(4 * 60_000, 60_000)).toBe(0);
    // Six minutes of math and one on the island: one more minute keeps it at a quarter.
    const left = nonMathLeft(7 * 60_000, 60_000);
    expect(left).toBeCloseTo(60_000);
    expect((60_000 + left) / (7 * 60_000 + left)).toBeCloseTo(NON_MATH_SHARE);
    expect(nonMathLeft(7 * 60_000 + left, 60_000 + left)).toBeCloseTo(0);
  });

  it('counts the time on the island across visits, on the session clock', () => {
    const time = createNonMathTime();
    time.arrive(0);
    expect(time.ms(20_000)).toBe(20_000);
    time.leave(30_000); // into a workshop
    expect(time.ms(200_000)).toBe(30_000);
    time.arrive(210_000); // back
    time.arrive(215_000); // (a second mount of the same visit changes nothing)
    expect(time.ms(240_000)).toBe(60_000);
    time.leave(240_000);
    expect(time.ms(999_000)).toBe(60_000);
  });
});

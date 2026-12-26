// The benchmark plays on an in-memory store. This plays the same families on the app's own Dexie
// store and requires the same log, the same results and the same projections.

import type { AnyEventEnvelope, BuildingMove } from '@number-island/shared';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '@/data/db';
import { createDataStore } from '@/data/store';
import { type BenchmarkContent, bindContent, loadBenchmarkContent } from '../content';
import { type FamilyRun, playFamily } from '../family';
import { NO_INTERVENTION } from '../intervention';
import { stableJson } from '../report';
import { scenarioById } from '../scenarios';
import {
  BENCHMARK_TIMEZONE,
  type BenchmarkStore,
  createMemoryStore,
  type StoreFactory,
} from '../store';

const dexieStore: StoreFactory = async ({ content, profiles, settings, now, newId }) => {
  const store = await createDataStore({
    db: createDb({ name: 'benchmark', indexedDB: new IDBFactory(), IDBKeyRange }),
    content,
    now,
    newId,
    timezone: BENCHMARK_TIMEZONE,
  });
  await store.putProfiles(profiles);
  for (const [id, value] of settings) await store.putSettings({ key: `child:${id}`, value });
  return store;
};

/** The log without the ids, which the two stores may hand out in another order. */
const logOf = (events: readonly AnyEventEnvelope[]) => {
  const sessions = new Map<unknown, string>();
  const named = (id: unknown) => {
    if (typeof id !== 'string') return id;
    if (!sessions.has(id)) sessions.set(id, `session ${sessions.size + 1}`);
    return sessions.get(id);
  };
  return events.map(({ type, ts, childId, payload }) => ({
    type,
    // The runner does not wait for the write of a hint. A real store stamps it when the write
    // runs, and by then the simulated clock may have moved on; nothing reads a hint's time.
    ts: type === 'hint.used' ? null : ts,
    childId,
    payload: 'sessionId' in payload ? { ...payload, sessionId: named(payload.sessionId) } : payload,
  }));
};

/** Projections without the id of the device, which each store makes for itself. */
const onOneDevice = async (store: BenchmarkStore, projections: unknown) => {
  const device = (await store.events())[0]?.deviceId ?? '';
  expect(device).not.toBe('');
  return stableJson(projections).replaceAll(device, 'device');
};

describe('the in-memory store and the store of the app', () => {
  let content: BenchmarkContent;
  beforeAll(() => {
    content = loadBenchmarkContent();
    bindContent(content);
  });

  it.each(['g2-on-level/sibling', 'k-advanced/unequal'])(
    'hold the same log and projections after %s',
    async (id) => {
      const play = (createStore?: StoreFactory): Promise<FamilyRun> =>
        playFamily({
          content,
          scenario: scenarioById(id),
          seed: 2,
          days: 5,
          intervention: NO_INTERVENTION,
          ...(createStore ? { createStore } : {}),
        });
      const memory = await play();
      const dexie = await play(dexieStore);
      expect(logOf(dexie.events)).toEqual(logOf(memory.events));
      expect(stableJson(dexie.facts)).toBe(stableJson(memory.facts));
      const projections = async ({ store, profiles }: FamilyRun) => ({
        island: await store.island(),
        inventory: await store.inventory(),
        goals: await store.goals(),
        learners: await Promise.all(profiles.map((p) => store.skillStates(p.id))),
      });
      expect(await onOneDevice(dexie.store, await projections(dexie))).toBe(
        await onOneDevice(memory.store, await projections(memory)),
      );
    },
  );

  it('hold the same after writes that sort before the last one', async () => {
    // A placement and a move are timed after the last one, so with a clock that stands still the
    // name comes before both.
    const write = async (create: StoreFactory) => {
      let ids = 0;
      const store = await create({
        content,
        profiles: [],
        settings: new Map(),
        now: () => Date.UTC(2027, 0, 5, 15),
        newId: () => `01900000-0000-7000-8000-${(++ids).toString(16).padStart(12, '0')}`,
      });
      const by = { childId: null };
      const [instanceId, buildingId] = ['shell-cottage', 'shell-cottage'];
      await store.append('building.placed', { instanceId, buildingId, plot: [3, 4] }, by);
      const moves = [{ instanceId, from: [3, 4], to: [3, 5] }] satisfies BuildingMove[];
      await store.append('building.moved', { moves }, by);
      await store.append('island.named', { name: 'Fern' }, by);
      return store;
    };
    const [memory, dexie] = [await write(createMemoryStore), await write(dexieStore)];
    const log = logOf(await memory.events());
    expect(log.map((e) => e.type)).toEqual(['building.placed', 'island.named', 'building.moved']);
    expect(log).toEqual(logOf(await dexie.events()));
    const island = await memory.island();
    expect(island).toMatchObject({
      name: 'Fern',
      buildings: { 'shell-cottage': { plot: [3, 5] } },
    });
    const projections = async (store: BenchmarkStore) =>
      onOneDevice(store, [await store.island(), await store.inventory(), await store.goals()]);
    expect(await projections(memory)).toBe(await projections(dexie));
  });
});

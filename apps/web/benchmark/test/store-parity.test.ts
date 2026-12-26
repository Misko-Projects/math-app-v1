// The benchmark plays on an in-memory store. This plays the same families on the app's own Dexie
// store and requires the same log, the same results and the same projections.

import type { AnyEventEnvelope } from '@number-island/shared';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '@/data/db';
import { createDataStore } from '@/data/store';
import { type BenchmarkContent, bindContent, loadBenchmarkContent } from '../content';
import { type FamilyRun, playFamily } from '../family';
import { NO_INTERVENTION } from '../intervention';
import { stableJson } from '../report';
import { scenarioById } from '../scenarios';
import { BENCHMARK_TIMEZONE, type StoreFactory } from '../store';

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
      expect(await projections(dexie)).toEqual(await projections(memory));
    },
  );
});

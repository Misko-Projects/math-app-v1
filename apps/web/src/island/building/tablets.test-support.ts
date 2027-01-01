// Test support: tablets of one family, each a real store with its own clock, and a server that
// keeps one log (never imported by app code). For the tests of what crosses between tablets.

import { surveySites } from '@number-island/engine';
import { foldInventory, foldIsland, islandFacts } from '@number-island/engine/shell';
import { type AnyEventEnvelope, type BuildingId, storedTime } from '@number-island/shared';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { expect } from 'vitest';
import { createDb } from '@/data/db';
import { createDataStore, type DataStore } from '@/data/store';
import {
  CHILD_G2,
  CHILD_K,
  FAMILY,
  fixtureContent,
  profile,
  testClock,
  testIds,
} from '@/data/store.test-support';
import { type BuildCard, buildCards } from './rules';

export const HOUR = 3_600_000;
export const NOW = Date.UTC(2026, 11, 20, 15);

/** The stores to close after a test (`closeTablets`). */
export const open: DataStore[] = [];
export function closeTablets() {
  for (const s of open.splice(0)) s.close();
}

export type Tablet = DataStore & { clock: ReturnType<typeof testClock> };

/** A tablet of the family, its clock `ahead` of the server's. */
export async function tablet(
  name: string,
  ahead = 0,
  newId = testIds(name),
  indexedDB = new IDBFactory(),
): Promise<Tablet> {
  const clock = testClock(NOW + ahead);
  const store = await createDataStore({
    db: createDb({ name, indexedDB, IDBKeyRange }),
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
export function server() {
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

/** What the store shows is what its log folds to. */
export async function expectFolded(store: DataStore) {
  const { gameData } = fixtureContent();
  const events = await store.events();
  expect(await store.island()).toEqual(foldIsland(events, gameData));
  expect(await store.inventory()).toEqual(foldInventory(events));
}

/** A building's card in the Build sheet, for a family that has reached every skill (or `not`). */
export async function cardOf(store: DataStore, id: BuildingId, learned = true): Promise<BuildCard> {
  const { gameData } = fixtureContent();
  const island = await store.island();
  const facts = {
    ...islandFacts(island),
    skillAtLeast: () => learned,
    skillKindAtLeast: () => learned,
    maxGrade: '2' as const,
    maxMasteredCount: 10,
  };
  const sites = surveySites(gameData, island);
  const found = buildCards(gameData, island, await store.inventory(), facts, sites).find(
    (c) => c.building.id === id,
  );
  if (!found) throw new Error(`no card for ${id}`);
  return found;
}

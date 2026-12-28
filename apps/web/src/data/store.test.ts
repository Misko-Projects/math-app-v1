// D01 data layer (02 §4): append/fold/cache, rebuilds on a version bump, out-of-order and clamped
// server copies, tombstones, LWW documents, re-homing, the push queue, reloads and isolation.
// fake-indexeddb gives every test its own IndexedDB; the store runs on it as in a browser.

import {
  ELO_FIRE_V1,
  foldCollection,
  foldGoals,
  foldInventory,
  foldIsland,
  foldLearnerState,
  type GoalSettings,
  PARAMS,
  sortEvents,
} from '@number-island/engine';
import {
  type AnyEventEnvelope,
  type EventPayloads,
  type EventType,
  UUID_V7_PATTERN,
  withSettingDefaults,
} from '@number-island/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectionRow } from './db';
import { dataHash, PROJECTION_VERSION, skillsKey } from './projections';
import { savedSummaryKey } from './savedSummaries';
import type { DataStore } from './store';
import { DataStoreError } from './store';
import {
  CHILD_G2,
  CHILD_K,
  DEVICE,
  FAMILY,
  fixtureContent,
  profile,
  replayEvents,
  testEnv,
} from './store.test-support';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const KIDS = [
  { id: CHILD_K, isK: true },
  { id: CHILD_G2, isK: false },
];
// `untargeted`: shells without a recorded goal (the replay's) were earned at the grade default (#23).
const GOALS: GoalSettings = {
  [CHILD_K]: { weeklyGoal: 5, untargeted: 5 },
  [CHILD_G2]: { weeklyGoal: 6, untargeted: 6 },
};
const G2_GOAL = (weeklyGoal: number): GoalSettings => ({
  ...GOALS,
  [CHILD_G2]: { weeklyGoal, untargeted: 6 },
});

const open: DataStore[] = [];
async function track(p: Promise<DataStore>): Promise<DataStore> {
  const s = await p;
  open.push(s);
  return s;
}
afterEach(() => {
  for (const s of open.splice(0)) s.close();
});

/** A store whose two fixture children have profiles (K and G2), so isK and goals are known. */
async function familyStore(env = testEnv(), name = 'test') {
  const store = await track(env.open(name));
  await store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await store.putProfile(profile(CHILD_G2, '2', 'Ben'));
  return { env, store };
}

/** Every cached projection equals the engine's full fold over the stored log. */
async function expectCacheEqualsFold(store: DataStore, goals: GoalSettings = GOALS) {
  const events = await store.events();
  const { graph, gameData } = fixtureContent();
  expect(await store.island()).toEqual(foldIsland(events, gameData));
  expect(await store.inventory()).toEqual(foldInventory(events));
  expect(await store.collection()).toEqual(foldCollection(events, gameData));
  expect(await store.goals()).toEqual(foldGoals(events, goals));
  for (const kid of KIDS) {
    expect(await store.skillStates(kid.id)).toEqual(
      foldLearnerState(events, graph, { childId: kid.id, isK: kid.isK }),
    );
  }
}

let n = 0;
function serverEvent<T extends EventType>(
  type: T,
  payload: EventPayloads[T],
  ts: number,
  childId: string | null,
  extra: Partial<AnyEventEnvelope> = {},
): AnyEventEnvelope {
  n += 1;
  return {
    id: `019c0000-0000-7000-8000-${n.toString(16).padStart(12, '0')}`,
    familyId: FAMILY,
    childId,
    deviceId: DEVICE,
    ts,
    type,
    v: 1,
    payload,
    contentVersion: 'server',
    ...extra,
  } as AnyEventEnvelope;
}

const named = (name: string): EventPayloads['island.named'] => ({ name });

describe('device and first run', () => {
  it('creates local UUIDv7 device and family ids once, and asks for persistent storage once', async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', { storage: { persist } });
    const env = testEnv();
    const a = await track(env.open());
    const dev = await a.device();
    expect(dev.deviceId).toMatch(UUID_V7_PATTERN);
    expect(dev.familyId).toMatch(UUID_V7_PATTERN);
    expect(dev.pairedAt).toBeNull();
    expect(persist).toHaveBeenCalledTimes(1);
    a.close();
    const b = await track(env.open());
    expect(await b.device()).toEqual(dev);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('requestPersistence never throws', async () => {
    vi.stubGlobal('navigator', {
      storage: {
        persist: () => {
          throw new Error('no');
        },
      },
    });
    const store = await track(testEnv().open());
    await expect(store.requestPersistence()).resolves.toBe(false);
    vi.stubGlobal('navigator', {});
    await expect(store.requestPersistence()).resolves.toBe(false);
  });
});

describe('append', () => {
  it('validates, stamps the envelope and queues the event', async () => {
    const { env, store } = await familyStore();
    const dev = await store.device();
    const e = await store.append(
      'session.started',
      // Unknown payload fields are stripped by the shared schema (02 §4.2).
      { sessionId: 's1', budgetMinutes: 10, trigger: 'child', extra: 1 } as never,
      { childId: CHILD_K },
    );
    expect(e).toEqual({
      id: expect.stringMatching(UUID_V7_PATTERN),
      familyId: dev.familyId,
      childId: CHILD_K,
      deviceId: dev.deviceId,
      ts: env.clock.now(),
      type: 'session.started',
      v: 1,
      payload: { sessionId: 's1', budgetMinutes: 10, trigger: 'child' },
      contentVersion: fixtureContent().contentVersion,
    });
    expect(await store.unsynced()).toEqual([e]);
    expect((await store.db.events.get(e.id))?.synced).toBe(0);

    const bad = store.append('road.extended', { to: -1 }, { childId: null });
    await expect(bad).rejects.toBeInstanceOf(DataStoreError);
    await expect(bad).rejects.toMatchObject({ code: 'invalid_event' });
    await expect(
      store.append('child.deleted' as never, { childId: CHILD_K } as never, { childId: null }),
    ).rejects.toMatchObject({ code: 'forbidden_type' });
    expect(await store.events()).toHaveLength(1);
  });

  it('keeps every cached projection equal to the full engine fold (incremental path)', async () => {
    const { env, store } = await familyStore();
    const log = sortEvents(replayEvents()).slice(0, 260);
    for (const e of log) {
      env.clock.set(e.ts);
      // Replays the golden log's payloads through the device API, one append at a time.
      await store.append(e.type as never, e.payload as never, { childId: e.childId });
    }
    const events = await store.events();
    expect(events).toHaveLength(log.length);
    await expectCacheEqualsFold(store);
    for (const kid of KIDS) {
      const state = await store.skillStates(kid.id);
      expect(Object.keys(state?.skills ?? {}).length).toBeGreaterThan(0);
    }
    const island = await store.db.projections.get('island');
    expect(island?.upToEventId).toBe(events[events.length - 1]?.id);
    expect(island?.version).toBe(
      `p${PROJECTION_VERSION}|${ELO_FIRE_V1}|${fixtureContent().contentVersion}`,
    );
  });

  it('notifies onAppend listeners after the commit, until unsubscribed', async () => {
    const store = await track(testEnv().open());
    const seen: string[] = [];
    const off = store.onAppend((e) => seen.push(e.id));
    const a = await store.append('island.named', named('A'), { childId: null });
    off();
    await store.append('island.named', named('B'), { childId: null });
    expect(seen).toEqual([a.id]);
  });
});

describe('projection cache rebuilds', () => {
  it('rebuilds only rows whose version differs (contentVersion or PROJECTION_VERSION)', async () => {
    const env = testEnv();
    const a = await track(env.open('test', { contentVersion: 'content-a' }));
    await a.putProfile(profile(CHILD_K, 'K'));
    await a.putProfile(profile(CHILD_G2, '2'));
    await a.ingest(replayEvents(), { source: 'server' });
    a.close();

    // A row with the current version and an intact hash is trusted as is (no rebuild on open).
    const db = env.db();
    const row = await db.projections.get('island');
    if (!row) throw new Error('no island row');
    const staleData = { ...(row.data as object), name: 'Stale' };
    await db.projections.put({ ...row, data: staleData, dataHash: dataHash(staleData) });
    // A row written by an older fold version is rebuilt.
    const inv = await db.projections.get('inventory');
    if (!inv) throw new Error('no inventory row');
    await db.projections.put({ ...inv, version: 'p0|elo-fire-v0|content-a', data: {} });
    db.close();

    const b = await track(env.open('test', { contentVersion: 'content-a' }));
    expect((await b.island()).name).toBe('Stale');
    const events = await b.events();
    expect(await b.inventory()).toEqual(foldInventory(events));
    b.close();

    // A new content build rebuilds every row.
    const c = await track(env.open('test', { contentVersion: 'content-b' }));
    await expectCacheEqualsFold(c);
    for (const r of await c.db.projections.toArray()) expect(r.version).toContain('|content-b');
  });

  it('a K row the rule before #367 wrote is rebuilt: the new offset, the same ratings and statuses', async () => {
    const { graph } = fixtureContent();
    const from = PARAMS.controller.kKeepsOffsetFromTs;
    // The golden log's K child, moved so that half of the sessions start after the K rule does.
    const mine = sortEvents(replayEvents().filter((e) => e.childId === CHILD_K));
    const starts = mine.filter((e) => e.type === 'session.started');
    const shift = from - (starts[Math.floor(starts.length / 2)]?.ts ?? 0);
    const log = mine.map((e) => ({ ...e, ts: e.ts + shift }));
    const env = testEnv();
    env.clock.set((log[log.length - 1]?.ts ?? 0) + HOUR);
    const a = await track(env.open());
    await a.putProfile(profile(CHILD_K, 'K'));
    await a.ingest(log, { source: 'server' });
    a.close();

    const opts = { childId: CHILD_K, isK: true };
    const old = foldLearnerState(log, graph, {
      ...opts,
      params: {
        ...PARAMS,
        controller: { ...PARAMS.controller, kKeepsOffsetFromTs: Number.POSITIVE_INFINITY },
      },
    });
    const db = env.db();
    const row = await db.projections.get(skillsKey(CHILD_K));
    if (!row) throw new Error('no skills row');
    // 11 is the last version before #367, written out: without the bump to 12 this row counts as current.
    const version = row.version.replace(/^p\d+\|/, 'p11|');
    expect(version).not.toBe(row.version);
    await db.projections.put({ ...row, version, data: old, dataHash: dataHash(old) });
    db.close();

    const b = await track(env.open());
    const now = await b.skillStates(CHILD_K);
    expect(now).toEqual(foldLearnerState(log, graph, opts));
    expect(now?.successOffset).not.toBe(old.successOffset);
    expect({ ...now, successOffset: 0 }).toEqual({ ...old, successOffset: 0 });
    expect((await b.db.projections.get(skillsKey(CHILD_K)))?.version).toBe(row.version);
  });

  it('out-of-order ingest rebuilds and equals the full fold', async () => {
    const { store } = await familyStore();
    const log = sortEvents(replayEvents());
    const half = Math.floor(log.length / 2);
    const r1 = await store.ingest(log.slice(half), { source: 'server' });
    expect(r1).toMatchObject({ added: expect.any(Array), replaced: [], dropped: 0, invalid: 0 });
    await expectCacheEqualsFold(store);
    await store.ingest(log.slice(0, half), { source: 'server' });
    expect(await store.events()).toHaveLength(log.length);
    await expectCacheEqualsFold(store);
    // Re-ingesting the same copies changes nothing.
    expect(await store.ingest(log.slice(0, 10), { source: 'server' })).toMatchObject({
      added: [],
      replaced: [],
    });
  });

  it("a server copy with a clamped ts replaces the local copy; folds order by the server's ts", async () => {
    const { env, store } = await familyStore();
    const t0 = env.clock.now();
    // This device's clock runs 48 h ahead (08 §4).
    env.clock.set(t0 + 48 * HOUR);
    const local = await store.append('island.named', named('Future'), { childId: CHILD_K });
    // Another device names the island an hour after the real time.
    const other = serverEvent('island.named', named('Real'), t0 + HOUR, CHILD_G2, {
      deviceId: '019a0000-0000-7000-8000-00000000d002',
    });
    await store.ingest([other], { source: 'server' });
    expect((await store.island()).name).toBe('Future');

    // The server clamped the push to its receive time and kept the device's time in clientTs.
    const clamped = { ...local, ts: t0 + HOUR / 2, clientTs: local.ts };
    const r = await store.ingest([clamped], { source: 'server' });
    expect(r.replaced).toEqual([local.id]);
    const stored = await store.db.events.get(local.id);
    expect(stored).toMatchObject({ ts: t0 + HOUR / 2, clientTs: local.ts, synced: 1 });
    expect(await store.unsynced()).toEqual([]);
    expect((await store.island()).name).toBe('Real');
    await expectCacheEqualsFold(store);
    const { gameData } = fixtureContent();
    expect(await store.island()).toEqual(foldIsland([other, clamped], gameData));
  });

  it('a building event of the cached row’s own time folds by when it was written', async () => {
    const { store } = await familyStore();
    const at = 10 * DAY;
    const building = (id: string, n: string, clientTs: number) => ({
      ...serverEvent(
        'building.placed',
        { instanceId: id, buildingId: id, plot: [3, 4] },
        at,
        CHILD_K,
      ),
      ...{ id: `019c0000-0000-7000-8000-00000000000${n}`, clientTs },
    });
    // The server put all three at one time, and the ids tell another order than the tablet's.
    const [first, second, third] = [
      building('shell-cottage', '2', 12 * DAY),
      building('road-crew', '1', 12 * DAY + 1),
      building('storehouse', '3', 12 * DAY - 1),
    ];
    const standing = async () => Object.keys((await store.island()).buildings);
    await store.ingest([first], { source: 'server' });
    await store.ingest([second], { source: 'server' });
    expect(await standing()).toEqual(['shell-cottage']);
    await expectCacheEqualsFold(store);
    // Written before both: the row is folded again.
    await store.ingest([third], { source: 'server' });
    expect(await standing()).toEqual(['storehouse']);
    await expectCacheEqualsFold(store);
  });

  it('a cached row without the whole position is folded again', async () => {
    const { store } = await familyStore();
    await store.append('island.named', named('One'), { childId: CHILD_K });
    const { upToWritten, ...older } = (await store.db.projections.get('island')) ?? {};
    expect(upToWritten).toEqual(expect.any(Number));
    // Data only a full fold puts right, under a hash that fits it.
    const data = { ...(await store.island()), roadLength: 99 };
    const row = { ...older, data, dataHash: dataHash(data) } as unknown as ProjectionRow;
    await store.db.projections.put(row);
    await store.append('island.named', named('Two'), { childId: CHILD_K });
    expect(await store.island()).toMatchObject({ name: 'Two', roadLength: 0 });
    await expectCacheEqualsFold(store);
  });

  it('a backup copy replaces a local one only per the folds preference (sortEvents)', async () => {
    const store = await track(testEnv().open());
    const e = serverEvent('island.named', named('X'), 10 * DAY, null);
    const clamped = { ...e, ts: 9 * DAY, clientTs: 10 * DAY };
    await store.ingest([clamped], { source: 'server' });
    // The unclamped copy from an old backup loses to the clamped copy.
    expect((await store.ingest([e], { source: 'backup' })).replaced).toEqual([]);
    expect(await store.db.events.get(e.id)).toMatchObject({ ts: 9 * DAY, synced: 1 });

    const f = serverEvent('island.named', named('Y'), 20 * DAY, null);
    await store.ingest([f], { source: 'backup' });
    expect((await store.db.events.get(f.id))?.synced).toBe(0);
    const fClamped = { ...f, ts: 19 * DAY, clientTs: 20 * DAY };
    expect((await store.ingest([fClamped], { source: 'backup' })).replaced).toEqual([f.id]);
    expect(await store.db.events.get(f.id)).toMatchObject({ ts: 19 * DAY, synced: 0 });
    expect((await store.island()).name).toBe('Y');
  });

  it('stores and relays unknown event types, which folds ignore', async () => {
    const store = await track(testEnv().open());
    const future = {
      ...serverEvent('island.named', named('Z'), DAY, null),
      type: 'future.thing',
      payload: { anything: [1, 2] },
    };
    const r = await store.ingest([future, { not: 'an event' }], { source: 'backup' });
    expect(r).toMatchObject({ added: [future.id], invalid: 1 });
    expect(await store.unsynced()).toEqual([future]);
    expect((await store.island()).name).toBeNull();
  });
});

describe('tombstones (08 §4)', () => {
  it("purges the child's events, profile, settings and skills row, keeps the tombstone, and refuses the child", async () => {
    const { env, store } = await familyStore();
    await store.ingest(replayEvents(), { source: 'server' });
    await store.putSettings({
      key: `child:${CHILD_K}`,
      value: { ...(await store.childSettings(CHILD_K)), weeklyGoal: 3 },
    });
    const unsynced = await store.append(
      'session.started',
      {
        sessionId: 'late',
        budgetMinutes: 10,
        trigger: 'child',
      },
      { childId: CHILD_K },
    );
    await store.logAi({ childId: CHILD_K, skillId: null, text: 'Nice counting!' });
    // The parent area's saved AI summaries: the deleted child's go, the other child's stay.
    localStorage.setItem(savedSummaryKey(CHILD_K, '2026-11-02'), '{}');
    localStorage.setItem(savedSummaryKey(CHILD_G2, '2026-11-02'), '{}');

    // Server-authored tombstone (02 §5.9 S2); the id case differs (compared case-insensitively).
    const tomb = serverEvent(
      'child.deleted',
      { childId: CHILD_K.toUpperCase() },
      env.clock.now(),
      null,
      {
        deviceId: FAMILY,
      },
    );
    await store.ingest([tomb], { source: 'server' });

    const events = await store.events();
    expect(events.some((e) => e.childId?.toLowerCase() === CHILD_K)).toBe(false);
    expect(events.some((e) => e.id === unsynced.id)).toBe(false);
    expect(events.find((e) => e.id === tomb.id)).toEqual(tomb);
    expect((await store.allProfiles()).map((p) => p.id)).toEqual([CHILD_G2]);
    expect(await store.allSettings()).toEqual([]);
    expect(await store.aiLog()).toEqual([]);
    expect(await store.skillStates(CHILD_K)).toBeNull();
    expect(await store.deletedChildren()).toEqual(new Set([CHILD_K]));
    expect(await store.db.projections.get(`skills:${CHILD_K}`)).toBeUndefined();
    expect(localStorage.getItem(savedSummaryKey(CHILD_K, '2026-11-02'))).toBeNull();
    expect(localStorage.getItem(savedSummaryKey(CHILD_G2, '2026-11-02'))).toBe('{}');
    localStorage.clear();

    const { gameData } = fixtureContent();
    expect(await store.island()).toEqual(foldIsland(events, gameData));
    expect(await store.goals()).toEqual(foldGoals(events, { [CHILD_G2]: { weeklyGoal: 6 } }));

    await expect(
      store.append(
        'session.started',
        { sessionId: 'x', budgetMinutes: 10, trigger: 'child' },
        {
          childId: CHILD_K,
        },
      ),
    ).rejects.toMatchObject({ code: 'child_deleted' });
    await expect(store.putProfile(profile(CHILD_K, 'K'))).rejects.toMatchObject({
      code: 'child_deleted',
    });
    expect(
      await store.mergeProfiles([{ ...profile(CHILD_K, 'K'), updatedAt: 9e12 }], {
        source: 'server',
      }),
    ).toBe(0);
    const late = serverEvent('island.named', named('Ghost'), env.clock.now() + DAY, CHILD_K);
    expect((await store.ingest([late], { source: 'server' })).dropped).toBe(1);
    expect((await store.settingsView()).children).not.toHaveProperty(CHILD_K);
  });

  it('applies a tombstone already in the log on open', async () => {
    const env = testEnv();
    const db = env.db();
    await db.open();
    const tomb = serverEvent('child.deleted', { childId: CHILD_K }, 5 * DAY, null, {
      deviceId: FAMILY,
    });
    const stray = serverEvent('island.named', named('Stray'), 6 * DAY, CHILD_K);
    await db.events.bulkPut([
      { ...tomb, synced: 1 },
      { ...stray, synced: 1 },
    ]);
    db.close();
    localStorage.setItem(savedSummaryKey(CHILD_K, '2026-11-02'), '{}');
    const store = await track(env.open());
    expect((await store.events()).map((e) => e.id)).toEqual([tomb.id]);
    expect(localStorage.getItem(savedSummaryKey(CHILD_K, '2026-11-02'))).toBeNull();
    expect((await store.island()).name).toBeNull();
  });
});

describe('putProfiles: several profiles, all or none', () => {
  it('writes every profile in one go, each stamped', async () => {
    const env = testEnv();
    const store = await track(env.open('batch'));
    const saved = await store.putProfiles([
      profile(CHILD_K, 'K', 'Ada'),
      profile(CHILD_G2, '2', 'Ben'),
    ]);
    expect(saved.map((p) => p.updatedAt)).toEqual([env.clock.now(), env.clock.now()]);
    expect((await store.allProfiles()).map((p) => p.name).sort()).toEqual(['Ada', 'Ben']);
  });

  it('one invalid profile writes none of them', async () => {
    const store = await track(testEnv().open('batch-invalid'));
    await expect(
      store.putProfiles([profile(CHILD_K, 'K', 'Ada'), { ...profile(CHILD_G2, '2'), name: '' }]),
    ).rejects.toMatchObject({ code: 'invalid_profile' });
    expect(await store.allProfiles()).toEqual([]);
  });

  it('a failure after the write, inside the transaction, rolls every profile back', async () => {
    const store = await track(testEnv().open('batch-rollback'));
    const table = store.db.profiles;
    const write = table.bulkPut.bind(table);
    const spy = vi.spyOn(table, 'bulkPut').mockImplementation((async (
      ...args: Parameters<typeof write>
    ) => {
      await write(...args);
      throw new Error('disk full'); // the rows were written, then the transaction fails
    }) as never);
    await expect(
      store.putProfiles([profile(CHILD_K, 'K', 'Ada'), profile(CHILD_G2, '2', 'Ben')]),
    ).rejects.toThrow('disk full');
    spy.mockRestore();
    expect(await store.allProfiles()).toEqual([]);
  });

  it('a deleted child in the list writes none of them', async () => {
    const env = testEnv();
    const store = await track(env.open('batch-deleted'));
    const tomb = serverEvent('child.deleted', { childId: CHILD_K }, env.clock.now(), null, {
      deviceId: FAMILY,
    });
    await store.ingest([tomb], { source: 'server' });
    await expect(
      store.putProfiles([profile(CHILD_G2, '2', 'Ben'), profile(CHILD_K, 'K', 'Ada')]),
    ).rejects.toMatchObject({ code: 'child_deleted' });
    expect(await store.allProfiles()).toEqual([]);
  });
});

describe('profiles and settings (LWW per document)', () => {
  it('putProfile stamps updatedAt; mergeProfiles keeps the newer whole document', async () => {
    const { env, store } = await familyStore();
    const mine = (await store.allProfiles()).find((p) => p.id === CHILD_K);
    expect(mine?.updatedAt).toBe(env.clock.now());
    const t = env.clock.now();
    const older = { ...profile(CHILD_K, '1', 'Old'), updatedAt: t - 1 };
    const newer = { ...profile(CHILD_K, '1', 'New'), updatedAt: t + 1 };
    expect(await store.mergeProfiles([older, { junk: true }], { source: 'server' })).toBe(0);
    expect(await store.mergeProfiles([newer], { source: 'server' })).toBe(1);
    expect((await store.allProfiles()).find((p) => p.id === CHILD_K)).toEqual(newer);
    // The picture password is device-local (08 §3): a merge keeps this device's (here, none).
    const withHash = { ...newer, picturePasswordHash: 'pbkdf2-sha256$1$eA$eA', updatedAt: t + 2 };
    expect(await store.mergeProfiles([withHash], { source: 'backup' })).toBe(1);
    expect((await store.allProfiles()).find((p) => p.id === CHILD_K)?.picturePasswordHash).toBe(
      null,
    );
    // The grade moved from K to G1: the child's skills row and the goals row are rebuilt.
    const row = await store.db.projections.get(`skills:${CHILD_K}`);
    expect(row?.version).toMatch(/\|isK=0$/);
  });

  it('a server copy that differs only in the local picture password changes nothing', async () => {
    const { store } = await familyStore();
    const hash = 'pbkdf2-sha256$1$eA$eA';
    const local = await store.setPicturePassword(CHILD_K, hash);
    // The server never holds the password: its copy of the same document has none.
    const server = { ...local, picturePasswordHash: null };
    const put = vi.spyOn(store.db.profiles, 'put');
    expect(await store.mergeProfiles([server], { source: 'server' })).toBe(0);
    expect(put).not.toHaveBeenCalled();
    expect((await store.allProfiles()).find((p) => p.id === CHILD_K)).toEqual(local);
    // A real change at the same updatedAt is still adopted from the server, password kept.
    expect(await store.mergeProfiles([{ ...server, name: 'Renamed' }], { source: 'server' })).toBe(
      1,
    );
    expect((await store.allProfiles()).find((p) => p.id === CHILD_K)).toEqual({
      ...local,
      name: 'Renamed',
    });
    put.mockRestore();
  });

  it('setGuide records the choice past the row stamp, so it wins the next LWW sync (05 §10)', async () => {
    const { store } = await familyStore();
    const before = (await store.allProfiles()).find((p) => p.id === CHILD_K);
    if (!before) throw new Error('no child');
    // A row stamped in the future (another device's clock): the choice still moves past it.
    await store.mergeProfiles([{ ...before, updatedAt: store.now() + 60_000 }], {
      source: 'server',
    });
    const saved = await store.setGuide(CHILD_K, '22');
    expect(saved.guide).toBe('22');
    expect(saved.updatedAt).toBe(store.now() + 60_001);
    // The server's older copy (without the choice) does not undo it; a newer one does.
    expect(
      await store.mergeProfiles([{ ...saved, guide: 'shelly', updatedAt: saved.updatedAt - 1 }], {
        source: 'server',
      }),
    ).toBe(0);
    expect((await store.allProfiles()).find((p) => p.id === CHILD_K)?.guide).toBe('22');
    // A guide this build does not know (a newer device's) is kept, not dropped.
    expect(
      await store.mergeProfiles(
        [{ ...saved, guide: 'later-guide', updatedAt: saved.updatedAt + 1 }],
        {
          source: 'server',
        },
      ),
    ).toBe(1);
    expect((await store.allProfiles()).find((p) => p.id === CHILD_K)?.guide).toBe('later-guide');
    await expect(store.setGuide('019c0000-0000-7000-8000-0000000000ff', '22')).rejects.toThrow();
  });

  it('setAvatar records the confirmed look and avatarMade past the row stamp (05 §10 step 2)', async () => {
    const { store } = await familyStore();
    const seeded = (await store.allProfiles()).find((p) => p.id === CHILD_K);
    if (!seeded) throw new Error('no child');
    // A profile from before the creator (no avatarMade), stamped in the future: it loads as it is.
    const { avatarMade: _seededMade, ...old } = seeded;
    await store.mergeProfiles([{ ...old, updatedAt: store.now() + 60_000 }], {
      source: 'server',
    });
    const before = (await store.allProfiles()).find((p) => p.id === CHILD_K);
    if (!before) throw new Error('no child');
    expect(before.avatarMade).toBeUndefined();
    const look = { ...before.avatar, hairStyle: 'braids', buddy: before.avatar.buddy };
    const saved = await store.setAvatar(CHILD_K, look);
    expect(saved.avatar.hairStyle).toBe('braids');
    expect(saved.avatarMade).toBe(true);
    expect(saved.updatedAt).toBe(store.now() + 60_001);
    // An older copy without the look does not undo it.
    expect(
      await store.mergeProfiles([{ ...before, updatedAt: saved.updatedAt - 1 }], {
        source: 'server',
      }),
    ).toBe(0);
    const row = (await store.allProfiles()).find((p) => p.id === CHILD_K);
    expect(row?.avatar.hairStyle).toBe('braids');
    expect(row?.avatarMade).toBe(true);
    // An old device's copy (it strips avatarMade) that is newer wins whole, as LWW says.
    const { avatarMade: _made, ...oldDevice } = saved;
    expect(
      await store.mergeProfiles([{ ...oldDevice, updatedAt: saved.updatedAt + 1 }], {
        source: 'server',
      }),
    ).toBe(1);
    await expect(store.setAvatar('019c0000-0000-7000-8000-0000000000ff', look)).rejects.toThrow();
  });

  it('setAvatar writes the look and its avatar.updated event together, or neither (R1)', async () => {
    const { store } = await familyStore();
    const before = (await store.allProfiles()).find((p) => p.id === CHILD_K);
    if (!before) throw new Error('no child');
    const look = { ...before.avatar, hairStyle: 'locs' };
    const updates = async () => (await store.events()).filter((e) => e.type === 'avatar.updated');
    // Listeners hear of the event only after both writes commit (R2), never of a rolled-back one.
    const heard: string[] = [];
    const off = store.onAppend((e) => heard.push(e.type));
    // The event write fails once: the profile is rolled back with it.
    const add = vi.spyOn(store.db.events, 'add').mockRejectedValueOnce(new Error('disk full'));
    await expect(store.setAvatar(CHILD_K, look, { event: 'creator' })).rejects.toThrow();
    add.mockRestore();
    expect((await store.allProfiles()).find((p) => p.id === CHILD_K)?.avatar.hairStyle).toBe(
      before.avatar.hairStyle,
    );
    expect(await updates()).toHaveLength(0);
    expect(heard).toEqual([]);
    // Confirming again writes both, once.
    const saved = await store.setAvatar(CHILD_K, look, { event: 'creator' });
    expect(saved.avatar.hairStyle).toBe('locs');
    const written = await updates();
    expect(written).toHaveLength(1);
    expect(written[0]?.payload).toEqual({ avatar: look, source: 'creator' });
    expect(written[0]?.childId).toBe(CHILD_K);
    expect(heard).toEqual(['avatar.updated']);
    off();
  });

  it('a session ends once: a second session.ended for it is refused, whatever its case', async () => {
    const { store } = await familyStore();
    const end = (sessionId: string, reason: 'child-exit' | 'abandoned') =>
      store.append(
        'session.ended',
        { sessionId, reason, activeMs: 1000, mathMs: 0, items: 0 },
        { childId: CHILD_K },
      );
    await end('Session-A', 'child-exit');
    await expect(end('session-a', 'abandoned')).rejects.toMatchObject({ code: 'session_ended' });
    // Two tabs racing: the transactions run one after the other, and the second is refused.
    const raced = await Promise.allSettled([end('b', 'abandoned'), end('b', 'abandoned')]);
    expect(raced.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const ends = (await store.events()).filter((e) => e.type === 'session.ended');
    expect(ends).toHaveLength(2);
    expect(ends.map((e) => e.payload)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sessionId: 'b', reason: 'abandoned' }),
        expect.objectContaining({ sessionId: 'Session-A', reason: 'child-exit' }),
      ]),
    );
  });

  it('settings read with defaults; LWW merge; goal targets follow the settings', async () => {
    const { env, store } = await familyStore();
    await store.ingest(replayEvents(), { source: 'server' });
    const view = await store.settingsView();
    expect(view.family.timezone).toBe('America/Chicago');
    expect(view.family['ai.feedback']).toBe(false);
    expect(view.children[CHILD_K]?.weeklyGoal).toBe(5);
    expect(view.children[CHILD_G2]?.sessionMinutes).toBe(15);

    const t = env.clock.now();
    const doc = {
      key: `child:${CHILD_G2}` as const,
      value: { ...(await store.childSettings(CHILD_G2)), weeklyGoal: 2 },
    };
    const stale = { ...doc, value: { ...doc.value, weeklyGoal: 9 }, updatedAt: t - 5 };
    await store.putSettings(doc);
    expect(await store.mergeSettings([stale], { source: 'server' })).toBe(0);
    expect((await store.childSettings(CHILD_G2)).weeklyGoal).toBe(2);
    await expectCacheEqualsFold(store, G2_GOAL(2));

    const fresh = { ...doc, value: { ...doc.value, weeklyGoal: 4 }, updatedAt: t + 5 };
    expect(await store.mergeSettings([fresh], { source: 'server' })).toBe(1);
    expect(await store.allSettings()).toEqual([fresh]);
    await expectCacheEqualsFold(store, G2_GOAL(4));
    await expect(
      store.putSettings({ key: 'family', value: { ...view.family, voiceRate: 3 } }),
    ).rejects.toMatchObject({ code: 'invalid_settings' });
  });
});

describe('pairing and the push queue', () => {
  it('adoptFamily on a paired device re-homes only never-synced events and local profiles', async () => {
    const { env, store } = await familyStore();
    // Paired once already (the never-paired rule is covered by "B." below).
    const local = await store.adoptFamily({
      familyId: '019a0000-0000-7000-8000-0000000ff001',
      deviceId: '019a0000-0000-7000-8000-0000000dd001',
      deviceToken: 'tok0',
    });
    const a = await store.append('island.named', named('A'), { childId: CHILD_K });
    env.clock.advance(1);
    const b = await store.append('island.named', named('B'), { childId: null });
    await store.markSynced([b.id]);
    const pulled = serverEvent('island.named', named('P'), env.clock.now() + 1, null);
    await store.ingest([pulled], { source: 'server' });

    const familyId = '019a0000-0000-7000-8000-0000000ff002';
    const deviceId = '019a0000-0000-7000-8000-0000000dd002';
    env.clock.advance(1000);
    const dev = await store.adoptFamily({ familyId, deviceId, deviceToken: 'tok' });
    expect(dev).toMatchObject({
      familyId,
      deviceId,
      deviceToken: 'tok',
      pairedAt: env.clock.now(),
    });
    expect(await store.device()).toEqual(dev);

    expect(await store.db.events.get(a.id)).toMatchObject({ familyId, deviceId, synced: 0 });
    expect(await store.db.events.get(b.id)).toMatchObject({
      familyId: local.familyId,
      deviceId: local.deviceId,
    });
    expect(await store.db.events.get(pulled.id)).toMatchObject({
      familyId: FAMILY,
      deviceId: DEVICE,
    });
    for (const p of await store.allProfiles()) expect(p.familyId).toBe(FAMILY);
    // Profiles stamped with the local family id are re-homed too.
    const fresh = await track(testEnv().open());
    const freshDev = await fresh.device();
    await fresh.putProfile({ ...profile(CHILD_K, 'K'), familyId: freshDev.familyId });
    await fresh.adoptFamily({ familyId, deviceId, deviceToken: 'tok' });
    expect((await fresh.allProfiles())[0]?.familyId).toBe(familyId);
    await expect(
      store.adoptFamily({ familyId: 'nope', deviceId, deviceToken: 'tok' }),
    ).rejects.toMatchObject({ code: 'invalid_ids' });
  });

  it('unsynced is oldest-first by (ts, id); markSynced and markRejected take events off the queue', async () => {
    const { env, store } = await familyStore();
    const t = env.clock.now();
    env.clock.set(t + 30);
    const late = await store.append('island.named', named('late'), { childId: null });
    env.clock.set(t + 10);
    const early = await store.append('island.named', named('early'), { childId: null });
    env.clock.set(t + 20);
    const mid = await store.append('island.named', named('mid'), { childId: null });
    env.clock.set(t + 20);
    const mid2 = await store.append('island.named', named('mid2'), { childId: null });
    expect((await store.unsynced()).map((e) => e.id)).toEqual([early.id, mid.id, mid2.id, late.id]);
    expect((await store.unsynced(2)).map((e) => e.id)).toEqual([early.id, mid.id]);
    // Out-of-order appends still leave the cache equal to the fold.
    await expectCacheEqualsFold(store);

    await store.markSynced([early.id]);
    const pushed = [mid, mid2, late];
    await store.markRejected(
      [
        { id: null, index: 0, code: 'validation_failed', message: 'bad' },
        { id: late.id, index: 2, code: 'forbidden', message: 'no' },
      ],
      pushed,
    );
    expect((await store.unsynced()).map((e) => e.id)).toEqual([mid2.id]);
    expect((await store.db.events.get(mid.id))?._rejected).toEqual({
      code: 'validation_failed',
      message: 'bad',
    });
    // Rejected events stay in the local log (and in the folds).
    expect(await store.events()).toHaveLength(4);
    // Queue entries are wire envelopes (no local fields).
    expect(Object.keys((await store.unsynced())[0] ?? {})).not.toContain('synced');
  });
});

describe('persistence and isolation', () => {
  it('events, the queue and the cache survive closing and reopening the database', async () => {
    const { env, store } = await familyStore();
    const a = await store.append('road.extended', { to: 3 }, { childId: CHILD_G2 });
    await store.ingest(replayEvents().slice(0, 300), { source: 'server' });
    const before = await store.db.projections.toArray();
    store.close();

    const again = await track(env.open());
    expect((await again.unsynced()).map((e) => e.id)).toEqual([a.id]);
    expect(await again.db.projections.toArray()).toEqual(before);
    await expectCacheEqualsFold(again);
  });

  it('two database names in one process are independent devices', async () => {
    const env = testEnv();
    const a = await track(env.open('device-a'));
    const b = await track(env.open('device-b'));
    await a.append('island.named', named('A'), { childId: null });
    expect(await b.events()).toEqual([]);
    expect((await b.island()).name).toBeNull();
    expect((await a.island()).name).toBe('A');
    expect((await a.device()).deviceId).not.toBe((await b.device()).deviceId);
  });
});

describe('AI line log', () => {
  it('prunes lines older than 90 days on open and on demand', async () => {
    const env = testEnv();
    const store = await track(env.open());
    await store.logAi({ childId: CHILD_K, skillId: 'CPS.01', text: 'old' });
    env.clock.advance(60 * DAY);
    const recent = await store.logAi({ childId: CHILD_K, skillId: null, text: 'recent' });
    env.clock.advance(31 * DAY);
    expect(await store.pruneAiLog()).toBe(1);
    expect(await store.aiLog()).toEqual([recent]);
    store.close();
    env.clock.advance(60 * DAY);
    const again = await track(env.open());
    expect(await again.aiLog()).toEqual([]);
  });
});

// ---------- review round 1 regressions (PR #56) ----------

const produced = (stone: number): EventPayloads['material.produced'] => ({
  sessionId: null,
  requestId: null,
  workshopId: null,
  materials: { stone },
});

/** A K child with a profile, a settings document and one unsynced event. */
async function childWithData() {
  const { env, store } = await familyStore();
  await store.putSettings({ key: `child:${CHILD_K}`, value: await store.childSettings(CHILD_K) });
  const own = await store.append(
    'session.started',
    { sessionId: 's1', budgetMinutes: 10, trigger: 'child' },
    { childId: CHILD_K },
  );
  const snapshot = async () => ({
    profiles: (await store.allProfiles()).map((p) => p.id).sort(),
    settings: (await store.allSettings()).map((s) => s.key),
    events: await store.events(),
    deleted: [...(await store.deletedChildren())],
  });
  return { env, store, own, snapshot };
}

const withChildDefaults = () => withSettingDefaults({ kind: 'child', grade: 'K' });

const tombstone = (ts: number, extra: Partial<AnyEventEnvelope> = {}) =>
  serverEvent('child.deleted', { childId: CHILD_K }, ts, null, { deviceId: FAMILY, ...extra });

describe('review round 1 regressions', () => {
  it('1. a tombstone the server did not author is invalid and purges nothing', async () => {
    const { env, store, snapshot } = await childWithData();
    const before = await snapshot();
    const ordinaryDevice = tombstone(env.clock.now(), { deviceId: DEVICE });
    const withChild = tombstone(env.clock.now(), { childId: CHILD_G2 });
    for (const source of ['backup', 'server'] as const) {
      for (const tomb of [ordinaryDevice, withChild]) {
        const r = await store.ingest([tomb], { source });
        expect(r).toMatchObject({ added: [], replaced: [], invalid: 1 });
      }
    }
    expect(await snapshot()).toEqual(before);
    expect(before.profiles).toContain(CHILD_K);
    expect(before.settings).toEqual([`child:${CHILD_K}`]);
  });

  it('2a. a tombstone whose id collides with a stored ordinary event purges nothing', async () => {
    const { env, store, own, snapshot } = await childWithData();
    const before = await snapshot();
    const tomb = { ...tombstone(env.clock.now() - HOUR), id: own.id };
    for (const source of ['backup', 'server'] as const) {
      expect(await store.ingest([tomb], { source })).toMatchObject({ added: [], replaced: [] });
    }
    expect(await snapshot()).toEqual(before);
    expect((await store.db.events.get(own.id))?.type).toBe('session.started');
  });

  it('2b. an ordinary event cannot replace a stored tombstone; the child stays refused', async () => {
    const { env, store } = await childWithData();
    const tomb = tombstone(env.clock.now());
    await store.ingest([tomb], { source: 'server' });
    const impostor = {
      ...serverEvent('island.named', named('X'), env.clock.now() - DAY, null),
      id: tomb.id,
    };
    for (const source of ['server', 'backup'] as const) {
      expect((await store.ingest([impostor], { source })).replaced).toEqual([]);
    }
    expect(await store.db.events.get(tomb.id)).toMatchObject({ type: 'child.deleted' });
    const session = { sessionId: 'x', budgetMinutes: 10, trigger: 'child' } as const;
    await expect(
      store.append('session.started', session, { childId: CHILD_K }),
    ).rejects.toMatchObject({ code: 'child_deleted' });
    store.close();
    const again = await track(env.open());
    expect(await again.deletedChildren()).toEqual(new Set([CHILD_K]));
    await expect(
      again.append('session.started', session, { childId: CHILD_K }),
    ).rejects.toMatchObject({ code: 'child_deleted' });
  });

  it('3. logAi refuses a tombstoned child, whatever the id casing', async () => {
    const { env, store } = await childWithData();
    await store.ingest([tombstone(env.clock.now())], { source: 'server' });
    await expect(
      store.logAi({ childId: CHILD_K.toUpperCase(), skillId: null, text: 'hi' }),
    ).rejects.toMatchObject({ code: 'child_deleted' });
    expect(await store.aiLog()).toEqual([]);
  });

  it('4. a backup copy never replaces a synced server copy', async () => {
    const store = await track(testEnv().open());
    const first = serverEvent('island.named', named('First'), HOUR, null);
    const second = serverEvent('island.named', named('Second'), 2 * HOUR, null);
    await store.ingest([first, second], { source: 'server' });
    expect((await store.island()).name).toBe('Second');
    const older = { ...second, ts: HOUR / 2 };
    expect((await store.ingest([older], { source: 'backup' })).replaced).toEqual([]);
    expect(await store.db.events.get(second.id)).toEqual({ ...second, synced: 1 });
    expect((await store.island()).name).toBe('Second');
  });

  it('5. equal-updatedAt ties adopt the server document (profiles, settings, goals)', async () => {
    const { env, store } = await familyStore();
    await store.ingest(replayEvents(), { source: 'server' });
    const t = env.clock.now();
    await store.putProfile(profile(CHILD_G2, '2', 'Zed'));
    const g2 = await store.childSettings(CHILD_G2);
    await store.putSettings({ key: `child:${CHILD_G2}`, value: { ...g2, weeklyGoal: 9 } });

    const backupProfile = { ...profile(CHILD_G2, '2', 'Bob'), updatedAt: t };
    expect(await store.mergeProfiles([backupProfile], { source: 'backup' })).toBe(0);
    const serverProfile = { ...profile(CHILD_G2, '2', 'Aaa'), updatedAt: t };
    expect(await store.mergeProfiles([serverProfile], { source: 'server' })).toBe(1);
    expect((await store.allProfiles()).find((p) => p.id === CHILD_G2)?.name).toBe('Aaa');
    expect(await store.mergeProfiles([serverProfile], { source: 'server' })).toBe(0);

    const serverDoc = {
      key: `child:${CHILD_G2}` as const,
      value: { ...g2, weeklyGoal: 2 },
      updatedAt: t,
    };
    const backupDoc = { ...serverDoc, value: { ...g2, weeklyGoal: 1 } };
    expect(await store.mergeSettings([backupDoc], { source: 'backup' })).toBe(0);
    expect(await store.mergeSettings([serverDoc], { source: 'server' })).toBe(1);
    expect(await store.allSettings()).toEqual([serverDoc]);
    await expectCacheEqualsFold(store, G2_GOAL(2));
  });

  it('6. a replaced copy re-discovers its child for the cache', async () => {
    const store = await track(testEnv().open());
    const child = '019a0000-0000-7000-8000-00000000c003';
    const e = serverEvent(
      'session.started',
      { sessionId: 's', budgetMinutes: 10, trigger: 'child' },
      10 * HOUR,
      child,
    );
    await store.ingest([e], { source: 'server' });
    // The child's row is lost (a damaged cache); the clamped copy still brings it back.
    await store.db.projections.delete(`skills:${child}`);
    const clamped = { ...e, ts: 5 * HOUR, clientTs: 10 * HOUR };
    expect((await store.ingest([clamped], { source: 'server' })).replaced).toEqual([e.id]);
    const { graph } = fixtureContent();
    expect(await store.skillStates(child)).toEqual(
      foldLearnerState([clamped], graph, { childId: child, isK: false }),
    );
  });

  it('7a. a current-version row with null data is rebuilt on open; the append commits', async () => {
    const { env, store } = await familyStore();
    await store.ingest(replayEvents().slice(0, 200), { source: 'server' });
    const row = await store.db.projections.get('inventory');
    if (!row) throw new Error('no inventory row');
    await store.db.projections.put({ ...row, data: null });
    store.close();
    const again = await track(env.open());
    // Rebuilt on open, before any write touches it.
    expect((await again.db.projections.get('inventory'))?.data).toEqual(
      foldInventory(await again.events()),
    );
    env.clock.advance(400 * DAY);
    await again.append('material.produced', produced(3), { childId: CHILD_K });
    expect(await again.inventory()).toEqual(foldInventory(await again.events()));
  });

  it('7b. a row that cannot take an event is rebuilt instead of failing the append', async () => {
    const { env, store } = await familyStore();
    const row = await store.db.projections.get('inventory');
    if (!row) throw new Error('no inventory row');
    // Damaged data that still passes the integrity hash: only the incremental fallback catches it.
    const data = { _deleted: 7 };
    await store.db.projections.put({ ...row, data, dataHash: dataHash(data) });
    env.clock.advance(HOUR);
    await store.append('material.produced', produced(2), { childId: CHILD_K });
    expect(await store.inventory()).toEqual(foldInventory(await store.events()));
  });
});

describe('review round 2 regressions', () => {
  it('R2-1. a stored tombstone the server did not author is removed on open and deletes nothing', async () => {
    const env = testEnv();
    const db = env.db();
    await db.open();
    const kid = { ...profile(CHILD_K, 'K', 'Ada'), updatedAt: 1 };
    await db.profiles.put(kid);
    const doc = { key: `child:${CHILD_K}` as const, value: withChildDefaults(), updatedAt: 1 };
    await db.settings.put(doc);
    const live = serverEvent('island.named', named('Kept'), 2 * DAY, CHILD_K);
    const forged = tombstone(3 * DAY, { deviceId: DEVICE });
    await db.events.bulkPut([
      { ...live, synced: 1 },
      { ...forged, synced: 1 },
    ]);
    db.close();

    const store = await track(env.open());
    expect(await store.deletedChildren()).toEqual(new Set());
    expect(await store.db.events.get(forged.id)).toBeUndefined();
    expect(await store.events()).toEqual([live]);
    expect(await store.allProfiles()).toEqual([kid]);
    expect(await store.allSettings()).toEqual([doc]);
    const { graph, gameData } = fixtureContent();
    expect(await store.island()).toEqual(foldIsland([live], gameData));
    expect(await store.skillStates(CHILD_K)).toEqual(
      foldLearnerState([live], graph, { childId: CHILD_K, isK: true }),
    );
  });

  it('R2-1. a forged tombstone written while the store is open is never counted', async () => {
    const { env, store } = await childWithData();
    // Written behind the store's back (another tab, an older build): no ingest check ran.
    const forged = tombstone(env.clock.now(), { deviceId: DEVICE });
    await store.db.events.put({ ...forged, synced: 1 });
    expect(await store.deletedChildren()).toEqual(new Set());
    const e = await store.append('island.named', named('Still here'), { childId: CHILD_K });
    await store.logAi({ childId: CHILD_K, skillId: null, text: 'ok' });
    expect((await store.events()).some((x) => x.id === e.id)).toBe(true);
    expect((await store.allProfiles()).map((p) => p.id)).toContain(CHILD_K);
  });

  it('R2-2. a row whose data no longer matches its hash is rebuilt on open', async () => {
    const { env, store } = await familyStore();
    await store.append('material.produced', produced(4), { childId: CHILD_K });
    const row = await store.db.projections.get('inventory');
    if (!row) throw new Error('no inventory row');
    expect(row.dataHash).toBe(dataHash(row.data));
    // Same version and watermark, damaged data.
    await store.db.projections.put({ ...row, data: {} });
    store.close();
    const again = await track(env.open());
    expect(await again.inventory()).toEqual(foldInventory(await again.events()));
    expect((await again.inventory()).materials).toEqual({ stone: 4 });
  });

  it('R2-3. a tombstone drops every copy of its child in the batch, stored ones included', async () => {
    const { env, store } = await familyStore();
    const own = await store.append('island.named', named('Mine'), { childId: CHILD_K });
    const clamped = { ...own, ts: own.ts - HOUR, clientTs: own.ts };
    const tomb = tombstone(env.clock.now() + 1);
    const r = await store.ingest([clamped, tomb], { source: 'server' });
    expect(r).toMatchObject({ added: [tomb.id], replaced: [], dropped: 1, invalid: 0 });
    expect(await store.db.events.get(own.id)).toBeUndefined();
  });
});

describe('backup review regressions (PR #58)', () => {
  it('A. append refuses a payload over the 8 KB inbound cap and stores nothing', async () => {
    const store = await track(testEnv().open());
    const big = named('x'.repeat(8 * 1024));
    await expect(store.append('island.named', big, { childId: null })).rejects.toMatchObject({
      code: 'invalid_event',
    });
    expect(await store.events()).toEqual([]);
    expect((await store.island()).name).toBeNull();
  });

  it('B. adoptFamily on a never-paired device re-homes synced events and tombstones', async () => {
    const { store } = await familyStore();
    const local = await store.device();
    expect(local.pairedAt).toBeNull();
    const tomb = serverEvent('child.deleted', { childId: CHILD_K }, DAY, null, {
      familyId: local.familyId,
      deviceId: local.familyId,
    });
    await store.ingest([tomb], { source: 'backup' });
    await store.markSynced([tomb.id]);
    const mine = await store.append('island.named', named('Mine'), { childId: null });
    await store.markSynced([mine.id]);

    const familyId = '019a0000-0000-7000-8000-0000000ff002';
    const deviceId = '019a0000-0000-7000-8000-0000000dd002';
    await store.adoptFamily({ familyId, deviceId, deviceToken: 'tok' });
    expect(await store.db.events.get(tomb.id)).toMatchObject({
      familyId,
      deviceId: familyId,
      synced: 1,
    });
    expect(await store.db.events.get(mine.id)).toMatchObject({ familyId, deviceId, synced: 1 });
    expect(await store.deletedChildren()).toEqual(new Set([CHILD_K]));
    expect((await store.unsynced()).map((e) => e.id)).not.toContain(tomb.id);

    // Once paired, a second adoption moves only never-synced events.
    const next = '019a0000-0000-7000-8000-0000000ff003';
    await store.adoptFamily({ familyId: next, deviceId, deviceToken: 'tok2' });
    expect(await store.db.events.get(mine.id)).toMatchObject({ familyId });
  });
});

describe('review round 3 regressions', () => {
  it('R3-1. open removes invalid-id and null-payload tombstones and keeps the child', async () => {
    const env = testEnv();
    const db = env.db();
    await db.open();
    const kid = { ...profile(CHILD_K, 'K', 'Ada'), updatedAt: 1 };
    await db.profiles.put(kid);
    const live = serverEvent('island.named', named('Kept'), 2 * DAY, CHILD_K);
    // Ids that match each other case-insensitively but are not UUIDs.
    const badIds = tombstone(3 * DAY, { familyId: 'not-a-uuid', deviceId: 'NOT-A-UUID' });
    const nullPayload = { ...tombstone(4 * DAY), payload: null } as unknown as AnyEventEnvelope;
    await db.events.bulkPut([
      { ...live, synced: 1 },
      { ...badIds, synced: 1 },
      { ...nullPayload, synced: 1 },
    ]);
    db.close();

    const store = await track(env.open());
    expect(await store.db.events.toCollection().primaryKeys()).toEqual([live.id]);
    expect(await store.deletedChildren()).toEqual(new Set());
    expect(await store.allProfiles()).toEqual([kid]);
    const { gameData } = fixtureContent();
    expect(await store.island()).toEqual(foldIsland([live], gameData));
  });

  it('R3-1. a forged tombstone written while open never reaches a rebuild', async () => {
    const { env, store } = await familyStore();
    const t = env.clock.now();
    await store.append(
      'session.started',
      { sessionId: 'a', budgetMinutes: 10, trigger: 'child' },
      {
        childId: CHILD_K,
      },
    );
    const forged = tombstone(t - DAY, { deviceId: DEVICE });
    await store.db.events.put({ ...forged, synced: 1 });
    // An out-of-order append rebuilds the child's row from the stored log.
    env.clock.set(t - HOUR);
    await store.append(
      'session.started',
      { sessionId: 'b', budgetMinutes: 10, trigger: 'child' },
      {
        childId: CHILD_K,
      },
    );
    const events = await store.events();
    expect(events.some((e) => e.id === forged.id)).toBe(false);
    await expectCacheEqualsFold(store);
    expect((await store.skillStates(CHILD_K))?.sessionsSeen).toBe(2);
  });

  it('R3-2. a row without data is rebuilt on open and before an in-order append', async () => {
    const { env, store } = await familyStore();
    await store.append('material.produced', produced(4), { childId: CHILD_K });
    const strip = async (s: DataStore) => {
      const row = await s.db.projections.get('inventory');
      if (!row) throw new Error('no inventory row');
      const { data: _gone, ...rest } = row;
      await s.db.projections.put(rest as typeof row);
    };
    await strip(store);
    store.close();
    const again = await track(env.open());
    expect(await again.inventory()).toEqual(foldInventory(await again.events()));

    await strip(again);
    env.clock.advance(HOUR);
    await again.append('material.produced', produced(1), { childId: CHILD_K });
    expect(await again.inventory()).toEqual(foldInventory(await again.events()));
    expect((await again.inventory()).materials).toEqual({ stone: 5 });
  });

  it('R3-3. the 8 KB cap measures the stored payload, not the caller object', async () => {
    const store = await track(testEnv().open());
    const sneaky = {
      name: 'x'.repeat(9000),
      toJSON: () => ({ name: 'short' }),
    } as unknown as EventPayloads['island.named'];
    await expect(store.append('island.named', sneaky, { childId: null })).rejects.toMatchObject({
      code: 'invalid_event',
    });
    expect(await store.events()).toEqual([]);
    expect(await store.unsynced()).toEqual([]);
  });

  it('R3-3. type plus contentVersion over 1,024 bytes is refused (08 §3)', async () => {
    const store = await track(testEnv().open());
    const big = {
      ...serverEvent('island.named', named('Big'), DAY, null),
      contentVersion: 'v'.repeat(1025),
    };
    for (const source of ['server', 'backup'] as const) {
      expect(await store.ingest([big], { source })).toMatchObject({ added: [], invalid: 1 });
    }
    expect(await store.events()).toEqual([]);
    const env = testEnv();
    const wide = await track(env.open('wide', { contentVersion: 'v'.repeat(1025) }));
    await expect(wide.append('island.named', named('A'), { childId: null })).rejects.toMatchObject({
      code: 'invalid_event',
    });
    expect(await wide.events()).toEqual([]);
  });

  it('R3-4. dropped counts every validated input copy for a deleted child', async () => {
    const { env, store } = await familyStore();
    const own = await store.append('island.named', named('Mine'), { childId: CHILD_K });
    const clamped = { ...own, ts: own.ts - HOUR, clientTs: own.ts };
    const tomb = tombstone(env.clock.now() + 1);
    const r = await store.ingest([clamped, clamped, tomb], { source: 'server' });
    expect(r).toMatchObject({ added: [tomb.id], replaced: [], dropped: 2, invalid: 0 });
  });
});

describe('review round 4 regressions', () => {
  it('R4-1. ingest applies the 8 KB cap to the stored payload, from both sources', async () => {
    const store = await track(testEnv().open());
    const big = serverEvent('island.named', named('x'.repeat(9000)), DAY, null);
    expect(await store.ingest([big], { source: 'server' })).toMatchObject({
      added: [],
      invalid: 1,
    });
    // The raw-size check honours toJSON; the parsed payload keeps the oversized name.
    const sneaky = {
      ...serverEvent('island.named', named('short'), 2 * DAY, null),
      payload: { name: 'x'.repeat(9000), toJSON: () => ({ name: 'short' }) },
    };
    expect(await store.ingest([sneaky], { source: 'backup' })).toMatchObject({
      added: [],
      invalid: 1,
    });
    expect(await store.events()).toEqual([]);
  });

  it('R4-2. a discarded copy for a deleted child never removes the stored copy of its id', async () => {
    const { env, store } = await familyStore();
    const t = env.clock.now();
    await store.ingest([tombstone(t)], { source: 'server' });
    const kept = serverEvent('island.named', named('Family'), t + HOUR, null);
    const discarded = { ...kept, childId: CHILD_K, ts: t + 2 * HOUR }; // same id, later ts
    const r = await store.ingest([discarded, kept], { source: 'server' });
    expect(r).toMatchObject({ added: [kept.id], dropped: 1, invalid: 0 });
    expect((await store.events()).find((e) => e.id === kept.id)).toEqual(kept);
    expect((await store.island()).name).toBe('Family');
    expect(await store.island()).toEqual(
      foldIsland(await store.events(), fixtureContent().gameData),
    );
  });
});

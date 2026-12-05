// Unique-direction cursors (`nextunique`/`prevunique`) on an index that holds no rows fail with
// "UnknownError: Unable to open cursor" on iPadOS 18.5 WebKit, in every browser on that iPad. The
// store once listed the children in its log with Dexie's unique-keys read, so the first start on a
// new device failed and no event could ever be written. These tests keep that from coming back:
// the replacement read lists the same children as the old one for any log, the store's whole
// lifecycle runs without one unique cursor (the guard lives in store.test-support.ts), and no
// non-test source under apps/web/src names a unique-direction read at all.

import { childKey } from '@number-island/engine/shell';
import type { AnyEventEnvelope } from '@number-island/shared';
import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DataStore } from './store';
import {
  CHILD_G2,
  CHILD_K,
  clearUniqueCursorCalls,
  DEVICE,
  FAMILY,
  profile,
  replayEvents,
  testEnv,
  uniqueCursorCalls,
} from './store.test-support';

const DAY = 24 * 3_600_000;

const open: DataStore[] = [];
async function track(p: Promise<DataStore>): Promise<DataStore> {
  const s = await p;
  open.push(s);
  return s;
}
beforeEach(() => clearUniqueCursorCalls());
afterEach(() => {
  for (const s of open.splice(0)) s.close();
});

let n = 0;
function event(childId: string | null, ts: number, type = 'island.named'): AnyEventEnvelope {
  n += 1;
  return {
    id: `019d0000-0000-7000-8000-${n.toString(16).padStart(12, '0')}`,
    familyId: FAMILY,
    childId,
    deviceId: DEVICE,
    ts,
    type,
    v: 1,
    payload: type === 'island.named' ? { name: 'Isle' } : { childId: CHILD_K },
    contentVersion: 'server',
  } as AnyEventEnvelope;
}

describe('the runtime guard (store.test-support.ts)', () => {
  it('refuses and records a unique-direction cursor, on an empty index and on one with rows', async () => {
    const db = testEnv().db();
    await db.open();
    await expect(db.events.orderBy('[childId+ts]').uniqueKeys()).rejects.toThrow(/iPadOS 18\.5/);
    await db.events.put({ ...event(CHILD_K, 1), synced: 1 });
    await expect(db.events.orderBy('[childId+ts]').uniqueKeys()).rejects.toThrow(/iPadOS 18\.5/);
    await expect(
      db.transaction('r', db.events, (tx) => {
        const idb = tx.idbtrans.objectStore('events');
        idb.openKeyCursor(null, 'prevunique');
      }),
    ).rejects.toThrow(/iPadOS 18\.5/);
    expect(uniqueCursorCalls()).toEqual([
      'IDBIndex.openKeyCursor(nextunique)',
      'IDBIndex.openKeyCursor(nextunique)',
      'IDBObjectStore.openKeyCursor(prevunique)',
    ]);
    db.close();
  });
});

describe('no unique-direction cursor anywhere in the store lifecycle', () => {
  it('first open, reopen, attempts for two children, a tombstone and purge, and a server apply', async () => {
    const env = testEnv();
    // First open, on an empty database (the iPad failure).
    const first = await env.open();
    expect(await first.events()).toEqual([]);
    first.close();
    // A second open, still empty, then the family's two children.
    const store = await track(env.open());
    await store.putProfile(profile(CHILD_K, 'K', 'Ada'));
    await store.putProfile(profile(CHILD_G2, '2', 'Ben'));
    // Attempt events for both children, through the device API.
    const log = replayEvents().filter((e) => e.type === 'attempt');
    const attempts = [CHILD_K, CHILD_G2].flatMap((kid) =>
      log.filter((e) => e.childId === kid).slice(0, 3),
    );
    expect(new Set(attempts.map((e) => e.childId))).toEqual(new Set([CHILD_K, CHILD_G2]));
    for (const e of attempts) {
      env.clock.set(e.ts);
      await store.append(e.type as never, e.payload as never, { childId: e.childId });
    }
    // The sync apply path: server copies of the golden log.
    await store.ingest(replayEvents().slice(0, 200), { source: 'server' });
    // A server tombstone for one child, which purges that child's events.
    const tomb = event(null, env.clock.now(), 'child.deleted');
    await store.ingest([{ ...tomb, deviceId: FAMILY }], { source: 'server' });
    expect((await store.events()).some((e) => e.childId === CHILD_K)).toBe(false);
    expect((await store.events()).some((e) => e.childId === CHILD_G2)).toBe(true);
    store.close();
    // Reopen with rows in the index and a tombstone in the log.
    const again = await track(env.open());
    expect((await again.events()).length).toBeGreaterThan(0);
    expect(uniqueCursorCalls()).toEqual([]);
  });
});

describe('the children listed at open (same answer as the old unique-keys read)', () => {
  // The children of an open store are exactly the `skills:<child>` cache rows it keeps; with no
  // profiles, settings or earlier cache rows, those come only from the read under test.
  const ids = [
    CHILD_K,
    CHILD_K.toUpperCase(),
    CHILD_G2,
    '019a0000-0000-7000-8000-00000000c003',
    '019a0000-0000-7000-8000-00000000c004',
  ];
  const row = fc.record({
    childId: fc.option(fc.constantFrom(...ids), { nil: null, freq: 4 }),
    ts: fc.integer({ min: 0, max: 5 }).map((d) => d * DAY),
  });

  it('equals the distinct children of the log for any log, including an empty one', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(row, { maxLength: 30 }), async (rows) => {
        const env = testEnv();
        const db = env.db();
        await db.open();
        await db.events.bulkPut(rows.map((r) => ({ ...event(r.childId, r.ts), synced: 1 })));
        db.close();
        const store = await env.open();
        try {
          const keys = (await store.db.projections.toCollection().primaryKeys()).filter((k) =>
            k.startsWith('skills:'),
          );
          const expected = new Set(
            rows.flatMap((r) => (r.childId === null ? [] : [`skills:${childKey(r.childId)}`])),
          );
          expect(new Set(keys)).toEqual(expected);
          expect(keys).toHaveLength(expected.size);
        } finally {
          store.close();
        }
      }),
      { numRuns: 40, examples: [[[]], [[{ childId: null, ts: 0 }]]] },
    );
    expect(uniqueCursorCalls()).toEqual([]);
  }, 60_000);
});

describe('source guard', () => {
  // Unique-direction cursors on an empty index fail on iPadOS 18.5 WebKit ("Unable to open
  // cursor"), so no shipped code may use one: not Dexie's unique-keys reads, not the raw directions.
  const sources = import.meta.glob(
    ['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!../**/*.test-support.{ts,tsx}'],
    {
      query: '?raw',
      import: 'default',
      eager: true,
    },
  ) as Record<string, string>;
  const forbidden = ['uniqueKeys(', 'eachUniqueKey(', 'nextunique', 'prevunique'];

  it('reads the app source (not vacuous)', () => {
    expect(Object.keys(sources).filter((k) => k.endsWith('/store.ts'))).toEqual(['./store.ts']);
    expect(Object.keys(sources).length).toBeGreaterThan(50);
  });

  it('no non-test source under apps/web/src names a unique-direction read', () => {
    const hits = Object.entries(sources).flatMap(([file, text]) =>
      forbidden.filter((f) => text.includes(f)).map((f) => `${file}: ${f}`),
    );
    expect(hits).toEqual([]);
  });
});

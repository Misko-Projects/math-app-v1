// @vitest-environment node
// The weekly event's start and completion (#25 slice 3) over the real store: no start before the
// entry's days of play, one start however often the island settles, and a completion written when
// a sync brings the family's tenth item from another tablet.

import { FESTIVAL_ITEMS } from '@number-island/engine/shell';
import type { AnyEventEnvelope, EventPayloads, EventType } from '@number-island/shared';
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
import { festivalDue, settleFestival } from './settle';

const { gameData } = fixtureContent();
const DAY = 86_400_000;
const OTHER_DEVICE = '019a0000-0000-7000-8000-00000000d002';

const open: DataStore[] = [];
afterEach(() => {
  for (const s of open.splice(0)) s.close();
});

async function family(days: number) {
  const env = testEnv();
  const store = await env.open();
  open.push(store);
  await store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await store.putProfile(profile(CHILD_G2, '2', 'Ben'));
  for (let d = 0; d < days; d++) {
    await store.append(
      'session.started',
      { sessionId: `s-${d}`, budgetMinutes: 20, trigger: 'child' },
      { childId: d % 2 ? CHILD_G2 : CHILD_K },
    );
    env.clock.advance(DAY);
  }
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

const ofType = async (store: DataStore, type: EventType) =>
  (await store.events()).filter((e) => e.type === type);

describe('settleFestival', () => {
  it('starts nothing before the first entry’s days of play', async () => {
    const first = gameData.festivals[0];
    if (!first) throw new Error('the game data has festivals');
    const { store } = await family(first.everyDaysOfPlay - 1);
    expect(festivalDue(gameData, (await store.island()).festival)).toBeNull();
    expect(await settleFestival(store, gameData)).toBeNull();
    expect(await ofType(store, 'festival.started')).toHaveLength(0);
  });

  it('starts the first entry once, however often (and however concurrently) it settles', async () => {
    const first = gameData.festivals[0];
    if (!first) throw new Error('the game data has festivals');
    const { store } = await family(first.everyDaysOfPlay);
    const [a, b] = await Promise.all([
      settleFestival(store, gameData),
      settleFestival(store, gameData),
    ]);
    expect(a).toMatchObject({ kind: 'start', occurrence: 1 });
    expect(b).toEqual(a);
    expect(await settleFestival(store, gameData)).toBeNull();
    const started = await ofType(store, 'festival.started');
    expect(started).toHaveLength(1);
    expect(started[0]?.payload).toEqual({ festivalId: first.id, kind: first.kind, occurrence: 1 });
    expect((await store.island()).festival.active).toMatchObject({
      festivalId: first.id,
      occurrence: 1,
      done: [],
    });
  });

  it('writes the completion when a sync brings the tenth item from another tablet', async () => {
    const first = gameData.festivals[0];
    if (!first) throw new Error('the game data has festivals');
    const { env, store } = await family(first.everyDaysOfPlay);
    await settleFestival(store, gameData);
    // Nine items here, the tenth from Ben's tablet, offline until now.
    for (let k = 0; k < FESTIVAL_ITEMS - 1; k++)
      await store.append(
        'festival.item',
        { festivalId: first.id, occurrence: 1, itemId: `here:${k}` },
        { childId: CHILD_K },
      );
    expect(await settleFestival(store, gameData)).toBeNull();
    await store.ingest(
      [
        fromOtherDevice(
          'festival.item',
          { festivalId: first.id, occurrence: 1, itemId: 'there:0' },
          env.clock.now() + 1000,
          CHILD_G2,
        ),
      ],
      { source: 'server' },
    );
    expect((await store.island()).festival.active?.done).toHaveLength(FESTIVAL_ITEMS);

    expect(await settleFestival(store, gameData)).toMatchObject({
      kind: 'complete',
      occurrence: 1,
    });
    expect(await settleFestival(store, gameData)).toBeNull();
    const done = await ofType(store, 'festival.completed');
    expect(done).toHaveLength(1);
    expect(done[0]?.payload).toEqual({
      festivalId: first.id,
      rewardDecor: [...first.rewardDecor],
      occurrence: 1,
    });
    const island = await store.island();
    expect(island.festival).toMatchObject({ active: null, completed: 1, daysOfPlaySinceLast: 0 });
    // The reward lands in Decorate once.
    const owned = (await store.collection()).decorOwned;
    for (const id of first.rewardDecor) expect(owned[id]).toBeGreaterThanOrEqual(1);
    // The next entry waits for its own days of play.
    expect(festivalDue(gameData, island.festival)).toBeNull();
  });

  it('deleting a child keeps the family’s events and rewards (the start and end are no child’s)', async () => {
    const [first, second] = gameData.festivals;
    if (!first || !second) throw new Error('the game data has festivals');
    const { env, store } = await family(first.everyDaysOfPlay);
    // Ada does the whole first event, Ben the whole second.
    await settleFestival(store, gameData);
    for (let k = 0; k < FESTIVAL_ITEMS; k++)
      await store.append(
        'festival.item',
        { festivalId: first.id, occurrence: 1, itemId: `ada:${k}` },
        { childId: CHILD_K },
      );
    expect(await settleFestival(store, gameData)).toMatchObject({ kind: 'complete' });
    for (let d = 0; d < second.everyDaysOfPlay; d++) {
      env.clock.advance(DAY);
      await store.append(
        'session.started',
        { sessionId: `ben-${d}`, budgetMinutes: 20, trigger: 'child' },
        { childId: CHILD_G2 },
      );
    }
    expect(await settleFestival(store, gameData)).toMatchObject({ kind: 'start', occurrence: 2 });
    for (let k = 0; k < FESTIVAL_ITEMS; k++)
      await store.append(
        'festival.item',
        { festivalId: second.id, occurrence: 2, itemId: `ben:${k}` },
        { childId: CHILD_G2 },
      );
    expect(await settleFestival(store, gameData)).toMatchObject({ kind: 'complete' });
    for (const e of [
      ...(await ofType(store, 'festival.started')),
      ...(await ofType(store, 'festival.completed')),
    ])
      expect(e.childId).toBeNull();

    // A parent deletes Ada: the server's tombstone reaches this tablet.
    env.clock.advance(1000);
    await store.ingest(
      [
        {
          id: '019c0000-0000-7000-8000-0000000d0e1e',
          familyId: FAMILY,
          childId: null,
          deviceId: FAMILY,
          ts: env.clock.now(),
          type: 'child.deleted',
          v: 1,
          payload: { childId: CHILD_K },
          contentVersion: 'server',
        },
      ],
      { source: 'server' },
    );
    expect((await store.island()).festival.completed).toBe(2);
    const owned = (await store.collection()).decorOwned;
    for (const id of [...first.rewardDecor, ...second.rewardDecor])
      expect(owned[id], id).toBeGreaterThanOrEqual(1);
  });

  it('counts the items of a tablet whose clock is behind the one that started the event', async () => {
    const first = gameData.festivals[0];
    if (!first) throw new Error('the game data has festivals');
    const { env, store } = await family(first.everyDaysOfPlay);
    // Ben's tablet, ten minutes fast, started it; this tablet answers five before its clock gets there.
    await store.ingest(
      [
        fromOtherDevice(
          'festival.started',
          { festivalId: first.id, kind: first.kind, occurrence: 1 },
          env.clock.now() + 10 * 60_000,
          CHILD_G2,
        ),
      ],
      { source: 'server' },
    );
    for (let k = 0; k < 5; k++) {
      env.clock.advance(1000);
      await store.append(
        'festival.item',
        { festivalId: first.id, occurrence: 1, itemId: `slow:${k}` },
        { childId: CHILD_K },
      );
    }
    expect((await store.island()).festival.active?.done).toEqual(Array(5).fill(CHILD_K));
    // And after the projections are rebuilt from the log.
    store.close();
    const again = await env.open();
    open.push(again);
    expect((await again.island()).festival.active?.done).toEqual(Array(5).fill(CHILD_K));
  });
});

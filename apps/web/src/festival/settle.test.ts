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
    expect(await settleFestival(store, gameData, CHILD_K)).toBeNull();
    expect(await ofType(store, 'festival.started')).toHaveLength(0);
  });

  it('starts the first entry once, however often (and however concurrently) it settles', async () => {
    const first = gameData.festivals[0];
    if (!first) throw new Error('the game data has festivals');
    const { store } = await family(first.everyDaysOfPlay);
    const [a, b] = await Promise.all([
      settleFestival(store, gameData, CHILD_K),
      settleFestival(store, gameData, CHILD_G2),
    ]);
    expect(a).toMatchObject({ kind: 'start', occurrence: 1 });
    expect(b).toEqual(a);
    expect(await settleFestival(store, gameData, CHILD_K)).toBeNull();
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
    await settleFestival(store, gameData, CHILD_K);
    // Nine items here, the tenth from Ben's tablet, offline until now.
    for (let k = 0; k < FESTIVAL_ITEMS - 1; k++)
      await store.append(
        'festival.item',
        { festivalId: first.id, occurrence: 1, itemId: `here:${k}` },
        { childId: CHILD_K },
      );
    expect(await settleFestival(store, gameData, CHILD_K)).toBeNull();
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

    expect(await settleFestival(store, gameData, CHILD_K)).toMatchObject({
      kind: 'complete',
      occurrence: 1,
    });
    expect(await settleFestival(store, gameData, CHILD_K)).toBeNull();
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
});

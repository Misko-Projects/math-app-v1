// @vitest-environment node
// The wind-down recap over the real store (#22 part 4): what a child made and built in one
// session, and the line that says it.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import { type AnyEventEnvelope, type Plot, storedTime } from '@number-island/shared';
import { afterEach, describe, expect, it } from 'vitest';
import type { DataStore } from '@/data/store';
import {
  CHILD_G2,
  CHILD_K,
  fixtureContent,
  profile,
  testClockIds,
  testEnv,
} from '@/data/store.test-support';
import { emptyRecap, recapPhrases, sessionRecap } from './recap';

const { gameData } = fixtureContent();

const open: DataStore[] = [];
afterEach(() => {
  for (const s of open.splice(0)) s.close();
});

const made = (sessionId: string, materials: Record<string, number>) => ({
  sessionId,
  requestId: `r-${sessionId}`,
  workshopId: 'practice-pier',
  materials,
});

describe('the wind-down recap (06 §2)', () => {
  it("is this child's session: its products, and what the child built since it began", async () => {
    const env = testEnv(testClockIds);
    const store = await env.open();
    const { deviceId } = await store.device();
    open.push(store);
    await store.putProfile(profile(CHILD_K, 'K', 'Ada'));
    await store.putProfile(profile(CHILD_G2, '2', 'Ben'));
    // Yesterday, and the sibling: neither is in today's recap.
    await store.append('material.produced', made('old', { stone: 9 }), { childId: CHILD_K });
    await store.append(
      'building.placed',
      { instanceId: 'shell-cottage', buildingId: 'shell-cottage', plot: [3, 4] },
      { childId: CHILD_K },
    );
    env.clock.advance(24 * 60 * 60_000);
    const session = { sessionId: 'today', startedAt: env.clock.now() };
    await store.append('material.produced', made('today', { stone: 3 }), { childId: CHILD_K });
    await store.append('material.produced', made('today', { stone: 2, light: 4 }), {
      childId: CHILD_K,
    });
    await store.append('material.produced', made('bens', { plank: 7 }), { childId: CHILD_G2 });
    await store.append('road.extended', { to: 1 }, { childId: CHILD_K });
    await store.append('road.extended', { to: 2 }, { childId: CHILD_K });
    await store.append(
      'building.placed',
      { instanceId: 'ten-boat-dock', buildingId: 'ten-boat-dock', plot: [1, 2] },
      { childId: CHILD_K },
    );
    await store.append(
      'building.upgraded',
      { instanceId: 'shell-cottage', level: 2 },
      { childId: CHILD_K },
    );
    await store.append(
      'building.upgraded',
      { instanceId: 'ten-boat-dock', level: 2 },
      { childId: CHILD_K },
    );
    await store.append(
      'building.placed',
      { instanceId: 'lantern-grove', buildingId: 'lantern-grove', plot: [6, 2] },
      { childId: CHILD_G2 },
    );

    const recap = sessionRecap(
      await store.events(),
      gameData,
      CHILD_K,
      session,
      deviceId,
      env.clock.now(),
    );
    expect(recap).toEqual({
      made: { stone: 5, light: 4 },
      built: ['ten-boat-dock', 'shell-cottage'],
      stones: 2,
    });
    expect(emptyRecap(recap)).toBe(false);
    expect(recapPhrases(recap, gameData)).toEqual([
      { id: 'ui.winddown.made' },
      { number: 5 },
      { id: 'game.material.stone' },
      { number: 4 },
      { id: 'game.material.light' },
      { id: 'ui.winddown.built' },
      { id: 'game.building.ten-boat-dock' },
      { id: 'game.building.shell-cottage' },
      { number: 2 },
      { id: 'game.material.stone' },
      { id: 'ui.winddown.done' },
    ]);

    // Ben's session made planks and a grove; a session with nothing is the goodbye alone.
    const benSession = { sessionId: 'bens', startedAt: session.startedAt };
    const bens = sessionRecap(
      await store.events(),
      gameData,
      CHILD_G2,
      benSession,
      deviceId,
      env.clock.now(),
    );
    expect(bens).toEqual({ made: { plank: 7 }, built: ['lantern-grove'], stones: 0 });
    const later = { sessionId: 'later', startedAt: env.clock.now() + 1 };
    const none = sessionRecap(
      await store.events(),
      gameData,
      CHILD_K,
      later,
      deviceId,
      env.clock.now() + 1,
    );
    expect(emptyRecap(none)).toBe(true);
    expect(recapPhrases(none, gameData)).toEqual([{ id: 'ui.winddown.done' }]);
  });

  it('names a building in the session that built it only, though a sibling’s clock is ahead', async () => {
    const env = testEnv(testClockIds);
    const store = await env.open();
    open.push(store);
    const { deviceId } = await store.device();
    const start = env.clock.now();
    const ahead = start + 2 * 3_600_000;
    const place = (id: string, plot: Plot) => ({
      type: 'building.placed' as const,
      payload: { instanceId: id, buildingId: id, plot },
    });
    // A placement from a tablet two hours ahead, by the same child: none of it is built here.
    const theirs = {
      ...(await store.append('island.named', { name: 'Cove' }, { childId: CHILD_K })),
      ...{ id: testClockIds(() => ahead)(), ts: ahead },
      ...{ deviceId: '019a0000-0000-7000-8000-00000000d0d0', ...place('road-crew', [1, 1]) },
    };
    await store.ingest([theirs], { source: 'server' });
    const recap = async (sessionId: string, startedAt: number) =>
      sessionRecap(
        await store.events(),
        gameData,
        CHILD_K,
        { sessionId, startedAt },
        deviceId,
        env.clock.now(),
      ).built;
    env.clock.advance(60_000);
    const [built] = await store.appendBatch([place('shell-cottage', [3, 4])], { childId: CHILD_K });
    expect(built?.ts).toBe(theirs.ts + 1);
    // One the same child placed on another tablet in the meantime, with its clock right.
    const at = env.clock.now();
    const elsewhere = { ...theirs, ...place('lantern-grove', [6, 2]), ts: at };
    await store.ingest([{ ...elsewhere, id: testClockIds(() => at)() }], { source: 'server' });
    expect(await recap('one', start)).toEqual(['shell-cottage']);
    env.clock.advance(30 * 60_000);
    expect(await recap('two', env.clock.now())).toEqual([]);
  });

  it('after a clock 30 hours ahead: its own session names a building, the next one does not', () => {
    const [received, hour] = [1_800_000_000_000, 3_600_000];
    const written = received + 30 * hour;
    const e = {
      ...{ id: testClockIds(() => written)(), childId: CHILD_K, deviceId: 'd', ts: written },
      ...{ type: 'building.placed', payload: { buildingId: 'shell-cottage' } },
    } as unknown as AnyEventEnvelope;
    const built = (ts: number, startedAt: number, now: number) => {
      const stored = { ...e, ts, clientTs: written };
      return sessionRecap([stored], gameData, CHILD_K, { sessionId: 's', startedAt }, 'd', now)
        .built;
    };
    // What the server stores now, and what it stored before #358.
    for (const ts of [storedTime(e, received), received]) {
      // Synced in the middle of its session, then the clock is put right.
      expect(built(ts, written - 1, written + hour), `${ts}`).toEqual(['shell-cottage']);
      expect(built(ts, received + hour, received + 2 * hour), `${ts}`).toEqual([]);
    }
  });

  it('goes by the time of an event whose id holds none', async () => {
    const at = 1_800_000_000_000;
    const e = {
      ...{ id: '019b0000-0000-4000-8000-000000000001', childId: CHILD_K, deviceId: 'd', ts: at },
      ...{ type: 'building.placed', payload: { buildingId: 'shell-cottage' } },
    } as unknown as AnyEventEnvelope;
    const built = (startedAt: number) =>
      sessionRecap([e], gameData, CHILD_K, { sessionId: 's', startedAt }, 'D', at + 1).built;
    expect([built(at), built(at + 1)]).toEqual([['shell-cottage'], []]);
  });

  it('every line the recap can say is a narration line', () => {
    const narration = compileContent(readContentFiles()).content?.narration ?? {};
    for (const key of [
      'ui.winddown.made',
      'ui.winddown.built',
      'ui.winddown.done',
      ...gameData.materials.map((m) => m.name),
      ...gameData.buildings.map((b) => `game.building.${b.id}`),
    ])
      expect(narration[key], key).toBeDefined();
  });
});

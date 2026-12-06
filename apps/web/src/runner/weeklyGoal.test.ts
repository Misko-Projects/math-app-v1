import type { ChildId, EventPayloads, WorkshopId } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { CHILD_K, profile, testEnv } from '@/data/store.test-support';
import { jarCount } from '@/island/WeeklyJar';
import { appendRequestCompleted } from './weeklyGoal';

const child = CHILD_K as ChildId;
const done = (requestId: string, items = 3): EventPayloads['request.completed'] => ({
  sessionId: 'session-1',
  requestId,
  workshopId: 'practice-pier' as WorkshopId,
  items,
  firstTryCorrect: items,
  endedEarly: false,
});

async function open() {
  const env = testEnv();
  const store = await env.open();
  await store.putProfile(profile(CHILD_K, 'K'));
  return { env, store };
}

const shells = async (store: Awaited<ReturnType<typeof open>>['store']) =>
  (await store.events()).filter((e) => e.type === 'goal.progress');

describe('one shell per helped Pebbling, exactly once (#25)', () => {
  it('writes the shell with its request.completed, in the family week', async () => {
    const { store } = await open();
    // testClock: Wednesday 2026-11-18 15:00 UTC, 09:00 in the fixture family's Chicago.
    expect((await appendRequestCompleted(store, child, done('r1'))).counted).toBe(true);
    const goals = await shells(store);
    expect(goals).toHaveLength(1);
    expect(goals[0]?.payload).toEqual({
      weekStart: '2026-11-16',
      delta: 1,
      requestId: 'r1',
      target: 5,
    });
    const completed = (await store.events()).filter((e) => e.type === 'request.completed');
    expect(completed).toHaveLength(1);
    // One transaction: the two events carry one timestamp.
    expect(completed[0]?.ts).toBe(goals[0]?.ts);
    expect((await store.goals()).byChild[child.toLowerCase()]?.progress).toBe(1);
  });

  it('a second finish of the same request (a retry, a new runner after a reload) adds no shell', async () => {
    const { store } = await open();
    expect((await appendRequestCompleted(store, child, done('r1'))).counted).toBe(true);
    expect((await appendRequestCompleted(store, child, done('r1'))).counted).toBe(false);
    expect(await shells(store)).toHaveLength(1);
    expect((await store.goals()).byChild[child.toLowerCase()]?.progress).toBe(1);
  });

  it('two finishes of one request racing each other write one shell', async () => {
    const { store } = await open();
    const both = await Promise.all([
      appendRequestCompleted(store, child, done('r1')),
      appendRequestCompleted(store, child, done('r1')),
    ]);
    expect(both.filter((r) => r.counted)).toHaveLength(1);
    expect(await shells(store)).toHaveLength(1);
  });

  it('every request with an answer counts, however it ended; one with none does not', async () => {
    const { store } = await open();
    await appendRequestCompleted(store, child, { ...done('r1'), endedEarly: true });
    await appendRequestCompleted(store, child, done('r2', 1));
    expect((await appendRequestCompleted(store, child, done('r3', 0))).counted).toBe(false);
    expect(
      (await shells(store)).map((e) => (e.payload as { requestId: string }).requestId),
    ).toEqual(['r1', 'r2']);
  });

  it('a failed write keeps nothing, and the next try writes both', async () => {
    const { store } = await open();
    const failing = {
      ...store,
      append: store.append,
      now: store.now,
      familySettings: store.familySettings,
      db: store.db,
      appendBatch: () => Promise.reject(new Error('the write failed')),
    };
    await expect(appendRequestCompleted(failing, child, done('r1'))).rejects.toThrow();
    expect(await store.events()).toHaveLength(0);
    expect((await appendRequestCompleted(store, child, done('r1'))).counted).toBe(true);
    expect(await shells(store)).toHaveLength(1);
  });

  it("a sibling's shell for another request is not this one's", async () => {
    const { store } = await open();
    await store.putProfile(profile('019a0000-0000-7000-8000-00000000c002', '2'));
    await appendRequestCompleted(
      store,
      '019a0000-0000-7000-8000-00000000c002' as ChildId,
      done('r1'),
    );
    expect((await appendRequestCompleted(store, child, done('r1'))).counted).toBe(true);
    expect(await shells(store)).toHaveLength(2);
  });
});

describe('which shell filled the jar is decided with its write (#25 review)', () => {
  // A kindergartner's weekly goal is 5: the jar has five places.
  const synced = (store: Awaited<ReturnType<typeof open>>['store'], requestId: string) =>
    store.append(
      'goal.progress',
      { weekStart: '2026-11-16', delta: 1, requestId },
      { childId: child },
    );

  it('the fifth shell fills it; a sixth that syncs in later does not take the card away', async () => {
    const { store } = await open();
    for (const r of ['a', 'b', 'c', 'd'])
      expect((await appendRequestCompleted(store, child, done(r))).jarFilled).toBeNull();
    const fifth = await appendRequestCompleted(store, child, done('e'));
    expect(fifth.jarFilled).toEqual({ places: 5, shells: 5 });
    // A paired tablet's shell lands while the child is still on the summary screen.
    await synced(store, 'from-the-other-tablet');
    expect(fifth.jarFilled).toEqual({ places: 5, shells: 5 });
    // And the next one adds a shell to a full jar: no second card this week.
    expect((await appendRequestCompleted(store, child, done('f'))).jarFilled).toBeNull();
  });

  it('a shell that syncs in after this one does not make this one the filler', async () => {
    const { store } = await open();
    for (const r of ['a', 'b', 'c']) await appendRequestCompleted(store, child, done(r));
    const fourth = await appendRequestCompleted(store, child, done('d'));
    await synced(store, 'from-the-other-tablet');
    expect(fourth.jarFilled).toBeNull();
    expect((await store.goals()).byChild[child.toLowerCase()]?.progress).toBe(5);
  });

  describe('a parent changes the weekly goal mid-week (#23)', () => {
    const setGoal = async (store: Awaited<ReturnType<typeof open>>['store'], weeklyGoal: number) =>
      store.putSettings({
        key: `child:${child}`,
        value: { ...(await store.childSettings(child)), weeklyGoal },
      });
    const jar = async (store: Awaited<ReturnType<typeof open>>['store']) => {
      const goals = await store.goals();
      const { weeklyGoal } = await store.childSettings(child);
      return {
        count: jarCount(goals, child, weeklyGoal, store.now(), 'America/Chicago'),
        met: goals.byChild[child.toLowerCase()]?.met,
      };
    };

    it('raised after the jar filled: it stays full, with no second full-jar moment', async () => {
      const { store } = await open();
      for (const r of ['a', 'b', 'c', 'd']) await appendRequestCompleted(store, child, done(r));
      expect((await appendRequestCompleted(store, child, done('e'))).jarFilled).toEqual({
        places: 5,
        shells: 5,
      });
      await setGoal(store, 8);
      expect(await jar(store)).toEqual({ count: { places: 5, shells: 5 }, met: true });
      for (const r of ['f', 'g', 'h'])
        expect((await appendRequestCompleted(store, child, done(r))).jarFilled).toBeNull();
      expect(await jar(store)).toEqual({ count: { places: 8, shells: 8 }, met: true });
    });

    it('raised before the jar filled: the new places at once, and it fills at the new goal', async () => {
      const { store } = await open();
      for (const r of ['a', 'b', 'c']) await appendRequestCompleted(store, child, done(r));
      await setGoal(store, 8);
      expect(await jar(store)).toEqual({ count: { places: 8, shells: 3 }, met: false });
      for (const r of ['d', 'e', 'f', 'g'])
        expect((await appendRequestCompleted(store, child, done(r))).jarFilled).toBeNull();
      expect((await appendRequestCompleted(store, child, done('h'))).jarFilled).toEqual({
        places: 8,
        shells: 8,
      });
      expect((await jar(store)).met).toBe(true);
    });

    it('lowered below the shells already in: the jar looks full at once; the week counts as met from the next shell, which brings no moment', async () => {
      const { store } = await open();
      await setGoal(store, 8);
      for (const r of ['a', 'b', 'c', 'd', 'e'])
        await appendRequestCompleted(store, child, done(r));
      await setGoal(store, 3);
      // Those five shells were earned under a goal of 8, which none reached.
      expect(await jar(store)).toEqual({ count: { places: 3, shells: 5 }, met: false });
      expect((await appendRequestCompleted(store, child, done('f'))).jarFilled).toBeNull();
      expect(await jar(store)).toEqual({ count: { places: 3, shells: 6 }, met: true });
    });

    it('raised after an update, over shells written before shells recorded their goal: the jar stays full, no second moment (#23 review)', async () => {
      const { store } = await open();
      // Five shells from the previous version, without `target`, at the kindergarten default 5.
      for (const r of ['a', 'b', 'c', 'd', 'e']) await synced(store, r);
      expect(await jar(store)).toEqual({ count: { places: 5, shells: 5 }, met: true });
      await setGoal(store, 6);
      expect(await jar(store)).toEqual({ count: { places: 5, shells: 5 }, met: true });
      expect((await appendRequestCompleted(store, child, done('f'))).jarFilled).toBeNull();
      expect(await jar(store)).toEqual({ count: { places: 6, shells: 6 }, met: true });
    });
  });

  it("last week's shells do not count toward this week's jar", async () => {
    const { store } = await open();
    for (const r of ['a', 'b', 'c', 'd'])
      await store.append(
        'goal.progress',
        { weekStart: '2026-11-09', delta: 1, requestId: `last-${r}` },
        { childId: child },
      );
    expect((await appendRequestCompleted(store, child, done('e'))).jarFilled).toBeNull();
  });
});

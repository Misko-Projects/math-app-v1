// @vitest-environment node
// A grown-up's gifts and milestones on the child's home (#25 slice 4), over the real store: which
// gifts wait for whom, one `gift.opened` per gift on a device however often it is tapped, what the
// one chest says, and that a milestone is reached once, by the family's facts.

import * as engine from '@number-island/engine';
import type { AnyEventEnvelope, ChildId, UnlockRule } from '@number-island/shared';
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
import {
  CHEST_TELLS,
  chestLines,
  openGift,
  readWaitingGifts,
  sayOncePerVisit,
  settleMilestones,
  waitingGifts,
  waitingMilestones,
  whenLine,
} from './treats';

const { graph } = fixtureContent();
const open: DataStore[] = [];
afterEach(() => {
  for (const s of open.splice(0)) s.close();
});

async function family() {
  const store = await testEnv().open();
  open.push(store);
  await store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await store.putProfile(profile(CHILD_G2, '2', 'Ben'));
  return store;
}

const leave = (store: DataStore, giftId: string, toChildId: string | null, message = 'Hi') =>
  store.append(
    'gift.left',
    { giftId, toChildId, decorId: 'star-balloon', message },
    { childId: null },
  );

describe('waiting gifts', () => {
  it('a gift for everyone waits for each child until someone opens it; a named gift for its child', async () => {
    const store = await family();
    await leave(store, 'all', null);
    await leave(store, 'ada', CHILD_K.toUpperCase());
    expect((await readWaitingGifts(store, CHILD_K)).map((g) => g.giftId)).toEqual(['all', 'ada']);
    expect((await readWaitingGifts(store, CHILD_G2)).map((g) => g.giftId)).toEqual(['all']);
    expect(await openGift(store, CHILD_G2 as ChildId, 'all')).toBe(true);
    expect((await readWaitingGifts(store, CHILD_K)).map((g) => g.giftId)).toEqual(['ada']);
    expect(await readWaitingGifts(store, CHILD_G2)).toEqual([]);
  });

  it('a family gift stays opened, its decoration kept, when the child who opened it is removed', async () => {
    const store = await family();
    await leave(store, 'all', null);
    expect(await openGift(store, CHILD_K as ChildId, 'all')).toBe(true);
    const [opened] = await store.eventsOfType(['gift.opened']);
    expect(opened?.childId).toBeNull();
    expect(opened?.payload).toEqual({ giftId: 'all', openedBy: CHILD_K });
    // An opening written the old way, as Ada's own event, goes with her (the hazard fixed here).
    await leave(store, 'old', null);
    await store.append('gift.opened', { giftId: 'old' }, { childId: CHILD_K as ChildId });
    // The parent removes Ada: her events are purged; the family's opening is not hers.
    const tomb = {
      id: '019c0000-0000-7000-8000-0000000000aa',
      familyId: FAMILY,
      childId: null,
      deviceId: FAMILY,
      ts: store.now() + 1000,
      type: 'child.deleted',
      v: 1,
      payload: { childId: CHILD_K },
      contentVersion: 'server',
    } as unknown as AnyEventEnvelope;
    await store.ingest([tomb], { source: 'server' });
    expect(await store.eventsOfType(['gift.opened'])).toHaveLength(1);
    expect((await readWaitingGifts(store, CHILD_G2)).map((g) => g.giftId)).toEqual(['old']);
    expect((await store.island()).giftsPending).toEqual(['old']);
    expect((await store.collection()).decorOwned['star-balloon']).toBe(1);
  });

  it('a sibling can open a family gift that a removed child’s tablet opened after the removal', async () => {
    const store = await family();
    await leave(store, 'all', null);
    const base = { familyId: FAMILY, childId: null, v: 1 };
    const tomb = {
      ...base,
      id: '019c0000-0000-7000-8000-0000000000ab',
      deviceId: FAMILY,
      ts: store.now() + 1000,
      type: 'child.deleted',
      payload: { childId: CHILD_K },
      contentVersion: 'server',
    } as unknown as AnyEventEnvelope;
    // Ada's offline tablet opened it after she was removed; sync brings both here.
    const late = {
      ...base,
      id: '019c0000-0000-7000-8000-0000000000ac',
      deviceId: '019c0000-0000-7000-8000-0000000000dd',
      ts: store.now() + 2000,
      type: 'gift.opened',
      payload: { giftId: 'all', openedBy: CHILD_K },
      contentVersion: (await store.eventsOfType(['gift.left']))[0]?.contentVersion,
    } as unknown as AnyEventEnvelope;
    await store.ingest([tomb, late], { source: 'server' });
    expect((await readWaitingGifts(store, CHILD_G2)).map((g) => g.giftId)).toEqual(['all']);
    expect(await openGift(store, CHILD_G2 as ChildId, 'all')).toBe(true);
    expect(await openGift(store, CHILD_G2 as ChildId, 'all')).toBe(false);
    expect(await readWaitingGifts(store, CHILD_G2)).toEqual([]);
    expect((await store.island()).giftsPending).toEqual([]);
    expect((await store.collection()).decorOwned['star-balloon']).toBe(1);
  });

  it('one gift.opened per gift however often it is tapped, also at once', async () => {
    const store = await family();
    await leave(store, 'g', CHILD_K);
    const results = await Promise.all([
      openGift(store, CHILD_K as ChildId, 'g'),
      openGift(store, CHILD_K as ChildId, 'g'),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await openGift(store, CHILD_K as ChildId, 'g')).toBe(false);
    expect(await store.eventsOfType(['gift.opened'])).toHaveLength(1);
    expect((await store.collection()).decorOwned['star-balloon']).toBe(1);
  });

  it('an opened gift stays opened in a log read in any order', () => {
    const e = (type: string, payload: object, ts: number) =>
      ({ id: `e${ts}`, type, payload, ts, childId: null }) as unknown as AnyEventEnvelope;
    const opened = e('gift.opened', { giftId: 'g' }, 1);
    const left = e('gift.left', { giftId: 'g', toChildId: null, decorId: null, message: null }, 2);
    expect(waitingGifts([opened, left], CHILD_K)).toEqual([]);
    expect(waitingGifts([left], CHILD_K)).toEqual([
      { giftId: 'g', decorId: null, message: null, forEveryone: true },
    ]);
  });

  it('a family gift opened by a child after that child was removed still waits for the others', () => {
    const e = (type: string, payload: object, ts: number) =>
      ({ id: `e${ts}`, type, payload, ts, childId: null }) as unknown as AnyEventEnvelope;
    const left = e('gift.left', { giftId: 'g', toChildId: null, decorId: null, message: null }, 1);
    const gone = e('child.deleted', { childId: 'gone-child' }, 5);
    const lateOpen = e('gift.opened', { giftId: 'g', openedBy: 'gone-child' }, 9);
    expect(waitingGifts([lateOpen, gone, left], CHILD_K)).toHaveLength(1);
    const earlyOpen = e('gift.opened', { giftId: 'g', openedBy: 'gone-child' }, 3);
    expect(waitingGifts([earlyOpen, gone, left], CHILD_K)).toEqual([]);
  });

  it('a reach names the definition it was earned under', async () => {
    const store = await family();
    await store.append(
      'milestone.defined',
      { milestoneId: 'm1', label: 'Picnic', trigger: { building: 'shell-cottage' } },
      { childId: null },
    );
    await store.append(
      'building.placed',
      { instanceId: 'shell-cottage', buildingId: 'shell-cottage', plot: [3, 4] },
      { childId: CHILD_K as ChildId },
    );
    expect(await settleMilestones(engine, store, graph)).toEqual(['m1']);
    const [r] = await store.eventsOfType(['milestone.reached']);
    expect(r?.payload).toEqual({
      milestoneId: 'm1',
      label: 'Picnic',
      trigger: { building: 'shell-cottage' },
    });
  });
});

describe('the one chest', () => {
  const m = (label: string, trigger: UnlockRule) => ({ label, trigger });

  it('tells the first two in the order they were set, then one closing line', () => {
    const lines = chestLines([
      m('Pancakes', { building: 'shell-cottage' }),
      m('Zoo', { building: 'ten-boat-dock', level: 2 }),
      m('Park', { masteredCount: 9 }),
    ]);
    expect(lines).toEqual([
      { key: 'ui.milestone.closed' },
      { key: 'ui.milestone.when-built', building: 'shell-cottage' },
      { text: 'Pancakes' },
      { key: 'ui.milestone.when-level', vars: { n: 2 }, building: 'ten-boat-dock' },
      { text: 'Zoo' },
      { key: 'ui.milestone.more' },
    ]);
    expect(CHEST_TELLS).toBe(2);
    expect(chestLines([m('Park', { masteredCount: 9 })])).toEqual([
      { key: 'ui.milestone.closed' },
      { key: 'ui.milestone.when-count' },
      { text: 'Park' },
    ]);
    expect(whenLine({ skill: 'CNT.01' as never, atLeast: 'mastered' })).toEqual({
      key: 'ui.milestone.when-skill',
    });
  });

  it('waits only for milestones not reached, in the order they were set', () => {
    const t = { building: 'shell-cottage' } as const;
    expect(
      waitingMilestones({
        milestones: {
          b: { label: 'B', trigger: t, reachedTs: null },
          a: { label: 'A', trigger: t, reachedTs: 5 },
          c: { label: 'C', trigger: t, reachedTs: null },
        },
      }).map((x) => x.id),
    ).toEqual(['b', 'c']);
  });

  it('a line is said once per visit', () => {
    expect(sayOncePerVisit('s1', 'gift')).toBe(true);
    expect(sayOncePerVisit('s1', 'gift')).toBe(false);
    expect(sayOncePerVisit('s2', 'gift')).toBe(true);
  });
});

describe('settling milestones', () => {
  it('reaches a milestone once its rule holds, once, by whichever child', async () => {
    const store = await family();
    await store.append(
      'milestone.defined',
      { milestoneId: 'm1', label: 'Pancakes', trigger: { skill: 'CPS.04', atLeast: 'mastered' } },
      { childId: null },
    );
    await store.append(
      'milestone.defined',
      { milestoneId: 'm2', label: 'Zoo', trigger: { masteredCount: 50 } },
      { childId: null },
    );
    expect(await settleMilestones(engine, store, graph)).toEqual([]);
    // A grown-up marks it learned for Ben: the family's facts now hold it.
    await store.append('skill.override', { skillId: 'CPS.04', to: 'mastered' } as never, {
      childId: CHILD_G2,
    });
    const [a, b] = await Promise.all([
      settleMilestones(engine, store, graph),
      settleMilestones(engine, store, graph),
    ]);
    expect([...a, ...b]).toEqual(['m1']);
    expect(await settleMilestones(engine, store, graph)).toEqual([]);
    const island = await store.island();
    expect(island.milestones.m1?.reachedTs).not.toBeNull();
    expect(island.milestones.m2?.reachedTs).toBeNull();
  });
});

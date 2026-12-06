import type { ChildId, SkillId } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { CHILD_K, testEnv } from '@/data/store.test-support';
import { settleBadges } from './badges';
import { requestMoments } from './requestMoments';

const CHILD = CHILD_K as ChildId;
const ADD = 'ADD.01' as SkillId;
const CNT = 'CNT.04' as SkillId;

/** A real store whose child has `mastered` skills (marked by a parent: no badges yet). */
async function store(mastered: SkillId[]) {
  const s = await testEnv().open();
  for (const skillId of mastered)
    await s.append('skill.override', { skillId, to: 'mastered' }, { childId: CHILD });
  const badges = async () =>
    ((await s.collection()).badges[CHILD.toLowerCase() as ChildId] ?? []).map((b) => b.skillId);
  return { store: s, badges };
}

describe('a request’s moments (#25 review)', () => {
  it('the island’s own badge pass writing the badge first does not take the card away', async () => {
    const { store: s, badges } = await store([ADD]);
    // The island opened and settled its badges before the request's result was handled.
    expect(await settleBadges(s, CHILD)).toEqual([ADD]);
    const moments = await requestMoments(
      s,
      CHILD,
      { workshopId: 'bakery' as never },
      { mastered: [ADD] },
    );
    expect(moments).toMatchObject({ mastered: [ADD], workshopId: 'bakery' });
    expect(await badges()).toEqual([ADD]);
  });

  it('the request’s own badge is written before its card; the others follow in the background', async () => {
    const { store: s, badges } = await store([ADD, CNT]);
    const moments = await requestMoments(
      s,
      CHILD,
      { workshopId: 'bakery' as never },
      { mastered: [CNT] },
    );
    expect(moments.mastered).toEqual([CNT]);
    expect(await badges()).toContain(CNT);
    // The background pass: a full pass queued after it sees nothing left.
    expect(await settleBadges(s, CHILD)).toEqual([]);
    expect((await badges()).sort()).toEqual([ADD, CNT]);
  });

  it('a skill mastered elsewhere (a sync, an override) gets its badge but no card', async () => {
    const { store: s, badges } = await store([ADD, CNT]);
    // The runner saw no attempt of its own master anything.
    const moments = await requestMoments(
      s,
      CHILD,
      { workshopId: 'bakery' as never },
      { mastered: [] },
    );
    expect(moments.mastered).toBeUndefined();
    await settleBadges(s, CHILD);
    expect((await badges()).sort()).toEqual([ADD, CNT]);
  });

  it('the jar a request filled is the one its write decided, read from nothing later', async () => {
    const { store: s } = await store([]);
    const moments = await requestMoments(
      s,
      CHILD,
      { workshopId: 'bakery' as never },
      { jarFilled: { places: 5, shells: 5 } },
    );
    expect(moments.jarFilled).toEqual({ places: 5, shells: 5 });
  });
});

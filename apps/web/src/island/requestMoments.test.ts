import type { ChildId, CollectionState, LearnerState, SkillId } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { settleBadges } from './badges';
import { requestMoments } from './requestMoments';

const CHILD = '019a0000-0000-7000-8000-00000000c001' as ChildId;
const ADD = 'ADD.01' as SkillId;
const CNT = 'CNT.04' as SkillId;

/** A learner with `mastered` skills, and a collection that folds the badges appended. */
function store(mastered: SkillId[]) {
  const have: SkillId[] = [];
  const state = {
    skills: Object.fromEntries(mastered.map((s) => [s, { masteredAt: 5, override: null }])),
  } as unknown as LearnerState;
  return {
    have,
    store: {
      skillStates: async () => state,
      collection: async () =>
        ({
          badges: { [CHILD.toLowerCase()]: have.map((skillId) => ({ skillId, ts: 1 })) },
        }) as unknown as CollectionState,
      append: async (_type: string, payload: { id: string }) => {
        have.push(payload.id as SkillId);
        return {} as never;
      },
    } as unknown as Parameters<typeof requestMoments>[0],
  };
}

describe('a request’s moments (#25 review)', () => {
  it('the island’s own badge pass writing the badge first does not take the card away', async () => {
    const { store: s, have } = store([ADD]);
    // The island opened and settled its badges before the request's result was handled.
    expect(await settleBadges(s, CHILD)).toEqual([ADD]);
    const moments = await requestMoments(
      s,
      CHILD,
      { workshopId: 'bakery' as never },
      {
        mastered: [ADD],
      },
    );
    expect(moments).toMatchObject({ mastered: [ADD], workshopId: 'bakery' });
    expect(have).toEqual([ADD]);
  });

  it('a skill mastered elsewhere (a sync, an override) gets its badge here but no card', async () => {
    const { store: s, have } = store([ADD, CNT]);
    // The runner saw no attempt of its own master anything.
    const moments = await requestMoments(
      s,
      CHILD,
      { workshopId: 'bakery' as never },
      {
        mastered: [],
      },
    );
    expect(moments.mastered).toBeUndefined();
    expect(have.sort()).toEqual([ADD, CNT]);
  });

  it('the jar a request filled is the one its write decided, read from nothing later', async () => {
    const { store: s } = store([]);
    const moments = await requestMoments(
      s,
      CHILD,
      { workshopId: 'bakery' as never },
      {
        jarFilled: { places: 5, shells: 5 },
      },
    );
    expect(moments.jarFilled).toEqual({ places: 5, shells: 5 });
  });
});

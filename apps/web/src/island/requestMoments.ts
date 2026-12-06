// What a finished request brings to the home's moments (#25). Both are decided where they happen,
// never read back later: the skills this request's own answers mastered (the runner saw its attempt
// set `masteredAt`), and whether its shell filled the week's jar (decided in the shell's write).
// The request's own badges are written here first (`settleBadges` with `only`), so the card's
// badge is in the collection when it shows; any other owed badge follows in the background, in
// chunks. Which pass writes a badge does not matter: the card still shows.

import type { ChildId, PlannedRequest, SkillId } from '@number-island/shared';
import type { DataStore } from '@/data/store';
import type { RequestSummary } from '@/runner/TaskRunner';
import { settleBadges } from './badges';
import type { RequestMoments } from './hub';

type Store = Pick<DataStore, 'skillStates' | 'collection' | 'appendBatch' | 'db'>;

/**
 * The skills of `mastered` the child learns for the first time: a skill whose badge is older than
 * its `masteredAt` was learned before (then placement was started again, #23 slice 5, and the
 * runner saw it mastered anew). Its badge stays, and it brings no second mastery card.
 */
async function firstMasteries(
  store: Store,
  childId: ChildId,
  mastered: readonly SkillId[],
): Promise<SkillId[]> {
  if (mastered.length === 0) return [];
  const [state, collection] = await Promise.all([store.skillStates(childId), store.collection()]);
  const badges = collection.badges[childId.toLowerCase() as ChildId] ?? [];
  return mastered.filter((s) => {
    const at = state?.skills[s]?.masteredAt ?? null;
    return !badges.some((b) => b.skillId === s && (at === null || b.ts < at));
  });
}

export async function requestMoments(
  store: Store,
  childId: ChildId,
  request: Pick<PlannedRequest, 'workshopId'>,
  summary: Pick<RequestSummary, 'mastered' | 'jarFilled'>,
): Promise<RequestMoments> {
  const mastered = await firstMasteries(store, childId, summary.mastered ?? []);
  // This request's badges first, so the card's badge is in the collection when it shows.
  if (mastered.length > 0) await settleBadges(store, childId, { only: mastered });
  // The rest (a parent's marks, a sync) silently, in chunks; the island's next open settles again
  // if this one fails.
  void settleBadges(store, childId).catch(() => {});
  return {
    workshopId: request.workshopId,
    ...(mastered.length > 0 ? { mastered } : {}),
    ...(summary.jarFilled ? { jarFilled: summary.jarFilled } : {}),
  };
}

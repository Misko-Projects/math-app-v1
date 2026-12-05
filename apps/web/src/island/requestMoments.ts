// What a finished request brings to the home's moments (#25): the badges of skills the child just
// mastered by playing it, and whether its shell filled the week's jar. Read once the request is
// written (its `request.completed`, its shell and the learner's verdict are in the log).

import type { ChildId, PlannedRequest, SkillId } from '@number-island/shared';
import type { DataStore } from '@/data/store';
import type { RequestSummary } from '@/runner/TaskRunner';
import { freshMastery, masteredSkills, settleBadges } from './badges';
import type { RequestResult } from './hub';
import { jarCount } from './WeeklyJar';

type Store = Pick<
  DataStore,
  'skillStates' | 'collection' | 'append' | 'goals' | 'settingsView' | 'now'
>;

/** The skills mastered when a request begins (what its end compares with). */
export async function masteredNow(store: Pick<DataStore, 'skillStates'>, childId: ChildId) {
  return new Set<SkillId>(masteredSkills(await store.skillStates(childId)));
}

export async function requestMoments(
  store: Store,
  childId: ChildId,
  request: Pick<PlannedRequest, 'tasks' | 'workshopId'>,
  summary: Pick<RequestSummary, 'goalCounted'> | null,
  masteredAtStart: ReadonlySet<SkillId>,
): Promise<Pick<RequestResult, 'workshopId' | 'mastered' | 'jarFilled'>> {
  const written = await settleBadges(store, childId);
  const after = await store.skillStates(childId);
  const mastered = freshMastery(written, request, masteredAtStart, after);
  let jarFilled: RequestResult['jarFilled'];
  if (summary?.goalCounted) {
    const [goals, settings] = await Promise.all([store.goals(), store.settingsView()]);
    const count = jarCount(
      goals,
      childId,
      settings.children[childId.toLowerCase() as ChildId]?.weeklyGoal ?? 6,
      store.now(),
      settings.family.timezone,
    );
    // This shell is the one that filled it: once per week (more shells leave it full).
    if (count.shells === count.places) jarFilled = count;
  }
  return {
    workshopId: request.workshopId,
    ...(mastered.length > 0 ? { mastered } : {}),
    ...(jarFilled ? { jarFilled } : {}),
  };
}

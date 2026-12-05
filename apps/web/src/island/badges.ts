// Mastery badges (05 §5 mastery moments; 02 §4.3 `CollectionState.badges`). The learner model
// marks a skill mastered (`masteredAt`); this pass writes `collection.unlocked { kind: 'badge' }`
// for every skill of the child that was ever mastered and has no badge yet. It is idempotent and it
// is the only code that writes a badge (a source guard test holds it). A skill that later needs
// review keeps its badge (the collection fold keeps the first badge per skill), and mastering it
// again writes nothing. It runs after each request and when the island opens; only a badge for the
// child's own fresh work after a request has a moment (`freshMastery`), the rest arrive silently.

import type { ChildId, LearnerState, PlannedRequest, SkillId } from '@number-island/shared';
import type { DataStore } from '@/data/store';

type Store = Pick<DataStore, 'skillStates' | 'collection' | 'append'>;

/** The skills of the child that have been mastered (`masteredAt` set), in id order. */
export function masteredSkills(state: LearnerState | null | undefined): SkillId[] {
  if (!state) return [];
  return (Object.keys(state.skills) as SkillId[])
    .filter((s) => state.skills[s]?.masteredAt != null)
    .sort();
}

/**
 * Writes the badges owed to `childId`, one pass at a time per store (a pass that starts while
 * another writes waits for it and reads again, so no badge is written twice by this tablet).
 * Returns the skills this pass wrote a badge for.
 */
export function settleBadges(store: Store, childId: ChildId): Promise<SkillId[]> {
  const before = passes.get(store) ?? Promise.resolve([]);
  const pass = before.catch(() => []).then(() => settlePass(store, childId));
  passes.set(store, pass);
  return pass;
}

const passes = new WeakMap<Store, Promise<SkillId[]>>();

async function settlePass(store: Store, childId: ChildId): Promise<SkillId[]> {
  const [state, collection] = await Promise.all([store.skillStates(childId), store.collection()]);
  const have = new Set(
    (collection.badges[childId.toLowerCase() as ChildId] ?? []).map((b) => b.skillId),
  );
  const written: SkillId[] = [];
  for (const skillId of masteredSkills(state)) {
    if (have.has(skillId)) continue;
    await store.append('collection.unlocked', { kind: 'badge', id: skillId }, { childId });
    written.push(skillId);
  }
  return written;
}

/**
 * The badges that have a moment: written by this tablet's pass right after a request the child
 * just finished, for a skill of that request that was not mastered when the request began and that
 * the child mastered by playing (a parent's override to mastered has a badge but no moment).
 */
export function freshMastery(
  written: readonly SkillId[],
  request: Pick<PlannedRequest, 'tasks'>,
  masteredAtStart: ReadonlySet<SkillId>,
  after: LearnerState | null | undefined,
): SkillId[] {
  const played = new Set(request.tasks.map((t) => t.skillId));
  return written.filter(
    (s) => played.has(s) && !masteredAtStart.has(s) && after?.skills[s]?.override !== 'mastered',
  );
}

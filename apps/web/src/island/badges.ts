// Mastery badges (05 §5 mastery moments; 02 §4.3 `CollectionState.badges`). The learner model
// marks a skill mastered (`masteredAt`); this pass writes `collection.unlocked { kind: 'badge' }`
// for every skill of the child that was ever mastered and has no badge yet. It is idempotent and it
// is the only code that writes a badge (a source guard test holds it). A skill that later needs
// review keeps its badge (the collection fold keeps the first badge per skill), and mastering it
// again writes nothing. It runs after each request and when the island opens. Which pass writes a
// badge does not decide its moment: a card shows for the skills a request's own answers mastered
// (`RequestSummary.mastered`, seen by the runner as it wrote the attempt); the rest arrive silently.

import type { ChildId, EventEnvelope, LearnerState, SkillId } from '@number-island/shared';
import type { DataStore } from '@/data/store';

type Store = Pick<DataStore, 'skillStates' | 'collection' | 'append'> &
  Partial<Pick<DataStore, 'appendBatch' | 'db'>>;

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
  const mastered = masteredSkills(state);
  const { appendBatch, db } = store;
  if (!appendBatch || !db) {
    // A thin store (tests): one append per badge.
    const written = mastered.filter((s) => !have.has(s));
    for (const id of written)
      await store.append('collection.unlocked', { kind: 'badge', id }, { childId });
    return written;
  }
  // The real store: every owed badge in ONE transaction (a child can have hundreds at once: a
  // parent's overrides, a sync), and what is owed is read again inside it, so a second pass (two
  // tabs, a sync landing mid-pass) can never write a badge twice.
  const me = childId.toLowerCase();
  let owed = mastered.filter((s) => !have.has(s));
  for (let tries = 0; tries < 3 && owed.length > 0; tries++) {
    const batch = owed;
    try {
      await appendBatch.call(
        store,
        batch.map((id) => ({
          type: 'collection.unlocked' as const,
          payload: { kind: 'badge' as const, id },
        })),
        {
          childId,
          guard: async () => {
            const now = await badgedIn(db, me);
            if (batch.some((s) => now.has(s))) throw new BadgedMeanwhile(now);
          },
        },
      );
      return batch;
    } catch (e) {
      if (!(e instanceof BadgedMeanwhile)) throw e;
      owed = mastered.filter((s) => !e.badged.has(s) && !have.has(s));
    }
  }
  return [];
}

class BadgedMeanwhile extends Error {
  constructor(readonly badged: Set<string>) {
    super('badged meanwhile');
  }
}

/** The skills the child has a badge event for in the log (read inside the write's transaction). */
async function badgedIn(db: DataStore['db'], me: string): Promise<Set<string>> {
  const unlocked = (await db.events
    .where('type')
    .equals('collection.unlocked')
    .toArray()) as EventEnvelope<'collection.unlocked'>[];
  return new Set(
    unlocked
      .filter((e) => e.childId?.toLowerCase() === me && e.payload.kind === 'badge')
      .map((e) => e.payload.id),
  );
}

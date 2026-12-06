// Mastery badges (05 §5 mastery moments; 02 §4.3 `CollectionState.badges`). The learner model
// marks a skill mastered (`masteredAt`); this pass writes `collection.unlocked { kind: 'badge' }`
// for every skill of the child that was ever mastered and has no badge yet. It is idempotent and it
// is the only code that writes a badge (a source guard test holds it). A skill that later needs
// review keeps its badge (the collection fold keeps the first badge per skill), and mastering it
// again writes nothing. Which pass writes a badge does not decide its moment: a card shows for the
// skills a request's own answers mastered (`RequestSummary.mastered`, seen by the runner as it
// wrote the attempt); the rest (a parent's marks, a sync) arrive silently.
//
// Many can be owed at once (a parent marking skills, a new tablet's first sync: up to every skill
// of the graph). They are written in small chunks, one short transaction each, yielding between
// chunks, so the island's own reads and writes are never held behind them (one transaction of
// about 248 badges left the request column empty for over 5 s, PR #196). The island starts the
// back-fill only once its first plan is on screen. Each chunk's transaction re-reads the child's
// badges (`badgeGuard`), so two passes, or two tablets, never write one skill twice from here.

import type { ChildId, EventEnvelope, LearnerState, SkillId } from '@number-island/shared';
import type { DataStore } from '@/data/store';

type Store = Pick<DataStore, 'skillStates' | 'collection' | 'appendBatch' | 'db'>;

/** Badges written per transaction. */
export const BADGE_CHUNK = 12;

/** The skills of the child that have been mastered (`masteredAt` set), in id order. */
export function masteredSkills(state: LearnerState | null | undefined): SkillId[] {
  if (!state) return [];
  return (Object.keys(state.skills) as SkillId[])
    .filter((s) => state.skills[s]?.masteredAt != null)
    .sort();
}

export interface SettleOptions {
  /**
   * Only these skills (a finished request's own masteries, so its card's badge is there when the
   * card shows). Such a pass does not wait for a back-fill under way; the guard keeps them apart.
   */
  only?: readonly SkillId[];
  /** Between chunks (default: give the page a turn). */
  pause?: () => Promise<void>;
}

/** A chunk found one of its skills already badged inside its transaction: nothing was written. */
class AlreadyBadged extends Error {}

/**
 * Writes the badges owed to `childId`, in chunks. Full passes run one at a time per store (a pass
 * that starts while another writes waits for it and reads again). Returns the skills this pass
 * wrote a badge for.
 */
export function settleBadges(
  store: Store,
  childId: ChildId,
  opts: SettleOptions = {},
): Promise<SkillId[]> {
  if (opts.only) return settlePass(store, childId, opts);
  const before = passes.get(store) ?? Promise.resolve([]);
  const pass = before.catch(() => []).then(() => settlePass(store, childId, opts));
  passes.set(store, pass);
  return pass;
}

const passes = new WeakMap<Store, Promise<SkillId[]>>();

/** One turn for the page: the island's reads, writes and frames go before the next chunk. */
function yieldToPage(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function owedBadges(
  store: Store,
  childId: ChildId,
  only: readonly SkillId[] | undefined,
): Promise<SkillId[]> {
  const [state, collection] = await Promise.all([store.skillStates(childId), store.collection()]);
  const have = new Set(
    (collection.badges[childId.toLowerCase() as ChildId] ?? []).map((b) => b.skillId),
  );
  const wanted = only ? new Set(only) : null;
  return masteredSkills(state).filter((s) => !have.has(s) && (!wanted || wanted.has(s)));
}

/** Inside the chunk's transaction: refuses the chunk when one of its skills has a badge now. */
async function badgeGuard(db: Store['db'], childId: ChildId, chunk: readonly SkillId[]) {
  const me = childId.toLowerCase();
  const want = new Set<string>(chunk);
  const unlocked = (await db.events
    .where('type')
    .equals('collection.unlocked')
    .toArray()) as EventEnvelope<'collection.unlocked'>[];
  for (const e of unlocked) {
    if (e.childId?.toLowerCase() === me && e.payload.kind === 'badge' && want.has(e.payload.id))
      throw new AlreadyBadged();
  }
}

async function settlePass(store: Store, childId: ChildId, opts: SettleOptions): Promise<SkillId[]> {
  const pause = opts.pause ?? yieldToPage;
  const written: SkillId[] = [];
  let owed = await owedBadges(store, childId, opts.only);
  // Each round writes a chunk or finds one already written elsewhere; the bound only guards
  // against a collection that never reflects what was written.
  for (let rounds = 2 * Math.ceil(owed.length / BADGE_CHUNK) + 2; owed.length > 0; rounds -= 1) {
    if (rounds <= 0) break;
    const chunk = owed.slice(0, BADGE_CHUNK);
    try {
      await store.appendBatch(
        chunk.map((id) => ({
          type: 'collection.unlocked' as const,
          payload: { kind: 'badge' as const, id },
        })),
        { childId, guard: () => badgeGuard(store.db, childId, chunk) },
      );
      written.push(...chunk);
    } catch (e) {
      if (!(e instanceof AlreadyBadged)) throw e;
    }
    owed = await owedBadges(store, childId, opts.only);
    if (owed.length > 0) await pause();
  }
  return written;
}

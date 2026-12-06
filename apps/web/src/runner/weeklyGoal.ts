// One shell per helped Pebbling, exactly once (05 §7 weekly goal; 02 §4.3 `goal.progress`). A
// request the child answered at least one item of counts, however it ended (a break, the wind-down
// or Home): the child helped. Its `goal.progress` is written in ONE transaction with the request's
// `request.completed` (a strand's mini-placement: with the card's payment, or with the completion
// a reload's settle writes), and the transaction's guard (`shellGuard`) refuses it when the log
// already holds a `goal.progress` for the same request (a retried finish, a new runner after a
// reload). The goals fold adds every event it sees, so only these writers write one, each through
// `shellGuard` (a source guard test holds it). The week is the Monday of the family's
// time zone (`weekStartOf`). The same guard reads the week's shells before this one, so whether
// this shell is the one that filled the jar is decided with the write, not read back later.

import type { ChildId, EventEnvelope, EventPayloads } from '@number-island/shared';
import { defaultChildSettings, weekMet, weekProgress, weekStartOf } from '@number-island/shared';
import type { DataStore } from '@/data/store';
import { jarPlaces } from './jarPlaces';

export { JAR_MAX_PLACES, jarPlaces } from './jarPlaces';

/** A jar this shell filled: what the full-jar moment shows. */
export interface JarFill {
  places: number;
  shells: number;
}

type ShellStore = Pick<DataStore, 'now' | 'familySettings' | 'childSettings' | 'db'>;

/** The store the write needs; a test's thin store may leave out the goal's parts. */
export type GoalStore = Pick<DataStore, 'append' | 'now'> &
  Partial<Pick<DataStore, 'appendBatch' | 'familySettings' | 'childSettings' | 'db'>>;

export class AlreadyCounted extends Error {}

/** The shell of `requestId` in this week of the family, and the child's jar's places. */
export async function shellOf(
  store: Omit<ShellStore, 'db'>,
  childId: ChildId,
  requestId: string,
): Promise<{ goal: EventPayloads['goal.progress']; places: number }> {
  const [{ timezone }, settings] = await Promise.all([
    store.familySettings(),
    store.childSettings(childId),
  ]);
  return {
    // The goal the shell is earned under: a later change of the goal never un-meets this week.
    goal: {
      weekStart: weekStartOf(store.now(), timezone),
      delta: 1,
      requestId,
      target: settings.weeklyGoal,
    },
    places: jarPlaces(settings.weeklyGoal),
  };
}

/**
 * Run inside the write's transaction: throws `AlreadyCounted` when the child has a shell for this
 * request, and otherwise says whether this shell is the one that fills the week's jar.
 */
export async function shellGuard(
  db: DataStore['db'],
  childId: ChildId,
  goal: EventPayloads['goal.progress'],
  places: number,
): Promise<JarFill | null> {
  const goals = (await db.events
    .where('type')
    .equals('goal.progress')
    .toArray()) as EventEnvelope<'goal.progress'>[];
  const me = childId.toLowerCase();
  const mine = goals.filter((e) => e.childId?.toLowerCase() === me);
  if (mine.some((e) => e.payload.requestId === goal.requestId)) throw new AlreadyCounted();
  const week = mine.filter((e) => e.payload.weekStart === goal.weekStart);
  const shells = week.map((e) => ({ ...e.payload, ts: e.ts, id: e.id }));
  // Each request once, as the goals fold counts it (two tablets may each have written a copy).
  const before = weekProgress(shells);
  // A week already met (a shell reached the goal it was earned under, `weekMet`) stays full:
  // raising the goal afterwards brings no second full-jar moment.
  // A shell with no recorded goal was earned before the goal could change: the grade's default.
  // The runner passes the profile's own id.
  const profile = await db.profiles.get(childId);
  if (weekMet(shells, profile ? defaultChildSettings(profile.grade).weeklyGoal : places))
    return null;
  return before < places && before + goal.delta >= places ? { places, shells: places } : null;
}

/**
 * Writes `request.completed` and, when the request counts and has no shell yet, its shell with it.
 * Returns whether this call wrote the shell, and the jar it filled, if it did.
 */
export async function appendRequestCompleted(
  store: GoalStore,
  childId: ChildId,
  payload: EventPayloads['request.completed'],
): Promise<{ counted: boolean; jarFilled: JarFill | null }> {
  const { appendBatch, familySettings, childSettings, db } = store;
  if (payload.items < 1 || !appendBatch || !familySettings || !childSettings || !db) {
    await store.append('request.completed', payload, { childId });
    return { counted: false, jarFilled: null };
  }
  const { goal, places } = await shellOf(
    {
      now: () => store.now(),
      familySettings: () => familySettings.call(store),
      childSettings: (c) => childSettings.call(store, c),
    },
    childId,
    payload.requestId,
  );
  let jarFilled: JarFill | null = null;
  try {
    await appendBatch.call(
      store,
      [
        { type: 'request.completed', payload },
        { type: 'goal.progress', payload: goal },
      ],
      {
        childId,
        guard: async () => {
          jarFilled = await shellGuard(db, childId, goal, places);
        },
      },
    );
    return { counted: true, jarFilled };
  } catch (e) {
    if (!(e instanceof AlreadyCounted)) throw e;
    await store.append('request.completed', payload, { childId });
    return { counted: false, jarFilled: null };
  }
}

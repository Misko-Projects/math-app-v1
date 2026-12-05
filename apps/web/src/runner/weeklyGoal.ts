// One shell per helped Pebbling, exactly once (05 §7 weekly goal; 02 §4.3 `goal.progress`). A
// request the child answered at least one item of counts, however it ended (a break, the wind-down
// or Home): the child helped. Its `goal.progress` is written in ONE transaction with the request's
// `request.completed`, and the transaction's guard refuses it when the log already holds a
// `goal.progress` for the same request (a retried finish, a new runner after a reload). The goals
// fold adds every event it sees, so this is the only place that writes one (a source guard test
// holds it). The week is the Monday of the family's time zone (`weekStartOf`).

import type { ChildId, EventEnvelope, EventPayloads } from '@number-island/shared';
import { weekStartOf } from '@number-island/shared';
import type { DataStore } from '@/data/store';

/** The store the write needs; a test's thin store may leave out the goal's parts. */
export type GoalStore = Pick<DataStore, 'append' | 'now'> &
  Partial<Pick<DataStore, 'appendBatch' | 'familySettings' | 'db'>>;

class AlreadyCounted extends Error {}

/** Whether the log holds a `goal.progress` of `childId` for `requestId`. */
async function counted(db: DataStore['db'], childId: ChildId, requestId: string): Promise<boolean> {
  const goals = (await db.events
    .where('type')
    .equals('goal.progress')
    .toArray()) as EventEnvelope<'goal.progress'>[];
  const me = childId.toLowerCase();
  return goals.some((e) => e.payload.requestId === requestId && e.childId?.toLowerCase() === me);
}

/**
 * Writes `request.completed` and, when the request counts and has no shell yet, its shell with it.
 * Returns whether this call wrote the shell.
 */
export async function appendRequestCompleted(
  store: GoalStore,
  childId: ChildId,
  payload: EventPayloads['request.completed'],
): Promise<boolean> {
  const { appendBatch, familySettings, db } = store;
  if (payload.items < 1 || !appendBatch || !familySettings || !db) {
    await store.append('request.completed', payload, { childId });
    return false;
  }
  const { timezone } = await familySettings.call(store);
  const goal: EventPayloads['goal.progress'] = {
    weekStart: weekStartOf(store.now(), timezone),
    delta: 1,
    requestId: payload.requestId,
  };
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
          if (await counted(db, childId, payload.requestId)) throw new AlreadyCounted();
        },
      },
    );
    return true;
  } catch (e) {
    if (!(e instanceof AlreadyCounted)) throw e;
    await store.append('request.completed', payload, { childId });
    return false;
  }
}

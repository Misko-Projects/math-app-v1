// The weekly island event (05 §7, #25 slice 3): when it starts and when it ends, written by the
// island (loaded on demand, after the island's first plan, never in its way).
//
// One mechanism for every entry of `festivals` (data order, cycling): the family's n-th event is
// entry (n − 1) mod length. It starts when nothing is on and the days of play since the last one
// reached the entry's `everyDaysOfPlay`; it stays until its items are done (no clock). Its
// completion is written here, after a turn and whenever the island opens, once the synced fold
// shows ten items done (two tablets may each have done part of it offline). The folds
// keep one start and one completion per occurrence whatever every tablet wrote (02 §4.3), so this
// only avoids writing what this tablet already sees.

import { FESTIVAL_ITEMS } from '@number-island/engine/shell';
import type { FestivalDef, GameData, IslandState } from '@number-island/shared';
import type { DataStore } from '@/data/store';

/** The entry of the family's `occurrence`-th event (1-based), in data order, cycling. */
export function festivalFor(
  gameData: { festivals: readonly FestivalDef[] },
  occurrence: number,
): FestivalDef | null {
  const list = gameData.festivals;
  if (list.length === 0) return null;
  return list[(occurrence - 1) % list.length] ?? null;
}

export type FestivalWrite =
  | { kind: 'start'; festival: FestivalDef; occurrence: number }
  | { kind: 'complete'; festival: FestivalDef; occurrence: number }
  | null;

/** What the island owes now: a start, a completion, or nothing. */
export function festivalDue(
  gameData: Pick<GameData, 'festivals'>,
  festival: IslandState['festival'],
): FestivalWrite {
  const { active } = festival;
  if (active) {
    if (active.done.length < FESTIVAL_ITEMS) return null;
    const def = gameData.festivals.find((f) => f.id === active.festivalId);
    return def ? { kind: 'complete', festival: def, occurrence: active.occurrence } : null;
  }
  const occurrence = festival.completed + 1;
  const def = festivalFor(gameData, occurrence);
  if (!def || festival.daysOfPlaySinceLast < def.everyDaysOfPlay) return null;
  return { kind: 'start', festival: def, occurrence };
}

const settling = new WeakMap<object, Promise<FestivalWrite>>();

/**
 * Writes what is owed, at most one event, checked again inside the write's transaction. The start
 * and the completion are the family's (`childId` null), so deleting a child never removes them. One pass
 * at a time per store; idempotent (a second pass sees the event in the fold and writes nothing).
 */
export function settleFestival(
  store: Pick<DataStore, 'island' | 'appendBatch'>,
  gameData: Pick<GameData, 'festivals'>,
): Promise<FestivalWrite> {
  const running = settling.get(store);
  if (running) return running;
  const run = (async (): Promise<FestivalWrite> => {
    const due = festivalDue(gameData, (await store.island()).festival);
    if (!due) return null;
    const same = (now: FestivalWrite) =>
      now !== null && now.kind === due.kind && now.occurrence === due.occurrence;
    const guard = async () => {
      if (!same(festivalDue(gameData, (await store.island()).festival))) throw new Settled();
    };
    const { festival: f, occurrence } = due;
    try {
      if (due.kind === 'start') {
        await store.appendBatch(
          [{ type: 'festival.started', payload: { festivalId: f.id, kind: f.kind, occurrence } }],
          { childId: null, guard },
        );
      } else {
        await store.appendBatch(
          [
            {
              type: 'festival.completed',
              payload: { festivalId: f.id, rewardDecor: [...f.rewardDecor], occurrence },
            },
          ],
          { childId: null, guard },
        );
      }
    } catch (e) {
      if (e instanceof Settled) return null;
      throw e;
    }
    return due;
  })();
  settling.set(store, run);
  const clear = () => {
    if (settling.get(store) === run) settling.delete(store);
  };
  run.then(clear, clear);
  return run;
}

class Settled extends Error {}

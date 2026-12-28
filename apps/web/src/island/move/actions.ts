// What moving a building writes (02 §4.3 "Moving a building"; #358): one `building.moved` with one
// entry, a family's event (`childId` null), and nothing else: no cost, no arrival.
//
// The folds look at no land and no road, so these checks are the only ones. They run inside the
// transaction that writes, on the island as it is then: nothing that arrives by sync can come
// between them and the move, and a refusal writes nothing.

import { surveySites } from '@number-island/engine';
import type { IslandState, Plot } from '@number-island/shared';
import type { DataStore } from '@/data/store';
import { endsPlan, freePlaces, type MoveData, movedTo, samePlot } from './rules';

/**
 * - `stale`: the building no longer stands where the child saw it (or stands there already).
 * - `taken`: the place is not free: another building, the road, or land that is not open.
 * - `held`: every building still to come had a place, and would not after the move.
 */
export type MoveRefusal = 'stale' | 'taken' | 'held';
export type MoveResult =
  /** `before`: the island it was written to, or the one it was refused on. */
  { before: IslandState } & ({ ok: true } | { ok: false; reason: MoveRefusal });

/** Moves the building that stands at `from` to `to`. */
export async function moveBuilding(
  store: Pick<DataStore, 'appendBatch' | 'island'>,
  data: MoveData,
  instanceId: string,
  from: Plot,
  to: Plot,
): Promise<MoveResult> {
  const check = async (): Promise<MoveResult> => {
    const before = await store.island();
    const stands = before.buildings[instanceId];
    if (!stands || !samePlot(stands.plot, from) || samePlot(from, to))
      return { ok: false, reason: 'stale', before };
    if (!freePlaces(data, before, instanceId).some((p) => samePlot(p, to)))
      return { ok: false, reason: 'taken', before };
    if (endsPlan(surveySites, data, before, movedTo(before, instanceId, to)))
      return { ok: false, reason: 'held', before };
    return { ok: true, before };
  };
  const checked: MoveResult[] = [];
  try {
    await store.appendBatch(
      [
        {
          type: 'building.moved',
          payload: { moves: [{ instanceId, from: [from[0], from[1]], to: [to[0], to[1]] }] },
        },
      ],
      {
        childId: null,
        guard: async () => {
          const result = await check();
          checked.push(result);
          if (!result.ok) throw new Error(`move refused: ${result.reason}`);
        },
      },
    );
  } catch (error) {
    const last = checked.at(-1);
    if (last && !last.ok) return last;
    throw error;
  }
  return checked.at(-1) as MoveResult;
}

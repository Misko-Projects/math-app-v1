// What moving buildings writes (02 §4.3 "Moving a building"; #358, #359): one `building.moved`, with
// one entry for a move and with every entry of the plan for a rearrangement. It is a family's event
// (`childId` null), and nothing else is written: no cost, no arrival.
//
// The folds look at no land and no road, so these checks are the only ones. They run inside the
// transaction that writes, on the island as it is then: nothing that arrives by sync can come
// between them and the move, and a refusal writes nothing.

import { surveySites } from '@number-island/engine';
import type { BuildingMove, IslandState, Plot } from '@number-island/shared';
import type { DataStore } from '@/data/store';
import { endsPlan, freePlaces, type MoveData, movedTo, samePlot } from './rules';

/**
 * - `stale`: the building no longer stands where the child saw it (or stands there already).
 * - `taken`: the place is not free: another building, the road, or land that is not open.
 * - `held`: every building still to come had a place, and would not after the move.
 */
export type MoveRefusal = 'stale' | 'taken' | 'held';
export type MoveResult = Written<MoveRefusal>;
type Written<Refusal> =
  /** Written. `before`: the island it was written to. */
  { ok: true; before: IslandState } | { ok: false; reason: Refusal };
type MovingStore = Pick<DataStore, 'appendBatch' | 'island'>;

/** Moves the building that stands at `from` to `to`. */
export const moveBuilding = (
  store: MovingStore,
  data: MoveData,
  instanceId: string,
  from: Plot,
  to: Plot,
): Promise<MoveResult> =>
  writeMoves<MoveRefusal>(store, [{ instanceId, from, to }], (before, [move]) => {
    const stands = before.buildings[instanceId];
    if (!move || !stands || !samePlot(stands.plot, move.from) || samePlot(move.from, move.to))
      return 'stale';
    if (!freePlaces(data, before, instanceId).some((p) => samePlot(p, move.to))) return 'taken';
    const after = movedTo(before, instanceId, move.to);
    return endsPlan(surveySites, data, before, after) ? 'held' : null;
  });

/**
 * - `stale`: a building no longer stands where the plan took it.
 * - `taken`: a place is not free once all of them have moved: a building came, or the road or land
 *   that is not open is there.
 * - `mended`: the island is not blocked any more: every building still to come has a place.
 * - `held`: it is not proven that the island is blocked, or not proven that every building still to
 *   come would have a place after the moves.
 *
 * After each of them the plan is no good and nothing was written: ask for a new one (`rearrange`)
 * on the island as it is now.
 */
export type RearrangeRefusal = 'stale' | 'taken' | 'mended' | 'held';

/** Makes all the moves of a plan (the engine's `rearrange`) at once, or none of them. */
export const rearrangeBuildings = (
  store: MovingStore,
  data: MoveData,
  moves: readonly BuildingMove[],
): Promise<Written<RearrangeRefusal>> =>
  writeMoves<RearrangeRefusal>(store, moves, (before, plan) => {
    const stands = ({ instanceId, from }: BuildingMove) => {
      const b = before.buildings[instanceId];
      return b !== undefined && samePlot(b.plot, from);
    };
    if (!plan.every(stands)) return 'stale';
    const after = plan.reduce((i, { instanceId, to }) => movedTo(i, instanceId, to), before);
    // Each place with all the others moved, and its own building lifted.
    const free = ({ instanceId, from, to }: BuildingMove) =>
      freePlaces(data, movedTo(after, instanceId, from), instanceId).some((p) => samePlot(p, to));
    if (!plan.every(free)) return 'taken';
    const { outcome } = surveySites(data, before);
    if (outcome === 'feasible') return 'mended';
    if (outcome === 'unknown') return 'held';
    return surveySites(data, after).outcome === 'feasible' ? null : 'held';
  });

/**
 * Writes the moves as one event, unless `refusal` has a reason not to on the island as it is. It is
 * given the very moves that are written: a copy, which no caller can change while this waits.
 */
async function writeMoves<Refusal>(
  store: MovingStore,
  moves: readonly BuildingMove[],
  refusal: (before: IslandState, moves: readonly BuildingMove[]) => Refusal | null,
): Promise<Written<Refusal>> {
  const checked: Written<Refusal>[] = [];
  const plot = (p: Plot): Plot => [p[0], p[1]];
  const written = moves.map(({ instanceId, from, to }) => ({
    instanceId,
    from: plot(from),
    to: plot(to),
  }));
  try {
    await store.appendBatch(
      [
        {
          type: 'building.moved',
          payload: { moves: written },
        },
      ],
      {
        childId: null,
        guard: async () => {
          const before = await store.island();
          const reason = refusal(before, written);
          checked.push(reason === null ? { ok: true, before } : { ok: false, reason });
          if (reason !== null) throw new Error(`move refused: ${reason}`);
        },
      },
    );
  } catch (error) {
    const last = checked.at(-1);
    if (last && !last.ok) return last;
    throw error;
  }
  return checked.at(-1) as Written<Refusal>;
}

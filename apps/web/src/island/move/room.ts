// How a building that has no place gets one (05 §6 "Rearranging the island"; #359). Moving one
// building is offered first, when that gives this building a place; if not, a plan that moves
// several at once and repairs the whole island. The Build sheet's card, its key and the screen that
// opens all go by this one check, so they agree on the same island.
//
// It says less than the engine does: "no way found" covers an island nothing can repair, one the
// search gave up on and one the survey could not settle. The child is told the same for all three.

import { rearrange, surveySites } from '@number-island/engine';
import type { BuildingId, BuildingMove, IslandState } from '@number-island/shared';
import { builtInstance } from '../building/rules';
import { type MoveData, type MoveIsland, surveyMoves } from './rules';

/** The blocked buildings that moving one building gives a place, a step at a time. */
export function* helpedByOne(
  data: MoveData,
  island: MoveIsland,
): Generator<void, ReadonlySet<BuildingId>, void> {
  const helped = new Set<BuildingId>();
  for (const fact of surveyMoves(surveySites, data, island)) {
    if (fact?.kind === 'building')
      for (const place of fact.places) for (const id of place.helps) helped.add(id);
    yield;
  }
  return helped;
}

export type Found =
  /** It has a place now, or stands already. */
  | { kind: 'place' }
  /** Moving one building gives it one: the Move screen's work. */
  | { kind: 'one' }
  /** Moving these at once does. */
  | { kind: 'plan'; moves: readonly BuildingMove[] }
  /** No way was found, for now. */
  | { kind: 'none' };

/** What there is for one building on this island, a step at a time. */
export function* findWay(
  data: MoveData,
  island: Pick<IslandState, keyof MoveIsland>,
  id: BuildingId,
): Generator<void, Found, void> {
  const state = surveySites(data, island).state(id);
  if (builtInstance(island, id) || state === 'open') return { kind: 'place' };
  yield;
  if (state !== 'blocked') return { kind: 'none' };
  if ((yield* helpedByOne(data, island)).has(id)) return { kind: 'one' };
  const found = yield* rearrange(data, island);
  return found.kind === 'plan' ? found : { kind: 'none' };
}

export const sameMoves = (a: readonly BuildingMove[], b: readonly BuildingMove[]) =>
  JSON.stringify(a) === JSON.stringify(b);

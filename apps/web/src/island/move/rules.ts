// Which buildings a family may move, and where to (05 §6 "Moving a building"; #358). Read from the
// engine's survey (02 §5.6 "A place for every building") of the island as it would be after the
// move, framework-free.
//
// - A place is offered when the building fits there with itself lifted off the island (its own
//   plots count as free, so it may move by one plot): open land, off the whole road, clear of the
//   other buildings. One that would end the plan is not offered: every building still to come had
//   a place, and after the move it is proven that not all of them have (`endsPlan`).
// - A **required repair**: a building that is proven to have no place, now or later (`blocked`),
//   is proven to get one by this very move. Every other move is a **casual** one. What the search
//   could not settle (`unknown`) is never a repair, and is never a reason to refuse.
// - The order: the repairs after which every building has a place again, then the repairs that help
//   without that, then the rest; the nearest first in each.
//
// Asking about every place of every building takes many surveys, so `surveyMoves` does it one place
// at a time and the screen spreads the steps out (`useMoveAnswers.ts`).

import type { surveySites } from '@number-island/engine';
import type {
  BuildingDef,
  BuildingId,
  BuildingMove,
  GameData,
  IslandState,
  Plot,
} from '@number-island/shared';
import { freeAnchors } from '../building/rules';

export interface MovePlace {
  plot: Plot;
  /**
   * The buildings that have no place and get one by this move: a required repair if there are any.
   * First the ones that can be built there at once, then the ones that wait for a bigger island.
   */
  helps: readonly BuildingId[];
  /** After it every building still to come has a place again. */
  whole: boolean;
}

export type MoveData = Pick<GameData, 'buildings' | 'island' | 'residents'>;
export type MoveIsland = Pick<
  IslandState,
  'ringsUnlocked' | 'roadLength' | 'buildings' | 'residents'
>;
type Survey = typeof surveySites;

export const samePlot = (a: Plot, b: Plot) => a[0] === b[0] && a[1] === b[1];

/** The island with one building standing elsewhere. */
export function movedTo<I extends Pick<IslandState, 'buildings'>>(
  island: I,
  instanceId: string,
  plot: Plot,
): I {
  const b = island.buildings[instanceId];
  if (!b) return island;
  return { ...island, buildings: { ...island.buildings, [instanceId]: { ...b, plot } } };
}

/** The island after all of these moves. */
export const allMoved = <I extends Pick<IslandState, 'buildings'>>(
  island: I,
  moves: readonly BuildingMove[],
): I => moves.reduce((i, { instanceId, to }) => movedTo(i, instanceId, to), island);

/** Where a building fits with itself lifted off the island, but for the place it has. */
export function freePlaces(data: MoveData, island: MoveIsland, instanceId: string): Plot[] {
  const { [instanceId]: lifted, ...buildings } = island.buildings;
  const def = data.buildings.find((d) => d.id === lifted?.buildingId);
  if (!lifted || !def) return [];
  return freeAnchors(data, { ...island, buildings }, def.footprint).filter(
    (p) => !samePlot(p, lifted.plot),
  );
}

/** Whether a move takes the plan away: there was one, and after it there is proven to be none. */
export const endsPlan = (survey: Survey, data: MoveData, before: MoveIsland, after: MoveIsland) =>
  survey(data, after).outcome === 'impossible' && survey(data, before).outcome === 'feasible';

/** The buildings still to come that are proven to have no place on this island, now or later. */
export const blockedOn = (survey: Survey, data: MoveData, island: MoveIsland): BuildingId[] => {
  const sites = survey(data, island);
  if (sites.outcome !== 'impossible') return [];
  return data.buildings.filter((b) => sites.state(b.id) === 'blocked').map((b) => b.id);
};

/** The buildings that stand, in the order of the game data. */
export const standing = (data: MoveData, island: Pick<IslandState, 'buildings'>) =>
  data.buildings.flatMap((def) =>
    Object.entries(island.buildings)
      .filter(([, b]) => b.buildingId === def.id)
      .map(([instanceId, b]) => ({ instanceId, def, level: b.level, plot: b.plot })),
  );
export interface Movable {
  instanceId: string;
  def: BuildingDef;
  level: 1 | 2 | 3;
  /** Where it stands. */
  plot: Plot;
}

/** Whether a building, or one of its places, is a required repair. */
export const isRepair = (p: Pick<MovePlace, 'helps'>) => p.helps.length > 0;
export const canRepair = (places: readonly MovePlace[] | undefined) =>
  places?.some(isRepair) === true;

/** What a step of `surveyMoves` found out. */
export type MoveFact =
  /** The buildings that have no place, now or later: what a move may repair (first of all). */
  | { kind: 'island'; blocked: readonly BuildingId[] }
  /** Every place one building may go to, best first; none: there is no other place for it. */
  | { kind: 'building'; instanceId: string; places: readonly MovePlace[] };

/**
 * Asks about every place of every building, a step at a time: each `next()` surveys one place at
 * most. `first` names the building to ask about next, of the ones left (the one the child tapped).
 */
export function* surveyMoves(
  survey: Survey,
  data: MoveData,
  island: MoveIsland,
  first: (left: readonly string[]) => string | undefined = () => undefined,
): Generator<MoveFact | null, void> {
  const { outcome } = survey(data, island);
  yield null;
  const blocked = outcome === 'impossible' ? blockedOn(survey, data, island) : [];
  yield { kind: 'island', blocked };
  let left = standing(data, island).map((b) => b.instanceId);
  while (left.length > 0) {
    const instanceId = first(left) ?? (left[0] as string);
    left = left.filter((id) => id !== instanceId);
    const from = island.buildings[instanceId]?.plot as Plot;
    const far = (p: Plot) => (p[0] - from[0]) ** 2 + (p[1] - from[1]) ** 2;
    const places: MovePlace[] = [];
    for (const plot of freePlaces(data, island, instanceId)) {
      const then = survey(data, movedTo(island, instanceId, plot));
      const whole = then.outcome === 'feasible';
      if (outcome !== 'feasible' || then.outcome !== 'impossible')
        places.push({ plot, helps: helpedBy(then, blocked), whole });
      yield null;
    }
    const rank = (p: MovePlace) => (isRepair(p) ? (p.whole ? 0 : 1) : 2);
    places.sort((a, z) => rank(a) - rank(z) || far(a.plot) - far(z.plot));
    yield { kind: 'building', instanceId, places };
  }
}

/** The ones of `blocked` proven to have a place, now or once the island has grown. */
function helpedBy(sites: ReturnType<Survey>, blocked: readonly BuildingId[]): BuildingId[] {
  const now = blocked.filter((id) => sites.state(id) === 'open');
  return [...now, ...blocked.filter((id) => ['held', 'later'].includes(sites.state(id)))];
}

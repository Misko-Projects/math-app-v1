// What the island's request cards show of a request (05 §2, 04 §6.3), beyond who asks: one
// picture per thing it makes, and which card is recommended (it pulses). Pure.
//
// - A request that pays materials draws one picture per unit, as it always has. A request that
//   pays no material but a piece of decor (the Puzzle Tower's, 04 §7b) draws that piece: the
//   child sees what it makes.
// - The Puzzle Tower is optional (05 §4 W13; 03 §2 PUZ "never on the critical path"), so it is
//   never nudged: the recommended card is the first request not bound to the tower. The order is
//   the planner's. When every request is the tower's, the first is recommended, as before.
// - Every card says where it is played (#34): the routed request's workshop, drawn as its own
//   building at the level it stands, and named by its building's name. A request a workshop
//   does not play goes to the Practice Pier and still pays that workshop's material, so a card
//   with bricks can be played on the pier; the place tells the child before the tap. A strand's
//   mini-placement (04 §4) is played on the pier's question screen whatever its workshop, so
//   its card shows the pier.

import type {
  GameData,
  IslandState,
  NarrationKey,
  PlannedRequest,
  Recipe,
} from '@number-island/shared';

/** Where a request is played, as its card shows it. */
export interface RequestPlace {
  /** The place's building art id (`building/<id>`). */
  art: string;
  /** The level its drawing shows: the highest level it stands at on the island, else 1. */
  stage: 1 | 2 | 3;
  /** The building's name (`game.building.<id>`). */
  name: NarrationKey;
}

/** The workshop whose question screen a strand's mini-placement plays on. */
const PLACEMENT_WORKSHOP = 'practice-pier';

/**
 * Where a request is played: the building of its `workshopId`, which is the workshop the tap
 * opens (the routed one), so the card can never name another place. A strand's mini-placement
 * (`miniPlacement`) plays on the pier's question screen instead (`WorkshopHost`'s
 * `HostedPlacement`), so its place is the pier. Null when no building is that workshop's.
 */
export function requestPlace(
  request: Pick<PlannedRequest, 'workshopId'>,
  gameData: Pick<GameData, 'buildings'>,
  island: Pick<IslandState, 'buildings'> | undefined,
  miniPlacement = false,
): RequestPlace | null {
  const workshopId = miniPlacement ? PLACEMENT_WORKSHOP : request.workshopId;
  const building = gameData.buildings.find(
    (b) => b.kind === 'workshop' && b.workshopId === workshopId,
  );
  if (!building) return null;
  const levels = Object.values(island?.buildings ?? {})
    .filter((b) => b.buildingId === building.id)
    .map((b) => b.level);
  return {
    art: building.art,
    stage: (levels.length > 0 ? Math.max(...levels) : 1) as 1 | 2 | 3,
    name: `game.building.${building.id}` as NarrationKey,
  };
}

/** The optional workshop whose requests are never the recommended one. */
const OPTIONAL_WORKSHOP = 'puzzle-tower';

/** The art of what a request makes: one per material unit, else one per piece of decor. */
export function requestPictures(
  reward: PlannedRequest['reward'],
  gameData: Pick<GameData, 'materials' | 'decor'>,
): string[] {
  const units = Object.entries(reward.materials as Recipe).flatMap(([id, n]) =>
    Array.from({ length: n ?? 0 }, () => id),
  );
  const materials = units.flatMap((id) => gameData.materials.find((m) => m.id === id)?.art ?? []);
  if (units.length > 0) return materials;
  return (reward.decor ?? []).flatMap((id) => gameData.decor.find((d) => d.id === id)?.art ?? []);
}

/** The index of the recommended request: the first not bound to the optional tower, else 0. */
export function recommendedRequest(
  requests: readonly Pick<PlannedRequest, 'workshopId'>[],
): number {
  const i = requests.findIndex((r) => r.workshopId !== OPTIONAL_WORKSHOP);
  return i === -1 ? 0 : i;
}

/**
 * What a card says it makes, as narration keys, for its accessible name and its spoken line: the
 * name of each material it makes (as before), or for a card that draws a piece of decor (a tower
 * request) "A new thing for your island", so the words match the picture. The kit's decor has no
 * names of its own (the decorate tray says "Thing 1").
 */
export function rewardWords(
  reward: PlannedRequest['reward'],
  gameData: Pick<GameData, 'materials' | 'decor'>,
): NarrationKey[] {
  const names = Object.keys(reward.materials as Recipe).flatMap(
    (id) => gameData.materials.find((m) => m.id === id)?.name ?? [],
  );
  if (names.length > 0) return names as NarrationKey[];
  return requestPictures(reward, gameData).length > 0 ? ['ui.puzzle.card' as NarrationKey] : [];
}

/**
 * The requests that may open a strand's mini-placement (`placement/strand.ts`): not the tower's.
 * A placement pays only the card's materials, and a tower card shows a piece of decor and makes
 * none; the tower is optional, so a strand is placed from a request on the way.
 */
export function placementHosts<R extends Pick<PlannedRequest, 'workshopId'>>(
  requests: readonly R[],
): R[] {
  return requests.filter((r) => r.workshopId !== OPTIONAL_WORKSHOP);
}

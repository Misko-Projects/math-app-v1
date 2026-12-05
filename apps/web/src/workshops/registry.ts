// Workshop registration (02 §5.6). A workshop registers by adding its definition
// (`workshops/<id>/index.ts`) to `WORKSHOPS`; nothing else in the app names a workshop. Framework-free.
//
// - `workshopFor(id)`: the module that plays a request. A workshop without a module is played on
//   the Practice Pier, the generic host of every format (05 §4, 04 §6.3).
// - `workshopCapabilities(gameData, island)`: what the session planner may use (02 §5.4).
//   A workshop is available when it is built on the island, or when it works from the start:
//   its rule is `start: true` and its level 1 costs nothing (Road Crew, Lantern Grove and the
//   pier itself). Those cannot be placed on the first sandbar, and without them a new family
//   could make no material at all; every other workshop has to be unlocked and built (#22 part 2).
//   A Pebbling on the island (the starter buddies included) is the resident of one workshop: the
//   first of its affinities that is available and makes something, else every one it lists. A
//   registered workshop brings its formats, strands and products. One that is not registered
//   yet hosts no format, so the planner sends its requests to the Practice
//   Pier, which then makes that workshop's product (the material its resident asked for).

import type {
  BuildingDef,
  GameData,
  InventoryState,
  IslandState,
  MaterialId,
  PlannedRequest,
  StrandId,
  WorkshopCapability,
  WorkshopId,
} from '@number-island/shared';
import { livesOnIsland } from '../island/met';
import { bakery } from './bakery';
import { brickFactory } from './brick-factory';
import { buildersYard } from './builders-yard';
import { clockTower } from './clock-tower';
import { gardenTerraces } from './garden-terraces';
import { lanternGrove } from './lantern-grove';
import { market } from './market';
import { practicePier } from './practice-pier';
import { puzzleTower } from './puzzle-tower';
import { rhythmOrchard } from './rhythm-orchard';
import { roadCrew } from './road-crew';
import { tenBoatDock } from './ten-boat-dock';
import { treasureBeach } from './treasure-beach';
import type { AppWorkshop } from './types';
import { weighStation } from './weigh-station';

/** Every registered workshop. */
export const WORKSHOPS: readonly AppWorkshop[] = [
  practicePier,
  roadCrew,
  lanternGrove,
  tenBoatDock,
  treasureBeach,
  brickFactory,
  gardenTerraces,
  bakery,
  market,
  clockTower,
  buildersYard,
  weighStation,
  rhythmOrchard,
  puzzleTower,
];

/**
 * What each workshop makes (05 §4 "Produces") until its module registers; a registered
 * workshop's definition says its own, and its entry here goes. The Puzzle Tower makes no material.
 */
export const UNREGISTERED_PRODUCTS: Readonly<Record<WorkshopId, readonly MaterialId[]>> = {};

const registered = (id: WorkshopId) => WORKSHOPS.find((w) => w.id === id);

export function workshopFor(id: WorkshopId): AppWorkshop {
  return registered(id) ?? practicePier;
}

/**
 * The skill a request is about: its first lesson or practice task, else (a review-only request)
 * its first task.
 */
function focusSkill(request: Pick<PlannedRequest, 'tasks'>): string | undefined {
  const focus =
    request.tasks.find((t) => t.context === 'lesson' || t.context === 'practice') ??
    request.tasks[0];
  return focus?.skillId;
}

/**
 * Where a planned request is played (05 §4 "Strands"): a workshop that names the strands it plays
 * (`routeStrands`) plays only requests whose focus skill is of one of them; the planner's other
 * requests for it go to the Practice Pier, which hosts every format, until their own workshop
 * exists. So the Ten-Boat Dock, the only number-pad host so far, never plays a multiplication or
 * a clock request. A workshop without `routeStrands` plays every request it is sent.
 */
export function routeRequest<R extends Pick<PlannedRequest, 'workshopId' | 'tasks'>>(
  request: R,
): R {
  const strands = registered(request.workshopId)?.routeStrands;
  if (!strands) return request;
  const strand = focusSkill(request)?.split('.')[0];
  return strand !== undefined && strands.includes(strand as StrandId)
    ? request
    : { ...request, workshopId: practicePier.id };
}

/**
 * What a request pays where it is played. The planner pays a request it gives the Puzzle Tower
 * as the tower's (no material, one piece of star decor, 04 §6.3); when its focus is not PUZ it is
 * played on the Practice Pier (`routeRequest`), and there it pays as the pier pays (the engine's
 * `requestProducts` for the pier, 04 §6.3): one unit per item of the first product of an
 * available workshop that lists the asking resident, else of the first available one by id; and
 * decor only when it holds challenge items, as every other request does. Without this a core
 * request (a balance or story-problem lesson of ADD, CMP or MEA) made nothing once the tower
 * stood. Every other request is returned as routed.
 */
export function payAsPlayed<
  R extends Pick<PlannedRequest, 'workshopId' | 'residentId' | 'tasks' | 'reward'>,
>(planned: Pick<PlannedRequest, 'workshopId'>, routed: R, caps: readonly WorkshopCapability[]): R {
  if (planned.workshopId !== puzzleTower.id || routed.workshopId === puzzleTower.id) return routed;
  const available = caps
    .filter((c) => c.available && c.workshopId !== practicePier.id && c.produces.length > 0)
    .sort((a, b) => (a.workshopId < b.workshopId ? -1 : a.workshopId > b.workshopId ? 1 : 0));
  const home = available.find((c) => c.residents.includes(routed.residentId)) ?? available[0];
  const product = home?.produces[0];
  const items = routed.tasks.filter((t) => t.mode === 'item').length;
  const materials = product !== undefined && items > 0 ? { [product]: items } : {};
  const challenge = routed.tasks.some((t) => t.context === 'challenge');
  const { decor, ...rest } = routed.reward;
  return {
    ...routed,
    reward: { ...rest, materials, ...(challenge && decor ? { decor } : {}) },
  };
}

/** A workshop that needs no building: its rule is `start` and its level 1 is free. */
function worksFromStart(building: BuildingDef): boolean {
  const first = building.levels.find((l) => l.level === 1);
  return (
    'start' in building.unlock &&
    first !== undefined &&
    Object.values(first.recipe).every((n) => !n)
  );
}

export function workshopCapabilities(
  gameData: Pick<GameData, 'buildings' | 'residents'>,
  island: Pick<IslandState, 'buildings' | 'residents'>,
  /** The Storehouse: a workshop with several products lists the scarcest first. */
  inventory: Pick<InventoryState, 'materials'> = { materials: {} },
): WorkshopCapability[] {
  const built = new Set(Object.values(island.buildings).map((b) => b.buildingId));
  const caps: WorkshopCapability[] = [];
  for (const building of gameData.buildings) {
    const id = building.workshopId;
    if (building.kind !== 'workshop' || id === undefined) continue;
    const module = registered(id);
    const own = module?.produces ?? UNREGISTERED_PRODUCTS[id];
    if (own === undefined) continue;
    // The Practice Pier makes only the first product of the workshop its resident asked for (04
    // §6.3), and a request whose skill the workshop cannot host goes to the pier. So a workshop
    // with two (glass and beams, rope and flags), registered or not, lists first the one the
    // family has less of (a tie keeps its own order): pier requests bring both over time, and a
    // request played at the workshop alternates the two, the scarcer first (its tray shows the
    // order the runner pays).
    const produces = [...own].sort(
      (a, b) => (inventory.materials[a] ?? 0) - (inventory.materials[b] ?? 0),
    );
    caps.push({
      workshopId: id,
      formats: module ? [...module.formats] : [],
      strands: module ? [...module.strands] : [],
      available: built.has(building.id) || worksFromStart(building),
      residents: [],
      produces: [...produces],
    });
  }
  // A resident on the island asks for one workshop: the first of its affinities that is
  // available and makes something (its affinities are in order of preference), else every
  // workshop it lists. So once the Ten-Boat Dock stands, the residents who prefer it ask for
  // planks, whatever else they like; the Practice Pier makes what the resident asks for.
  for (const r of gameData.residents) {
    if (!livesOnIsland(r, island)) continue;
    const listed = r.affinity.flatMap((id) => caps.find((c) => c.workshopId === id) ?? []);
    const first = listed.find((c) => c.available && c.produces.length > 0);
    for (const cap of first ? [first] : listed) cap.residents.push(r.id);
  }
  return caps;
}

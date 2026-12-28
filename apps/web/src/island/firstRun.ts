// A child's first run (05 §10; Refs #26 slice 26b): which step comes next, from the profile and
// the log. Framework-free. This is the only place that decides the step: `ChildHomePage` asks it
// whenever the child's home opens or a step ends, and nothing else does.
//
// - guide, character: the profile (`guide`, `avatarMade`), for every child.
// - A profile that skips the adventure (the shared test profile, the e2e seed) has nothing more.
// - A newcomer is a child whose first attempt was a box of the placement adventure, or who has
//   none yet. A child with weeks of play (other attempts first) gets the adventure and its boxes'
//   materials, and nothing else of the first run, on every tablet and every day.
// - name: a newcomer on an island with no name (the first child). A sibling is welcomed by name
//   on the island instead (`naming/names.ts`).
// - boxes: until the adventure has a measured placement, once a visit (the screen itself decides
//   what today holds: the invitation, the next box, or nothing).
// - build: a newcomer who has sorted a box and has built nothing yet, while the first home has a
//   level to build (`firstBuildTarget`); after it, the first day winds down.
// - Home on a first-run step (`left`) leaves to the island as usual for this visit; the next visit
//   picks up at the same step, on this tablet or another, as the log says.

import { isEvent, sortEvents } from '@number-island/engine/shell';
import type {
  AnyEventEnvelope,
  BuildingDef,
  ChildId,
  ChildProfile,
  GameData,
  IslandState,
  Recipe,
  ResidentId,
} from '@number-island/shared';
import { ADVENTURE_PREFIX, hasMeasuredPlacement, placementReset } from '@/data/placementEvents';

export type FirstRunStep = 'guide' | 'character' | 'name' | 'boxes' | 'build' | 'none';

const sameChild = (e: AnyEventEnvelope, childId: ChildId): boolean =>
  e.childId !== null && e.childId.toLowerCase() === childId.toLowerCase();

/**
 * Whether the child's first attempt was a placement box, or there is none yet. Never after a
 * placement reset: that child knows the island, so the welcome (naming it, the first build, the
 * cargo's floor) is not given a second time (#23 slice 5).
 */
export function isNewcomer(events: readonly AnyEventEnvelope[], childId: ChildId): boolean {
  if (placementReset(events, childId) !== null) return false;
  for (const e of sortEvents(events)) {
    if (!sameChild(e, childId) || !isEvent(e, 'attempt')) continue;
    return e.payload.context === 'placement';
  }
  return true;
}

/** Whether the child has written a building or an upgrade of their own. */
export function hasBuilt(events: readonly AnyEventEnvelope[], childId: ChildId): boolean {
  return events.some(
    (e) =>
      sameChild(e, childId) && (isEvent(e, 'building.placed') || isEvent(e, 'building.upgraded')),
  );
}

/** Whether the child has sorted at least one box of the adventure. */
export function hasSortedBox(events: readonly AnyEventEnvelope[], childId: ChildId): boolean {
  // The adventure's boxes only: a strand's mini-placement (`strand:` ids) sorts no box.
  return events.some(
    (e) =>
      sameChild(e, childId) &&
      isEvent(e, 'placement.probe') &&
      e.payload.placementId.startsWith(ADVENTURE_PREFIX),
  );
}

/**
 * Whether the child is still on the way to their own first building: a newcomer who has built
 * nothing, has a first home left to build (`firstBuildTarget`) and a step of the first run open,
 * also one they left for this visit (`left`) or whose turn today is over (`boxesDone`).
 */
export function beforeFirstBuild({
  child,
  log,
  gameData,
}: Pick<FirstRunInput, 'child' | 'gameData'> & {
  log: NonNullable<FirstRunInput['log']>;
}): boolean {
  if (hasBuilt(log.events, child.id) || !isNewcomer(log.events, child.id)) return false;
  if (firstBuildTarget(gameData, log.island) === null) return false;
  const asked = { child, madeHere: true, log, gameData, boxesDone: false, left: false };
  return firstRunStep(asked) !== 'none';
}

export interface FirstBuildTarget {
  building: BuildingDef;
  level: 1 | 2 | 3;
  recipe: Recipe;
  /** The resident that level brings (the game data's own `resident:<id>`). */
  residentId: ResidentId | null;
}

/**
 * The first home a newcomer builds: the game data's first home free from the start (Shell
 * Cottage), at its next level. The first child builds level 1 (Hobb moves in), a sibling the
 * next level (Lark). Only a level the boxes can pay for: the boxes give the materials of the
 * home's level 1 (stones and lights), so a level that needs anything else (level 3's planks) is
 * no first build, and neither is a cottage at level 3.
 */
export function firstBuildTarget(
  gameData: Pick<GameData, 'buildings'>,
  island: Pick<IslandState, 'buildings'>,
): FirstBuildTarget | null {
  const building = gameData.buildings.find(
    (b) => b.kind === 'home' && 'start' in b.unlock && b.unlock.start === true,
  );
  if (!building) return null;
  const built = island.buildings[building.id];
  const level = built ? built.level + 1 : 1;
  const def = building.levels.find((l) => l.level === level);
  if (!def) return null;
  const fromBoxes = new Set(Object.keys(building.levels.find((l) => l.level === 1)?.recipe ?? {}));
  if (Object.keys(def.recipe).some((m) => !fromBoxes.has(m))) return null;
  const resident = def.unlocks.find((u) => u.startsWith('resident:'));
  return {
    building,
    level: def.level,
    recipe: def.recipe,
    residentId: resident ? (resident.slice('resident:'.length) as ResidentId) : null,
  };
}

export interface FirstRunInput {
  child: Pick<ChildProfile, 'id' | 'guide' | 'avatarMade' | 'skipPlacement'>;
  /** The character was made on this visit (the profile may not have caught up yet). */
  madeHere: boolean;
  /** The log and the island as they are now; null while they are read. */
  log: {
    events: readonly AnyEventEnvelope[];
    island: Pick<IslandState, 'name' | 'buildings'>;
  } | null;
  gameData: Pick<GameData, 'buildings'> & { island?: Pick<GameData['island'], 'names'> };
  /** The adventure has had its turn on this visit (its day is over, or there was nothing). */
  boxesDone: boolean;
  /** Home was tapped on a first-run step of this visit: the island as usual. */
  left: boolean;
  /**
   * Asked by the end of today's boxes, before the log is read again: a box has just been sorted
   * (what the end screen's button leads to).
   */
  sortedNow?: boolean;
}

/** The next step of the child's first run; `null` while the log is read. */
export function firstRunStep(input: FirstRunInput): FirstRunStep | null {
  const { child, log } = input;
  if (child.guide === undefined) return 'guide';
  if (child.avatarMade !== true && !input.madeHere) return 'character';
  if (input.left) return 'none';
  // A profile that skips the adventure skips it until a grown-up starts placement again.
  if (child.skipPlacement === true && log !== null && placementReset(log.events, child.id) === null)
    return 'none';
  if (log === null) return null;
  const newcomer = isNewcomer(log.events, child.id);
  if (newcomer && log.island.name === null && (input.gameData.island?.names ?? []).length > 0)
    return 'name';
  if (!input.boxesDone && !hasMeasuredPlacement(log.events, child.id)) return 'boxes';
  if (
    newcomer &&
    (input.sortedNow === true || hasSortedBox(log.events, child.id)) &&
    !hasBuilt(log.events, child.id) &&
    firstBuildTarget(input.gameData, log.island) !== null
  )
    return 'build';
  return 'none';
}

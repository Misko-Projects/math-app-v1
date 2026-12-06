// The island in its event dress (#25 slice 3): a festival stands its reward pieces on the island's
// open land, spread apart, beside what the family already placed. Nothing is written: the pieces
// are a picture of the event until it is done, when they land in Decorate.

import type { CollectionState, GameData, IslandState, Plot } from '@number-island/shared';
import { footprintPlots } from '@/island/building/rules';
import { type DecorItem, decorAnchors, decorItems } from '@/island/decorate/rules';

const PIECES = 4;

/**
 * Whether an event piece on `plot` keeps clear of everything built: no building plot beside it or
 * in the three rows behind it (a building's art rises above its plot) or the row in front, and no
 * road stone (with its number) touching it. Land with no such room gets fewer pieces.
 */
export function clearOfBuilt(
  gameData: Pick<GameData, 'island' | 'buildings'>,
  island: Pick<IslandState, 'buildings'>,
  plots: readonly Plot[],
): boolean {
  const built = Object.values(island.buildings).flatMap((b) =>
    footprintPlots(
      b.plot,
      gameData.buildings.find((d) => d.id === b.buildingId)?.footprint ?? [1, 1],
    ),
  );
  return plots.every(
    ([x, y]) =>
      built.every(([bx, by]) => Math.abs(x - bx) > 1 || y < by - 3 || y > by + 1) &&
      gameData.island.road.every(
        (s) => Math.max(Math.abs(x - s.plot[0]), Math.abs(y - s.plot[1])) > 1,
      ),
  );
}

export function festivalDress(
  gameData: Pick<GameData, 'island' | 'buildings' | 'decor'>,
  island: Pick<IslandState, 'ringsUnlocked' | 'buildings' | 'decor'>,
  collection: Pick<CollectionState, 'decorOwned'>,
  rewardDecor: readonly string[],
): { family: DecorItem[]; event: DecorItem[] } {
  const family = decorItems(gameData, island, collection).filter((i) => i.pos !== null);
  const event: DecorItem[] = [];
  const defs = rewardDecor
    .map((id) => gameData.decor.find((d) => d.id === id))
    .filter((d): d is NonNullable<typeof d> => d !== undefined);
  if (defs.length === 0) return { family, event };
  const far = (p: Plot) =>
    event.length === 0
      ? 0
      : Math.min(
          ...event.map((e) => Math.hypot(p[0] - (e.pos?.[0] ?? 0), p[1] - (e.pos?.[1] ?? 0))),
        );
  for (let k = 0; k < PIECES; k++) {
    const item: DecorItem = {
      instanceId: `festival-${k}`,
      def: defs[k % defs.length] as DecorItem['def'],
      pos: null,
    };
    const anchors = decorAnchors(gameData, island, [...family, ...event], item).filter((p) =>
      clearOfBuilt(gameData, island, footprintPlots(p, item.def.footprint)),
    );
    if (anchors.length === 0) continue;
    // The first in the middle of the open land, then each as far from the others as it can be.
    const pick =
      event.length === 0
        ? anchors[Math.floor(anchors.length / 2)]
        : anchors.reduce((best, p) => (far(p) > far(best) ? p : best));
    if (pick) event.push({ ...item, pos: [pick[0], pick[1]] });
  }
  return { family, event };
}

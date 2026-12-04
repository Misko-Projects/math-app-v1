// The ferry of the tower's summary (05 §4 W9: "the ferry brings new residents", tickets →
// arrivals). Framework-free and read-only: it writes nothing.
//
// Tickets bring residents the way every product does on the island: they are the price of the
// tower's next level (game data: level 2 and 3 recipes), and each level brings its Clockfish by
// the ferry (`resident.arrived`, `via: 'ferry'`, written by the island's own upgrade). So the
// summary shows one true state, from the same function the island's Build sheet uses to offer the
// tower's next level (`buildCards`: every material of the recipe, not tickets alone): when that
// level can be paid for now, the ferry waits at the jetty (beside the Build button's hammer);
// otherwise, and when the tower is at its top level, the ferry is out on the water.

import { islandFacts, type UnlockFacts } from '@number-island/engine/shell';
import type { GameData, InventoryState, IslandState } from '@number-island/shared';
import { buildCards } from '@/island/building/rules';

/** The tower's building id (game data). */
export const TOWER_BUILDING = 'clock-tower';

export type FerryState = 'waiting' | 'out';

/** Whether the island's Build sheet offers the standing tower's next level as ready to build. */
export function ferryState(
  gameData: Pick<GameData, 'buildings' | 'materials' | 'island'>,
  island: Pick<IslandState, 'ringsUnlocked' | 'buildings' | 'roadLength' | 'residents'>,
  inventory: Pick<InventoryState, 'materials'>,
): FerryState {
  const facts = islandFacts(island as IslandState) as UnlockFacts;
  const card = buildCards(gameData, island, inventory, facts).find(
    (c) => c.building.id === TOWER_BUILDING && c.instanceId !== null,
  );
  return card?.state === 'ready' ? 'waiting' : 'out';
}

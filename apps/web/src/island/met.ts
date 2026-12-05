// Who lives on the island (05 §5): the starter buddies, there from the start, and every resident
// whose arrival the island fold recorded (`IslandState.residents`; nobody moves into a home that
// lost its plots). This is the ONE answer to "has the family met this Pebbling?": the planner lets
// exactly these residents ask for help, and the Collection Book shows exactly these as met.

import type { IslandState, ResidentDef } from '@number-island/shared';

/** True when `resident` lives on the island: a starter buddy, or one who has arrived. */
export function livesOnIsland(
  resident: Pick<ResidentDef, 'id' | 'starterBuddy'>,
  island: Pick<IslandState, 'residents'>,
): boolean {
  return resident.starterBuddy === true || Object.hasOwn(island.residents, resident.id);
}

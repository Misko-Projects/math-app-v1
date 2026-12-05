// What the island's request cards show of a request (05 §2, 04 §6.3), beyond who asks: one
// picture per thing it makes, and which card is recommended (it pulses). Pure.
//
// - A request that pays materials draws one picture per unit, as it always has. A request that
//   pays no material but a piece of decor (the Puzzle Tower's, 04 §7b) draws that piece: the
//   child sees what it makes.
// - The Puzzle Tower is optional (05 §4 W13; 03 §2 PUZ "never on the critical path"), so it is
//   never nudged: the recommended card is the first request not bound to the tower. The order is
//   the planner's. When every request is the tower's, the first is recommended, as before.

import type { GameData, PlannedRequest, Recipe } from '@number-island/shared';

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

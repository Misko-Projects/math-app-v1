// The starter Pebblings the Character Creator offers as a buddy. A look from a photo (#24) reaches
// the creator through the event log (`avatar.suggestion`, `waitingSuggestion`), not from here.

import type { GameData } from '@number-island/shared';

/** The starter Pebblings a child may take as their buddy, in game-data order (05 §10 step 2). */
export function starterBuddies(gameData: Pick<GameData, 'residents'>) {
  return gameData.residents.filter((r) => r.starterBuddy);
}

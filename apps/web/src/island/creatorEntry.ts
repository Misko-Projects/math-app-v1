// The way into the Character Creator pre-filled from a photo suggestion (#24 builds the photo
// flow; this is only its entry point). The child's home (`/play/:childId`) opens the creator on the
// stored look with the suggestion laid over it, for the child to adjust and confirm; Done saves
// with source `photo-suggestion`.

import {
  type AvatarSuggestion,
  avatarSuggestionSchema,
  type ChildId,
  type GameData,
} from '@number-island/shared';
import type { NavigateFunction } from 'react-router';

/** The router state key the child's home reads. */
export const SUGGESTION_STATE_KEY = 'avatarSuggestion';

/** Opens the child's creator pre-filled from `suggestion` (the child's session must be running). */
export function openCreatorWithSuggestion(
  navigate: NavigateFunction,
  childId: ChildId,
  suggestion: AvatarSuggestion,
): void {
  void navigate(`/play/${childId}`, { state: { [SUGGESTION_STATE_KEY]: suggestion } });
}

/** The suggestion in a router state, if a valid one is there (anything else is ignored). */
export function suggestionFromState(state: unknown): AvatarSuggestion | null {
  if (typeof state !== 'object' || state === null) return null;
  const parsed = avatarSuggestionSchema.safeParse(
    (state as Record<string, unknown>)[SUGGESTION_STATE_KEY],
  );
  return parsed.success ? parsed.data : null;
}

/** The starter Pebblings a child may take as their buddy, in game-data order (05 §10 step 2). */
export function starterBuddies(gameData: Pick<GameData, 'residents'>) {
  return gameData.residents.filter((r) => r.starterBuddy);
}

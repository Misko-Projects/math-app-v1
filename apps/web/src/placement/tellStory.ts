// The story screens' lines (the invitation, the ends of a mini-session), said in order. A line cut
// off (the child tapped "Let's sort!" and the first box's prompt took over) ends the telling, and
// nothing more is said once the screen has gone: the invitation must never talk over a probe.

import type { AudioManager, NarrationKey } from '@number-island/shared';
import { sayLines } from '@number-island/ui';

export function tellStory(
  audio: AudioManager,
  keys: readonly NarrationKey[],
  gone: () => boolean,
): Promise<'done' | 'cut'> {
  return sayLines(
    audio,
    keys.map((key) => ({ key })),
    { stopped: gone },
  );
}

/**
 * What the first box of a mini-session says after its prompt: what the sprout key is for (the
 * invitation says it too, but a child may tap on before it is said). Later boxes say nothing more.
 */
export function skipReminder(sortedToday: number): NarrationKey[] {
  return sortedToday === 0 ? ['ui.placement.invite.skip'] : [];
}

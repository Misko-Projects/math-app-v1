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

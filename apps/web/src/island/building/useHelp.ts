// After the Build sheet closes from a card that is short of things (05 §6; #284): a hand points at
// a friend whose request makes one of them, and the guide says so. It is a hint, never a step:
// - it only shows while the home is free and no moment card shows or waits;
// - it ends the moment the child touches anything or presses a key, and holds nothing back;
// - the guide's line stays, to be heard again by its speaker, until the child presses another
//   control.

import type { AudioManager } from '@number-island/shared';
import { useEffect, useState } from 'react';
import { inTurn } from '../inTurn';

export function useHelp(
  audio: AudioManager,
  offered: readonly { id: string }[] | null,
  on: boolean,
) {
  /** The requests that help, the one to point at first; `hand` while it points. */
  const [help, setHelp] = useState<{ ids: string[]; hand: boolean } | null>(null);
  // Only what the island still offers: a new plan may have dropped the request.
  const ids = help?.ids.filter((id) => offered?.some((r) => r.id === id)) ?? [];
  const pointing = on && help?.hand === true && ids.length > 0;

  useEffect(() => {
    if (!help) return;
    const lift = () => setHelp((h) => (h?.hand ? { ...h, hand: false } : h));
    const press = (e: Event) => {
      if (!(e.target as Element).closest?.('[data-testid="island-line"]')) setHelp(null);
    };
    // Caught on the way down, so the press that closed the sheet is over, and nothing stops them.
    addEventListener('pointerdown', lift, true);
    addEventListener('keydown', lift, true);
    addEventListener('click', press, true);
    return () => {
      removeEventListener('pointerdown', lift, true);
      removeEventListener('keydown', lift, true);
      removeEventListener('click', press, true);
    };
  }, [help]);

  // Said once as the hand comes, in its turn; dropped when the hand goes before that.
  useEffect(() => {
    if (!pointing) return;
    const turn = inTurn(audio, () => audio.say('ui.build.point'));
    return () => turn.drop();
  }, [pointing, audio]);

  return {
    /** The Build sheet closed: point at one of these requests (none: nothing). */
    point: (helpers: string[]) => setHelp(helpers.length > 0 ? { ids: helpers, hand: true } : null),
    /** The guide's line is about the friend who helps. */
    line: ids.length > 0,
    /** Where the hand points now, else null. */
    hand: pointing ? ids : null,
  };
}

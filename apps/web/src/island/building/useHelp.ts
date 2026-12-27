// After the Build sheet closes from a card that is short of things (05 §6; #284): a hand points at
// a friend whose request makes one of them, and the guide says so. It is a hint, never a step:
// - it only shows while the home is free. While a moment's card may still come, hand and line are
//   held up, for a result can turn out to bring none: then they show (again). When a card shows,
//   the hint is over and does not come back. A touch while it is held up ends it as well: the
//   child has gone on;
// - it holds only while the card is still short of what an offered request makes: another tablet
//   may bring the last stone or take the building's last place, or the plan may drop the request.
//   Then it is over, held up or not;
// - the hand ends the moment the child touches anything or presses a key, and holds nothing back;
// - the guide's line stays, to be heard again by its speaker, until the child presses another
//   control.

import type { AudioManager, PlannedRequest } from '@number-island/shared';
import { type Dispatch, type SetStateAction, useEffect } from 'react';
import { inTurn } from '../inTurn';
import { helpersFor } from './helpFor';
import type { BuildCard } from './rules';

/** The card the child closed the sheet from. */
export interface Hint {
  id: string;
  level: number;
  /** The hand is still part of it: no touch has come. */
  hand: boolean;
  /** Its line has been said, or is being said. */
  said: boolean;
}

export function useHelp(
  audio: AudioManager,
  /** The island's own state: while there is a hint, the cards know which buildings have a place. */
  [help, setHelp]: [Hint | null, Dispatch<SetStateAction<Hint | null>>],
  cards: readonly BuildCard[],
  requests: readonly PlannedRequest[] | null,
  recommended: number,
  /** Something else has the home: a sheet, placing, a moment's card. */
  over: boolean,
  /** A moment's card may still come. */
  wait: boolean,
) {
  // Asked anew each time: what the card misses now, and what the island offers now.
  const card = help && cards.find((c) => c.building.id === help.id && c.level === help.level);
  const helpers = card ? helpersFor(card, requests, recommended) : [];
  if (help && (over || helpers.length === 0)) setHelp(null);
  const ids = over || wait ? [] : helpers;
  const pointing = help?.hand === true && ids.length > 0;
  const said = help?.said === true;

  useEffect(() => {
    if (!help) return;
    const lift = () => setHelp((h) => (wait ? null : h?.hand ? { ...h, hand: false } : h));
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
  }, [help, setHelp, wait]);

  // Said once as the hand comes, in its turn; dropped when the hand goes before that.
  useEffect(() => {
    if (!pointing || said) return;
    const turn = inTurn(audio, () => {
      setHelp((h) => h && { ...h, said: true });
      return audio.say('ui.build.point');
    });
    return () => turn.drop();
  }, [pointing, said, audio, setHelp]);

  return {
    /** The Build sheet closed: point at who helps with this card (none, or nobody: nothing). */
    point: (from: BuildCard | null) =>
      setHelp(from && { id: from.building.id, level: from.level, hand: true, said: false }),
    /** The guide's line is about the friend who helps. */
    line: ids.length > 0,
    /** The requests that help, the one to point at first, while the hand points; else null. */
    hand: pointing ? ids : null,
  };
}

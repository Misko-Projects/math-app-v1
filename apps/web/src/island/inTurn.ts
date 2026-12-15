// The island home does not interrupt itself (06 §5; Refs #36). What it starts saying by itself
// (the guide's line of the visit, a moment card's lines, the home treats' lines, "We did it!")
// takes a turn: it begins once every turn before it has ended and nothing is being said, so it
// never cuts a line, and it is said to its end. The child's own taps still cut at once (they do
// not take a turn). A turn whose reason has gone (its card closed, the home left) is dropped
// before it begins, never said later.

import type { AudioManager } from '@number-island/shared';
import { whenQuiet } from './firstRunMoments';

const last = new WeakMap<AudioManager, Promise<void>>();

export interface Turn {
  /** Its reading has begun and not ended yet. */
  speaking(): boolean;
  /** Drops the reading if it has not begun; one that has begun is the caller's to stop. */
  drop(): void;
  /** Settles when the reading ends, or when the turn is dropped and its place comes. */
  done: Promise<void>;
}

/** The longest a card that goes by itself stays for its own lines (a clip that never ends). */
export const CARD_MAX_MS = 10_000;

/**
 * A card's own timer: `go` once `ms` have passed and the card's `turn` has ended (picture and
 * words stay together), or at CARD_MAX_MS whatever. Returns the cancel.
 */
export function afterRead(turn: Turn | null, ms: number, go: () => void): () => void {
  let live = true;
  const once = () => {
    if (live) go();
    live = false;
  };
  const min = window.setTimeout(() => void (turn?.done ?? Promise.resolve()).then(once), ms);
  const max = window.setTimeout(once, CARD_MAX_MS);
  return () => {
    live = false;
    window.clearTimeout(min);
    window.clearTimeout(max);
  };
}

/** Runs `read` (the lines it says) in its turn on `audio`. */
export function inTurn(audio: AudioManager, read: () => Promise<unknown>): Turn {
  let state: 'waiting' | 'speaking' | 'over' = 'waiting';
  const busy = () => (audio as { speaking?: boolean }).speaking === true;
  const done = (last.get(audio) ?? Promise.resolve())
    .then(async () => {
      // Quiet, and still quiet in the very tick it starts (a tap may have spoken meanwhile).
      while (state === 'waiting' && busy()) await whenQuiet(audio);
      if (state !== 'waiting') return;
      state = 'speaking';
      await read();
    })
    .catch(() => {})
    .finally(() => {
      state = 'over';
    });
  last.set(audio, done);
  return {
    speaking: () => state === 'speaking',
    drop: () => {
      if (state === 'waiting') state = 'over';
    },
    done,
  };
}

// Waiting for quiet before an automatic move (Refs #26 slice 26b). On the island's own path: the
// naming flow needs it, and it must never wait on a chunk (Refs #35, review round 1).

import type { AudioManager } from '@number-island/shared';
import type { AudioEvent } from '@number-island/ui';

interface Reporting {
  subscribe(listener: (event: AudioEvent) => void): () => void;
  readonly speaking: boolean;
}

/** How often `whenQuiet` looks again, besides the manager's events. */
export const QUIET_POLL_MS = 250;

/**
 * Resolves once nothing is being said: an automatic move (a sheet opening, the next screen, the
 * sunset) never cuts off a line, one the child asked to hear again included. It looks again at
 * every event of the manager and every QUIET_POLL_MS: a line cancelled before it started (the app
 * went to the background while it was being prepared) ends with no event of its own.
 */
export function whenQuiet(audio: AudioManager): Promise<void> {
  const a = audio as unknown as Partial<Reporting>;
  if (typeof a.subscribe !== 'function' || a.speaking !== true) return Promise.resolve();
  const subscribe = a.subscribe.bind(audio);
  return new Promise((resolve) => {
    let done = false;
    const check = () => {
      if (done || a.speaking) return;
      done = true;
      off();
      clearInterval(poll);
      resolve();
    };
    // The manager lets go of a line just after it reports the line's end.
    const off = subscribe(() => queueMicrotask(check));
    const poll = setInterval(check, QUIET_POLL_MS);
  });
}

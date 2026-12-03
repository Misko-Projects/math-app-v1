// The island's part of a child's first run (05 §10 steps 3, 5, 6; Refs #26 slice 26b): waiting for
// quiet before an automatic move, and the first resident at the door of the home just built.

import type { AudioManager, GameData, ResidentId } from '@number-island/shared';
import {
  type AudioEvent,
  Pebbling,
  pebblingFromResident,
  ReplayButton,
  SpeechBubble,
} from '@number-island/ui';
import { type ReactNode, useEffect, useRef } from 'react';

interface Reporting {
  subscribe(listener: (event: AudioEvent) => void): () => void;
  readonly speaking: boolean;
}

/**
 * Resolves once nothing is being said: an automatic move (a sheet opening, the next screen, the
 * sunset) never cuts off a line, one the child asked to hear again included.
 */
export function whenQuiet(audio: AudioManager): Promise<void> {
  const a = audio as unknown as Partial<Reporting>;
  if (typeof a.subscribe !== 'function' || a.speaking !== true) return Promise.resolve();
  const subscribe = a.subscribe.bind(audio);
  return new Promise((resolve) => {
    const off = subscribe((e) => {
      if (e.type !== 'line-end') return;
      // The manager lets go of the line just after it reports its end.
      queueMicrotask(() => {
        if (a.speaking) return;
        off();
        resolve();
      });
    });
  });
}

/** How long the first resident stands at the door, at least, before anything else moves. */
export const AT_DOOR_MS = 4000;

/** The resident who just moved in, standing at the door of the home (`at`: its door, in CSS px). */
export function ResidentAtDoor({
  gameData,
  residentId,
  at,
  size,
}: {
  gameData: Pick<GameData, 'residents'>;
  residentId: ResidentId;
  at: { left: number; top: number } | null;
  size: number;
}) {
  const resident = gameData.residents.find((r) => r.id === residentId);
  if (!resident || !at) return null;
  return (
    <div
      className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full"
      style={at}
      data-testid="moved-in"
      data-resident={resident.id}
    >
      {/* Hops in from the shore; under reduced motion it fades in where it stands. */}
      <span className="motion-entrance block" style={{ animation: 'var(--animate-rise)' }}>
        <Pebbling {...pebblingFromResident(resident)} size={size} pose="wave" />
      </span>
    </div>
  );
}

/**
 * The new resident beside their new home, large, where the requests stand on other days (on the
 * small map of a 960 × 600 screen a resident at the door is only a few pebbles tall), saying their
 * own line from their own bubble, with its speaker. A plain felt card: the wave and the bubble
 * carry the moment. The speaker takes the focus when the card appears.
 */
export function MovedInCard({
  gameData,
  residentId,
  home,
  onHear,
}: {
  gameData: Pick<GameData, 'residents'>;
  residentId: ResidentId;
  /** The home's picture. */
  home: ReactNode;
  /** The speaker: the resident's line again. */
  onHear: () => void;
}) {
  const resident = gameData.residents.find((r) => r.id === residentId);
  const speaker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    speaker.current?.querySelector('button')?.focus({ preventScroll: true });
  }, []);
  if (!resident) return null;
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-end pb-[76px]">
      <div
        className="flex flex-col items-stretch gap-3 rounded-[24px] bg-paper p-3 shadow-soft ring-4 ring-sand-deep"
        data-testid="moved-in-card"
        data-resident={resident.id}
      >
        <SpeechBubble say={`res.${resident.id}.hello`} tail="bottom-right" showText />
        <div className="flex items-end justify-between gap-2">
          <span ref={speaker} className="flex shrink-0 self-center">
            <ReplayButton onPress={onHear} />
          </span>
          <span className="flex items-end gap-1" role="img" aria-label={resident.name}>
            {home}
            <span className="motion-entrance block" style={{ animation: 'var(--animate-rise)' }}>
              <Pebbling {...pebblingFromResident(resident)} size={80} pose="wave" />
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

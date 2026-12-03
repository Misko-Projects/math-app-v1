// The island's part of a child's first run (05 §10 steps 3, 5, 6; Refs #26 slice 26b): the first
// resident at the door of the home just built. A chunk of its own, off the shell's path (./movedIn
// loads it; Refs #35).

import type { AudioManager, GameData, ResidentId } from '@number-island/shared';
import {
  Pebbling,
  pebblingFromResident,
  ReplayButton,
  SpeechBubble,
  sayThrough,
} from '@number-island/ui';
import { useEffect, useRef } from 'react';
import { buildClock } from './building/clock';
import { whenQuiet } from './quiet';

/** How long the first resident stands at the door, at least, before anything else moves. */
export const AT_DOOR_MS = 4000;

/**
 * The first resident's moment from its start (./movedIn's `useMovedIn` starts it): the guide says a
 * new friend lives here, the resident says their line and stands at the door for at least
 * AT_DOOR_MS, then `onDoorDone` and the guide says the day is done. Every line waits for quiet.
 * Resolves at its end, or early once `alive()` is false; `onCancel` receives the door timer's
 * cancel.
 */
export async function tellMovedIn({
  audio,
  residentId,
  alive,
  onCancel,
  onDoorDone,
}: {
  audio: AudioManager;
  residentId: ResidentId | null;
  alive: () => boolean;
  onCancel: (cancel: () => void) => void;
  onDoorDone: () => void;
}): Promise<void> {
  await whenQuiet(audio);
  if (!alive()) return;
  await sayThrough(audio, { key: 'ui.firstrun.moved-in' });
  await whenQuiet(audio);
  if (!alive()) return;
  const stood = new Promise<void>((resolve) => {
    onCancel(buildClock.current.after(AT_DOOR_MS, resolve));
  });
  if (residentId) await sayThrough(audio, { key: `res.${residentId}.hello` });
  await stood;
  await whenQuiet(audio);
  if (!alive()) return;
  onDoorDone();
  await sayThrough(audio, { key: 'ui.firstrun.day-done' });
  await whenQuiet(audio);
}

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
 * How tall the new resident is drawn on their card: they are the reward (at least 110 px), and
 * larger where the screen leaves the room (a 1280 × 800 tablet).
 */
export const movedInSize = (screenHeight: number): number => (screenHeight >= 760 ? 160 : 120);

/**
 * The new resident, large, where the requests stand on other days (on the small map of a
 * 960 × 600 screen a resident at the door is only a few pebbles tall; their home is on the map),
 * saying their own line from their own bubble, with its speaker. A plain felt card that grows
 * upward from the foot of the column: the wave and the bubble carry the moment. The speaker takes
 * the focus when the card appears.
 */
export function MovedInCard({
  gameData,
  residentId,
  onHear,
}: {
  gameData: Pick<GameData, 'residents'>;
  residentId: ResidentId;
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
        <div className="flex items-end justify-between gap-3">
          <span ref={speaker} className="flex shrink-0 self-center">
            <ReplayButton onPress={onHear} />
          </span>
          <span
            className="motion-entrance block"
            style={{ animation: 'var(--animate-rise)' }}
            role="img"
            aria-label={resident.name}
            data-testid="moved-in-resident"
          >
            <Pebbling
              {...pebblingFromResident(resident)}
              size={movedInSize(window.innerHeight)}
              pose="wave"
            />
          </span>
        </div>
      </div>
    </div>
  );
}

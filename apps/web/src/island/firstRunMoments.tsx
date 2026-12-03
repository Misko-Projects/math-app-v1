// The island's part of a child's first run (05 §10 steps 3, 5, 6; Refs #26 slice 26b): waiting for
// quiet before an automatic move, and the first resident at the door of the home just built.

import type { AudioManager, GameData, ResidentId } from '@number-island/shared';
import { type AudioEvent, Pebbling, pebblingFromResident } from '@number-island/ui';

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

// The island's part of a child's first run (05 §10 steps 3, 5, 6; Refs #26 slice 26b): waiting for
// quiet before an automatic move, and the first resident at the door of the home just built.

import type { AudioManager, GameData, NarrationKey, ResidentId } from '@number-island/shared';
import {
  type AudioEvent,
  Pebbling,
  pebblingFromResident,
  ReplayButton,
  SpeechBubble,
  sayThrough,
} from '@number-island/ui';
import { useEffect, useRef, useState } from 'react';
import { buildClock } from './building/clock';
import type { FirstBuildTarget } from './firstRun';
import { inTurn } from './inTurn';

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

/** How long the first resident stands at the door, at least, before anything else moves. */
export const AT_DOOR_MS = 4000;

export type Moment = 'door' | 'done' | null;

/**
 * The first home has gone up (its construction step ended): its resident moves in. `door`: the
 * guide says a new friend lives here, then the resident says their line, standing at the door for
 * at least AT_DOOR_MS; `done`: the guide says the day is done; then `onDone` (the wind-down).
 * Every line waits for quiet. The telling runs once, from the moment it starts to its end (its
 * own `done` does not restart or cancel it); leaving the island ends it.
 */
export function useMovedIn({
  target,
  construction,
  audio,
  onDone,
  onError,
}: {
  target: FirstBuildTarget | null;
  construction: { instanceId: string } | null;
  audio: AudioManager;
  onDone: () => void;
  onError: (e: unknown) => void;
}): Moment {
  const [moment, setMoment] = useState<Moment>(null);
  const buildingId = target?.building.id ?? null;
  const residentId = target?.residentId ?? null;
  const lastBuilt = useRef<string | null>(null);
  useEffect(() => {
    if (construction) {
      lastBuilt.current = construction.instanceId;
      return;
    }
    if (buildingId !== null && lastBuilt.current === buildingId)
      setMoment((m) => (m === null ? 'door' : m));
    lastBuilt.current = null;
  }, [construction, buildingId]);
  const latest = useRef({ onDone, onError });
  latest.current = { onDone, onError };
  const started = moment !== null;
  useEffect(() => {
    if (!started) return;
    let alive = true;
    let cancel = () => {};
    // Each line in its turn on the home (inTurn.ts): after "We did it!", never over it.
    const say = (key: NarrationKey) =>
      inTurn(audio, async () => {
        if (alive) await sayThrough(audio, { key });
      }).done;
    (async () => {
      await say('ui.firstrun.moved-in');
      await whenQuiet(audio);
      if (!alive) return;
      const stood = new Promise<void>((resolve) => {
        cancel = buildClock.current.after(AT_DOOR_MS, resolve);
      });
      if (residentId) await say(`res.${residentId}.hello`);
      await stood;
      await whenQuiet(audio);
      if (!alive) return;
      setMoment('done');
      await say('ui.firstrun.day-done');
      await whenQuiet(audio);
      if (!alive) return;
      latest.current.onDone();
    })().catch((e) => latest.current.onError(e));
    return () => {
      alive = false;
      cancel();
    };
  }, [started, residentId, audio]);
  return moment;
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

// A themed workshop's tray (05 §4 rules 2 and 3): what every workshop built on the shared play
// screen needs to show its product in the world, without the runner or the store. The tray holds
// one piece per unit of the request's reward (what the request card promised), never one per
// question. Each rise of the runner's `materialEarned` puts the next piece in the tray at once;
// a piece flying from the widget into it is only a flourish. A right answer once the tray is full
// makes the tray cheer (the workshop draws how), and a world cue belongs to the task that earned
// it and to its feedback phase, never to the latest render. Lantern Grove and Road Crew share it.

import { useReducedMotion } from '@number-island/ui';
import { type ReactNode, useEffect, useRef, useSyncExternalStore } from 'react';
import type { SceneMoment } from './RequestPlay';

/** Material units: the request's reward (pieces in the tray), or what it made. */
export function rewardUnits(materials: Readonly<Record<string, number | undefined>>): number {
  return Object.values(materials).reduce<number>((sum, n) => sum + (n ?? 0), 0);
}

/**
 * The narration key of a tray's label for a count, number first (Refs #237): `<key>` says
 * "3 stones", and its `<key>-one` line says "1 stone".
 */
export function trayLabelKey(key: string, n: number): string {
  return n === 1 ? `${key}-one` : key;
}

// ---------------------------------------------------------------- the pieces shown

/**
 * The pieces in the tray (`lit`: lanterns lit, stones set), and the task whose right answer made
 * the full tray cheer (`glow`). It outlives a screen (the break offer), not the request.
 */
export interface TrayTally {
  lit(): number;
  glow(): string | number | null;
  set(next: { lit?: number; glow?: string | number | null }): void;
  subscribe(listener: () => void): () => void;
}

export function createTrayTally(): TrayTally {
  let lit = 0;
  let glow: string | number | null = null;
  const listeners = new Set<() => void>();
  return {
    lit: () => lit,
    glow: () => glow,
    set(next) {
      const l = next.lit ?? lit;
      const g = next.glow === undefined ? glow : next.glow;
      if (l === lit && g === glow) return;
      lit = l;
      glow = g;
      for (const f of listeners) f();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const useTrayTally = (tally: TrayTally) => ({
  lit: useSyncExternalStore(tally.subscribe, tally.lit),
  glow: useSyncExternalStore(tally.subscribe, tally.glow),
});

/** Whether the tray cheers now: a right answer with the tray full, on the task that earned it. */
export function trayCheers(
  glow: string | number | null,
  moment: Pick<SceneMoment, 'key' | 'cue'>,
): boolean {
  return glow !== null && glow === moment.key && moment.cue?.kind === 'right';
}

// ---------------------------------------------------------------- the piece's flight

const FLIGHT_MS = 700;

/**
 * Over the workshop area: keeps the tally with the runner's count. When `materialEarned` rises
 * (a right answer), the next piece is in the tray at once and the piece rises from the middle of
 * the widget and flies into it (700 ms; the widget takes no input then: the answer is being
 * shown). A right answer with the tray full makes it cheer while that answer's feedback shows.
 * A new task stops the flight. Reduced motion: the piece is simply there.
 */
export function TrayFlight({
  earned,
  reward,
  phase,
  cue,
  tally,
  momentKey,
  target,
  from,
  testId,
  size = 56,
  children,
}: {
  earned: number;
  reward: number;
  phase: SceneMoment['phase'];
  cue: SceneMoment['cue'];
  tally: TrayTally;
  momentKey: string | number;
  /** The selector of the tray's place for piece `index` (0-based), inside the play screen. */
  target: (index: number) => string;
  /**
   * Where the piece starts instead of the middle of the widget, when that is on screen, and how
   * long it waits there unseen (ms). The wait is part of the flight's time. A page that changes size
   * meanwhile moves both ends: the flight stops, and the piece is simply in the tray.
   */
  from?: { selector: string; wait: number };
  testId: string;
  /** The flying piece's box, px. */
  size?: number;
  /** The flying piece. */
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const orb = useRef<HTMLDivElement>(null);

  // A right answer when the tray is already full: it cheers, for the task that earned it and only
  // while its feedback shows. When Next shows the next task, the previous right cue is still there
  // for one render (the play screen clears it after), in another phase.
  useEffect(() => {
    const full = reward > 0 && earned >= reward && tally.lit() >= reward;
    if (phase === 'feedback' && cue?.kind === 'right' && full) tally.set({ glow: momentKey });
    else if (cue?.kind !== 'right' || phase !== 'feedback') tally.set({ glow: null });
  }, [phase, cue, earned, reward, tally, momentKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new task stops the flight
  useEffect(() => {
    if (earned <= tally.lit()) return;
    // The piece is in the tray at once: whatever the child taps next (Next on the last question
    // opens the summary), what was made is shown. The flight into it is the flourish.
    tally.set({ lit: earned });
    const el = orb.current;
    const area = box.current?.parentElement;
    const place = area?.closest('[data-testid="pier"]')?.querySelector(target(earned - 1));
    if (reduced || !el || !area || !place || !el.animate) return;
    const half = size / 2;
    const a = area.getBoundingClientRect();
    const t = place.getBoundingClientRect();
    const s =
      from &&
      area.closest('[data-testid="pier"]')?.querySelector(from.selector)?.getBoundingClientRect();
    const x0 = (s ? s.left + s.width / 2 - a.left : a.width / 2) - half;
    const y0 = (s ? s.top + s.height / 2 - a.top : a.height * 0.45) - half;
    const x1 = t.left + t.width / 2 - a.left - half;
    const y1 = t.top + t.height * 0.55 - a.top - half;
    const mid = { x: (x0 + x1) / 2, y: Math.min(y0, y1) - 40 };
    el.style.visibility = 'visible';
    const run = el.animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(0.7)`, opacity: s ? 0 : 0.5 },
        { transform: `translate(${mid.x}px, ${mid.y}px) scale(1.25)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${x1}px, ${y1}px) scale(0.45)`, opacity: 1 },
      ],
      {
        duration: FLIGHT_MS - (s ? from.wait : 0),
        delay: s ? from.wait : 0,
        easing: 'ease-in-out',
        fill: 'both',
      },
    );
    run.onfinish = () => {
      el.style.visibility = 'hidden';
    };
    // A new task or leaving: the flourish stops; the piece is already in the tray.
    const stop = () => {
      run.onfinish = null;
      run.cancel();
      el.style.visibility = 'hidden';
    };
    if (s) window.addEventListener('resize', stop);
    return () => {
      window.removeEventListener('resize', stop);
      stop();
    };
  }, [earned, reduced, momentKey, tally]);

  return (
    <div
      ref={box}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 overflow-visible"
      data-part="tray-flight"
    >
      <div
        ref={orb}
        className="absolute top-0 left-0"
        style={{ visibility: 'hidden' }}
        data-testid={testId}
      >
        {children}
      </div>
    </div>
  );
}

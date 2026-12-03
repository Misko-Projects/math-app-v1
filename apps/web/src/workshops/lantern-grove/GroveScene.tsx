// What Lantern Grove draws around the shared workshop screen (05 §4 W2, rules 2, 3 and 6), without
// the runner or the store: the grove's ground at dusk (margins only), the string of lanterns the
// request's right answers light, the light that flies from the widget into the next lantern, and
// the lanterns carried to the Storehouse at the end.
//
// The footer keeps the pier's height (28 px): the request's beads on the left, the lantern string
// on the right, so the widget's room is exactly the pier's. One lantern per unit of the request's
// reward: a lantern lit is a light made (the runner's count, `materialEarned`).

import { useNarrationText, useReducedMotion } from '@number-island/ui';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Beads, type PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import './grove.css';

// ---------------------------------------------------------------- the lights shown

/**
 * How many lights have reached the string. The runner's count moves at once; a light is shown in
 * its lantern when its flight lands (or at once under reduced motion).
 */
export interface LandedLights {
  get(): number;
  set(n: number): void;
  subscribe(listener: () => void): () => void;
}

export function createLandedLights(start = 0): LandedLights {
  let n = start;
  const listeners = new Set<() => void>();
  return {
    get: () => n,
    set(next) {
      if (next === n) return;
      n = next;
      for (const l of listeners) l();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const useLanded = (lights: LandedLights) => useSyncExternalStore(lights.subscribe, lights.get);

// ---------------------------------------------------------------- the ground

/** A few fireflies glinting in the 24 px side margins (never behind a control or the mat). */
const GLINTS: readonly { side: 'left' | 'right'; top: string }[] = [
  { side: 'left', top: '30%' },
  { side: 'left', top: '62%' },
  { side: 'right', top: '42%' },
  { side: 'right', top: '74%' },
];

function GroveScenery() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      {GLINTS.map((g) => (
        <svg
          key={`${g.side}${g.top}`}
          width="18"
          height="18"
          viewBox="0 0 18 18"
          className="absolute"
          style={{ top: g.top, [g.side]: 3 }}
          data-part="grove-glint"
        >
          <circle cx="9" cy="9" r="8.5" fill="#f0cb78" opacity="0.4" />
          <circle cx="9" cy="9" r="4.2" fill="#e2a62a" />
          <circle cx="9" cy="9" r="1.8" fill="#fffbf2" />
        </svg>
      ))}
    </div>
  );
}

export const groveGround: PlayGround = {
  frame: 'ni-grove',
  strip: 'ni-grove__floor',
  scenery: <GroveScenery />,
};

// ---------------------------------------------------------------- a lantern

/** A felt paper lantern, 24 × 28 px: linen and dark, or mustard with its light inside. */
export function Lantern({ lit, size = 24 }: { lit: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={(size * 28) / 24}
      viewBox="0 0 24 28"
      overflow="visible"
      aria-hidden="true"
    >
      {lit && <circle cx="12" cy="15" r="13" fill="#f0cb78" opacity="0.35" />}
      <path d="M12 0V3.5" stroke="#c89a69" strokeWidth="1.5" />
      <rect x="5" y="3" width="14" height="3.5" rx="1.2" fill="#8e6741" />
      <rect
        x="6"
        y="6"
        width="12"
        height="18"
        rx="3"
        fill={lit ? '#e2a62a' : '#e9ddc4'}
        stroke={lit ? '#b9821b' : '#bfa27a'}
        strokeWidth="2"
      />
      <path
        d="M10 7.5V22.5M14 7.5V22.5"
        stroke={lit ? '#b9821b' : '#bfa27a'}
        strokeWidth="1"
        strokeDasharray="2 1.5"
      />
      {lit && <rect x="9.5" y="11" width="5" height="8" rx="2.5" fill="#fffbf2" />}
      <rect x="5" y="23.5" width="14" height="3.5" rx="1.2" fill="#8e6741" />
    </svg>
  );
}

// ---------------------------------------------------------------- the string (the tray)

/**
 * The request's lanterns, one per unit of its reward: the lit ones are the lights made. A wrong
 * answer makes the next dark lantern flicker once (it stays dark).
 */
export function LanternString({
  total,
  lit,
  flicker = false,
  flickerKey,
}: {
  total: number;
  lit: number;
  flicker?: boolean;
  flickerKey?: string | number;
}) {
  const label = useNarrationText()('ui.grove.tray', { n: lit });
  return (
    <div
      role="img"
      aria-label={label}
      className="relative flex h-7 items-end gap-1.5 before:absolute before:inset-x-0 before:top-0 before:border-t-2 before:border-[#c89a69] before:content-['']"
      data-testid="grove-tray"
      data-made={lit}
      data-total={total}
    >
      {Array.from({ length: Math.max(total, lit) }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: lanterns have no identity beyond their place
          key={i === lit && flicker ? `f${flickerKey}` : i}
          className="ni-grove-lantern flex-none"
          data-grove-lantern={i}
          data-lit={i < lit ? 'true' : undefined}
          data-newest={i === lit - 1 ? 'true' : undefined}
          data-flicker={i === lit && flicker ? 'true' : undefined}
        >
          <Lantern lit={i < lit} />
        </span>
      ))}
    </div>
  );
}

/** The footer of a grove task: the request's beads on the left, its lanterns on the right. */
export function GroveBottom({
  done,
  total,
  reward,
  lights,
  moment,
}: {
  done: number;
  total: number;
  /** Lanterns on the string: the request's reward units. */
  reward: number;
  lights: LandedLights;
  moment: Pick<SceneMoment, 'key' | 'cue'>;
}) {
  const lit = useLanded(lights);
  return (
    <div className="flex w-full items-center justify-between gap-3">
      <Beads done={done} total={total} />
      <LanternString
        total={reward}
        lit={lit}
        flicker={moment.cue?.kind === 'again'}
        flickerKey={moment.key}
      />
    </div>
  );
}

// ---------------------------------------------------------------- the light's flight

/** The light: a round felt glow, as drawn inside a lit lantern. */
function Light() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" overflow="visible" aria-hidden="true">
      <circle cx="28" cy="28" r="27" fill="#f0cb78" opacity="0.35" />
      <circle cx="28" cy="28" r="19" fill="#f0cb78" opacity="0.5" />
      <circle cx="28" cy="28" r="12" fill="#e2a62a" stroke="#b9821b" strokeWidth="2.5" />
      <circle cx="28" cy="28" r="5.5" fill="#fffbf2" />
    </svg>
  );
}

const FLIGHT_MS = 700;

/**
 * Over the workshop area: when the runner's count of lights goes up (a right answer), a light rises
 * from the middle of the widget and flies into the next lantern, which lights as it lands. The
 * widget takes no input while it flies (the answer is being shown); a new task lands it at once.
 * Reduced motion: the lantern simply lights.
 */
export function LightFlight({
  earned,
  lights,
  momentKey,
}: {
  earned: number;
  lights: LandedLights;
  momentKey: string | number;
}) {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const orb = useRef<HTMLDivElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new task lands any light in flight
  useEffect(() => {
    const from = lights.get();
    const el = orb.current;
    const area = box.current?.parentElement;
    const target = area
      ?.closest('[data-testid="pier"]')
      ?.querySelector(`[data-grove-lantern="${earned - 1}"]`);
    if (earned <= from || reduced || !el || !area || !target) {
      lights.set(earned);
      return;
    }
    const a = area.getBoundingClientRect();
    const t = target.getBoundingClientRect();
    const x0 = a.width / 2 - 28;
    const y0 = a.height * 0.45 - 28;
    const x1 = t.left + t.width / 2 - a.left - 28;
    const y1 = t.top + t.height * 0.55 - a.top - 28;
    const mid = { x: (x0 + x1) / 2, y: Math.min(y0, y1) - 40 };
    el.style.visibility = 'visible';
    const run = el.animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(0.7)`, opacity: 0.5 },
        { transform: `translate(${mid.x}px, ${mid.y}px) scale(1.25)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${x1}px, ${y1}px) scale(0.45)`, opacity: 1 },
      ],
      { duration: FLIGHT_MS, easing: 'ease-in-out', fill: 'forwards' },
    );
    const land = () => {
      el.style.visibility = 'hidden';
      lights.set(earned);
    };
    run.onfinish = land;
    return () => {
      run.onfinish = null;
      run.cancel();
      land();
    };
  }, [earned, reduced, momentKey, lights]);

  return (
    <div
      ref={box}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 overflow-visible"
    >
      <div
        ref={orb}
        className="absolute top-0 left-0"
        style={{ visibility: 'hidden' }}
        data-testid="grove-light"
      >
        <Light />
      </div>
    </div>
  );
}

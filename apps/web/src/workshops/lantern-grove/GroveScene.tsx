// What Lantern Grove draws around the shared workshop screen (05 §4 W2, rules 2, 3 and 6), without
// the runner or the store: the grove's ground at dusk (margins only), the string of lanterns that
// is the request's product, and the light that flies from a right answer into its lantern.
//
// The footer keeps the pier's height (28 px), so the widget's room is exactly the pier's. In it:
// the request's progress beads, small, on the left, and the lantern string, one lantern per unit
// of the request's reward (what the request card promised), strung between two posts. Each rise of
// the runner's `materialEarned` lights the next unlit lantern; a right answer once the string is
// full makes the whole string glow; a wrong first try makes the next unlit lantern flicker. The
// lanterns still unlit at the end are lights not made. The 44 px lanterns hang over the footer
// into the 12 px gap above and the frame's foot below.

import { useNarrationText, useReducedMotion } from '@number-island/ui';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Beads, type PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import './grove.css';

// ---------------------------------------------------------------- the lights shown

/**
 * The lanterns lit, and the task whose right answer made the full string glow. It outlives a
 * screen (the break offer), not the request.
 */
export interface GroveTally {
  lit(): number;
  glow(): string | number | null;
  set(next: { lit?: number; glow?: string | number | null }): void;
  subscribe(listener: () => void): () => void;
}

export function createGroveTally(): GroveTally {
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

// ---------------------------------------------------------------- the ground

/** Felt sparkles: four curved points, three sizes, scattered unevenly. */
function sparkle(x: number, y: number, r: number): string {
  const k = r * 0.22;
  return `<path d="M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z"/>`;
}

/** Stars in a band of sky above the keys' captions (a key or the bubble may cover one). */
const STARS = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="76" viewBox="0 0 460 76"><g fill="#f0e3c4" stroke="#bfa27a" stroke-width="0.8" opacity="0.85">${[
    sparkle(38, 22, 6),
    sparkle(131, 52, 3.5),
    sparkle(214, 14, 4.5),
    sparkle(305, 44, 7),
    sparkle(402, 20, 3.5),
  ].join('')}</g></svg>`,
);

/** A felt fern: three leaves on a stem, rooted at its foot. */
function Fern({ flip = false, h = 34 }: { flip?: boolean; h?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={(h * 26) / 34}
      height={h}
      viewBox="0 0 26 34"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <path d="M13 34C13 24 12 14 9 4" fill="none" stroke="#4a6649" strokeWidth="2" />
      <path
        d="M12 22C6 21 2 17 1 12C7 12 11 16 12 22Z"
        fill="#7f9c78"
        stroke="#4a6649"
        strokeWidth="1.5"
      />
      <path
        d="M13 17C18 15 22 11 23 6C17 7 13 11 13 17Z"
        fill="#7f9c78"
        stroke="#4a6649"
        strokeWidth="1.5"
      />
      <path
        d="M10 9C7 7 6 4 6 1C9 2 11 5 10 9Z"
        fill="#b5c8a1"
        stroke="#4a6649"
        strokeWidth="1.5"
      />
    </svg>
  );
}

/** The grove's felt things where nothing is read or tapped: stars in the sky band, ferns in the corners. */
function GroveScenery() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div
        className="absolute inset-x-0 top-0 -z-10 h-[76px]"
        style={{ backgroundImage: `url("data:image/svg+xml,${STARS}")` }}
        data-part="grove-stars"
      />
      {/* Over the moss floor, in the corners the footer's string never reaches. */}
      <div className="absolute bottom-0 left-0 z-0 flex items-end" data-part="grove-ferns">
        <Fern h={30} />
        <Fern flip h={22} />
      </div>
      <div className="absolute right-0 bottom-0 z-0 flex items-end" data-part="grove-ferns">
        <Fern h={22} />
        <Fern flip h={30} />
      </div>
    </div>
  );
}

export const groveGround: PlayGround = {
  frame: 'ni-grove',
  strip: 'ni-grove__floor',
  scenery: <GroveScenery />,
};

// ---------------------------------------------------------------- a lantern

/** A felt paper lantern (24 × 28 units): linen and dark, or mustard with its light inside. */
export function Lantern({ lit, height = 44 }: { lit: boolean; height?: number }) {
  return (
    <svg
      width={(height * 24) / 28}
      height={height}
      viewBox="0 0 24 28"
      overflow="visible"
      aria-hidden="true"
      data-lantern={lit ? 'lit' : 'dark'}
    >
      {lit && <circle cx="12" cy="15" r="10.5" fill="#f0cb78" opacity="0.22" />}
      <path d="M12 0V3.5" stroke="#c89a69" strokeWidth="1.2" />
      <rect x="5" y="3" width="14" height="3.5" rx="1.2" fill="#8e6741" />
      <rect
        x="6"
        y="6"
        width="12"
        height="18"
        rx="3"
        fill={lit ? '#e2a62a' : '#e9ddc4'}
        stroke={lit ? '#b9821b' : '#bfa27a'}
        strokeWidth="1.5"
      />
      <path
        d="M10 7.5V22.5M14 7.5V22.5"
        stroke={lit ? '#b9821b' : '#bfa27a'}
        strokeWidth="0.8"
        strokeDasharray="1.6 1.2"
      />
      {lit && <rect x="9.5" y="11" width="5" height="8" rx="2.5" fill="#fffbf2" />}
      <rect x="5" y="23.5" width="14" height="3.5" rx="1.2" fill="#8e6741" />
    </svg>
  );
}

/** A felt post the string is tied to. */
function Post({ h = 48 }: { h?: number }) {
  return (
    <svg width="10" height={h} viewBox={`0 0 10 ${h}`} aria-hidden="true" className="flex-none">
      <rect x="2" y="2" width="6" height={h - 2} rx="2" fill="#8e6741" />
      <path d={`M5 6V${h - 4}`} stroke="#c89a69" strokeWidth="1" strokeDasharray="2 2" />
      <circle cx="5" cy="4" r="3.2" fill="#c89a69" stroke="#8e6741" strokeWidth="1.2" />
    </svg>
  );
}

// ---------------------------------------------------------------- the string (the tray)

/**
 * The request's lanterns, one per unit of its reward, strung between two posts: the lit ones are
 * the lights made. A wrong first try makes the next dark lantern flicker once; a right answer with
 * every lantern already lit makes the whole string glow.
 */
export function LanternString({
  total,
  lit,
  flicker = false,
  flickerKey,
  glowing = false,
}: {
  total: number;
  lit: number;
  flicker?: boolean;
  flickerKey?: string | number;
  glowing?: boolean;
}) {
  const label = useNarrationText()('ui.grove.tray', { n: lit });
  const count = Math.max(total, lit);
  return (
    <div
      role="img"
      aria-label={label}
      className="relative -my-2.5 flex h-12 items-start"
      data-testid="grove-tray"
      data-made={lit}
      data-total={count}
      data-glow={glowing ? 'true' : undefined}
    >
      <Post />
      <div className="relative flex items-start gap-1.5 px-1.5 pt-[3px] before:absolute before:inset-x-0 before:top-[3px] before:border-t-2 before:border-[#c89a69] before:content-['']">
        {Array.from({ length: count }, (_, i) => {
          const flickers = flicker && i === lit;
          return (
            <span
              key={flickers ? `f${flickerKey}` : i}
              className="ni-grove-lantern relative flex-none"
              data-grove-lantern={i}
              data-lit={i < lit ? 'true' : undefined}
              data-newest={i === lit - 1 ? 'true' : undefined}
              data-flicker={flickers ? 'true' : undefined}
            >
              <Lantern lit={i < lit} />
            </span>
          );
        })}
      </div>
      <Post />
    </div>
  );
}

const useTally = (tally: GroveTally) => ({
  lit: useSyncExternalStore(tally.subscribe, tally.lit),
  glow: useSyncExternalStore(tally.subscribe, tally.glow),
});

/** The footer of a grove task: the request's beads, small, on the left; its lanterns on the right,
 * both clear of the ferns in the corners. */
export function GroveBottom({
  done,
  total,
  reward,
  tally,
  moment,
}: {
  done: number;
  total: number;
  /** Lanterns on the string: the request's reward units. */
  reward: number;
  tally: GroveTally;
  moment: Pick<SceneMoment, 'key' | 'cue'>;
}) {
  const { lit, glow } = useTally(tally);
  return (
    <div className="flex w-full items-center justify-between gap-4 px-12">
      <div className="ni-grove-beads flex min-w-0">
        <Beads done={done} total={total} />
      </div>
      <LanternString
        total={reward}
        lit={lit}
        flicker={moment.cue?.kind === 'again'}
        flickerKey={moment.key}
        glowing={glow !== null && glow === moment.key && moment.cue?.kind === 'right'}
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
 * Over the workshop area: keeps the tally with the runner's count. When `materialEarned` rises
 * (a right answer), the next lantern lights at once and the light rises from the middle of the
 * widget and flies into it (700 ms; the widget takes no input then: the answer is being shown);
 * the lantern swells as it arrives. A right answer with every lantern lit makes the string glow
 * while that answer's feedback shows.
 * A new task stops the flight. Reduced motion: the lantern simply lights.
 */
export function LightFlight({
  earned,
  reward,
  phase,
  cue,
  tally,
  momentKey,
}: {
  earned: number;
  reward: number;
  phase: SceneMoment['phase'];
  cue: SceneMoment['cue'];
  tally: GroveTally;
  momentKey: string | number;
}) {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const orb = useRef<HTMLDivElement>(null);

  // A right answer when the string is already full: the whole string glows, for the task that
  // earned it and only while its feedback shows. A world cue belongs to its task and its feedback
  // phase, never to the latest render: when Next shows the next task, the previous right cue is
  // still there for one render (the play screen clears it after), in another phase.
  useEffect(() => {
    const full = reward > 0 && earned >= reward && tally.lit() >= reward;
    if (phase === 'feedback' && cue?.kind === 'right' && full) tally.set({ glow: momentKey });
    else if (cue?.kind !== 'right' || phase !== 'feedback') tally.set({ glow: null });
  }, [phase, cue, earned, reward, tally, momentKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new task stops the flight
  useEffect(() => {
    const from = tally.lit();
    if (earned <= from) return;
    // The lantern is lit at once: whatever the child taps next (Next on the last question opens
    // the summary), the light made is on the string. The flight into it is the flourish.
    tally.set({ lit: earned });
    const el = orb.current;
    const area = box.current?.parentElement;
    const target = area
      ?.closest('[data-testid="pier"]')
      ?.querySelector(`[data-grove-lantern="${earned - 1}"]`);
    if (reduced || !el || !area || !target || !el.animate) return;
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
    run.onfinish = () => {
      el.style.visibility = 'hidden';
    };
    // A new task or leaving: the flourish stops; the lantern is already lit.
    return () => {
      run.onfinish = null;
      run.cancel();
      el.style.visibility = 'hidden';
    };
  }, [earned, reduced, momentKey, tally]);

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

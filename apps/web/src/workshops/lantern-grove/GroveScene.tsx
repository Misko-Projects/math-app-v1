// What Lantern Grove draws around the shared workshop screen (05 §4 W2, rules 2, 3 and 6), without
// the runner or the store: the grove's ground at dusk (margins only), the string of lanterns that
// is both the request's progress and its product, and the light that flies from a right answer
// into its lantern.
//
// One lantern per question (the runner's `progress().total`, lesson items included), strung across
// the footer between two posts. A question resolved with a light made lights its lantern; one
// resolved without (a second wrong, or a right answer past the request's reward: the runner deals
// at most the reward) is passed: its lantern stays unlit and gets a leaf. So the lit lanterns are
// always the runner's `materialEarned`, the lights the request has made.
//
// The footer keeps the pier's height (28 px), so the widget's room is exactly the pier's; the
// 36 px lanterns hang over it into the 12 px gap above and the frame's foot below.

import { useNarrationText, useReducedMotion } from '@number-island/ui';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import './grove.css';

// ---------------------------------------------------------------- the tally

export type LanternMark = 'lit' | 'passed';

/**
 * What each question's lantern shows, in order. Marks are added when a question is resolved; a lit
 * one when its light lands (or at once under reduced motion). It outlives a screen (the break
 * offer), not the request.
 */
export interface GroveTally {
  marks(): readonly LanternMark[];
  add(marks: readonly LanternMark[]): void;
  subscribe(listener: () => void): () => void;
  /** The runner's counts as last seen: `done` resolved questions, `lit` of them with a light. */
  seen: { done: number; lit: number };
  /** Marks whose light is on its way, and the task it was made in. */
  pending: { marks: readonly LanternMark[]; key: string | number } | null;
}

export function createGroveTally(): GroveTally {
  let marks: readonly LanternMark[] = [];
  const listeners = new Set<() => void>();
  return {
    marks: () => marks,
    add(more) {
      if (more.length === 0) return;
      marks = [...marks, ...more];
      for (const l of listeners) l();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    seen: { done: 0, lit: 0 },
    pending: null,
  };
}

/**
 * The marks for questions just resolved: `done` and `earned` are the runner's counts now. The
 * runner resolves a question and counts its light in the same step, so each new question is lit
 * while lights are still unaccounted for.
 */
export function newMarks(seen: GroveTally['seen'], done: number, earned: number): LanternMark[] {
  const marks: LanternMark[] = [];
  let lit = seen.lit;
  for (let i = seen.done; i < done; i += 1) {
    if (lit < earned) {
      marks.push('lit');
      lit += 1;
    } else marks.push('passed');
  }
  return marks;
}

const useMarks = (tally: GroveTally) => useSyncExternalStore(tally.subscribe, tally.marks);

// ---------------------------------------------------------------- the ground

/** Stitched stars in a band of sky above the keys' captions (a key or the bubble may cover one). */
const STARS = encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="168" height="76" viewBox="0 0 168 76">' +
    '<g fill="none" stroke="#e9ddc4" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2.2 1.6" opacity="0.7">' +
    '<path d="M22 12v12M16 18h12"/><path d="M98 40v9M93.5 44.5h9"/><path d="M146 8v10M141 13h10"/>' +
    '<path d="M60 56v8M56 60h8"/></g></svg>',
);

/** The crescent moon: in the right margin under the header, where no key, caption or bubble reaches. */
function Moon() {
  return (
    <svg
      width="22"
      height="30"
      viewBox="0 0 22 30"
      className="absolute top-[8.25rem] right-px -z-10"
      data-part="grove-moon"
    >
      <path
        d="M15 2C7 3 2 9 2 15.5S7 28 15 28.5C10 25.5 8 21 8 15.5S10 5 15 2Z"
        fill="#f6eedb"
        stroke="#e9ddc4"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 6C9.5 8.5 8 12 8 15.5S9.5 22.5 12.5 25"
        fill="none"
        stroke="#bfa27a"
        strokeWidth="1"
        strokeDasharray="2 1.6"
      />
    </svg>
  );
}

/** A felt fern: three leaves on a stem, rooted at its foot. */
function Fern({ flip = false, h = 34 }: { flip?: boolean; h?: number }) {
  return (
    <svg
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

/**
 * The grove's felt things where nothing is read or tapped: stars in the sky band, the moon in the
 * right margin, ferns in the frame's bottom corners.
 */
function GroveScenery() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div
        className="absolute inset-x-0 top-0 -z-10 h-[76px]"
        style={{ backgroundImage: `url("data:image/svg+xml,${STARS}")` }}
        data-part="grove-stars"
      />
      <Moon />
      {/* Over the moss floor (the strip behind the footer), in the corners the string never reaches. */}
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

/**
 * A felt paper lantern (24 × 28 units): to come (linen, dark), lit (mustard, its light inside and
 * a soft glow), or passed (linen, dark, a sage leaf tied at its foot: done without a light).
 */
export function Lantern({ state, size = 36 }: { state: LanternMark | 'to-come'; size?: number }) {
  const lit = state === 'lit';
  return (
    <svg
      width={size}
      height={(size * 28) / 24}
      viewBox="0 0 24 28"
      overflow="visible"
      aria-hidden="true"
      data-lantern={state}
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
      {state === 'passed' && (
        <path
          d="M14 25.5C18 24 21 25 22.5 28C18.5 29 15.5 28 14 25.5Z"
          fill="#7f9c78"
          stroke="#4a6649"
          strokeWidth="0.9"
        />
      )}
    </svg>
  );
}

/** A felt post the string is tied to. */
function Post() {
  return (
    <svg width="10" height="44" viewBox="0 0 10 44" aria-hidden="true" className="flex-none">
      <rect x="2" y="2" width="6" height="42" rx="2" fill="#8e6741" />
      <path d="M5 6V40" stroke="#c89a69" strokeWidth="1" strokeDasharray="2 2" />
      <circle cx="5" cy="4" r="3.2" fill="#c89a69" stroke="#8e6741" strokeWidth="1.2" />
    </svg>
  );
}

// ---------------------------------------------------------------- the string (progress and tray)

/**
 * The request's lanterns, one per question, strung between two posts: the progress and the lights
 * made. For a screen reader it is the progress bar it replaces (how many are done), and it says
 * the lanterns lit. A wrong answer makes the question's own lantern flicker once (it stays dark).
 */
export function LanternString({
  total,
  marks,
  flicker = false,
  flickerKey,
}: {
  total: number;
  marks: readonly LanternMark[];
  flicker?: boolean;
  flickerKey?: string | number;
}) {
  const t = useNarrationText();
  const lit = marks.filter((m) => m === 'lit').length;
  const count = Math.max(total, marks.length);
  return (
    <div
      role="progressbar"
      aria-label={t('ui.pier.progress')}
      aria-valuemin={0}
      aria-valuemax={count}
      aria-valuenow={marks.length}
      aria-valuetext={t('ui.grove.tray', { n: lit })}
      className="relative -my-2 flex h-11 items-start"
      data-testid="grove-tray"
      data-made={lit}
      data-done={marks.length}
      data-total={count}
    >
      <Post />
      <div className="relative flex items-start gap-1.5 px-1.5 pt-[3px] before:absolute before:inset-x-0 before:top-[3px] before:border-t-2 before:border-[#c89a69] before:content-['']">
        {Array.from({ length: count }, (_, i) => {
          const mark = marks[i];
          const flickers = flicker && i === marks.length;
          return (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: a lantern is its question's place
              key={flickers ? `f${flickerKey}` : i}
              className="ni-grove-lantern relative flex-none"
              data-grove-lantern={i}
              data-lit={mark === 'lit' ? 'true' : undefined}
              data-newest={mark === 'lit' && i === marks.length - 1 ? 'true' : undefined}
              data-flicker={flickers ? 'true' : undefined}
            >
              <Lantern state={mark ?? 'to-come'} />
            </span>
          );
        })}
      </div>
      <Post />
    </div>
  );
}

/** The footer of a grove task: the lantern string, centred. */
export function GroveBottom({
  total,
  tally,
  moment,
}: {
  total: number;
  tally: GroveTally;
  moment: Pick<SceneMoment, 'key' | 'cue'>;
}) {
  const marks = useMarks(tally);
  return (
    <LanternString
      total={total}
      marks={marks}
      flicker={moment.cue?.kind === 'again'}
      flickerKey={moment.key}
    />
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
 * Over the workshop area: keeps the tally with the runner's counts. When a question is resolved
 * with a light, the light rises from the middle of the widget and flies into the question's
 * lantern, which lights as it lands (700 ms; the widget takes no input then: the answer is being
 * shown). A new task lands it at once. Reduced motion: the lantern simply lights.
 */
export function LightFlight({
  done,
  earned,
  tally,
  momentKey,
}: {
  done: number;
  earned: number;
  tally: GroveTally;
  momentKey: string | number;
}) {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const orb = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fresh = newMarks(tally.seen, done, earned);
    tally.seen = { done, lit: tally.seen.lit + fresh.filter((m) => m === 'lit').length };
    if (fresh.length > 0) {
      tally.pending = { marks: [...(tally.pending?.marks ?? []), ...fresh], key: momentKey };
    }
    const flying = tally.pending;
    if (!flying) return;
    const landNow = () => {
      if (tally.pending !== flying) return;
      tally.pending = null;
      tally.add(flying.marks);
    };
    const at = tally.marks().length + flying.marks.lastIndexOf('lit');
    const el = orb.current;
    const area = box.current?.parentElement;
    const target = area
      ?.closest('[data-testid="pier"]')
      ?.querySelector(`[data-grove-lantern="${at}"]`);
    // A light made in an earlier task lands at once; so does one with nowhere to fly.
    if (flying.key !== momentKey || !flying.marks.includes('lit') || reduced || !el || !area || !target) {
      landNow();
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
    run.onfinish = () => {
      el.style.visibility = 'hidden';
      landNow();
    };
    // Unmounted or re-run: the flight stops; the next run lands it (a new task) or flies it again.
    return () => {
      run.onfinish = null;
      run.cancel();
      el.style.visibility = 'hidden';
    };
  }, [done, earned, reduced, momentKey, tally]);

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

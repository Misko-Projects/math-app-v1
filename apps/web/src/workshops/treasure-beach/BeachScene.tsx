// What Treasure Beach draws around the shared workshop screen (05 §4 W4, rules 2, 3 and 6),
// without the runner or the store: a beach by day (margins only), the crab's dig at the foot, and
// the gems the request will make.
//
// The footer keeps the pier's height (28 px), so the widget's room is exactly the pier's; the beach
// is the sand under it, the screen's width. On the sand, left to right: the request's progress
// beads (small), the crab beside its dig and its chest, and one place per unit of the request's
// reward (what the request card promised), each a dashed gem edge: empty, a gem goes here. Each
// rise of the runner's `materialEarned` puts the next gem in place at once (`../play/tray`); a
// right answer once every gem is in place makes the row hop; a wrong first try makes the next
// place wobble.
//
// The dig shows only what the item and the answer say (`./closeness`): rings of felt rays round
// the hole, three when hot, two when warm, one when cool (count and size, not colour alone); the
// chest dug up and open when the checker accepted the answer. A compare or order answer opens the
// chest or leaves it shut, with no rays. The crab is the same after every dig. It all belongs to
// the task that was answered and to its cue; a new task smooths the sand again.

import { Pebbling, useNarrationText } from '@number-island/ui';
import type { CSSProperties } from 'react';
import { Beads, type PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { TrayFlight, type TrayTally, trayCheers, trayLabelKey, useTrayTally } from '../play/tray';
import { type BeachView, beachView, rays } from './closeness';
import './beach.css';

// ---------------------------------------------------------------- a gem

/** Gem felt: sea facets, an edge 5:1 on the beach's sand (#efd9a4). */
export const GEM_EDGE = '#24566a';

/** A felt sea-gem (three facets, a stitch), or its empty place: the same outline, dashed. 22 × 22 by default. */
export function FeltGem({
  set = true,
  size = 22,
  className,
}: {
  set?: boolean;
  size?: number;
  className?: string;
}) {
  const outline = 'M6 3H16L21 9L11 21L1 9Z';
  return (
    <svg
      width={className ? undefined : size}
      height={className ? undefined : size}
      className={className}
      viewBox="0 0 22 22"
      overflow="visible"
      aria-hidden="true"
      data-gem-piece={set ? 'set' : 'empty'}
    >
      {set ? (
        <>
          <path d={outline} fill="#5fa8c0" />
          <path d="M1 9H21L11 21Z" fill="#3f8aa6" />
          <path d="M6 3L8.5 9H13.5L16 3Z" fill="#9fd3e0" />
          <path d="M8.5 9L11 21L13.5 9" fill="none" stroke="#24566a" strokeWidth="1.1" />
          <path d="M3.5 9H18.5" stroke="#e7f5f8" strokeWidth="1" strokeDasharray="2 1.6" />
          <path
            d={outline}
            fill="none"
            stroke={GEM_EDGE}
            strokeWidth="2"
            strokeLinejoin="round"
            data-part="gem-face"
          />
        </>
      ) : (
        <path
          d={outline}
          fill="none"
          stroke={GEM_EDGE}
          strokeWidth="1.8"
          strokeLinejoin="round"
          strokeDasharray="4 3"
        />
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- the chest

const WOOD = '#c89a69';
const WOOD_SIDE = '#a87b4e';
const WOOD_EDGE = '#7a5634';
const BAND = '#e2b54c';
const BAND_EDGE = '#8e6741';

/**
 * A felt treasure chest (kit language: plain felt, a stitch inside the edge, no gloss): shut, with
 * its clasp, or open, its lid back and `gems` sea-gems showing. 48 × 44 by default.
 */
export function FeltChest({
  open = false,
  gems = 1,
  size = 48,
}: {
  open?: boolean;
  /** Gems showing in an open chest (1 to 3). */
  gems?: number;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={(size * 44) / 48}
      viewBox="0 0 48 44"
      overflow="visible"
      aria-hidden="true"
      data-chest={open ? 'open' : 'shut'}
    >
      {open ? (
        <>
          {/* The lid thrown back: its dark inside shows behind the box, tilted away. */}
          <path
            d="M2 21L6 2H42L46 21Z"
            fill="#6e4b2c"
            stroke={WOOD_EDGE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M8 7H40" stroke="#d9b98c" strokeWidth="1.2" strokeDasharray="3 2.5" />
        </>
      ) : null}
      {/* The box. */}
      <rect x="4" y="20" width="40" height="22" rx="4" fill={WOOD} />
      <rect x="4" y="34" width="40" height="8" rx="3" fill={WOOD_SIDE} />
      <rect
        x="4"
        y="20"
        width="40"
        height="22"
        rx="4"
        fill="none"
        stroke={WOOD_EDGE}
        strokeWidth="2.2"
      />
      <path d="M8 25H40" stroke="#fffbf2" strokeWidth="1.2" strokeDasharray="3 2.5" />
      <rect x="20" y="20" width="8" height="22" fill={BAND} stroke={BAND_EDGE} strokeWidth="1.4" />
      {open
        ? /* The gems heaped up out of the box, over its rim. */
          Array.from({ length: Math.max(1, Math.min(3, gems)) }, (_, i) => (
            <g
              // biome-ignore lint/suspicious/noArrayIndexKey: gems have no identity beyond their place
              key={i}
              transform={`translate(${[13, 3, 23][i]} ${[1, 8, 8][i]})`}
            >
              <FeltGem size={22} />
            </g>
          ))
        : null}
      {!open && (
        <>
          {/* The lid, shut: a rounded top over the box, and the clasp. */}
          <path
            d="M4 21V14C4 9 8 6 13 6H35C40 6 44 9 44 14V21Z"
            fill={WOOD}
            stroke={WOOD_EDGE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M8 12H40" stroke="#fffbf2" strokeWidth="1.2" strokeDasharray="3 2.5" />
          <rect
            x="20"
            y="6"
            width="8"
            height="15"
            fill={BAND}
            stroke={BAND_EDGE}
            strokeWidth="1.4"
          />
          <rect
            x="19.5"
            y="17"
            width="9"
            height="9"
            rx="2"
            fill={BAND}
            stroke={BAND_EDGE}
            strokeWidth="1.6"
          />
        </>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- the ground

/** The beach by day: the pier's sky, the beach's sand from the mat's foot (the dig is in the footer). */
export const beachGround: PlayGround = {
  frame: 'ni-beach',
  strip: 'ni-beach__sand',
};

// ---------------------------------------------------------------- the dig

export const DIG_W = 64;
export const DIG_H = 54;
const CX = DIG_W / 2;
const CY = 30;

/** Ring k (0 inner): its radius, its rays, a ray's length and width. Each ring is larger and has more rays. */
const RINGS = [
  { r: 15, n: 7, len: 7, w: 5, fill: '#f6cf55', edge: '#9a6a12' },
  { r: 21, n: 10, len: 7, w: 4.8, fill: '#f2ad45', edge: '#94591a' },
  { r: 27, n: 14, len: 7.5, w: 4.8, fill: '#ec8f3e', edge: '#8a4a1c' },
] as const;

/**
 * The crab's dig: a hole in the sand with its little heap, and round it `n` rings of felt rays
 * (petals pointing out, like a felt sun: never an outline, so never the app's picked or focus
 * ring). n = 0 draws the smooth sand where nothing was dug yet.
 */
export function Dig({ n, dug }: { n: number; dug: boolean }) {
  return (
    <svg
      width={DIG_W}
      height={DIG_H}
      viewBox={`0 0 ${DIG_W} ${DIG_H}`}
      overflow="visible"
      aria-hidden="true"
      data-part="dig"
    >
      {RINGS.slice(0, n).map((ring, k) => (
        <g
          // biome-ignore lint/suspicious/noArrayIndexKey: rings have no identity beyond their place
          key={k}
          className="ni-beach-ring"
          style={{ '--k': k, transformOrigin: `${CX}px ${CY}px` } as CSSProperties}
          data-ring={k}
        >
          {Array.from({ length: ring.n }, (_, i) => {
            const a = (i / ring.n) * 2 * Math.PI + k * 0.4;
            const x = CX + Math.cos(a) * (ring.r - ring.len / 2);
            const y = CY + Math.sin(a) * (ring.r - ring.len / 2) * 0.82;
            return (
              <ellipse
                // biome-ignore lint/suspicious/noArrayIndexKey: rays have no identity beyond their place
                key={i}
                cx={x}
                cy={y}
                rx={ring.len / 2 + 0.6}
                ry={ring.w / 2}
                transform={`rotate(${(a * 180) / Math.PI} ${x} ${y})`}
                fill={ring.fill}
                stroke={ring.edge}
                strokeWidth="1.2"
                data-part="ray"
              />
            );
          })}
        </g>
      ))}
      {dug ? (
        <>
          {/* The hole, and the heap of sand dug out of it. */}
          <path
            d={`M${CX - 11} ${CY}C${CX - 11} ${CY - 5} ${CX + 11} ${CY - 5} ${CX + 11} ${CY}C${CX + 11} ${CY + 5} ${CX - 11} ${CY + 5} ${CX - 11} ${CY}Z`}
            fill="#9c7444"
            stroke="#7a5634"
            strokeWidth="1.6"
          />
          <path
            d={`M${CX - 9} ${CY + 1}C${CX - 6} ${CY + 4} ${CX + 6} ${CY + 4} ${CX + 9} ${CY + 1}`}
            fill="none"
            stroke="#e8cf98"
            strokeWidth="1.4"
            strokeDasharray="2.5 2"
          />
        </>
      ) : null}
    </svg>
  );
}

// ---------------------------------------------------------------- the crab's place

const RAY_LABEL = {
  hot: 'ui.beach.dig.hot',
  warm: 'ui.beach.dig.warm',
  cool: 'ui.beach.dig.cool',
  found: 'ui.beach.dig.found',
} as const;

/** What the beach shows for the moment on screen. */
export function viewFor(moment: Pick<SceneMoment, 'cue' | 'given' | 'missed'>): BeachView {
  if (!moment.given) return null;
  // A lesson turn answered wrong shows its dig or its closed chest too, though no cue is on screen.
  if (!moment.cue) return moment.missed ? beachView(moment.given, false) : null;
  return beachView(moment.given, moment.cue.kind === 'right');
}

/**
 * The crab, its dig and its chest. The crab is drawn the same after every answer (nothing droops):
 * only the dig and the chest change. The chest is open exactly when the answer was right.
 */
export function CrabDig({ view, momentKey }: { view: BeachView; momentKey: string | number }) {
  const t = useNarrationText();
  const open =
    view?.kind === 'chest' ? view.open : view?.kind === 'dig' && view.dig.warmth === 'found';
  const miss = view?.kind === 'dig' && view.dig.warmth !== 'found' ? view.dig.warmth : null;
  const shut = view?.kind === 'chest' && !view.open;
  const label = miss
    ? t(RAY_LABEL[miss])
    : open
      ? t(view?.kind === 'dig' ? RAY_LABEL.found : 'ui.beach.chest.open')
      : shut
        ? t('ui.beach.chest.shut')
        : t('ui.beach.beach');
  return (
    <>
      {/* Said without moving focus: how close the dig came, or the chest (06: a screen reader hears
          the result the picture shows). Empty before an answer. */}
      <span className="sr-only" aria-live="polite" data-testid="beach-dig-said">
        {view ? label : ''}
      </span>
      <div
        role="img"
        aria-label={label}
        className="ni-beach-dig relative flex flex-none items-end gap-1"
        style={{ height: DIG_H }}
        data-testid="beach-dig"
        data-warmth={view?.kind === 'dig' ? view.dig.warmth : undefined}
        data-rays={miss ? rays(miss) : 0}
        data-chest={open ? 'open' : 'shut'}
      >
        <span className="flex-none self-end" data-part="crab">
          <Pebbling species="crab" palette="coral" number={null} pose="idle" size={44} />
        </span>
        {/* A new task smooths the sand: the key restarts the dig's motion. */}
        <span key={momentKey} className="relative flex-none" data-part="dig-spot">
          <Dig n={miss ? rays(miss) : 0} dug={miss !== null} />
        </span>
        <span
          key={`c${momentKey}`}
          className={`relative mb-0.5 flex-none ${open ? 'ni-beach-chest--open' : ''} ${shut ? 'ni-beach-chest--shut' : ''}`}
          data-part="chest"
        >
          <FeltChest open={open} />
          {/* A wrong compare or order answer: the crab tried here, and a small heap of sand sits by
            the closed chest for the whole feedback (drawn, so a still and reduced motion show it). */}
          {shut && (
            <svg
              width="26"
              height="14"
              viewBox="0 0 26 14"
              aria-hidden="true"
              className="absolute bottom-0 -left-5"
              data-part="sand-heap"
            >
              <path
                d="M1 13C3 6 8 2 13 2C18 2 23 6 25 13Z"
                fill="#e2c486"
                stroke="#9c7444"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M6 10C9 7 17 7 20 10"
                fill="none"
                stroke="#fff6e0"
                strokeWidth="1.2"
                strokeDasharray="2.5 2"
              />
            </svg>
          )}
          {shut && (
            <span aria-hidden="true" className="ni-beach-puff" data-part="puff">
              <i />
              <i />
              <i />
            </span>
          )}
        </span>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- the gems (the tray)

/**
 * The request's places for gems, one per unit of its reward: the set ones are the gems made, in
 * fives. A wrong first try makes the next empty place wobble once; a right answer with every gem
 * already in place makes the row hop.
 */
export function GemTray({
  total,
  made,
  wobble = false,
  wobbleKey,
  hop = false,
}: {
  total: number;
  made: number;
  wobble?: boolean;
  wobbleKey?: string | number;
  hop?: boolean;
}) {
  const label = useNarrationText()(trayLabelKey('ui.beach.tray', made), { n: made });
  const count = Math.max(total, made);
  return (
    <div
      role="img"
      aria-label={label}
      className="relative flex h-12 items-center"
      data-testid="beach-tray"
      data-made={made}
      data-total={count}
      data-hop={hop ? 'true' : undefined}
    >
      {Array.from({ length: count }, (_, i) => {
        const wobbles = wobble && i === made;
        return (
          <span
            key={wobbles ? `w${wobbleKey}` : i}
            className={`ni-beach-slot relative flex-none ${i > 0 && i % 5 === 0 ? 'ms-3' : i > 0 ? 'ms-1' : ''}`}
            style={{ '--i': i } as CSSProperties}
            data-beach-slot={i}
            data-set={i < made ? 'true' : undefined}
            data-newest={i === made - 1 ? 'true' : undefined}
            data-wobble={wobbles ? 'true' : undefined}
          >
            <FeltGem set={i < made} />
          </span>
        );
      })}
    </div>
  );
}

/** The footer of a beach task: the beads (small), the crab with its dig and chest, the gems. */
export function BeachBottom({
  done,
  total,
  reward,
  tally,
  moment,
}: {
  done: number;
  total: number;
  /** Places for gems: the request's reward units. */
  reward: number;
  tally: TrayTally;
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>;
}) {
  const { lit, glow } = useTrayTally(tally);
  const view = viewFor(moment);
  return (
    <div className="flex w-full items-center gap-3">
      <div className="ni-beach-beads flex min-w-0 flex-none">
        <Beads done={done} total={total} />
      </div>
      <div className="-my-[13px] flex min-w-0 flex-1 justify-center">
        <CrabDig view={view} momentKey={moment.key} />
      </div>
      <div className="-my-2.5 flex flex-none items-center">
        <GemTray
          total={reward}
          made={lit}
          wobble={moment.cue?.kind === 'again'}
          wobbleKey={moment.key}
          hop={trayCheers(glow, moment)}
        />
      </div>
    </div>
  );
}

/**
 * Over the workshop area (`../play/tray`): when `materialEarned` rises (a right answer), the next
 * gem is in place at once and a gem flies into it from the middle of the widget (700 ms).
 * Reduced motion: the gem is simply there.
 */
export function GemFlight(props: {
  earned: number;
  reward: number;
  phase: SceneMoment['phase'];
  cue: SceneMoment['cue'];
  tally: TrayTally;
  momentKey: string | number;
}) {
  return (
    <TrayFlight
      {...props}
      target={(i) => `[data-beach-slot="${i}"]`}
      testId="beach-flight"
      size={44}
    >
      <FeltGem size={44} />
    </TrayFlight>
  );
}

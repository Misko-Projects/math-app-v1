// What the Builder's Yard draws around the shared workshop screen (05 §4 W10, rules 2, 3 and 6),
// without the runner or the store: a builder's yard by day (the pier's sky; a sawdust floor from
// the mat's foot), a heap of logs, the yard's shed with its workbench, and the glass and beams the
// request will bring.
//
// The footer keeps the pier's height, so the widget's room is exactly the pier's. In the band,
// left to right: the request's progress beads (small), the yard (a log heap, then the product
// moment), the shed (always at one place), and one place per unit of the request's reward in the
// order the runner pays them (`./payOrder`): glass, beam, glass, beam, glass. An empty place has
// the outline of the product that goes there; each rise of `materialEarned` fills the next one at
// once (`../play/tray`).
//
// The yard hosts shape and length questions, so nothing in the band may look like part of one: no
// number, no unit blocks, no ticks, no row of equal planks (the logs are a heap). The product
// moment is the product only, never anything of the item: after a right answer that paid a unit,
// a pane set into a window frame (glass: frame, glazing bars, a sheen) or a beam leaning on a
// sawhorse (beam: one fixed drawn length, slanted, so it is never a third length to compare);
// after a wrong first try or a missed lesson turn, the empty frame or the bare sawhorse of the
// product the next place waits for (calm: "still waiting", nothing crossed out). These are still
// pictures; they belong to the task that was answered and to its cue.

import { type ArtProps, materialArt, useNarrationText } from '@number-island/ui';
import type { ComponentType, CSSProperties } from 'react';
import { useEffect, useSyncExternalStore } from 'react';
import { Beads, type PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { TrayFlight, type TrayTally, trayCheers, useTrayTally } from '../play/tray';
import type { YardProduct } from './payOrder';
import './yard.css';

// ---------------------------------------------------------------- colours and sizes

/** Felt colours, literal (the screen is not in a felt scene root): the kit's palette. */
export const FELT = {
  wood: '#c89a69',
  woodTop: '#dcb88e',
  woodEdge: '#8e6741',
  woodDeep: '#6d5340',
  roof: '#5f8f6b',
  roofEdge: '#3f6a4b',
  wall: '#f2e2c4',
  wallEdge: '#a0835b',
  /** The kit's glazing (`shallows`): the same pane in the band, the tray and the Storehouse. */
  glass: '#a4bed5',
  glassEdge: '#3f6e95',
  sheen: '#fffbf2',
  beam: '#f2c45a',
  beamTop: '#f8dc93',
  beamEnd: '#d9a23a',
  paper: '#f6eedb',
  ink: '#5a4a42',
} as const;

/** The footer picture's height (the band is 54 px; the picture overhangs 11 px top and bottom). */
const H = 50;
/** The shed in the band: inside the footer picture's 50 px. */
export const SHED_W = 46;
const SHED_H = 50;
/** The product moment's box at the yard's end, px. */
export const MOMENT_W = 76;

// ---------------------------------------------------------------- the product moment

/**
 * A window frame standing on two feet. `glazed`: the pane is set in (pale blue glass, the glazing
 * bars across it, one short sheen); otherwise the frame is empty and waits (a dashed place inside).
 */
export function WindowFrame({ glazed, size = 46 }: { glazed: boolean; size?: number }) {
  const arch = 'M9 44V19A14 14 0 0 1 37 19V44Z';
  const inner = 'M14 40V20A9 9 0 0 1 32 20V40Z';
  return (
    <svg
      width={size}
      height={(size * 50) / 46}
      viewBox="0 0 46 50"
      aria-hidden="true"
      data-part="window-frame"
      data-glazed={glazed ? 'true' : 'false'}
    >
      {/* Its feet. */}
      <path d="M6 48H17M29 48H40" stroke={FELT.woodEdge} strokeWidth="3" strokeLinecap="round" />
      <path d="M11 44V48M35 44V48" stroke={FELT.woodEdge} strokeWidth="2.4" />
      <path d={arch} fill={FELT.wood} stroke={FELT.woodEdge} strokeWidth="1.8" />
      {glazed ? (
        <g data-part="pane">
          <path d={inner} fill={FELT.glass} stroke={FELT.glassEdge} strokeWidth="1.6" />
          {/* The glazing bars: one down, one across. */}
          <path d="M23 11.5V40M14 28H32" stroke={FELT.wood} strokeWidth="3" />
          <path d="M23 11.5V40M14 28H32" stroke={FELT.woodEdge} strokeWidth="0.9" />
          {/* One short sheen in felt cream (no gloss gradient). */}
          <path
            d="M16.5 24.5L20 19.5"
            stroke={FELT.sheen}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      ) : (
        <path
          d={inner}
          fill={FELT.paper}
          stroke={FELT.woodEdge}
          strokeWidth="1.4"
          strokeDasharray="3 2.6"
          data-part="empty-pane"
        />
      )}
    </svg>
  );
}

/** The beam's one drawn length in the band, px (never the item's). */
export const BAND_BEAM = 58;

/**
 * A sawhorse with a beam leaning on it (one end on the floor, the other on the sawhorse's top, at
 * a slant), or the bare sawhorse waiting. The beam is always the same drawn length.
 */
export function BeamStand({ laid, size = 64 }: { laid: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={(size * 50) / 64}
      viewBox="0 0 64 50"
      aria-hidden="true"
      data-part="beam-stand"
      data-laid={laid ? 'true' : 'false'}
    >
      {/* The sawhorse, side on: a top rail on two splayed legs (an A). */}
      <path
        d="M42 22L35 48M50 22L57 48"
        stroke={FELT.woodEdge}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <rect
        x="38"
        y="18"
        width="16"
        height="6"
        rx="2"
        fill={FELT.wood}
        stroke={FELT.woodEdge}
        strokeWidth="1.6"
      />
      {laid ? (
        <g transform="rotate(-24 6 44)" data-part="beam">
          <rect
            x="4"
            y="38"
            width={BAND_BEAM}
            height="10"
            rx="2.5"
            fill={FELT.beam}
            stroke={FELT.woodEdge}
            strokeWidth="1.7"
          />
          {/* Its top face and one wavy grain: timber, no marks. */}
          <path d={`M7 40.5H${BAND_BEAM}`} stroke={FELT.beamTop} strokeWidth="2" />
          <path
            d="M9 44.5C20 42.5 28 46 40 43.5S52 43 56 44"
            fill="none"
            stroke={FELT.beamEnd}
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <ellipse
            cx={BAND_BEAM + 1}
            cy="43"
            rx="2"
            ry="4"
            fill={FELT.beamEnd}
            stroke={FELT.woodEdge}
            strokeWidth="1.2"
          />
        </g>
      ) : (
        // The beam's place: its outline, dashed, where it will lean (as an empty tray place).
        <rect
          x="4"
          y="38"
          width={BAND_BEAM}
          height="10"
          rx="2.5"
          transform="rotate(-24 6 44)"
          fill="none"
          stroke="#a0711f"
          strokeWidth="1.6"
          strokeDasharray="3.5 2.6"
          data-part="empty-beam"
        />
      )}
    </svg>
  );
}

/** What the yard's end shows for the moment on screen. */
export type YardView = null | { product: YardProduct; made: boolean };

/** The unit the latest rise of `materialEarned` paid, and the task whose answer paid it. */
export interface PaidUnit {
  key: string | number;
  unit: number;
}

/** Which task paid which unit: written by the flight when `materialEarned` rises. */
export interface PaidLedger {
  get(): PaidUnit | null;
  set(next: PaidUnit | null): void;
  subscribe(listener: () => void): () => void;
}

export function createPaidLedger(): PaidLedger {
  let paid: PaidUnit | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => paid,
    set(next) {
      if (next?.key === paid?.key && next?.unit === paid?.unit) return;
      paid = next;
      for (const f of listeners) f();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/**
 * The yard's end for the moment: after a right answer that paid a unit, that unit's product made;
 * after a wrong first try or a missed lesson turn, the product the next place waits for, not made
 * (nothing when the tray is full);
 * otherwise nothing (before an answer, or a right answer that paid nothing, such as a lesson turn).
 */
export function viewFor(
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>,
  order: readonly YardProduct[],
  paid: PaidUnit | null,
  lit: number,
): YardView {
  if (!moment.given || order.length === 0) return null;
  // A full tray (a right warm-up can pay a unit, so it can fill before the last item) has no
  // next place: nothing waits.
  const waiting = (): YardView => {
    const product = order[lit];
    return product ? { product, made: false } : null;
  };
  if (!moment.cue) return moment.missed ? waiting() : null;
  if (moment.cue.kind !== 'right') return waiting();
  if (!paid || paid.key !== moment.key) return null;
  const product = order[paid.unit];
  return product ? { product, made: true } : null;
}

/** The narration key for what the yard's end shows. */
function viewLabel(view: YardView, retry: boolean): string {
  if (!view) return 'ui.yard.yard';
  if (view.made) return view.product === 'glass' ? 'ui.yard.glass' : 'ui.yard.beam';
  return retry ? 'ui.yard.waiting' : 'ui.yard.waiting-done';
}

/** A heap of three logs, end on (decoration: a heap, never a row of equal pieces to count). */
function LogHeap() {
  const log = (cx: number, cy: number, r: number) => (
    <g key={`${cx}-${cy}`}>
      <circle cx={cx} cy={cy} r={r} fill={FELT.woodTop} stroke={FELT.woodEdge} strokeWidth="1.6" />
      <circle cx={cx} cy={cy} r={r * 0.45} fill="none" stroke={FELT.wood} strokeWidth="1.2" />
    </g>
  );
  return (
    <svg width="44" height="30" viewBox="0 0 44 30" aria-hidden="true" data-part="log-heap">
      {log(11, 21, 8)}
      {log(29, 22, 7)}
      {log(20, 9.5, 7.5)}
    </svg>
  );
}

/** The yard: the log heap, and at its end (beside the shed) the product moment. */
export function YardPlace({
  view,
  momentKey,
  retry = true,
}: {
  view: YardView;
  momentKey: string | number;
  /** Whether the child may try this item again (only after an `again` cue). */
  retry?: boolean;
}) {
  const t = useNarrationText();
  const label = t(viewLabel(view, retry));
  return (
    <div className="relative flex min-w-0 flex-1 items-end justify-end" style={{ height: H }}>
      {/* Said without moving focus (06): what the picture shows; never a number. */}
      <span className="sr-only" aria-live="polite" data-testid="yard-said">
        {view ? label : ''}
      </span>
      <div
        className="flex min-w-0 flex-1 items-end justify-center self-stretch overflow-hidden pb-[2px]"
        aria-hidden="true"
        data-part="yard-floor"
      >
        <span className="leading-[0] max-[899px]:hidden">
          <LogHeap />
        </span>
      </div>
      <div
        key={momentKey}
        role="img"
        aria-label={label}
        className={`relative flex flex-none items-end justify-center leading-[0] ${view ? 'ni-yard-moment' : ''}`}
        style={{ width: MOMENT_W, height: H }}
        data-testid="yard-moment"
        data-view={view ? `${view.product}-${view.made ? 'made' : 'waiting'}` : 'idle'}
      >
        {view?.product === 'glass' ? <WindowFrame glazed={view.made} /> : null}
        {view?.product === 'beam' ? <BeamStand laid={view.made} /> : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the shed

/**
 * The yard's shed: felt walls under a green roof, an open door, and in front of it the workbench
 * with a mallet. At one place in the band whatever the answer.
 */
export function Shed({ size = SHED_W }: { size?: number }) {
  return (
    <svg
      width={size}
      height={(SHED_H * size) / SHED_W}
      viewBox={`0 0 ${SHED_W} ${SHED_H}`}
      aria-hidden="true"
      data-part="shed"
      overflow="visible"
    >
      <rect
        x="5"
        y="16"
        width="36"
        height="32"
        rx="2"
        fill={FELT.wall}
        stroke={FELT.wallEdge}
        strokeWidth="1.6"
      />
      <path
        d="M2 18L23 3L44 18Z"
        fill={FELT.roof}
        stroke={FELT.roofEdge}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* The open door. */}
      <path d="M10 48V29A5 5 0 0 1 20 29V48Z" fill={FELT.woodDeep} />
      {/* A little round window under the roof. */}
      <circle cx="23" cy="12" r="3" fill={FELT.glass} stroke={FELT.glassEdge} strokeWidth="1.2" />
      {/* The workbench: a thick top on two legs, a mallet on it. */}
      <path d="M26 48V39M39 48V39" stroke={FELT.woodEdge} strokeWidth="2.4" />
      <rect
        x="23"
        y="35"
        width="19"
        height="4.5"
        rx="1.2"
        fill={FELT.wood}
        stroke={FELT.woodEdge}
        strokeWidth="1.3"
      />
      <path d="M30 34.5L35 28" stroke={FELT.woodEdge} strokeWidth="1.8" strokeLinecap="round" />
      <rect
        x="32"
        y="24.5"
        width="7"
        height="4.5"
        rx="1.2"
        transform="rotate(-40 35.5 26.75)"
        fill={FELT.roof}
        stroke={FELT.roofEdge}
        strokeWidth="1.1"
      />
      <path d="M1 49H45" stroke={FELT.woodEdge} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------- the glass and beams (the tray)

/** A tray place is this wide; the piece's art box is larger (each piece is drawn about 30 px). */
export const TRAY_SLOT = 30;
export const TRAY_ART = 38;

/**
 * An empty place, in the outline of the product that goes there: a dashed blue arch for glass, a
 * dashed amber slanted timber for a beam. Different in shape and in colour.
 */
export function ProductPlace({ product }: { product: YardProduct }) {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 30 30"
      aria-hidden="true"
      data-yard-piece="empty"
      data-product={product}
    >
      {product === 'glass' ? (
        <path
          d="M7 26V13A8 8 0 0 1 23 13V26Z"
          fill="none"
          stroke={FELT.glassEdge}
          strokeWidth="1.8"
          strokeDasharray="3 2.4"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M3 20L8 15.5H28V20.5L23 25H3Z"
          fill="none"
          stroke="#a0711f"
          strokeWidth="1.8"
          strokeDasharray="3 2.4"
          strokeLinejoin="round"
          transform={`rotate(${BEAM_SLANT} 15 20)`}
        />
      )}
    </svg>
  );
}

/** The kit's piece for a product. */
export const productArt = (product: YardProduct): ComponentType<ArtProps> =>
  product === 'glass' ? materialArt.glass : materialArt.beam;

/**
 * A beam is drawn leaning, as at the yard's end: a long, low timber lying level would be under
 * the 22 px a counted thing needs (it is about 13 px tall in the tray) and would lie like a length.
 */
export const BEAM_SLANT = -25;

/** A product's piece as counted (the tray, the flight, the summary): a beam leans. */
export function ProductPiece({ product, size }: { product: YardProduct; size: number }) {
  const Piece = productArt(product);
  return product === 'beam' ? (
    <span className="inline-block leading-[0]" style={{ transform: `rotate(${BEAM_SLANT}deg)` }}>
      <Piece size={size} />
    </span>
  ) : (
    <Piece size={size} />
  );
}

/**
 * The request's places, one per unit of its reward in pay order: the set ones are the units
 * earned, in fives. A wrong first try makes the next empty place wobble once; a right answer with
 * every piece already in place makes the row hop.
 */
export function YardTray({
  order,
  made,
  wobble = false,
  wobbleKey,
  hop = false,
}: {
  order: readonly YardProduct[];
  made: number;
  wobble?: boolean;
  wobbleKey?: string | number;
  hop?: boolean;
}) {
  const shown = Math.min(made, order.length);
  const counts = order.slice(0, shown).reduce(
    (c, p) => {
      c[p] += 1;
      return c;
    },
    { glass: 0, beam: 0 } as Record<YardProduct, number>,
  );
  const label = useNarrationText()('ui.yard.tray', { glass: counts.glass, beams: counts.beam });
  const count = order.length;
  const groups = Array.from({ length: Math.ceil(count / 5) }, (_, g) =>
    Array.from({ length: Math.min(5, count - g * 5) }, (_, k) => g * 5 + k),
  );
  return (
    <div
      role="img"
      aria-label={label}
      className="ni-yard-tray relative flex h-12 items-center"
      data-testid="yard-tray"
      data-made={shown}
      data-total={count}
      data-hop={hop ? 'true' : undefined}
    >
      {groups.map((group, g) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: groups have no identity beyond their place
        <span key={g} className="flex flex-none items-center gap-1" data-five={g}>
          {group.map((i) => {
            const product = order[i] as YardProduct;
            const wobbles = wobble && i === shown;
            return (
              <span
                key={wobbles ? `w${wobbleKey}` : i}
                className="ni-yard-slot relative flex h-[30px] w-[30px] flex-none items-center justify-center leading-[0]"
                style={{ '--i': i } as CSSProperties}
                data-yard-slot={i}
                data-product={product}
                data-set={i < shown ? 'true' : undefined}
                data-newest={i === shown - 1 ? 'true' : undefined}
                data-wobble={wobbles ? 'true' : undefined}
              >
                {i < shown ? (
                  <span
                    className="ni-yard-piece absolute"
                    style={{ left: (TRAY_SLOT - TRAY_ART) / 2, top: (TRAY_SLOT - TRAY_ART) / 2 }}
                    data-yard-piece="set"
                    data-product={product}
                  >
                    <ProductPiece product={product} size={TRAY_ART} />
                  </span>
                ) : (
                  <ProductPlace product={product} />
                )}
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- the ground and the footer

/** The yard by day: the pier's sky, a sawdust floor from the mat's foot. */
export const yardGround: PlayGround = {
  frame: 'ni-yard',
  strip: 'ni-yard__floor',
};

export const usePaid = (ledger: PaidLedger) => useSyncExternalStore(ledger.subscribe, ledger.get);

/** The footer of a yard task: the beads (small), the yard and its product moment, the shed, the tray. */
export function YardBottom({
  done,
  total,
  order,
  tally,
  ledger,
  moment,
}: {
  done: number;
  total: number;
  /** The request's units in pay order. */
  order: readonly YardProduct[];
  tally: TrayTally;
  ledger: PaidLedger;
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>;
}) {
  const { lit, glow } = useTrayTally(tally);
  const paid = usePaid(ledger);
  const view = viewFor(moment, order, paid, lit);
  return (
    <div className="flex w-full items-center gap-3">
      <div className="ni-yard-beads flex min-w-0 flex-none max-[899px]:-my-2">
        <Beads done={done} total={total} />
      </div>
      <div className="-my-[11px] flex min-w-0 flex-1">
        <YardPlace view={view} momentKey={moment.key} retry={moment.cue?.kind === 'again'} />
      </div>
      <div className="-my-[11px] flex-none leading-[0]" data-testid="yard-building">
        <Shed />
      </div>
      {/* Upright (under 900 px) the fives stack, 60 px tall: the band keeps the footer's height. */}
      <div className="-my-2.5 flex flex-none items-center max-[899px]:-my-4">
        <YardTray
          order={order}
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
 * piece is in place at once and the product that unit pays flies into it from the middle of the
 * widget (700 ms); the ledger records which task paid which unit. Reduced motion: it is simply there.
 */
export function YardFlight(props: {
  earned: number;
  order: readonly YardProduct[];
  phase: SceneMoment['phase'];
  cue: SceneMoment['cue'];
  tally: TrayTally;
  ledger: PaidLedger;
  momentKey: string | number;
}) {
  const { earned, order, ledger, momentKey, ...rest } = props;
  // A rise of `earned` within the reward: the task on screen paid unit `earned - 1`.
  useEffect(() => {
    const last = ledger.get();
    const next = last ? last.unit + 1 : 0;
    if (earned > next && earned <= order.length) ledger.set({ key: momentKey, unit: earned - 1 });
  }, [earned, momentKey, ledger, order.length]);
  const product = order[Math.max(0, Math.min(earned, order.length) - 1)] ?? 'glass';
  return (
    <TrayFlight
      {...rest}
      earned={earned}
      reward={order.length}
      momentKey={momentKey}
      target={(i) => `[data-yard-slot="${i}"]`}
      testId="yard-flight"
      size={44}
    >
      <span data-product={product} className="leading-[0]">
        <ProductPiece product={product} size={64} />
      </span>
    </TrayFlight>
  );
}

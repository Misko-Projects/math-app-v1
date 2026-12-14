// What the Ten-Boat Dock draws around the shared workshop screen (05 §4 W3, rules 2, 3 and 6),
// without the runner or the store: a dock by day (margins only), the Ten-Boat on the water at the
// foot, and the planks the request will make.
//
// The footer keeps the pier's height (28 px), so the widget's room is exactly the pier's. Under it
// runs the water, the screen's width; a felt pier comes in from each side. On the left pier: the
// request's progress beads, small, and the Pebblings who wait or do not fit. On the water: the
// Ten-Boat. On the right pier: one place per unit of the request's reward (what the request card
// promised), each a dashed plank edge: empty, a plank goes here. Each rise of the runner's
// `materialEarned` puts the next plank in place at once (`../play/tray`); a right answer once
// every plank is in place makes the row hop; a wrong first try makes the next place wobble.
//
// The boat shows only what the item and the answer say (`./boat`): ten seats for an item about
// ten, the crew the answer puts aboard, the boat sailing for a right answer. It belongs to the
// task that was answered and to its cue; a new task moors it again, empty.

import {
  Pebbling,
  type PebblingPalette,
  type PebblingSpecies,
  useNarrationText,
} from '@number-island/ui';
import type { CSSProperties } from 'react';
import { Beads, type PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { TrayFlight, type TrayTally, trayCheers, trayLabelKey, useTrayTally } from '../play/tray';
import { type BoatView, boatView, crossing, SEATS } from './boat';
import './dock.css';

// ---------------------------------------------------------------- a plank

/** Plank felt and its edge: the edge is 4.6:1 on the pier's felt (#e9ddc4). */
export const PLANK_FACE = '#c89a69';
export const PLANK_EDGE = '#7a5634';

/** A felt plank standing on its end (two nail heads, a stitch), or its empty place: the same outline, dashed. 22 × 44. */
export function FeltPlank({
  set = true,
  width = 22,
  className,
}: {
  set?: boolean;
  width?: number;
  /** Sized by its class instead (height; the width follows). */
  className?: string;
}) {
  return (
    <svg
      width={className ? undefined : width}
      className={className}
      height={className ? undefined : width * 2}
      viewBox="0 0 22 44"
      overflow="visible"
      aria-hidden="true"
      data-plank-piece={set ? 'set' : 'empty'}
    >
      {set ? (
        <>
          <rect x="2" y="1.5" width="18" height="41" rx="4" fill={PLANK_FACE} />
          <rect x="14" y="1.5" width="6" height="41" rx="3" fill="#a87b4e" />
          <rect
            x="2"
            y="1.5"
            width="18"
            height="41"
            rx="4"
            fill="none"
            stroke={PLANK_EDGE}
            strokeWidth="2.5"
            data-part="plank-face"
          />
          <path d="M8 9V35" stroke="#fffbf2" strokeWidth="1.4" strokeDasharray="3 2.5" />
          <circle cx="11" cy="6.5" r="1.8" fill="#e6ddcb" />
          <circle cx="11" cy="37.5" r="1.8" fill="#e6ddcb" />
        </>
      ) : (
        <rect
          x="2.5"
          y="2"
          width="17"
          height="40"
          rx="4"
          fill="none"
          stroke={PLANK_EDGE}
          strokeWidth="2.2"
          strokeDasharray="6 5"
        />
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- the ground

/** The dock by day: the pier's sky, the water from the mat's foot (the piers are in the footer). */
export const dockGround: PlayGround = {
  frame: 'ni-dock',
  strip: 'ni-dock__water',
};

// ---------------------------------------------------------------- the Ten-Boat

/** The crew: Pebblings the kit draws, in an order that never puts two alike side by side. */
const CREW: readonly { species: PebblingSpecies; palette: PebblingPalette }[] = [
  { species: 'crab', palette: 'coral' },
  { species: 'turtle', palette: 'leaf' },
  { species: 'puffin', palette: 'sun' },
  { species: 'snail', palette: 'sky' },
  { species: 'seal', palette: 'sand' },
  { species: 'starfish', palette: 'sunshine' },
  { species: 'hermit-crab', palette: 'sea' },
  { species: 'clam', palette: 'coral' },
  { species: 'seahorse', palette: 'leaf' },
  { species: 'turtle', palette: 'sun' },
];
const crewAt = (i: number) => CREW[i % CREW.length] as (typeof CREW)[number];

/** Where seat i is along the hull (boat units = px), and the boat's box. */
const SEAT_X0 = 18;
const SEAT_DX = 26;
export const BOAT_W = 306;
export const BOAT_H = 54;
/** The gap between the two fives (a thwart): the seats read as a ten-frame does, five and five. */
const FIVE_GAP = 14;
const seatX = (i: number) => SEAT_X0 + i * SEAT_DX + (i >= 5 ? FIVE_GAP : 0);
/** The thwart between the fives. */
export const THWART_X = SEAT_X0 + 4 * SEAT_DX + (SEAT_DX + FIVE_GAP) / 2;
const PEBBLING_PX = 40;

/** A hull from stern (left) to bow (right), its gunwale at y 34. */
const HULL = 'M4 32H268C280 32 294 28 302 22C300 42 286 53 264 53H24C12 53 6 44 4 32Z';

export function TenBoat({
  view,
  momentKey,
}: {
  view: BoatView | null;
  momentKey: string | number;
}) {
  const t = useNarrationText();
  const seats = view?.seats ? view : null;
  const aboard = seats ? Math.min(seats.aboard, SEATS) : 0;
  const empty = seats ? SEATS - aboard : 0;
  const over = seats ? Math.max(0, seats.aboard - SEATS) : 0;
  const sails = view?.sails === true;
  const label = !view
    ? t('ui.dock.boat')
    : sails
      ? seats
        ? t('ui.dock.boat.sails')
        : t('ui.dock.boat')
      : seats
        ? over > 0
          ? t('ui.dock.boat.over', { n: over })
          : t('ui.dock.boat.empty', { n: aboard, m: empty })
        : t('ui.dock.boat');
  return (
    <div
      role="img"
      aria-label={label}
      className="ni-dock-boat relative flex-none"
      style={{ width: BOAT_W, height: BOAT_H }}
      data-testid="dock-boat"
      data-sails={sails ? 'true' : undefined}
      data-seats={seats ? 'true' : undefined}
      data-aboard={seats ? aboard : undefined}
      data-empty={seats ? empty : undefined}
      data-over={seats ? over : undefined}
    >
      {/* A new task moors the boat again: the key restarts its motion. */}
      <div key={momentKey} className="ni-dock-boat__ride absolute inset-0">
        {Array.from({ length: aboard }, (_, i) => {
          const c = crewAt(i);
          return (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: a seat has no identity beyond its place
              key={i}
              className="absolute"
              style={{ left: seatX(i) - PEBBLING_PX / 2, top: 0 } as CSSProperties}
              data-seat={i}
              data-taken="true"
            >
              <Pebbling
                species={c.species}
                palette={c.palette}
                number={null}
                pose={sails ? 'cheer' : 'idle'}
                size={PEBBLING_PX}
              />
            </span>
          );
        })}
        <svg
          width={BOAT_W}
          height={BOAT_H}
          viewBox={`0 0 ${BOAT_W} ${BOAT_H}`}
          className="absolute inset-0"
          overflow="visible"
          aria-hidden="true"
        >
          {/* The mast at the bow, beside the seats. Moored, its sail is furled along it; under
              way (a right answer, in that task's feedback) the sail is set: drawn, not only moved,
              so a still and reduced motion show it too. */}
          <path
            d="M284 32V2"
            stroke="#62574a"
            strokeWidth="3"
            strokeLinecap="round"
            data-part="mast"
          />
          {sails ? (
            <path
              d="M287 2L306 29H287Z"
              fill="#f0c35a"
              stroke="#8e6741"
              strokeWidth="1.6"
              strokeLinejoin="round"
              data-part="sail"
            />
          ) : (
            <rect
              x="286"
              y="5"
              width="5"
              height="20"
              rx="2.5"
              fill="#f0c35a"
              stroke="#8e6741"
              strokeWidth="1.4"
              data-part="sail-furled"
            />
          )}
          {/* Empty seats: the place a Pebbling would sit, dashed. */}
          {Array.from({ length: empty }, (_, k) => (
            <circle
              // biome-ignore lint/suspicious/noArrayIndexKey: seats have no identity beyond their place
              key={k}
              cx={seatX(aboard + k)}
              cy={19}
              r={12}
              fill="#fffbf2"
              fillOpacity={0.9}
              stroke="#2f3e5a"
              strokeWidth="2.5"
              strokeDasharray="4 3"
              className="ni-dock-seat-empty"
              data-seat={aboard + k}
              data-taken="false"
            />
          ))}
          {/* The thwart between the two fives, in the hull's wood (never white: only an empty seat is). */}
          {seats && (
            <rect
              x={THWART_X - 3}
              y={14}
              width={6}
              height={22}
              rx={2}
              fill="#c89a69"
              stroke="#8e6741"
              strokeWidth="1.5"
              data-part="thwart"
            />
          )}
          <path d={HULL} fill="#3f5e8a" stroke="#2f3e5a" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M10 42H278" stroke="#a4bed5" strokeWidth="1.5" strokeDasharray="5 4" />
          {seats &&
            Array.from({ length: SEATS }, (_, i) => (
              <path
                // biome-ignore lint/suspicious/noArrayIndexKey: seats have no identity beyond their place
                key={i}
                d={`M${seatX(i) - 12} 32Q${seatX(i)} 38 ${seatX(i) + 12} 32`}
                fill="none"
                stroke="#a4bed5"
                strokeWidth="2"
                strokeLinecap="round"
                data-part="seat-dip"
              />
            ))}
        </svg>
      </div>
    </div>
  );
}

/** A felt plank lying on its side (the summary's stacks): 56 × 14 (14 px thick: countable in a stack), two nail heads, a stitch. */
export function FlatPlank() {
  return (
    <svg width="56" height="14" viewBox="0 0 56 14" aria-hidden="true" data-plank-piece="flat">
      <rect x="1" y="1" width="54" height="12" rx="3" fill={PLANK_FACE} />
      <rect x="1" y="8.5" width="54" height="4.5" rx="1.75" fill="#a87b4e" />
      <rect
        x="1"
        y="1"
        width="54"
        height="12"
        rx="3"
        fill="none"
        stroke={PLANK_EDGE}
        strokeWidth="1.8"
      />
      <circle cx="6" cy="5.5" r="1.5" fill="#e6ddcb" />
      <circle cx="50" cy="5.5" r="1.5" fill="#e6ddcb" />
    </svg>
  );
}

/**
 * The Pebblings on the pier beside the boat: those who do not fit (more than ten aboard; beyond the room, a tag counts them) and
 * those who wait for the next sailing (ten and some). Two rows of five at most each group; a
 * crowd beyond ten is drawn as ten.
 */
export function PierCrew({ view }: { view: BoatView | null }) {
  const seats = view?.seats ? view : null;
  const extra = seats ? Math.max(0, seats.aboard - SEATS) : 0;
  const wait = seats ? Math.min(SEATS, seats.wait) : 0;
  // The pier has room for five columns of two (the widest row the fit check asserts): those
  // waiting first, then as many who do not fit as there is room for; the tag counts them all.
  const columns = (n: number) => Math.ceil(n / 2);
  const over = Math.min(extra, 2 * (5 - columns(wait)));
  if (!extra && !wait) return null;
  const group = (n: number, kind: string, offset: number) => (
    <div
      className="grid flex-none grid-flow-col grid-rows-2 gap-x-0"
      data-testid={`dock-pier-${kind}`}
      data-n={n}
    >
      {Array.from({ length: n }, (_, i) => {
        const c = crewAt(i + offset);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a Pebbling here has no identity beyond its place
          <span key={i} className="flex h-6 w-[22px] items-end justify-center overflow-visible">
            <Pebbling
              species={c.species}
              palette={c.palette}
              number={null}
              pose={kind === 'wait' && view?.sails ? 'wave' : 'idle'}
              size={36}
            />
          </span>
        );
      })}
    </div>
  );
  return (
    <div className="relative -my-2.5 flex h-12 items-center gap-2" aria-hidden="true">
      {over > 0 && group(over, 'over', SEATS)}
      {/* More than ten do not fit: ten are drawn, and a felt tag says how many there are. */}
      {extra > over && (
        <span
          className="ni-dock-more absolute -top-1 -left-1 z-10"
          data-testid="dock-pier-more"
          data-n={extra}
        >
          {extra}
        </span>
      )}
      {wait > 0 && group(wait, 'wait', 3)}
    </div>
  );
}

/** What the boat shows for the moment on screen: nothing answered yet is the boat moored, empty. */
export function viewFor(moment: Pick<SceneMoment, 'cue' | 'given'>): BoatView | null {
  if (!moment.cue || !moment.given) return null;
  return boatView(
    crossing(moment.given.widget, moment.given.response),
    moment.cue.kind === 'right',
  );
}

// ---------------------------------------------------------------- the planks (the tray)

/**
 * The request's places for planks, one per unit of its reward: the set ones are the planks made.
 * A wrong first try makes the next empty place wobble once; a right answer with every plank
 * already in place makes the row hop.
 */
export function PlankTray({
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
  const label = useNarrationText()(trayLabelKey('ui.dock.tray', made), { n: made });
  const count = Math.max(total, made);
  return (
    <div
      role="img"
      aria-label={label}
      className="relative flex h-12 items-center gap-[3px]"
      data-testid="dock-tray"
      data-made={made}
      data-total={count}
      data-hop={hop ? 'true' : undefined}
    >
      {Array.from({ length: count }, (_, i) => {
        const wobbles = wobble && i === made;
        return (
          <span
            key={wobbles ? `w${wobbleKey}` : i}
            className="ni-dock-slot relative flex-none"
            style={{ '--i': i } as CSSProperties}
            data-dock-slot={i}
            data-set={i < made ? 'true' : undefined}
            data-newest={i === made - 1 ? 'true' : undefined}
            data-wobble={wobbles ? 'true' : undefined}
          >
            <FeltPlank set={i < made} />
          </span>
        );
      })}
    </div>
  );
}

/**
 * The footer of a dock task: the left pier with the beads (small) and the Pebblings on the pier,
 * the Ten-Boat on the water, the right pier with the planks.
 */
export function DockBottom({
  done,
  total,
  reward,
  tally,
  moment,
}: {
  done: number;
  total: number;
  /** Places for planks: the request's reward units. */
  reward: number;
  tally: TrayTally;
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given'>;
}) {
  const { lit, glow } = useTrayTally(tally);
  const view = viewFor(moment);
  return (
    <div className="flex w-full items-center gap-2">
      <div className="ni-dock-pier ni-dock-pier--left -my-2.5 flex h-12 flex-none items-center gap-2 ps-6 pe-2">
        <div className="ni-dock-beads flex min-w-0">
          <Beads done={done} total={total} />
        </div>
        <PierCrew view={view} />
      </div>
      <div className="-my-[13px] flex min-w-0 flex-1 justify-center">
        <TenBoat view={view} momentKey={moment.key} />
      </div>
      <div className="ni-dock-pier ni-dock-pier--right -my-2.5 flex h-12 flex-none items-center ps-2 pe-6">
        <PlankTray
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
 * plank is in place at once and a plank flies into it from the middle of the widget (700 ms).
 * Reduced motion: the plank is simply there.
 */
export function PlankFlight(props: {
  earned: number;
  reward: number;
  phase: SceneMoment['phase'];
  cue: SceneMoment['cue'];
  tally: TrayTally;
  momentKey: string | number;
}) {
  return (
    <TrayFlight {...props} target={(i) => `[data-dock-slot="${i}"]`} testId="dock-flight" size={44}>
      <FeltPlank width={22} />
    </TrayFlight>
  );
}

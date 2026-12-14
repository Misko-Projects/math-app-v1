// What the Brick Factory draws around the shared workshop screen (05 §4 W5, rules 2, 3 and 6),
// without the runner or the store: a clay yard by day (margins only), the kiln and its fuses and
// trades at the foot, and the bricks the request will make.
//
// The footer keeps the pier's height (28 px), so the widget's room is exactly the pier's; the yard
// is the ground under it, the screen's width. On the yard, left to right: the request's progress
// beads (small), the kiln's place, and one place per unit of the request's reward, each a dashed
// brick edge: empty, a brick goes here. Each rise of the runner's `materialEarned` puts the next
// brick in place at once (`../play/tray`); a right answer once every brick is in place makes the
// row hop; a wrong first try makes the next place wobble.
//
// The kiln's place shows only what the item and the answer say (`./fuse`). After a right answer:
// each fuse or trade the item's own numbers make, as a held picture (a still and reduced motion
// show it): ten clay units in a row, five and five, with the rod they became under them at the
// same length (each of its ten parts the size of a unit), or ten rods, five and five, beside the
// pallet they became (its ten rods as ten stripes); a trade is the same pair read the other way.
// An order that does not regroup shows the kiln with its new brick. After a wrong answer: the clay
// slumps into a lump, the same warm clay and the same size whatever the answer was. It all belongs
// to the task that was answered and to its cue; a new task clears it.

import type { RegroupStep } from '@number-island/engine/shell';
import { useNarrationText } from '@number-island/ui';
import type { CSSProperties } from 'react';
import { Beads, mayRetry, type PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { TrayFlight, type TrayTally, trayCheers, trayLabelKey, useTrayTally } from '../play/tray';
import { type FactoryView, factoryView } from './fuse';
import './factory.css';

// ---------------------------------------------------------------- clay and bricks

/** The clay yard under the footer (`factory.css` --factory-yard). */
export const YARD = '#ead9bf';
/** Raw clay (the units, rods and pallets): its edge is 5:1 on the yard (#ead9bf). */
export const CLAY = { fill: '#e7a978', side: '#d38d5a', edge: '#8a4a26', stitch: '#fff3e2' };
/** Fired brick (the product): its edge is 7:1 on the yard. */
export const BRICK = { fill: '#c95f43', top: '#e0835f', edge: '#74301d', stitch: '#ffe9d8' };

/**
 * A unit's drawn size, edge included (px; a counted thing is 22 px or more), and the room between
 * two units; a rod's parts sit at the same pitch.
 */
export const UNIT = 23;
const UNIT_GAP = 1;
/** The clay edge's width: the face's outer edge is the unit's box. */
const EDGE = 1.8;
/** The extra room between the fifth and the sixth (five and five). */
const FIVE_GAP = 6;
/** Where the i-th of ten units (or a rod's i-th part) starts, left to right. */
const unitX = (i: number) => i * (UNIT + UNIT_GAP) + (i >= 5 ? FIVE_GAP : 0);
/** Ten units in a row: 245 px. */
export const ROW_W = unitX(9) + UNIT;

/** A bar of clay `w` × `UNIT` at (x, y): face, lower side, edge. The edge's outside is the box. */
function ClayBar({
  w,
  x = 0,
  y = 0,
  stitch = true,
}: {
  w: number;
  x?: number;
  y?: number;
  stitch?: boolean;
}) {
  const h = UNIT;
  const i = EDGE / 2;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={i} y={i} width={w - EDGE} height={h - EDGE} rx="4" fill={CLAY.fill} />
      <rect x={i} y={h * 0.64} width={w - EDGE} height={h * 0.36 - i} rx="3" fill={CLAY.side} />
      {stitch ? (
        <path d={`M5 6H${w - 5}`} stroke={CLAY.stitch} strokeWidth="1.1" strokeDasharray="2.4 2" />
      ) : null}
      <rect
        x={i}
        y={i}
        width={w - EDGE}
        height={h - EDGE}
        rx="4"
        fill="none"
        stroke={CLAY.edge}
        strokeWidth={EDGE}
        data-part="clay-face"
      />
    </g>
  );
}

/** Ten clay units in a row, five and five, `ROW_W` × `UNIT`. */
export function UnitRow() {
  return (
    <svg
      width={ROW_W}
      height={UNIT}
      viewBox={`0 0 ${ROW_W} ${UNIT}`}
      aria-hidden="true"
      data-clay="ten-units"
    >
      {Array.from({ length: 10 }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: units have no identity beyond their place
        <g key={i} data-unit={i}>
          <ClayBar w={UNIT} x={unitX(i)} />
        </g>
      ))}
    </svg>
  );
}

/**
 * A clay rod at the units' own scale: one bar `ROW_W` long, its ten parts each where a unit of
 * `UnitRow` is (the seams fall between them), so the same ten things are visibly joined.
 */
export function ClayRod() {
  return (
    <svg
      width={ROW_W}
      height={UNIT}
      viewBox={`0 0 ${ROW_W} ${UNIT}`}
      aria-hidden="true"
      data-clay="rod"
    >
      <ClayBar w={ROW_W} />
      {Array.from({ length: 9 }, (_, i) => {
        // The seam between part i and part i + 1: the middle of the room between their units.
        const x = (unitX(i) + UNIT + unitX(i + 1)) / 2;
        return (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: seams have no identity beyond their place
            key={i}
            d={`M${x} ${EDGE}V${UNIT - EDGE}`}
            stroke={CLAY.edge}
            strokeWidth="1.5"
            data-part="rod-seam"
          />
        );
      })}
    </svg>
  );
}

/** A rod standing up, at the pallet pair's scale: `ROD_W` × `ROD_H`, its ten parts marked. */
const ROD_W = 6;
const ROD_H = 44;
const ROD_GAP = 3;
const rodX = (i: number) => i * (ROD_W + ROD_GAP) + (i >= 5 ? FIVE_GAP : 0);
const RODS_W = rodX(9) + ROD_W;
const PALLET_W = 10 * ROD_W;

function StandingRod({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`} data-part="standing-rod">
      <rect x="0.7" y="0.7" width={ROD_W - 1.4} height={ROD_H - 1.4} rx="1.6" fill={CLAY.fill} />
      {Array.from({ length: 9 }, (_, k) => (
        <path
          // biome-ignore lint/suspicious/noArrayIndexKey: parts have no identity beyond their place
          key={k}
          d={`M1.5 ${((k + 1) * ROD_H) / 10}H${ROD_W - 1.5}`}
          stroke={CLAY.side}
          strokeWidth="0.9"
        />
      ))}
      <rect
        x="0.7"
        y="0.7"
        width={ROD_W - 1.4}
        height={ROD_H - 1.4}
        rx="1.6"
        fill="none"
        stroke={CLAY.edge}
        strokeWidth="1.4"
      />
    </g>
  );
}

/** Ten rods standing, five and five, each clearly apart. */
export function TenRods() {
  return (
    <svg
      width={RODS_W}
      height={ROD_H}
      viewBox={`0 0 ${RODS_W} ${ROD_H}`}
      aria-hidden="true"
      data-clay="ten-rods"
    >
      {Array.from({ length: 10 }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rods have no identity beyond their place
        <StandingRod key={i} x={rodX(i)} />
      ))}
    </svg>
  );
}

/** A clay pallet: ten rods side by side, pressed into one (ten stripes), as tall as a rod. */
export function ClayPallet() {
  return (
    <svg
      width={PALLET_W}
      height={ROD_H}
      viewBox={`0 0 ${PALLET_W} ${ROD_H}`}
      aria-hidden="true"
      data-clay="pallet"
    >
      <rect x="1" y="1" width={PALLET_W - 2} height={ROD_H - 2} rx="3" fill={CLAY.fill} />
      {Array.from({ length: 10 }, (_, i) =>
        i % 2 === 1 ? (
          <rect
            // biome-ignore lint/suspicious/noArrayIndexKey: stripes have no identity beyond their place
            key={i}
            x={i * ROD_W}
            y="1"
            width={ROD_W}
            height={ROD_H - 2}
            fill={CLAY.side}
          />
        ) : null,
      )}
      {Array.from({ length: 9 }, (_, i) => (
        <path
          // biome-ignore lint/suspicious/noArrayIndexKey: seams have no identity beyond their place
          key={i}
          d={`M${(i + 1) * ROD_W} 2V${ROD_H - 2}`}
          stroke={CLAY.edge}
          strokeWidth="1"
          data-part="pallet-stripe"
        />
      ))}
      <rect
        x="1"
        y="1"
        width={PALLET_W - 2}
        height={ROD_H - 2}
        rx="3"
        fill="none"
        stroke={CLAY.edge}
        strokeWidth="1.8"
      />
    </svg>
  );
}

/**
 * A felt brick (the product), or its empty place: the same outline, dashed. 26 × 22 by default:
 * a brick's long face with its top showing, a stitch of mortar along it.
 */
export function FeltBrick({
  set = true,
  size = 26,
  className,
}: {
  set?: boolean;
  /** Width in px; the height is in proportion (26 : 22). */
  size?: number;
  className?: string;
}) {
  const outline = 'M2 7L6 2H24V16L20 21H2Z';
  return (
    <svg
      width={className ? undefined : size}
      height={className ? undefined : (size * 22) / 26}
      className={className}
      viewBox="0 0 26 22"
      overflow="visible"
      aria-hidden="true"
      data-brick-piece={set ? 'set' : 'empty'}
    >
      {set ? (
        <>
          <path d="M2 7L6 2H24L20 7Z" fill={BRICK.top} />
          <path d="M2 7H20V21H2Z" fill={BRICK.fill} />
          <path d="M20 7L24 2V16L20 21Z" fill="#a84a33" />
          <path d="M4.5 13H17.5" stroke={BRICK.stitch} strokeWidth="1.1" strokeDasharray="2.4 2" />
          <path
            d={outline}
            fill="none"
            stroke={BRICK.edge}
            strokeWidth="1.9"
            strokeLinejoin="round"
            data-part="brick-face"
          />
        </>
      ) : (
        <path
          d={outline}
          fill="none"
          stroke={BRICK.edge}
          strokeWidth="1.7"
          strokeLinejoin="round"
          strokeDasharray="4 3"
        />
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- the kiln and the lump

/** The kiln's size (px): it stands at one place in the band whatever the answer. */
export const KILN_W = 56;
const KILN_H = 50;
const KILN_EDGE = '#8a4a26';

/**
 * The kiln: a round felt oven of fired brick with an arched mouth, warm inside (not dark);
 * `brick` puts the brick just made in its mouth, drawn the size of a brick in the tray.
 */
export function Kiln({ brick = false }: { brick?: boolean }) {
  return (
    <span className="relative inline-block leading-[0]">
      <KilnArt />
      {brick ? (
        // The brick just made, the same drawing and size as a brick in the tray, in the mouth.
        <span className="absolute leading-[0]" style={{ left: 15, top: 26 }} data-part="kiln-brick">
          <FeltBrick size={26} />
        </span>
      ) : null}
    </span>
  );
}

function KilnArt() {
  return (
    <svg
      width={KILN_W}
      height={KILN_H}
      viewBox={`0 0 ${KILN_W} ${KILN_H}`}
      overflow="visible"
      aria-hidden="true"
      data-part="kiln"
    >
      <path d="M2 49V24C2 10 13 1 28 1S54 10 54 24V49Z" fill="#d9a07a" />
      <path d="M2 41H54V49H2Z" fill="#c98a63" />
      <path
        d="M7 21C9 12 17 6 28 6"
        fill="none"
        stroke="#fff3e2"
        strokeWidth="1.2"
        strokeDasharray="2.6 2.2"
      />
      <path d="M11 49V34C11 25.5 18.5 20 28 20S45 25.5 45 34V49Z" fill="#f2c15b" />
      <path d="M14 49V35.5C14 29 20 24.5 28 24.5S42 29 42 35.5V49Z" fill="#f6d987" />
      <path
        d="M2 49V24C2 10 13 1 28 1S54 10 54 24V49Z"
        fill="none"
        stroke={KILN_EDGE}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M11 49V34C11 25.5 18.5 20 28 20S45 25.5 45 34V49"
        fill="none"
        stroke={KILN_EDGE}
        strokeWidth="1.6"
      />
    </svg>
  );
}

/** The clay lump: the same warm clay, slumped soft, a little smile of a stitch. Always 56 × 34. */
export function ClayLump() {
  return (
    <svg width="56" height="34" viewBox="0 0 56 34" aria-hidden="true" data-part="clay-lump">
      <path
        d="M3 32C3 22 10 16 17 15C19 7 27 3 34 6C41 8 44 14 44 18C50 19 54 25 53 32Z"
        fill={CLAY.fill}
      />
      <path d="M3 32C6 28 14 27 28 27S50 28 53 32Z" fill={CLAY.side} />
      <path
        d="M14 22C20 19 28 18 36 19"
        fill="none"
        stroke={CLAY.stitch}
        strokeWidth="1.2"
        strokeDasharray="2.6 2.2"
      />
      <path
        d="M3 32C3 22 10 16 17 15C19 7 27 3 34 6C41 8 44 14 44 18C50 19 54 25 53 32Z"
        fill="none"
        stroke={CLAY.edge}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ---------------------------------------------------------------- a fuse or a trade

/** The room between the two halves of a pair (px). */
const PAIR_GAP_ROW = 4;
const PAIR_GAP_SIDE = 10;

/**
 * One fuse or trade, as a held picture read top to bottom (units and rod) or left to right (rods
 * and pallet): before, then after. A fuse: the ten pieces, then the one they became. A trade: the
 * one piece, then the ten it was broken into. The picture holds the equivalence; the direction is
 * the motion's (`factory.css`), where motion is allowed: for a fuse a copy of the ten pieces
 * closes up and settles into the one, for a trade a copy of the one drops and comes apart into
 * the ten. The copy (`data-part="ghost"`) ends unseen, so the motion ends on the still picture.
 */
export function RegroupPair({ step, index = 0 }: { step: RegroupStep; index?: number }) {
  const style = { '--n': index } as CSSProperties;
  const common = {
    className: `ni-factory-pair ni-factory-pair--${step.kind} relative flex-none`,
    style,
    'data-step': step.kind,
    'data-place': step.place,
    'data-testid': 'factory-pair',
  } as const;
  const fuse = step.kind === 'fuse';
  if (step.place === 1) {
    const ten = <TenRods />;
    const one = <ClayPallet />;
    return (
      <span {...common} data-layout="side">
        <span className="relative flex items-end" style={{ gap: PAIR_GAP_SIDE }}>
          <span className="block leading-[0]" data-part="before">
            {fuse ? ten : one}
          </span>
          <span className="ni-factory-after block leading-[0]" data-part="after">
            {fuse ? one : ten}
          </span>
          <span
            aria-hidden="true"
            className="ni-factory-ghost ni-factory-ghost--side absolute bottom-0 left-0 leading-[0]"
            style={{ '--dx': `${(fuse ? RODS_W : PALLET_W) + PAIR_GAP_SIDE}px` } as CSSProperties}
            data-part="ghost"
          >
            {fuse ? ten : one}
          </span>
        </span>
      </span>
    );
  }
  return (
    <span {...common} data-layout="row">
      <span className="relative flex flex-col" style={{ gap: PAIR_GAP_ROW }}>
        <span className="block leading-[0]" data-part="before">
          {fuse ? <UnitRow /> : <ClayRod />}
        </span>
        <span className="ni-factory-after block leading-[0]" data-part="after">
          {fuse ? <ClayRod /> : <UnitRow />}
        </span>
        <span
          aria-hidden="true"
          className="ni-factory-ghost ni-factory-ghost--row absolute top-0 left-0 leading-[0]"
          style={{ '--dy': `${UNIT + PAIR_GAP_ROW}px` } as CSSProperties}
          data-part="ghost"
        >
          {fuse ? <UnitRow /> : <ClayRod />}
        </span>
      </span>
    </span>
  );
}

// ---------------------------------------------------------------- the kiln's place

const STEP_LABEL = {
  'fuse-0': 'ui.factory.fuse.units',
  'fuse-1': 'ui.factory.fuse.rods',
  'trade-0': 'ui.factory.trade.rod',
  'trade-1': 'ui.factory.trade.pallet',
} as const;

/** What the factory shows for the moment on screen. */
export function viewFor(moment: Pick<SceneMoment, 'cue' | 'given' | 'missed'>): FactoryView {
  if (!moment.given) return null;
  // A lesson turn answered wrong shows the lump too, though no cue is on screen.
  if (!moment.cue) return moment.missed ? factoryView(moment.given, false) : null;
  return factoryView(moment.given, moment.cue.kind === 'right');
}

/**
 * The kiln's place, read left to right as the factory works: the clay (the fuses and trades of a
 * right answer that regroups, or the lump after a wrong one), then the kiln, then (in the tray)
 * the bricks. The kiln stands at the same place in every state, against the tray, with its new
 * brick in its mouth after a right answer; only two pairs (a three-digit order that regroups
 * twice) take its room at 960 × 600, so it steps aside for them.
 */
export function KilnPlace({
  view,
  momentKey,
  retry = true,
}: {
  view: FactoryView;
  momentKey: string | number;
  /** Whether the child may try this item again (`mayRetry`: not after the last try): else the last try's line. */
  retry?: boolean;
}) {
  const t = useNarrationText();
  const steps = view?.kind === 'made' ? view.steps : [];
  const label =
    view === null
      ? t('ui.factory.factory')
      : view.kind === 'lump'
        ? t(retry ? 'ui.factory.lump' : 'ui.factory.lump-done')
        : steps.length > 0
          ? steps.map((s) => t(STEP_LABEL[`${s.kind}-${s.place}`])).join(' ')
          : t('ui.factory.brick');
  const kiln = steps.length < 2;
  return (
    <>
      {/* Said without moving focus (06: a screen reader hears what the picture shows); never a number. */}
      <span className="sr-only" aria-live="polite" data-testid="factory-said">
        {view ? label : ''}
      </span>
      <div
        key={momentKey}
        role="img"
        aria-label={label}
        className="ni-factory-kiln relative flex flex-none items-end gap-3"
        style={{ height: KILN_H }}
        data-testid="factory-kiln"
        data-view={view === null ? 'idle' : view.kind}
        data-steps={steps.map((s) => `${s.kind}-${s.place}`).join(' ')}
      >
        {steps.map((s, i) => (
          <RegroupPair key={`${s.kind}-${s.place}`} step={s} index={i} />
        ))}
        {view?.kind === 'lump' ? (
          <span className="ni-factory-lump mb-0.5 flex-none">
            <ClayLump />
          </span>
        ) : null}
        {kiln ? (
          <span className="flex-none leading-[0]" data-testid="factory-kiln-oven">
            <Kiln brick={view?.kind === 'made'} />
          </span>
        ) : null}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- the bricks (the tray)

/**
 * The request's places for bricks, one per unit of its reward: the set ones are the bricks made,
 * in fives. A wrong first try makes the next empty place wobble once; a right answer with every
 * brick already in place makes the row hop.
 */
export function BrickTray({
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
  const label = useNarrationText()(trayLabelKey('ui.factory.tray', made), { n: made });
  const count = Math.max(total, made);
  const groups = Array.from({ length: Math.ceil(count / 5) }, (_, g) =>
    Array.from({ length: Math.min(5, count - g * 5) }, (_, k) => g * 5 + k),
  );
  // In fives: one row on a wide screen; on a narrow one (portrait) the fives stack, so the kiln's
  // place keeps room for two pairs (`factory.css`).
  return (
    <div
      role="img"
      aria-label={label}
      className="ni-factory-tray relative flex h-12 items-center"
      data-testid="factory-tray"
      data-made={made}
      data-total={count}
      data-hop={hop ? 'true' : undefined}
    >
      {groups.map((group, g) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: groups have no identity beyond their place
          key={g}
          className="ni-factory-five flex flex-none items-center gap-1"
          data-five={g}
        >
          {group.map((i) => {
            const wobbles = wobble && i === made;
            return (
              <span
                key={wobbles ? `w${wobbleKey}` : i}
                className="ni-factory-slot relative flex-none leading-[0]"
                style={{ '--i': i } as CSSProperties}
                data-factory-slot={i}
                data-set={i < made ? 'true' : undefined}
                data-newest={i === made - 1 ? 'true' : undefined}
                data-wobble={wobbles ? 'true' : undefined}
              >
                <FeltBrick set={i < made} />
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- the ground and the footer

/** The factory by day: the pier's sky, the clay yard from the mat's foot (the kiln is in the footer). */
export const factoryGround: PlayGround = {
  frame: 'ni-factory',
  strip: 'ni-factory__yard',
};

/** The footer of a factory task: the beads (small), the kiln's place, the bricks. */
export function FactoryBottom({
  done,
  total,
  reward,
  tally,
  moment,
}: {
  done: number;
  total: number;
  /** Places for bricks: the request's reward units. */
  reward: number;
  tally: TrayTally;
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>;
}) {
  const { lit, glow } = useTrayTally(tally);
  const view = viewFor(moment);
  return (
    <div className="flex w-full items-center gap-3">
      <div className="ni-factory-beads flex min-w-0 flex-none">
        <Beads done={done} total={total} />
      </div>
      {/* The kiln's place keeps to the tray's side, so the kiln never moves. */}
      <div className="-my-[11px] flex min-w-0 flex-1 justify-end">
        <KilnPlace view={view} momentKey={moment.key} retry={mayRetry(moment.cue)} />
      </div>
      <div className="-my-2.5 flex flex-none items-center">
        <BrickTray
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
 * brick is in place at once and a brick flies into it from the middle of the widget (700 ms).
 * Reduced motion: the brick is simply there.
 */
export function BrickFlight(props: {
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
      target={(i) => `[data-factory-slot="${i}"]`}
      testId="factory-flight"
      size={44}
    >
      <FeltBrick size={44} />
    </TrayFlight>
  );
}

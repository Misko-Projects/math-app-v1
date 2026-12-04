// What the Garden Terraces draw around the shared workshop screen (05 §4 W6, rules 2, 3 and 6),
// without the runner or the store: a meadow by day (margins only), the bed and the potting shed at
// the foot, and the carrots the request will grow.
//
// The footer keeps the pier's height, so the widget's room is exactly the pier's; the meadow is
// the ground under it. On the meadow, left to right: the request's progress beads (small), the
// bed's place, the potting shed (always at one place), and one place per unit of the request's
// reward: empty, a carrot goes here. Each rise of the runner's `materialEarned` puts the next
// carrot in place at once (`../play/tray`).
//
// The bed's place shows only what the item and the accepted answer say (`./bed`): the bed (its
// front row of plants, its rows, and a fence where the item or the child split it), or the
// baskets, or nothing (the carrot grows at the shed). A wrong answer shows the empty dug bed.

import { materialArtFor, useNarrationText } from '@number-island/ui';
import type { CSSProperties, ReactNode } from 'react';
import { Beads, type PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { TrayFlight, type TrayTally, trayCheers, useTrayTally } from '../play/tray';
import { type BedSplit, type GardenView, gardenView } from './bed';
import './garden.css';

// ---------------------------------------------------------------- colours and sizes

/** Felt colours, literal (the screen is not in a felt scene root). */
export const LEAF = { fill: '#79a65f', light: '#a9c98a', edge: '#354d35' };
export const SOIL = { fill: '#c9a27a', furrow: '#a8805a', edge: '#6b4a2b' };
export const WOOD = { fill: '#c08f5c', light: '#d9ad7c', edge: '#6b4a2b' };

/** A plant's drawn size (a counted thing is 22 px or more) and the room between two. */
export const PLANT = 22;
const PITCH = PLANT + 2;
const FIVE_GAP = 6;
/** The room a fence takes between the two parts of a bed. */
const FENCE_GAP = 20;
/** The fence's height: taller than the plants, so it reads as a fence, never as a sign. */
const FENCE_H = 36;
/** A row stake: one per row of the bed. */
const STAKE_W = 7;
const STAKE_H = 24;
const STAKE_PITCH = 11;

/** Positions of `n` things at `pitch`, in fives, with a fence gap after `split` of them. */
function places(n: number, pitch: number, split: number | null, five = FIVE_GAP): number[] {
  const xs: number[] = [];
  let x = 0;
  for (let i = 0; i < n; i += 1) {
    if (i > 0) {
      x += pitch;
      const k = split !== null && i >= split ? i - split : i;
      if (split !== null && i === split) x += FENCE_GAP + 4;
      else if (k > 0 && k % 5 === 0) x += five;
    }
    xs.push(x);
  }
  return xs;
}

// ---------------------------------------------------------------- the pieces

/** A felt lettuce: a round head of leaves with a lighter heart. `PLANT` square. */
function Plant({ x, y, i = 0 }: { x: number; y: number; i?: number }) {
  return (
    <g
      transform={`translate(${x} ${y})`}
      className="ni-garden-grow"
      style={{ '--i': i } as CSSProperties}
      data-plant=""
    >
      <path
        d="M11 21C4.5 21 1 17 1 12.5C1 8 3.5 5.5 6 5C6.5 2.5 8.8 1 11 1S15.5 2.5 16 5C18.5 5.5 21 8 21 12.5C21 17 17.5 21 11 21Z"
        fill={LEAF.fill}
      />
      <path d="M11 18C7.5 18 6 15.5 6 13C6 10 8.3 8 11 8S16 10 16 13C16 15.5 14.5 18 11 18Z" fill={LEAF.light} />
      <path d="M11 8.5V17" stroke={LEAF.edge} strokeWidth="1.1" opacity="0.7" />
      <path
        d="M11 21C4.5 21 1 17 1 12.5C1 8 3.5 5.5 6 5C6.5 2.5 8.8 1 11 1S15.5 2.5 16 5C18.5 5.5 21 8 21 12.5C21 17 17.5 21 11 21Z"
        fill="none"
        stroke={LEAF.edge}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </g>
  );
}

/**
 * A picket fence seen across a bed: two pointed pickets on a rail, `FENCE_GAP` wide and `h` tall.
 * Pointed tops and an unequal rail keep it from reading as a plus, a minus or an equals sign.
 */
function Fence({ x, y, h = FENCE_H }: { x: number; y: number; h?: number }) {
  const picket = (px: number) =>
    `M${px} ${h}V5L${px + 3} 1L${px + 6} 5V${h}Z`;
  return (
    <g transform={`translate(${x} ${y})`} data-part="fence">
      <rect x="1" y={h * 0.42} width={FENCE_GAP - 2} height="5" rx="1.5" fill={WOOD.light} stroke={WOOD.edge} strokeWidth="1.4" />
      {[3, 11].map((px) => (
        <path key={px} d={picket(px)} fill={WOOD.fill} stroke={WOOD.edge} strokeWidth="1.6" strokeLinejoin="round" />
      ))}
    </g>
  );
}

/** A row stake: a wooden marker with a leaf-green tag, `STAKE_W` × `STAKE_H`. */
function Stake({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} data-stake="">
      <path d={`M1 4L${STAKE_W / 2} 1L${STAKE_W - 1} 4V${STAKE_H - 1}H1Z`} fill={WOOD.fill} stroke={WOOD.edge} strokeWidth="1.4" strokeLinejoin="round" />
      <rect x="0.7" y="5" width={STAKE_W - 1.4} height="6" rx="1" fill={LEAF.fill} stroke={LEAF.edge} strokeWidth="1.1" />
    </g>
  );
}

/** The bed's soil under a row: a felt strip with a furrow stitch. */
function SoilStrip({ w, y, h = 10 }: { w: number; y: number; h?: number }) {
  return (
    <g data-part="soil">
      <rect x="0.8" y={y} width={w - 1.6} height={h} rx="4" fill={SOIL.fill} stroke={SOIL.edge} strokeWidth="1.6" />
      <path d={`M5 ${y + h / 2}H${w - 5}`} stroke="#f3e2c8" strokeWidth="1.1" strokeDasharray="2.4 2" />
    </g>
  );
}

/** Version "row": the row stakes (one per row, a fence among them for a split of rows), then the front row of plants (a fence in it for a split of columns), on its soil. */
function BedRow({ rows, cols, split }: { rows: number; cols: number; split: BedSplit | null }) {
  const sx = places(rows, STAKE_PITCH, split?.along === 'rows' ? split.at : null, 5);
  const stakesW = (sx.at(-1) ?? 0) + STAKE_W;
  const px = places(cols, PITCH, split?.along === 'cols' ? split.at : null);
  const rowW = (px.at(-1) ?? 0) + PLANT + 6;
  const left = stakesW + 12;
  const w = left + rowW;
  const H = FENCE_H + 2;
  const fenceAt = (xs: number[], at: number, pitch: number, size: number) =>
    (xs[at - 1] ?? 0) + size + (xs[at]! - (xs[at - 1] ?? 0) - size - FENCE_GAP) / 2 + 0 * pitch;
  return (
    <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true" data-bed="row" overflow="visible">
      {sx.map((x, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: stakes have no identity beyond their place
        <Stake key={i} x={x} y={H - STAKE_H - 1} />
      ))}
      {split?.along === 'rows' ? (
        <Fence x={fenceAt(sx, split.at, STAKE_PITCH, STAKE_W)} y={H - 30 - 1} h={30} />
      ) : null}
      <g transform={`translate(${left} 0)`}>
        <SoilStrip w={rowW} y={H - 12} />
        {px.map((x, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: plants have no identity beyond their place
          <Plant key={i} x={x + 3} y={H - 12 - PLANT + 6} i={i} />
        ))}
        {split?.along === 'cols' ? (
          <Fence x={fenceAt(px, split.at, PITCH, PLANT) + 3} y={H - FENCE_H - 1} />
        ) : null}
      </g>
    </svg>
  );
}

/** Version "scale": the whole bed drawn small and to scale (each row a stripe), the front row of plants in front of it; a fence where it is split. */
function BedScale({ rows, cols, split }: { rows: number; cols: number; split: BedSplit | null }) {
  const px = places(cols, PITCH, split?.along === 'cols' ? split.at : null);
  const rowW = (px.at(-1) ?? 0) + PLANT + 6;
  const PLOT_H = 24;
  const rowGap = split?.along === 'rows' ? 7 : 0;
  const stripe = (PLOT_H - rowGap) / rows;
  const H = PLOT_H + PLANT + 2;
  const colSplitX =
    split?.along === 'cols' ? (px[split.at - 1] ?? 0) + PLANT + 3 + ((px[split.at] ?? 0) - (px[split.at - 1] ?? 0) - PLANT - FENCE_GAP) / 2 : null;
  const plots: [number, number][] =
    colSplitX === null ? [[0, rowW]] : [[0, colSplitX], [colSplitX + FENCE_GAP, rowW]];
  return (
    <svg width={rowW} height={H} viewBox={`0 0 ${rowW} ${H}`} aria-hidden="true" data-bed="scale" overflow="visible">
      {plots.map(([x1, x2]) => (
        <g key={x1} data-part="plot">
          <rect x={x1 + 0.8} y="0.8" width={x2 - x1 - 1.6} height={PLOT_H} rx="3" fill={SOIL.fill} stroke={SOIL.edge} strokeWidth="1.6" />
          {Array.from({ length: rows }, (_, r) => {
            const y = 1.5 + r * stripe + (split?.along === 'rows' && r >= split.at ? rowGap : 0);
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: rows have no identity beyond their place
              <rect key={r} x={x1 + 3} y={y + stripe * 0.18} width={x2 - x1 - 6} height={Math.max(1.6, stripe * 0.64)} rx="1" fill={LEAF.fill} stroke={LEAF.edge} strokeWidth="0.8" data-row-stripe="" />
            );
          })}
        </g>
      ))}
      {split?.along === 'rows' ? (
        <g data-part="fence">
          <rect x="1" y={1.5 + split.at * stripe + 1} width={rowW - 2} height="3" rx="1" fill={WOOD.light} stroke={WOOD.edge} strokeWidth="1" />
          {Array.from({ length: Math.floor(rowW / 14) }, (_, k) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: pickets have no identity beyond their place
            <path key={k} d={`M${6 + k * 14} ${1.5 + split.at * stripe + 7}V${1.5 + split.at * stripe - 2}l2 -2l2 2V${1.5 + split.at * stripe + 7}Z`} fill={WOOD.fill} stroke={WOOD.edge} strokeWidth="1" />
          ))}
        </g>
      ) : null}
      {px.map((x, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: plants have no identity beyond their place
        <Plant key={i} x={x + 3} y={PLOT_H + 2} i={i} />
      ))}
      {colSplitX !== null ? <Fence x={colSplitX} y={H - FENCE_H - 4} h={FENCE_H + 4} /> : null}
    </svg>
  );
}

/** `groups` crates of `per` plants, each crate two staggered rows (a lone row up to five). */
function Baskets({ groups, per }: { groups: number; per: number }) {
  const two = per > 5;
  const back = two ? Math.ceil(per / 2) : per;
  const front = per - back;
  const crateW = back * PITCH + (two ? PITCH / 2 : 0) + 6;
  const H = two ? 50 : 36;
  const total = groups * crateW + (groups - 1) * 10;
  return (
    <svg width={total} height={H} viewBox={`0 0 ${total} ${H}`} aria-hidden="true" data-baskets={`${groups}x${per}`} overflow="visible">
      {Array.from({ length: groups }, (_, g) => {
        const x0 = g * (crateW + 10);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: crates have no identity beyond their place
          <g key={g} transform={`translate(${x0} 0)`} data-basket="">
            {Array.from({ length: back }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: plants have no identity beyond their place
              <Plant key={`b${i}`} x={3 + i * PITCH} y={0} i={g * per + i} />
            ))}
            {Array.from({ length: front }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: plants have no identity beyond their place
              <Plant key={`f${i}`} x={3 + PITCH / 2 + i * PITCH} y={14} i={g * per + back + i} />
            ))}
            <path
              d={`M1 ${H - 14}H${crateW - 1}L${crateW - 4} ${H - 1}H4Z`}
              fill={WOOD.fill}
              stroke={WOOD.edge}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d={`M5 ${H - 8}H${crateW - 5}`} stroke={WOOD.light} strokeWidth="1.2" strokeDasharray="2.4 2" />
          </g>
        );
      })}
    </svg>
  );
}

/** The empty dug bed: turned soil with three empty planting holes. 64 × 24. */
function DugBed() {
  return (
    <svg width="64" height="24" viewBox="0 0 64 24" aria-hidden="true" data-part="dug-bed">
      <path d="M2 22C3 12 12 7 32 7S61 12 62 22Z" fill={SOIL.fill} stroke={SOIL.edge} strokeWidth="1.8" strokeLinejoin="round" />
      {[16, 32, 48].map((x) => (
        <ellipse key={x} cx={x} cy="15" rx="5" ry="2.6" fill={SOIL.furrow} stroke={SOIL.edge} strokeWidth="1.2" strokeDasharray="2 1.6" />
      ))}
    </svg>
  );
}

/** A carrot (the product), the kit's produce at a size where its drawn art is 22 px or more. */
const ProduceArt = materialArtFor('material/produce');
export function Carrot({ size = 34 }: { size?: number }) {
  return ProduceArt ? <ProduceArt size={size} /> : null;
}

/** The potting shed: always at one place in the band; after a right answer a carrot leans at its door. 52 × 50. */
export const SHED_W = 52;
const SHED_H = 50;
export function Shed({ carrot = false }: { carrot?: boolean }) {
  return (
    <span className="relative inline-block leading-[0]">
      <svg width={SHED_W} height={SHED_H} viewBox={`0 0 ${SHED_W} ${SHED_H}`} aria-hidden="true" data-part="shed" overflow="visible">
        <path d="M6 49V22H46V49Z" fill="#f4ead6" />
        <path d="M6 30H46M6 38H46" stroke="#d9c7a6" strokeWidth="1.2" />
        <path d="M2 23L26 4L50 23Z" fill="#3e6b36" />
        <path d="M9 19L26 7L41 18" fill="none" stroke="#a9c98a" strokeWidth="1.1" strokeDasharray="2.4 2" />
        <path d="M19 49V32C19 29 21.5 27 26 27S33 29 33 32V49Z" fill={WOOD.fill} />
        <circle cx="30.5" cy="40" r="1.4" fill={WOOD.edge} />
        <path d="M6 49V22H46V49Z" fill="none" stroke={WOOD.edge} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M2 23L26 4L50 23Z" fill="none" stroke="#2c4a27" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M19 49V32C19 29 21.5 27 26 27S33 29 33 32V49" fill="none" stroke={WOOD.edge} strokeWidth="1.5" />
      </svg>
      {carrot ? (
        <span className="absolute leading-[0]" style={{ left: 30, top: 18 }} data-part="shed-carrot">
          <Carrot />
        </span>
      ) : null}
    </span>
  );
}

// ---------------------------------------------------------------- the bed's place

export type BedLook = 'row' | 'scale';

/** What the garden shows for the moment on screen. */
export function viewFor(moment: Pick<SceneMoment, 'cue' | 'given' | 'missed'>): GardenView {
  if (!moment.given) return null;
  if (!moment.cue) return moment.missed ? gardenView(moment.given, false) : null;
  return gardenView(moment.given, moment.cue.kind === 'right');
}

export function BedPlace({
  view,
  momentKey,
  look = 'row',
}: {
  view: GardenView;
  momentKey: string | number;
  look?: BedLook;
}) {
  const t = useNarrationText();
  const label =
    view === null
      ? t('ui.garden.garden')
      : view.kind === 'dug'
        ? t('ui.garden.dug')
        : view.kind === 'bed'
          ? t(view.split ? 'ui.garden.bed.split' : 'ui.garden.bed')
          : view.kind === 'baskets'
            ? t('ui.garden.baskets')
            : t('ui.garden.carrot');
  let picture: ReactNode = null;
  if (view?.kind === 'bed') {
    picture =
      look === 'row' ? <BedRow rows={view.rows} cols={view.cols} split={view.split} /> : <BedScale rows={view.rows} cols={view.cols} split={view.split} />;
  } else if (view?.kind === 'baskets') {
    picture = <Baskets groups={view.groups} per={view.per} />;
  } else if (view?.kind === 'dug') {
    picture = <DugBed />;
  }
  return (
    <>
      {/* Said without moving focus (06): what the picture shows; never a number. */}
      <span className="sr-only" aria-live="polite" data-testid="garden-said">
        {view ? label : ''}
      </span>
      <div
        key={momentKey}
        role="img"
        aria-label={label}
        className="relative flex flex-none items-end gap-3"
        style={{ height: SHED_H }}
        data-testid="garden-bed"
        data-view={view === null ? 'idle' : view.kind}
        data-split={view?.kind === 'bed' && view.split ? `${view.split.along}-${view.split.at}` : undefined}
      >
        {picture ? <span className="flex-none leading-[0]">{picture}</span> : null}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- the carrots (the tray)

/** An empty place for a carrot: a dashed planting hole. */
function CarrotPlace() {
  return (
    <svg width="24" height="30" viewBox="0 0 24 30" aria-hidden="true" data-carrot-piece="empty">
      <ellipse cx="12" cy="22" rx="10" ry="5" fill="none" stroke={SOIL.edge} strokeWidth="1.7" strokeDasharray="3 2.4" />
    </svg>
  );
}

export function CarrotTray({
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
  const label = useNarrationText()('ui.garden.tray', { n: made });
  const count = Math.max(total, made);
  const groups = Array.from({ length: Math.ceil(count / 5) }, (_, g) =>
    Array.from({ length: Math.min(5, count - g * 5) }, (_, k) => g * 5 + k),
  );
  return (
    <div
      role="img"
      aria-label={label}
      className="ni-garden-tray relative flex h-12 items-center"
      data-testid="garden-tray"
      data-made={made}
      data-total={count}
      data-hop={hop ? 'true' : undefined}
    >
      {groups.map((group, g) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: groups have no identity beyond their place
        <span key={g} className="flex flex-none items-center gap-0.5" data-five={g}>
          {group.map((i) => {
            const wobbles = wobble && i === made;
            return (
              <span
                key={wobbles ? `w${wobbleKey}` : i}
                className="ni-garden-slot relative flex w-6 flex-none justify-center leading-[0]"
                style={{ '--i': i } as CSSProperties}
                data-garden-slot={i}
                data-set={i < made ? 'true' : undefined}
                data-newest={i === made - 1 ? 'true' : undefined}
                data-wobble={wobbles ? 'true' : undefined}
              >
                {i < made ? <Carrot size={30} /> : <CarrotPlace />}
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- the ground and the footer

export const gardenGround: PlayGround = {
  frame: 'ni-garden',
  strip: 'ni-garden__meadow',
};

/** The footer of a garden task: the beads (small), the bed's place, the shed, the carrots. */
export function GardenBottom({
  done,
  total,
  reward,
  tally,
  moment,
  look = 'row',
}: {
  done: number;
  total: number;
  reward: number;
  tally: TrayTally;
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>;
  look?: BedLook;
}) {
  const { lit, glow } = useTrayTally(tally);
  const view = viewFor(moment);
  const right = view !== null && view.kind !== 'dug';
  return (
    <div className="flex w-full items-center gap-3">
      <div className="ni-garden-beads flex min-w-0 flex-none">
        <Beads done={done} total={total} />
      </div>
      {/* The bed's place keeps to the shed's side, so the shed never moves. */}
      <div className="-my-[11px] flex min-w-0 flex-1 justify-end">
        <BedPlace view={view} momentKey={moment.key} look={look} />
      </div>
      <div className="-my-[11px] flex-none leading-[0]" data-testid="garden-shed">
        <Shed carrot={right} />
      </div>
      <div className="-my-2.5 flex flex-none items-center">
        <CarrotTray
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

/** A carrot flies into its place from the widget when `materialEarned` rises (reduced motion: it is simply there). */
export function CarrotFlight(props: {
  earned: number;
  reward: number;
  phase: SceneMoment['phase'];
  cue: SceneMoment['cue'];
  tally: TrayTally;
  momentKey: string | number;
}) {
  return (
    <TrayFlight {...props} target={(i) => `[data-garden-slot="${i}"]`} testId="garden-flight" size={44}>
      <Carrot size={52} />
    </TrayFlight>
  );
}

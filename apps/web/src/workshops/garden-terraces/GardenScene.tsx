// What the Garden Terraces draw around the shared workshop screen (05 §4 W6, rules 2, 3 and 6),
// without the runner or the store: a meadow by day (margins only), the bed and the potting shed at
// the foot, and the carrots the request will grow.
//
// The footer keeps the pier's height, so the widget's room is exactly the pier's; the meadow is
// the ground under it. On the meadow, left to right: the request's progress beads (small), the
// bed's place, the potting shed (always at one place), and one place per unit of the request's
// reward: empty, a carrot goes here. Each rise of the runner's `materialEarned` puts the next
// carrot in place at once (`../play/tray`); a right answer once every carrot is in place makes the
// row hop; a wrong first try makes the next place wobble.
//
// The bed's place shows only what the item and the accepted answer say (`./bed`). An array or a
// rectangle: the bed on its soil, a gardener's row marker for each of its rows at its left end (in
// fives) and its front row of plants (in fives); where the item's sentence or the child's own line
// splits it, a picket fence stands in the gap, among the markers for a split of rows, in the front
// row for a split of columns. Equal groups: crates of plants, the same in each. Anything else: the
// carrot at the shed only. A wrong answer, or a lesson turn answered wrong: the empty dug bed, the
// same whatever the answer was. With motion, the front row is planted, then the markers go in,
// then the fence drops into its gap (under a second in all); the motion ends on the still picture,
// which is what reduced motion shows. It all belongs to the task that was answered and to its cue.

import { materialArtFor, useNarrationText } from '@number-island/ui';
import type { CSSProperties, ReactNode } from 'react';
import { Beads, mayRetry, type PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { TrayFlight, type TrayTally, trayCheers, trayLabelKey, useTrayTally } from '../play/tray';
import { type BedSplit, type GardenView, gardenView } from './bed';
import './garden.css';

// ---------------------------------------------------------------- colours and sizes

/** Felt colours, literal (the screen is not in a felt scene root). */
export const LEAF = { fill: '#79a65f', light: '#a9c98a', edge: '#354d35' };
export const SOIL = { fill: '#c9a27a', furrow: '#a8805a', edge: '#6b4a2b', stitch: '#f3e2c8' };
export const WOOD = { fill: '#c08f5c', light: '#d9ad7c', edge: '#6b4a2b' };
const LABEL = '#fbf3dc';

/** A plant's drawn size in a bed (a counted thing is 22 px or more) and its pitch. */
export const PLANT = 24;
const PITCH = PLANT + 1;
/** A plant in a crate: 22 px drawn, so three crates of nine keep to the band. */
export const SMALL = 22;
const SMALL_PITCH = SMALL + 1;
/** The front row of a crate sits this far below the back row: each back plant shows 2/3 of itself. */
export const CRATE_DROP = Math.ceil((SMALL * 2) / 3);
const FIVE_GAP = 6;
/** The room a fence takes between the two parts of a bed. */
const FENCE_GAP = 18;
/** The fence's height: taller than the plants, so it reads as a fence, never as a sign. */
const FENCE_H = 36;
/** A row marker: a wooden stake with a cream label, one per row of the bed. */
export const MARKER_W = 8;
const MARKER_H = 26;
const MARKER_PITCH = 10;
/** The bed's soil strip, under the markers and the plants. */
const SOIL_H = 12;
/** The bed's picture height: the fence stands above the plants. */
const BED_H = FENCE_H + 2;

/** The motion (ms): the row is planted, then the markers go in, then the fence drops. */
const PLANT_STEP = 35;
const MARKERS_AT = 480;
const MARKER_STEP = 25;
const FENCE_AT = 840;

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

/** Where the fence stands between thing `at - 1` (`size` wide) and thing `at`. */
const fenceX = (xs: number[], at: number, size: number) => {
  const left = (xs[at - 1] ?? 0) + size;
  return left + ((xs[at] ?? left) - left - FENCE_GAP) / 2;
};

const delay = (ms: number) => ({ '--d': `${Math.round(ms)}ms` }) as CSSProperties;

// ---------------------------------------------------------------- the pieces

/** A felt cabbage: a round head of leaves with a lighter heart, `size` px drawn. */
function Plant({ x, y, size = PLANT, d = 0 }: { x: number; y: number; size?: number; d?: number }) {
  const head =
    'M11 21C4.5 21 1 17 1 12.5C1 8 3.5 5.5 6 5C6.5 2.5 8.8 1 11 1S15.5 2.5 16 5C18.5 5.5 21 8 21 12.5C21 17 17.5 21 11 21Z';
  return (
    // The head's art spans 1–21: scaled so its drawn width and height are `size`.
    <g transform={`translate(${x - size / 20} ${y - size / 20}) scale(${size / 20})`}>
      <g className="ni-garden-grow" style={delay(d)} data-plant="">
        <path d={head} fill={LEAF.fill} />
        <path
          d="M11 18C7.5 18 6 15.5 6 13C6 10 8.3 8 11 8S16 10 16 13C16 15.5 14.5 18 11 18Z"
          fill={LEAF.light}
        />
        <path d="M11 8.5V17" stroke={LEAF.edge} strokeWidth="1.1" opacity="0.7" />
        <path d={head} fill="none" stroke={LEAF.edge} strokeWidth="1.8" strokeLinejoin="round" />
      </g>
    </g>
  );
}

/**
 * A picket fence seen across a bed: two pointed pickets on a rail, `FENCE_GAP` wide and `h` tall.
 * Pointed tops and a rail lower than half keep it from reading as a plus, a minus or an equals sign.
 */
function Fence({ x, y, h = FENCE_H }: { x: number; y: number; h?: number }) {
  const picket = (px: number) => `M${px} ${h}V5L${px + 3} 1L${px + 6} 5V${h}Z`;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="ni-garden-fence" style={delay(FENCE_AT)} data-part="fence">
        <rect
          x="1"
          y={h * 0.42}
          width={FENCE_GAP - 2}
          height="5"
          rx="1.5"
          fill={WOOD.light}
          stroke={WOOD.edge}
          strokeWidth="1.4"
        />
        {[3, 11].map((px) => (
          <path
            key={px}
            d={picket(px)}
            fill={WOOD.fill}
            stroke={WOOD.edge}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        ))}
      </g>
    </g>
  );
}

/** A gardener's row marker: a wooden stake pushed into the soil, a small cream label on it. */
function Marker({ x, y, d }: { x: number; y: number; d: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="ni-garden-marker" style={delay(d)} data-marker="">
        <path
          d={`M1 2.5L${MARKER_W / 2} 0.8L${MARKER_W - 1} 2.5V${MARKER_H - 3}L${MARKER_W / 2} ${MARKER_H - 0.8}L1 ${MARKER_H - 3}Z`}
          fill={WOOD.fill}
          stroke={WOOD.edge}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <rect
          x="1.6"
          y="4.5"
          width={MARKER_W - 3.2}
          height="8"
          rx="1"
          fill={LABEL}
          stroke={WOOD.edge}
          strokeWidth="0.9"
        />
      </g>
    </g>
  );
}

/** The bed's soil: a felt strip with a stitch along it. */
function SoilStrip({ w, y, h = SOIL_H }: { w: number; y: number; h?: number }) {
  return (
    <g data-part="soil">
      <rect
        x="0.8"
        y={y}
        width={w - 1.6}
        height={h}
        rx="4"
        fill={SOIL.fill}
        stroke={SOIL.edge}
        strokeWidth="1.6"
      />
      <path
        d={`M5 ${y + h / 2}H${w - 5}`}
        stroke={SOIL.stitch}
        strokeWidth="1.1"
        strokeDasharray="2.4 2"
      />
    </g>
  );
}

/** The geometry of a bed's picture (also measured by the fit check). */
export function bedLayout(rows: number, cols: number, split: BedSplit | null) {
  const markers = places(rows, MARKER_PITCH, split?.along === 'rows' ? split.at : null, 5);
  const plants = places(cols, PITCH, split?.along === 'cols' ? split.at : null);
  const left = 4;
  const rowX = left + (markers.at(-1) ?? 0) + MARKER_W + 8;
  const width = rowX + (plants.at(-1) ?? 0) + PLANT + 4;
  return { markers, plants, left, rowX, width };
}

/**
 * The bed: one soil strip; at its left end a marker per row standing in the soil (a fence among
 * them where the rows are split); then the front row of plants on it (a fence in it where the
 * columns are split).
 */
function Bed({ rows, cols, split }: { rows: number; cols: number; split: BedSplit | null }) {
  const { markers, plants, left, rowX, width } = bedLayout(rows, cols, split);
  const soilY = BED_H - SOIL_H - 1;
  return (
    <svg
      width={width}
      height={BED_H}
      viewBox={`0 0 ${width} ${BED_H}`}
      aria-hidden="true"
      data-bed={`${rows}x${cols}`}
      overflow="visible"
    >
      <SoilStrip w={width} y={soilY} />
      {plants.map((x, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: plants have no identity beyond their place
        <Plant key={i} x={rowX + x} y={soilY + 6 - PLANT} d={i * PLANT_STEP} />
      ))}
      {markers.map((x, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: markers have no identity beyond their place
        <Marker key={i} x={left + x} y={soilY + 8 - MARKER_H} d={MARKERS_AT + i * MARKER_STEP} />
      ))}
      {split?.along === 'rows' ? (
        <Fence x={left + fenceX(markers, split.at, MARKER_W)} y={soilY + 8 - 30} h={30} />
      ) : null}
      {split?.along === 'cols' ? (
        <Fence x={rowX + fenceX(plants, split.at, PLANT)} y={soilY + 8 - FENCE_H} />
      ) : null}
    </svg>
  );
}

/** The crates' layout: two staggered rows of plants (a lone row up to two). */
/** The room between two crates. */
const CRATE_GAP = 6;

function crate(per: number) {
  // Two staggered rows once a crate holds more than two, so four crates of five keep to the band.
  const back = per > 2 ? Math.ceil(per / 2) : per;
  const front = per - back;
  const w = back * SMALL_PITCH + (front === back ? SMALL_PITCH / 2 : 0) + 3;
  return { back, front, w };
}

/** How wide `groups` crates of `per` are drawn (px). */
export function basketsWidth(groups: number, per: number): number {
  return groups * crate(per).w + (groups - 1) * CRATE_GAP;
}

/** `groups` crates of `per` plants, each back plant showing at least two thirds of itself. */
function Baskets({ groups, per }: { groups: number; per: number }) {
  const { back, front, w: crateW } = crate(per);
  const H = front > 0 ? CRATE_DROP + SMALL + 14 : SMALL + 14;
  const total = basketsWidth(groups, per);
  const step = Math.min(PLANT_STEP, 700 / (groups * per));
  return (
    <svg
      width={total}
      height={H}
      viewBox={`0 0 ${total} ${H}`}
      aria-hidden="true"
      data-baskets={`${groups}x${per}`}
      overflow="visible"
    >
      {Array.from({ length: groups }, (_, g) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: crates have no identity beyond their place
        <g key={g} transform={`translate(${g * (crateW + CRATE_GAP)} 0)`} data-basket="">
          {Array.from({ length: back }, (_, i) => (
            <Plant
              // biome-ignore lint/suspicious/noArrayIndexKey: plants have no identity beyond their place
              key={`b${i}`}
              x={1.5 + i * SMALL_PITCH}
              y={0}
              size={SMALL}
              d={(g * per + i) * step}
            />
          ))}
          {Array.from({ length: front }, (_, i) => (
            <Plant
              // biome-ignore lint/suspicious/noArrayIndexKey: plants have no identity beyond their place
              key={`f${i}`}
              x={1.5 + SMALL_PITCH / 2 + i * SMALL_PITCH}
              y={CRATE_DROP}
              size={SMALL}
              d={(g * per + back + i) * step}
            />
          ))}
          <path
            d={`M1 ${H - 14}H${crateW - 1}L${crateW - 4} ${H - 1}H4Z`}
            fill={WOOD.fill}
            stroke={WOOD.edge}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d={`M5 ${H - 8}H${crateW - 5}`}
            stroke={WOOD.light}
            strokeWidth="1.2"
            strokeDasharray="2.4 2"
          />
        </g>
      ))}
    </svg>
  );
}

/** The empty dug bed: the same soil strip as a bed of three plants, three planting holes, nothing grown. */
export const DUG_W = 3 * PITCH + 2 * FIVE_GAP + 8;
function DugBed() {
  const H = SOIL_H + 10;
  return (
    <svg
      width={DUG_W}
      height={H}
      viewBox={`0 0 ${DUG_W} ${H}`}
      aria-hidden="true"
      data-part="dug-bed"
      overflow="visible"
    >
      {[0, 1, 2].map((i) => {
        const cx = 4 + PITCH / 2 + i * (PITCH + FIVE_GAP);
        return (
          <path
            key={`m${i}`}
            d={`M${cx - 10} ${H - SOIL_H + 1}Q${cx - 5} ${H - SOIL_H - 8} ${cx} ${H - SOIL_H - 6}Q${cx + 6} ${H - SOIL_H - 8} ${cx + 10} ${H - SOIL_H + 1}Z`}
            fill={SOIL.fill}
            stroke={SOIL.edge}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        );
      })}
      <SoilStrip w={DUG_W} y={H - SOIL_H - 1} />
      {[0, 1, 2].map((i) => (
        <ellipse
          key={i}
          cx={4 + PITCH / 2 + i * (PITCH + FIVE_GAP)}
          cy={H - SOIL_H / 2 - 1}
          rx="6"
          ry="2.8"
          fill={SOIL.furrow}
          stroke={SOIL.edge}
          strokeWidth="1.1"
        />
      ))}
    </svg>
  );
}

/** A carrot (the product): the kit's produce, drawn 22 px or more. */
const ProduceArt = materialArtFor('material/produce');
export function Carrot({ size = 34 }: { size?: number }) {
  return ProduceArt ? <ProduceArt size={size} /> : null;
}

/** The potting shed: at one place in the band whatever the answer; after a right answer a carrot leans at its door. */
export const SHED_W = 52;
const SHED_H = 50;
export function Shed({ carrot = false, size = SHED_W }: { carrot?: boolean; size?: number }) {
  const k = size / SHED_W;
  return (
    <span className="relative inline-block leading-[0]">
      <svg
        width={size}
        height={SHED_H * k}
        viewBox={`0 0 ${SHED_W} ${SHED_H}`}
        aria-hidden="true"
        data-part="shed"
        overflow="visible"
      >
        <path d="M6 49V22H46V49Z" fill="#f4ead6" />
        <path d="M6 30H46M6 38H46" stroke="#d9c7a6" strokeWidth="1.2" />
        <path d="M2 23L26 4L50 23Z" fill="#3e6b36" />
        <path
          d="M9 19L26 7L41 18"
          fill="none"
          stroke="#a9c98a"
          strokeWidth="1.1"
          strokeDasharray="2.4 2"
        />
        <path d="M19 49V32C19 29 21.5 27 26 27S33 29 33 32V49Z" fill={WOOD.fill} />
        <circle cx="30.5" cy="40" r="1.4" fill={WOOD.edge} />
        <path
          d="M6 49V22H46V49Z"
          fill="none"
          stroke={WOOD.edge}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M2 23L26 4L50 23Z"
          fill="none"
          stroke="#2c4a27"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M19 49V32C19 29 21.5 27 26 27S33 29 33 32V49"
          fill="none"
          stroke={WOOD.edge}
          strokeWidth="1.5"
        />
      </svg>
      {carrot ? (
        // The carrot just grown, drawn the size of a carrot in the tray, at the door.
        <span
          className="absolute leading-[0]"
          style={{ left: 30 * k, top: SHED_H * k - 32 }}
          data-part="shed-carrot"
        >
          <Carrot size={TRAY_CARROT} />
        </span>
      ) : null}
    </span>
  );
}

// ---------------------------------------------------------------- the bed's place

/** The widest the crates are drawn (px): the bed's room at 960 × 600 is 407. */
export const BASKETS_MAX = 400;

/** What the garden shows for the moment on screen. */
export function viewFor(moment: Pick<SceneMoment, 'cue' | 'given' | 'missed'>): GardenView {
  if (!moment.given) return null;
  // A lesson turn answered wrong shows the dug bed too, though no cue is on screen.
  if (!moment.cue) return moment.missed ? gardenView(moment.given, false) : null;
  const view = gardenView(moment.given, moment.cue.kind === 'right');
  // Crates that would not fit the band at 960 are not squeezed: the carrot grows at the shed only.
  if (view?.kind === 'baskets' && basketsWidth(view.groups, view.per) > BASKETS_MAX) {
    return { kind: 'grown' };
  }
  return view;
}

/** The bed's place, beside the shed: the bed, the crates or the dug bed, or nothing. */
export function BedPlace({
  view,
  momentKey,
  retry = true,
}: {
  view: GardenView;
  momentKey: string | number;
  /** Whether the child may try this item again (`mayRetry`: not after the last try): else the last try's line. */
  retry?: boolean;
}) {
  const t = useNarrationText();
  const label =
    view === null
      ? t('ui.garden.garden')
      : view.kind === 'dug'
        ? t(retry ? 'ui.garden.dug' : 'ui.garden.dug-done')
        : view.kind === 'bed'
          ? t(view.split ? 'ui.garden.bed.split' : 'ui.garden.bed')
          : view.kind === 'baskets'
            ? t('ui.garden.baskets')
            : t('ui.garden.carrot');
  let picture: ReactNode = null;
  if (view?.kind === 'bed') picture = <Bed rows={view.rows} cols={view.cols} split={view.split} />;
  else if (view?.kind === 'baskets') picture = <Baskets groups={view.groups} per={view.per} />;
  else if (view?.kind === 'dug') picture = <DugBed />;
  return (
    <>
      {/* Said without moving focus (06): what the picture shows; never a number or the room's sprite. */}
      <span className="sr-only" aria-live="polite" data-testid="garden-said">
        {view ? label : ''}
      </span>
      <div
        key={momentKey}
        role="img"
        aria-label={label}
        className="relative flex flex-none items-end"
        style={{ height: SHED_H }}
        data-testid="garden-bed"
        data-view={view === null ? 'idle' : view.kind}
        data-split={
          view?.kind === 'bed' && view.split ? `${view.split.along}-${view.split.at}` : undefined
        }
      >
        {picture ? (
          <span className="flex-none leading-[0]" data-testid="garden-bed-picture">
            {picture}
          </span>
        ) : null}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- the carrots (the tray)

/** A carrot in the tray: the art box (its drawn carrot is about 24 × 28 px). */
export const TRAY_CARROT = 30;

/** An empty place for a carrot: a dashed planting hole. */
function CarrotPlace() {
  return (
    <svg width="24" height="30" viewBox="0 0 24 30" aria-hidden="true" data-carrot-piece="empty">
      <ellipse
        cx="12"
        cy="22"
        rx="10"
        ry="5"
        fill="none"
        stroke={SOIL.edge}
        strokeWidth="1.7"
        strokeDasharray="3 2.4"
      />
    </svg>
  );
}

/**
 * The request's places for carrots, one per unit of its reward: the set ones are the carrots
 * grown, in fives. A wrong first try makes the next empty place wobble once; a right answer with
 * every carrot already in place makes the row hop.
 */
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
  const label = useNarrationText()(trayLabelKey('ui.garden.tray', made), { n: made });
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
                {i < made ? <Carrot size={TRAY_CARROT} /> : <CarrotPlace />}
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- the ground and the footer

/** The garden by day: the pier's sky, the meadow from the mat's foot (the bed is in the footer). */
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
}: {
  done: number;
  total: number;
  /** Places for carrots: the request's reward units. */
  reward: number;
  tally: TrayTally;
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>;
}) {
  const { lit, glow } = useTrayTally(tally);
  const view = viewFor(moment);
  const grown = view !== null && view.kind !== 'dug';
  return (
    <div className="flex w-full items-center gap-3">
      <div className="ni-garden-beads flex min-w-0 flex-none max-[899px]:-my-2">
        <Beads done={done} total={total} />
      </div>
      {/* The bed's place keeps to the shed's side, so the shed never moves. */}
      <div className="-my-[11px] flex min-w-0 flex-1 justify-end">
        <BedPlace view={view} momentKey={moment.key} retry={mayRetry(moment.cue)} />
      </div>
      <div className="-my-[11px] flex-none leading-[0]" data-testid="garden-shed">
        <Shed carrot={grown} />
      </div>
      {/* Upright (under 900 px) the fives stack, 60 px tall: the band keeps the footer's height. */}
      <div className="-my-2.5 flex flex-none items-center max-[899px]:-my-4">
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

/**
 * Over the workshop area (`../play/tray`): when `materialEarned` rises (a right answer), the next
 * carrot is in place at once and a carrot flies into it from the middle of the widget (700 ms).
 * Reduced motion: the carrot is simply there.
 */
export function CarrotFlight(props: {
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
      target={(i) => `[data-garden-slot="${i}"]`}
      testId="garden-flight"
      size={44}
    >
      <Carrot size={52} />
    </TrayFlight>
  );
}

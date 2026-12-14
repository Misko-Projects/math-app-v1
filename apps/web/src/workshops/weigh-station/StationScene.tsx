// What the Weigh Station & Lookout draws around the shared workshop screen (05 §4 W11, rules 2, 3
// and 6), without the runner or the store: a quay by day (the pier's sky; a sandy quay from the
// mat's foot), the station with its lookout (one building), and the rope and flags the request
// will bring.
//
// The footer keeps the pier's height, so the widget's room is exactly the pier's. In the band,
// left to right: the request's progress beads (small), the quay (a cargo heap, then the product
// moment), the station (always at one place), and one place per unit of the request's reward in
// the order the runner pays them (`../play/payOrder`): rope, flag, rope, flag, rope. An empty place
// has the outline of the product that goes there; each rise of `materialEarned` fills the next one
// at once (`../play/tray`).
//
// The station hosts equality, pattern and graph questions, so nothing in the band may look like
// part of one: no scale or pans (the station is a shed with a lookout pole, the same in every
// state), no number, no "=", no row of things of differing heights (bars), no bunting, no rope
// with marks along a line. The product moment is one piece, never anything of the item: after a
// right answer that paid a unit, a coil of rope set down by the bollard, or a flag at the top of
// the quay's mast (always the same height); after a wrong first try or a missed lesson turn, the
// bare bollard or the bare mast with the outline of what the next place waits for (calm: "still
// waiting", nothing crossed out). The tray is the one row that alternates (rope, flag, …): it sits
// in its own sewn pocket at the band's end, its pieces a third the size of a pattern's, in the
// products' own art (never a pattern's fish, leaves or shapes).

import { materialArt, useNarrationText } from '@number-island/ui';
import type { CSSProperties } from 'react';
import { useEffect, useSyncExternalStore } from 'react';
import { Beads, type PlayGround } from '../play/PlayScreen';
import { type PaidLedger, type PaidView, viewFor } from '../play/payOrder';
import type { SceneMoment } from '../play/RequestPlay';
import { TrayFlight, type TrayTally, trayCheers, trayLabelKey, useTrayTally } from '../play/tray';
import './station.css';

// ---------------------------------------------------------------- products

/** The station's two products (05 §4 W11). */
export type StationProduct = 'rope' | 'flag';

export const STATION_PRODUCTS: readonly StationProduct[] = ['rope', 'flag'];

export const isStationProduct = (id: string): id is StationProduct =>
  id === 'rope' || id === 'flag';

// ---------------------------------------------------------------- colours and sizes

/** Felt colours, literal (the screen is not in a felt scene root): the kit's palette. */
export const FELT = {
  wood: '#c89a69',
  woodTop: '#dcb88e',
  woodEdge: '#8e6741',
  woodDeep: '#6d5340',
  roof: '#c8574e',
  roofEdge: '#8f3a34',
  wall: '#f2e2c4',
  wallEdge: '#a0835b',
  stone: '#b9b2a6',
  stoneEdge: '#6f675c',
  sack: '#e3cf9f',
  sackEdge: '#957a45',
  /** The kit's rope (sunshine-deep, wood-deep edge) and flag (coral, wood-deep edge). */
  rope: '#e0a43a',
  ropeEdge: '#7a5233',
  flag: '#e2685c',
  flagEdge: '#7a5233',
  paper: '#f6eedb',
  ink: '#5a4a42',
} as const;

/** The footer picture's height (the band is 54 px; the picture overhangs 11 px top and bottom). */
const H = 50;
/** The station with its lookout, in the band: inside the footer picture's 50 px. */
export const STATION_W = 46;
const STATION_H = 50;
/** The product moment's box at the quay's end, px. */
export const MOMENT_W = 64;

// ---------------------------------------------------------------- the product moment

/**
 * A short wooden bollard on the quay. `coiled`: a coil of rope set down against it (the kit's rope,
 * a round coil: no marks along a straight line); otherwise the coil's place, dashed, waits.
 */
export function RopeBollard({ coiled, size = 52 }: { coiled: boolean; size?: number }) {
  const Rope = materialArt.rope;
  return (
    <span
      className="relative inline-block leading-[0]"
      style={{ width: size, height: (size * 50) / 52 }}
      data-part="rope-bollard"
      data-coiled={coiled ? 'true' : 'false'}
    >
      <svg
        width={size}
        height={(size * 50) / 52}
        viewBox="0 0 52 50"
        aria-hidden="true"
        className="absolute inset-0"
      >
        {/* The bollard: a short post with a cap, at the right. */}
        <rect
          x="38"
          y="24"
          width="9"
          height="24"
          rx="2"
          fill={FELT.wood}
          stroke={FELT.woodEdge}
          strokeWidth="1.6"
        />
        <rect
          x="36"
          y="20"
          width="13"
          height="6"
          rx="2.5"
          fill={FELT.woodTop}
          stroke={FELT.woodEdge}
          strokeWidth="1.6"
        />
        <path d="M2 49H50" stroke={FELT.woodEdge} strokeWidth="2" strokeLinecap="round" />
        {coiled ? null : (
          <ellipse
            cx="19"
            cy="37"
            rx="15"
            ry="10"
            fill="none"
            stroke={FELT.ropeEdge}
            strokeWidth="1.6"
            strokeDasharray="3 2.6"
            data-part="empty-rope"
          />
        )}
      </svg>
      {coiled ? (
        <span className="absolute leading-[0]" style={{ left: -4, top: 6 }} data-part="rope">
          <Rope size={44} />
        </span>
      ) : null}
    </span>
  );
}

/**
 * The quay's mast, always the same height, and at its top the flag (`up`) or the flag's outline,
 * dashed, waiting. One flag, never a row: nothing here reads as a bar.
 */
export function FlagMast({ up, size = 46 }: { up: boolean; size?: number }) {
  const flag = 'M24 6C31 3 37 9 44 6V22C37 25 31 19 24 22Z';
  return (
    <svg
      width={size}
      height={(size * 50) / 46}
      viewBox="0 0 46 50"
      aria-hidden="true"
      data-part="flag-mast"
      data-up={up ? 'true' : 'false'}
    >
      {/* Its stone foot and the mast. */}
      <path d="M13 49C13 44 16 42 21.5 42S30 44 30 49Z" fill={FELT.stone} />
      <path
        d="M13 49C13 44 16 42 21.5 42S30 44 30 49Z"
        fill="none"
        stroke={FELT.stoneEdge}
        strokeWidth="1.4"
      />
      <rect
        x="19.5"
        y="4"
        width="4"
        height="40"
        rx="2"
        fill={FELT.wood}
        stroke={FELT.woodEdge}
        strokeWidth="1.5"
      />
      <circle
        cx="21.5"
        cy="3.5"
        r="2.6"
        fill={FELT.rope}
        stroke={FELT.woodEdge}
        strokeWidth="1.2"
      />
      {up ? (
        <g data-part="flag">
          <path d={flag} fill={FELT.flag} />
          <path d="M24 12C31 9 37 15 44 12V16C37 19 31 13 24 16Z" fill={FELT.paper} />
          <path
            d={flag}
            fill="none"
            stroke={FELT.flagEdge}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </g>
      ) : (
        <path
          d={flag}
          fill="none"
          stroke={FELT.flagEdge}
          strokeWidth="1.5"
          strokeDasharray="3 2.6"
          strokeLinejoin="round"
          data-part="empty-flag"
        />
      )}
    </svg>
  );
}

/** What the quay's end shows for the moment on screen (`../play/payOrder` `viewFor`). */
export type StationView = PaidView<StationProduct>;

/** The narration key for what the quay's end shows. */
function viewLabel(view: StationView, retry: boolean): string {
  if (!view) return 'ui.station.quay';
  if (view.made) return view.product === 'rope' ? 'ui.station.rope' : 'ui.station.flag';
  return retry ? 'ui.station.waiting' : 'ui.station.waiting-done';
}

/** A crate with a sack leaning on it (decoration: a heap, never a row of things to count). */
function CargoHeap() {
  return (
    <svg width="46" height="30" viewBox="0 0 46 30" aria-hidden="true" data-part="cargo-heap">
      <rect
        x="4"
        y="8"
        width="22"
        height="20"
        rx="2"
        fill={FELT.wood}
        stroke={FELT.woodEdge}
        strokeWidth="1.6"
      />
      <path d="M4 18H26" stroke={FELT.woodEdge} strokeWidth="1.2" />
      <path
        d="M24 28C22 20 25 12 33 11C41 12 44 20 42 28Z"
        fill={FELT.sack}
        stroke={FELT.sackEdge}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M30 12.5L33 8.5L36 12.5"
        fill="none"
        stroke={FELT.sackEdge}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** The quay: the cargo heap, and at its end (beside the station) the product moment. */
export function QuayPlace({
  view,
  momentKey,
  retry = true,
}: {
  view: StationView;
  momentKey: string | number;
  /** Whether the child may try this item again (only after an `again` cue). */
  retry?: boolean;
}) {
  const t = useNarrationText();
  const label = t(viewLabel(view, retry));
  return (
    <div className="relative flex min-w-0 flex-1 items-end justify-end" style={{ height: H }}>
      {/* Said without moving focus (06): what the picture shows; never a number. */}
      <span className="sr-only" aria-live="polite" data-testid="station-said">
        {view ? label : ''}
      </span>
      <div
        className="flex min-w-0 flex-1 items-end justify-center self-stretch overflow-hidden pb-[2px]"
        aria-hidden="true"
        data-part="quay"
      >
        <span className="leading-[0] max-[899px]:hidden">
          <CargoHeap />
        </span>
      </div>
      <div
        key={momentKey}
        role="img"
        aria-label={label}
        className={`relative flex flex-none items-end justify-center leading-[0] ${view ? 'ni-station-moment' : ''}`}
        style={{ width: MOMENT_W, height: H }}
        data-testid="station-moment"
        data-view={view ? `${view.product}-${view.made ? 'made' : 'waiting'}` : 'idle'}
      >
        {view?.product === 'rope' ? <RopeBollard coiled={view.made} /> : null}
        {view?.product === 'flag' ? <FlagMast up={view.made} /> : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the station and its lookout

/**
 * The Weigh Station & Lookout as one building: a felt weigh shed (red roof, wide door, a cargo hook
 * under the eave) with the lookout's pole rising beside it to a little railed platform. No scale and
 * no pans. At one place in the band whatever the answer.
 */
export function StationLookout({ size = STATION_W }: { size?: number }) {
  return (
    <svg
      width={size}
      height={(STATION_H * size) / STATION_W}
      viewBox={`0 0 ${STATION_W} ${STATION_H}`}
      aria-hidden="true"
      data-part="station"
      overflow="visible"
    >
      {/* The lookout: a pole to a railed platform. */}
      <rect
        x="35"
        y="10"
        width="4"
        height="38"
        rx="1.5"
        fill={FELT.wood}
        stroke={FELT.woodEdge}
        strokeWidth="1.4"
      />
      <path d="M31 7.5H43" stroke={FELT.woodEdge} strokeWidth="2.6" strokeLinecap="round" />
      <path
        d="M31.5 7.5V2.5M42.5 7.5V2.5M31.5 2.5H42.5"
        stroke={FELT.woodEdge}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M37 7.5V2.5" stroke={FELT.woodEdge} strokeWidth="1.2" />
      {/* The weigh shed. */}
      <rect
        x="2"
        y="22"
        width="30"
        height="26"
        rx="2"
        fill={FELT.wall}
        stroke={FELT.wallEdge}
        strokeWidth="1.6"
      />
      <path
        d="M0 24L17 11L34 24Z"
        fill={FELT.roof}
        stroke={FELT.roofEdge}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* The wide door. */}
      <path d="M7 48V33A3 3 0 0 1 10 30H21A3 3 0 0 1 24 33V48Z" fill={FELT.woodDeep} />
      {/* The cargo hook under the eave. */}
      <path d="M28 24V28" stroke={FELT.stoneEdge} strokeWidth="1.3" />
      <path
        d="M28 28c0 3 -3 3 -3 1"
        fill="none"
        stroke={FELT.stoneEdge}
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path d="M1 49H45" stroke={FELT.woodEdge} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------- the rope and flags (the tray)

/** A tray place is this wide; the piece's art box is larger (each piece is drawn about 30 px). */
export const TRAY_SLOT = 30;
export const TRAY_ART = 38;

/**
 * An empty place, in the outline of the product that goes there: a dashed amber coil for rope, a
 * dashed coral pennant for a flag. Different in shape and in colour.
 */
export function ProductPlace({ product }: { product: StationProduct }) {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 30 30"
      aria-hidden="true"
      data-station-piece="empty"
      data-product={product}
    >
      {product === 'rope' ? (
        <ellipse
          cx="15"
          cy="18"
          rx="11"
          ry="8"
          fill="none"
          stroke={FELT.ropeEdge}
          strokeWidth="1.8"
          strokeDasharray="3 2.4"
        />
      ) : (
        <path
          d="M8 27V4M8 5C14 2 19 8 25 5V16C19 19 14 13 8 16"
          fill="none"
          stroke={FELT.flagEdge}
          strokeWidth="1.8"
          strokeDasharray="3 2.4"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

/** A product's piece as counted (the tray, the flight, the summary): the kit's art. */
export function ProductPiece({ product, size }: { product: StationProduct; size: number }) {
  const Piece = product === 'rope' ? materialArt.rope : materialArt.flag;
  return <Piece size={size} />;
}

/**
 * The request's places, one per unit of its reward in pay order, in a sewn pocket of their own: the
 * set ones are the units earned, in fives. A wrong first try makes the next empty place wobble
 * once; a right answer with every piece already in place makes the row hop.
 */
export function StationTray({
  order,
  made,
  wobble = false,
  wobbleKey,
  hop = false,
}: {
  order: readonly StationProduct[];
  made: number;
  wobble?: boolean;
  wobbleKey?: string | number;
  hop?: boolean;
}) {
  const shown = Math.min(made, order.length);
  const set = order.slice(0, shown);
  const flags = set.filter((p) => p === 'flag').length;
  const label = useNarrationText()(trayLabelKey('ui.station.tray', flags), {
    rope: set.filter((p) => p === 'rope').length,
    flags,
  });
  const count = order.length;
  const groups = Array.from({ length: Math.ceil(count / 5) }, (_, g) =>
    Array.from({ length: Math.min(5, count - g * 5) }, (_, k) => g * 5 + k),
  );
  return (
    <div
      role="img"
      aria-label={label}
      className="ni-station-tray relative flex items-center"
      data-testid="station-tray"
      data-made={shown}
      data-total={count}
      data-hop={hop ? 'true' : undefined}
    >
      {groups.map((group, g) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: groups have no identity beyond their place
        <span key={g} className="flex flex-none items-center gap-1" data-five={g}>
          {group.map((i) => {
            const product = order[i] as StationProduct;
            const wobbles = wobble && i === shown;
            return (
              <span
                key={wobbles ? `w${wobbleKey}` : i}
                className="ni-station-slot relative flex h-[30px] w-[30px] flex-none items-center justify-center leading-[0]"
                style={{ '--i': i } as CSSProperties}
                data-station-slot={i}
                data-product={product}
                data-set={i < shown ? 'true' : undefined}
                data-newest={i === shown - 1 ? 'true' : undefined}
                data-wobble={wobbles ? 'true' : undefined}
              >
                {i < shown ? (
                  <span
                    className="ni-station-piece absolute"
                    style={{ left: (TRAY_SLOT - TRAY_ART) / 2, top: (TRAY_SLOT - TRAY_ART) / 2 }}
                    data-station-piece="set"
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

/** The quay by day: the pier's sky, a sandy quay from the mat's foot. */
export const stationGround: PlayGround = {
  frame: 'ni-station',
  strip: 'ni-station__quay',
};

export const usePaid = (ledger: PaidLedger) => useSyncExternalStore(ledger.subscribe, ledger.get);

/** The footer of a station task: the beads (small), the quay and its moment, the station, the tray. */
export function StationBottom({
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
  order: readonly StationProduct[];
  tally: TrayTally;
  ledger: PaidLedger;
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>;
}) {
  const { lit, glow } = useTrayTally(tally);
  const paid = usePaid(ledger);
  const view = viewFor(moment, order, paid, lit);
  return (
    <div className="flex w-full items-center gap-3">
      <div className="ni-station-beads flex min-w-0 flex-none max-[899px]:-my-2">
        <Beads done={done} total={total} />
      </div>
      <div className="-my-[11px] flex min-w-0 flex-1">
        <QuayPlace view={view} momentKey={moment.key} retry={moment.cue?.kind === 'again'} />
      </div>
      <div className="-my-[11px] flex-none leading-[0]" data-testid="station-building">
        <StationLookout />
      </div>
      {/* One row at every width (station.css): the band keeps the footer's height. */}
      <div className="-my-2.5 flex flex-none items-center max-[899px]:-my-4">
        <StationTray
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
export function StationFlight(props: {
  earned: number;
  order: readonly StationProduct[];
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
  const product = order[Math.max(0, Math.min(earned, order.length) - 1)] ?? 'rope';
  return (
    <TrayFlight
      {...rest}
      earned={earned}
      reward={order.length}
      momentKey={momentKey}
      target={(i) => `[data-station-slot="${i}"]`}
      testId="station-flight"
      size={44}
    >
      <span data-product={product} className="leading-[0]">
        <ProductPiece product={product} size={64} />
      </span>
    </TrayFlight>
  );
}

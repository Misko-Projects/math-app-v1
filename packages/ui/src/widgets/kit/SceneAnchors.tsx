import type { ReactElement } from 'react';

/**
 * Reference objects for the position-words scene ("put the crab above the crate"). Each drawing
 * fills its own viewBox edge to edge, so the box is the object's visible extent and children judge
 * above, below and beside from what they see. Felt & Stitch (05 §11, slice 9): cut felt pieces,
 * each over a same-hue edge of which only the outer half shows (`paint-order: stroke`, the same
 * extent the old centred outline had: nothing draws outside the box), a running stitch set inside
 * the piece, no ink outline, no highlight, no lift and no shadow: the box is the object.
 * Decorative (aria-hidden); the scene names the anchor.
 */

type AnchorId = 'crate' | 'sack' | 'pallet' | 'jug' | 'lantern';

/** Each anchor's viewBox size; the aspect ratio is the object's width : height in the scene. */
export const ANCHOR_VIEWBOX: Readonly<Record<AnchorId, { w: number; h: number }>> = {
  crate: { w: 80, h: 80 },
  sack: { w: 64, h: 80 },
  pallet: { w: 96, h: 32 },
  jug: { w: 48, h: 72 },
  lantern: { w: 40, h: 72 },
};

interface Felt {
  fill: string;
  edge: string;
}

/** The felt pieces (felt palette tokens; the edge is the fill's own deeper shade). */
const WOOD: Felt = { fill: 'var(--color-wood)', edge: 'var(--color-wood-deep)' };
const WOOD_LIGHT: Felt = { fill: '#dcb487', edge: 'var(--color-wood-deep)' };
const WOOD_SHADE: Felt = { fill: '#a97c50', edge: 'var(--color-wood-deep)' };
/**
 * The pallet's own deeper wood: it stands on the scene's sand floor, so it separates from it by
 * lightness (2.45:1 on sand, 2.68:1 on the pale sky) without an outline, and from the crate.
 */
export const PALLET: Felt = { fill: '#b5844f', edge: 'var(--color-wood-deep)' };
const PALLET_TOP: Felt = { fill: '#c89a69', edge: 'var(--color-wood-deep)' };
const PALLET_SHADE: Felt = { fill: '#946839', edge: 'var(--color-wood-deep)' };
const SACKING: Felt = { fill: 'var(--color-sand-deep)', edge: 'var(--color-wood-deep)' };
const PATCH: Felt = { fill: 'var(--color-sand)', edge: 'var(--color-wood-deep)' };
const CORAL: Felt = { fill: 'var(--color-coral)', edge: 'var(--color-coral-deep)' };
const FLAME: Felt = { fill: 'var(--color-sun)', edge: 'var(--color-sun-deep)' };
const GLASS: Felt = { fill: 'var(--color-sunshine-light)', edge: 'var(--color-coral-deep)' };
const THREAD = '#fbf6ea';

/** A felt piece: the fill over a same-hue edge, only the outer half of which shows. */
const piece = (c: Felt, width = 3) =>
  ({
    fill: c.fill,
    stroke: c.edge,
    strokeWidth: width,
    paintOrder: 'stroke',
    strokeLinejoin: 'round',
    strokeLinecap: 'round',
  }) as const;

const line = (color: string, width = 2.5, opacity = 1) =>
  ({
    fill: 'none',
    stroke: color,
    strokeWidth: width,
    strokeLinejoin: 'round',
    strokeLinecap: 'round',
    opacity,
  }) as const;

/** A running stitch, always set inside its piece. */
const stitch = (d: string, color = THREAD, width = 1.4) => (
  <path d={d} {...line(color, width)} strokeDasharray="3 2.6" data-felt="stitch" />
);

/** A thick felt strip: the edge underneath, the fill on top. */
function strip(d: string, c: Felt, width: number) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={c.edge} strokeWidth={width + 3} />
      <path d={d} stroke={c.fill} strokeWidth={width} />
    </g>
  );
}

/** 80 × 80: a square slatted crate with a diagonal brace. */
const crate = () => (
  <>
    <rect x="1.5" y="1.5" width="77" height="77" rx="3" {...piece(WOOD)} />
    <rect x="11" y="11" width="58" height="58" fill={WOOD_SHADE.fill} />
    <rect x="11" y="12" width="58" height="17" {...piece(WOOD, 2)} />
    <rect x="11" y="31.5" width="58" height="17" {...piece(WOOD, 2)} />
    <rect x="11" y="51" width="58" height="17" {...piece(WOOD, 2)} />
    {strip('M15 65L65 15', WOOD_LIGHT, 7)}
    {stitch('M6 6H74V74H6Z')}
    <g fill={WOOD.edge}>
      <circle cx="6" cy="6" r="1.8" />
      <circle cx="74" cy="6" r="1.8" />
      <circle cx="6" cy="74" r="1.8" />
      <circle cx="74" cy="74" r="1.8" />
    </g>
  </>
);

/** 64 × 80: a tied cloth sack, bulging at the bottom, a ruffled top above the tie. */
const sack = () => (
  <>
    <path d="M23 31L17 3c5 2.5 10-1.5 15 0 5-1.5 10 2.5 15 0l-6 28Z" {...piece(SACKING)} />
    <path
      d="M21 30C8 36 1.5 52 1.5 64c0 9 6 14.5 14 14.5h33c8 0 14-5.5 14-14.5 0-12-6.5-28-19.5-34Z"
      {...piece(SACKING)}
    />
    <path d="M24 41c-4 9-5 20-4 32M42 41c4 9 5 20 4 32" {...line(SACKING.edge, 2.5, 0.45)} />
    {stitch('M6.5 64c0 7 4.5 10 9.5 10h32c5 0 9.5-3 9.5-10', THREAD)}
    <g transform="rotate(-8 37.5 56)">
      <rect x="31" y="50" width="13" height="12" rx="1.5" {...piece(PATCH, 2)} />
      {stitch('M33.5 52.5h8v7h-8Z', 'var(--color-wood-deep)', 1.2)}
    </g>
    {strip('M21 30c7 4.5 15 4.5 23 0', WOOD, 4)}
    <path d="M38 34l2 9M40.5 34l6 7" {...line(WOOD.edge, 3)} />
  </>
);

/** 96 × 32: a low flat pallet, slatted deck, three blocks, a bottom board, right end in shade. */
const pallet = () => (
  <>
    <path d="M13 14H37.5V23H13ZM50 14H74.5V23H50Z" fill={WOOD.edge} opacity="0.75" />
    <path d="M1.5 23H86V30.5H1.5Z" {...piece(PALLET)} />
    <path d="M1.5 14H13V23H1.5Z" {...piece(PALLET)} />
    <path d="M37.5 14H50V23H37.5Z" {...piece(PALLET)} />
    <path d="M74.5 14H86V23H74.5Z" {...piece(PALLET)} />
    <path d="M86 23L94.5 15.5V23L86 30.5Z" {...piece(PALLET_SHADE)} />
    <path d="M86 14L94.5 6.5V15.5L86 23Z" {...piece(PALLET_SHADE)} />
    <path d="M1.5 9H86V14H1.5Z" {...piece(PALLET)} />
    <path d="M86 9L94.5 1.5V6.5L86 14Z" {...piece(PALLET_SHADE)} />
    <path d="M10 1.5H94.5L86 9H1.5Z" {...piece(PALLET_TOP)} />
    <path
      d="M18.4 9l8.5-7.5M35.3 9l8.5-7.5M52.2 9l8.5-7.5M69.1 9l8.5-7.5"
      {...line(WOOD.edge, 2, 0.7)}
    />
    {stitch('M5 26.8H82.5')}
  </>
);

/** 48 × 72: a water jug with a spout on the left and a handle on the right. */
const jug = () => (
  <>
    {strip('M27 12C40 10 42 22 42 26S40 36 36 40', CORAL, 5)}
    <path d="M15 4L1.5 2.5C3 7 8 11 15 12Z" {...piece(CORAL)} />
    <path
      d="M14 4.5H28L27.5 17C36 21 38 32 38 44 38 58 34 66 29 70.5H13C8 66 4 58 4 44 4 32 6 21 14.5 17Z"
      {...piece(CORAL)}
    />
    <path
      d="M30 22C36 27 38 35 38 44 38 58 34 66 29 70.5H25C30 64 33 56 33 44 33 35 32 28 30 22Z"
      fill={CORAL.edge}
      opacity="0.3"
    />
    {stitch('M5.5 40c10 4 21 4 31 0', THREAD, 1.6)}
    {stitch('M8.5 48c9 3.4 19 3.4 25 0', THREAD, 1.6)}
    <ellipse cx="21" cy="4.5" rx="7" ry="3" fill={CORAL.edge} stroke={CORAL.edge} strokeWidth="3" />
  </>
);

/** 40 × 72: a standing lantern, ring and cap on top, a glowing glass, a wide base. */
const lantern = () => (
  <>
    <circle cx="20" cy="7" r="4" {...line(CORAL.edge, 3)} />
    <path d="M1.5 21H38.5L29 11H11Z" {...piece(CORAL)} />
    <rect
      x="7"
      y="21"
      width="26"
      height="37"
      fill={GLASS.fill}
      stroke={GLASS.edge}
      strokeWidth="3"
    />
    <path d="M20 30c5 5 6.5 10 6.5 14a6.5 6.5 0 0 1-13 0c0-4 1.5-9 6.5-14Z" {...piece(FLAME, 2)} />
    <path
      d="M20 39c2.5 2.5 3 5 3 6.5a3 3 0 0 1-6 0c0-1.5.5-4 3-6.5Z"
      fill="var(--color-sunshine)"
    />
    <path d="M12.5 21V58M27.5 21V58" {...line(CORAL.edge, 2.5)} />
    <rect x="1.5" y="58" width="37" height="12.5" rx="3" {...piece(CORAL)} />
    {stitch('M5.5 64.3H34.5')}
    {stitch('M9 18.2H31')}
  </>
);

const ANCHOR_ART: Readonly<Record<AnchorId, () => ReactElement>> = {
  crate,
  sack,
  pallet,
  jug,
  lantern,
};

const isAnchor = (sprite: string): sprite is AnchorId => Object.hasOwn(ANCHOR_VIEWBOX, sprite);

export interface AnchorArtProps {
  sprite: string;
  className?: string;
}

/** One scene anchor, drawn to fill its box; unknown ids draw the crate. */
export function AnchorArt({ sprite, className }: AnchorArtProps): ReactElement {
  const id: AnchorId = isAnchor(sprite) ? sprite : 'crate';
  const { w, h } = ANCHOR_VIEWBOX[id];
  return (
    <svg
      className={className ? `ni-felt-art ${className}` : 'ni-felt-art'}
      viewBox={`0 0 ${w} ${h}`}
      width="100%"
      height="100%"
      aria-hidden="true"
      focusable="false"
      data-anchor={sprite}
    >
      {ANCHOR_ART[id]()}
    </svg>
  );
}

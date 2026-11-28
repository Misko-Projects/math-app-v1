// The nine picture-password pictures (06 §2), in Felt & Stitch (05 §11): cut felt pieces with a
// running stitch, no dark outlines, no gloss and no shadow oval. A child's password IS these
// pictures, so each keeps the shape, the dominant colour and the place it had before felt: only
// the material changed. Each has its own silhouette and colour, so none depends on colour alone
// (the palm and the turtle are both green: a tall fan on a trunk against a low wide dome), and a
// narration key that speaks its name.
//
// Every piece is its fill over a same-hue edge (`paint-order: stroke`, so only the outer half of
// the edge shows): a mid-dark shade of the piece's own colour, as dark as 3:1 on the pad's paper
// needs and no darker. Stitches never cross a face. One drawing at every size it is shown (the pad,
// the password row, the parent area): no size tiers.
// viewBox 96×96. `label` is the parent area's name for it (parent copy is inline, 02 §7).

import type { NarrationKey } from '@number-island/shared';
import type { CSSProperties, ReactNode } from 'react';

export const PICTURE_IDS = [
  'shell',
  'fish',
  'boat',
  'sun',
  'tree',
  'crab',
  'flower',
  'kite',
  'turtle',
] as const;

export type PictureId = (typeof PICTURE_IDS)[number];

export const isPictureId = (v: string): v is PictureId =>
  (PICTURE_IDS as readonly string[]).includes(v);

/** The felt colours of the nine pictures: each piece's fill and its same-hue edge. */
export const PICTURE_FELT = {
  shell: { fill: '#f2b9a1', base: '#e99b80', edge: '#b0552f', rib: '#dc8668' },
  fish: { fill: '#7fb3dc', fin: '#477fb4', edge: '#2f6597', thread: '#e8f0f7' },
  boat: {
    hull: '#c89a69',
    hullEdge: '#8e6741',
    mast: '#8e6741',
    sail: '#fffbf2',
    sailEdge: '#8a7a62',
    sail2: '#f0c860',
    sail2Edge: '#a87a12',
    pennant: '#d0603f',
    pennantEdge: '#9d4a2b',
    wave: '#5f97b0',
    waveEdge: '#3e7590',
  },
  sun: { disc: '#f2c443', edge: '#a87a12', ray: '#e8923f', rayEdge: '#b3651f' },
  tree: {
    trunk: '#c89a69',
    trunkEdge: '#8e6741',
    frond: '#6c9b58',
    frondEdge: '#41683a',
    nut: '#8e6741',
    sand: '#e7d3a9',
    sandEdge: '#bfa27a',
  },
  crab: { claw: '#d0603f', body: '#e27c5c', edge: '#9d4a2b', leg: '#b8532f' },
  flower: {
    petal: '#c3a0e3',
    petalEdge: '#7a5aa6',
    centre: '#f2c443',
    centreEdge: '#a87a12',
    stem: '#4a7a3f',
    leaf: '#8db979',
    leafEdge: '#4a7a3f',
  },
  kite: {
    red: '#d0603f',
    redEdge: '#9d4a2b',
    yellow: '#f0c860',
    yellowEdge: '#a87a12',
    teal: '#2f8f86',
    tealEdge: '#1f6b63',
    pale: '#9fd0c7',
    paleEdge: '#3f8a7f',
    string: '#8e6741',
  },
  turtle: {
    skin: '#a8cf8c',
    skinEdge: '#4a7a3f',
    shell: '#5f9450',
    shellEdge: '#355f2c',
    plate: '#86b46c',
    belly: '#dbe8c2',
  },
} as const;

/** Cream thread, the bead of an eye, a sewn mouth, felt cheeks. */
const THREAD = '#fbf6ea';
const BEAD = '#2b2220';
const MOUTH = '#5a3a2a';
const CHEEK = '#f0ac98';

/** The felt lift: a soft drop under the whole picture, in its own 96 units (no oval). */
const LIFT: CSSProperties = { filter: 'drop-shadow(0 1.6px 1.2px rgb(74 42 18 / 0.28))' };

const ROUND = { strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/**
 * A felt piece: its fill over a same-hue edge, of which only the outer half shows. A piece that
 * defines the picture holds 3:1 on the key by its felt or its edge (pictures.test); `scenery` (the
 * palm's sand) is ground under the picture and keeps the soft scenery edge (about 2:1).
 */
function Piece({
  d,
  fill,
  edge,
  w = 4,
  scenery = false,
}: {
  d: string;
  fill: string;
  edge: string;
  w?: number;
  scenery?: boolean;
}) {
  return (
    <path
      d={d}
      fill={fill}
      stroke={edge}
      strokeWidth={w}
      paintOrder="stroke"
      data-felt={scenery ? 'scenery' : undefined}
      {...ROUND}
    />
  );
}

/** A running stitch: a dashed thread with round ends. */
function Stitch({ d, color = THREAD, w = 1.6 }: { d: string; color?: string; w?: number }) {
  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={w}
      strokeDasharray="3.2 2.8"
      data-part="stitch"
      {...ROUND}
    />
  );
}

/** A bead eye on a small cream felt patch (the patch keeps the eye readable on any body). */
function Eye({
  x,
  y,
  r = 5.5,
  look = 0,
  edge,
}: {
  x: number;
  y: number;
  r?: number;
  look?: number;
  edge?: string;
}) {
  return (
    <g data-part="eye">
      <circle
        cx={x}
        cy={y}
        r={r}
        fill={THREAD}
        stroke={edge}
        strokeWidth={edge ? 3 : undefined}
        paintOrder="stroke"
      />
      <circle cx={x + look} cy={y + 0.3} r={r * 0.52} fill={BEAD} />
      <circle cx={x + look - r * 0.2} cy={y - r * 0.2} r={r * 0.16} fill={THREAD} />
    </g>
  );
}

/** A sewn smile: one soft thread line, never a stitch across the face. */
function Smile({ d, w = 2.6 }: { d: string; w?: number }) {
  return <path d={d} fill="none" stroke={MOUTH} strokeWidth={w} data-part="mouth" {...ROUND} />;
}

function Shell() {
  const c = PICTURE_FELT.shell;
  return (
    <>
      <Piece
        d="M48 80 21 58C13 46 15 30 28 21c12-9 28-9 40 0 13 9 15 25 7 37Z"
        fill={c.fill}
        edge={c.edge}
      />
      {/* The five ribs: soft felt strips in the shell's own deeper peach, then one rim stitch. */}
      <path
        d="M45 70 27 39M46.5 70 37 25M48 70V21M49.5 70 59 25M51 70 69 39"
        fill="none"
        stroke={c.rib}
        strokeWidth={3}
        {...ROUND}
      />
      <Stitch
        d="M24.5 54.5C18 45 19 33 29.5 25.5c10.5-7.5 26.5-7.5 37 0C77 33 78 45 71.5 54.5"
        color={THREAD}
      />
      <Piece d="M37 76h22l-3 9H40Z" fill={c.base} edge={c.edge} />
    </>
  );
}

function Fish() {
  const c = PICTURE_FELT.fish;
  return (
    <>
      <Piece d="M64 48 84 31c-3 11-3 23 0 34Z" fill={c.fin} edge={c.edge} />
      <Piece d="M38 32c3-9 14-11 20-3" fill={c.fin} edge={c.edge} />
      <Piece
        d="M12 48c8-16 26-23 42-17 7 3 12 9 14 17-2 8-7 14-14 17-16 6-34-1-42-17Z"
        fill={c.fill}
        edge={c.edge}
      />
      {/* The gill: a sewn seam behind the face. */}
      <path d="M48 35c4 8 4 18 0 26" fill="none" stroke={c.fin} strokeWidth={3.5} {...ROUND} />
      <Eye x={28} y={45} r={6} look={-1} />
      <Smile d="M19 54c3 2 6 2 9 0" />
    </>
  );
}

function Boat() {
  const c = PICTURE_FELT.boat;
  return (
    <>
      <path d="M48 16v46" stroke={c.mast} strokeWidth={4.5} {...ROUND} />
      <Piece d="M48 12l13 5-13 5Z" fill={c.pennant} edge={c.pennantEdge} w={3} />
      <Piece d="M53 22v35h25Z" fill={c.sail} edge={c.sailEdge} />
      <Stitch d="M56.5 31v22.5h14" color={c.sailEdge} w={1.4} />
      <Piece d="M43 28v29H22Z" fill={c.sail2} edge={c.sail2Edge} />
      <Piece d="M12 62h72l-10 17H24Z" fill={c.hull} edge={c.hullEdge} />
      <Stitch d="M18.5 67.5h59" />
      {/* The sea: a scalloped felt strip in the old wave's place. */}
      <Piece
        d="M8 87q6-5 12 0t12 0 12 0 12 0 12 0 12 0 12 0v4H8Z"
        fill={c.wave}
        edge={c.waveEdge}
        w={3}
      />
    </>
  );
}

function Sun() {
  const c = PICTURE_FELT.sun;
  // Eight felt rays where the stroked rays were: a rounded wedge from r 29 to r 42.
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    const p = (r: number, da: number) =>
      `${(48 + Math.cos(a + da) * r).toFixed(1)} ${(48 + Math.sin(a + da) * r).toFixed(1)}`;
    return `M${p(28, -0.13)}L${p(42, -0.05)}L${p(42, 0.05)}L${p(28, 0.13)}Z`;
  });
  return (
    <>
      {rays.map((d) => (
        <Piece key={d} d={d} fill={c.ray} edge={c.rayEdge} w={3} />
      ))}
      <Piece d="M48 25a23 23 0 1 1 0 46a23 23 0 1 1 0-46Z" fill={c.disc} edge={c.edge} />
      {/* The rim stitch runs round the face, never across it. */}
      <Stitch d="M48 28.5a19.5 19.5 0 1 1 0 39a19.5 19.5 0 1 1 0-39Z" color="#fff4d2" />
      <circle cx={40} cy={45} r={3.2} fill={BEAD} />
      <circle cx={56} cy={45} r={3.2} fill={BEAD} />
      <Smile d="M40 54c5 5 11 5 16 0" w={3.2} />
      <circle cx={35} cy={53} r={3.5} fill={CHEEK} />
      <circle cx={61} cy={53} r={3.5} fill={CHEEK} />
    </>
  );
}

function Tree() {
  const c = PICTURE_FELT.tree;
  return (
    <>
      {/* The sand: a flat felt mound the palm stands in (no oval). */}
      <Piece d="M22 89c3-6 14-9 28-9s25 3 28 9Z" fill={c.sand} edge={c.sandEdge} w={3} scenery />
      <Piece d="M44 84c0-18-3-34 1-50h9c-3 16 0 32 2 50Z" fill={c.trunk} edge={c.trunkEdge} />
      <Stitch d="M46.5 70h8M46.5 56h7M46.5 44h7" color={c.trunkEdge} w={2} />
      <g>
        <Piece d="M50 32C38 17 19 18 10 31c14-4 27-2 40 1Z" fill={c.frond} edge={c.frondEdge} />
        <Piece d="M50 32c12-15 31-14 40-1-14-4-27-2-40 1Z" fill={c.frond} edge={c.frondEdge} />
        <Piece d="M50 32c-14-1-26 9-30 23 10-9 19-16 30-23Z" fill={c.frond} edge={c.frondEdge} />
        <Piece d="M50 32c14-1 26 9 30 23-10-9-19-16-30-23Z" fill={c.frond} edge={c.frondEdge} />
        <Piece d="M50 32c-4-12 0-22 10-27-3 9-6 18-10 27Z" fill={c.frond} edge={c.frondEdge} />
      </g>
      <Stitch d="M47 29C38 22 27 21 18 26M53 29c9-7 20-8 29-3" />
      <circle cx={45} cy={36} r={4.5} fill={c.nut} />
      <circle cx={54} cy={37} r={4.5} fill={c.nut} />
    </>
  );
}

function Crab() {
  const c = PICTURE_FELT.crab;
  return (
    <>
      <g stroke={c.leg} strokeWidth={4.5} fill="none" {...ROUND}>
        <path d="M26 64 14 72M28 70l-9 12M70 64l12 8M68 70l9 12" />
        <path d="M40 46 37 30M56 46l3-16" />
      </g>
      <Piece d="M27 52C15 51 8 41 12 30l9 6-1-11c9 0 14 11 11 22Z" fill={c.claw} edge={c.edge} />
      <Piece d="M69 52c12-1 19-11 15-22l-9 6 1-11c-9 0-14 11-11 22Z" fill={c.claw} edge={c.edge} />
      <Piece d="M23 60a25 17 0 1 0 50 0a25 17 0 1 0-50 0Z" fill={c.body} edge={c.edge} />
      {/* The stitch follows the shell's lower rim, below the mouth. */}
      <Stitch d="M28 64.5c5 6.5 12.5 9.5 20 9.5s15-3 20-9.5" />
      <Eye x={37} y={28} r={6} edge={c.edge} />
      <Eye x={59} y={28} r={6} edge={c.edge} />
      <Smile d="M41 62c4 4 10 4 14 0" w={3} />
    </>
  );
}

function Flower() {
  const c = PICTURE_FELT.flower;
  const petals = [0, 1, 2, 3, 4].map((i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return { x: 48 + Math.cos(a) * 15, y: 36 + Math.sin(a) * 15 };
  });
  const circle = (x: number, y: number, r: number) =>
    `M${(x - r).toFixed(2)} ${y.toFixed(2)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  return (
    <>
      <path d="M48 48v38" stroke={c.stem} strokeWidth={5} {...ROUND} />
      <Piece
        d="M48 74c-3-10-12-14-21-12 3 9 11 14 21 12Z"
        fill={c.leaf}
        edge={c.leafEdge}
        w={3.5}
      />
      <Piece d="M48 66c3-10 12-14 21-12-3 9-11 14-21 12Z" fill={c.leaf} edge={c.leafEdge} w={3.5} />
      {petals.map((p) => (
        <Piece
          key={`${p.x.toFixed(1)}-${p.y.toFixed(1)}`}
          d={circle(p.x, p.y, 11)}
          fill={c.petal}
          edge={c.petalEdge}
        />
      ))}
      <Piece d={circle(48, 36, 9)} fill={c.centre} edge={c.centreEdge} w={3.5} />
      <Stitch d={circle(48, 36, 5.2)} color={c.centreEdge} w={1.5} />
    </>
  );
}

function Kite() {
  const c = PICTURE_FELT.kite;
  return (
    <>
      <path
        d="M48 70c-2 8 8 8 6 15s-8 6-5 10"
        fill="none"
        stroke={c.string}
        strokeWidth={2.6}
        {...ROUND}
      />
      <Piece d="M50 80l-8-4 1 8ZM53 80l8-4-1 8Z" fill={c.red} edge={c.redEdge} w={2.5} />
      <Piece d="M48 8 20 38h28Z" fill={c.red} edge={c.redEdge} />
      <Piece d="M48 8l28 30H48Z" fill={c.yellow} edge={c.yellowEdge} />
      <Piece d="M20 38l28 32V38Z" fill={c.teal} edge={c.tealEdge} />
      <Piece d="M76 38 48 70V38Z" fill={c.pale} edge={c.paleEdge} />
      {/* The spars, sewn in cream where the ink cross was. */}
      <Stitch d="M48 13v52M25 38h46" w={2} />
    </>
  );
}

function Turtle() {
  const c = PICTURE_FELT.turtle;
  return (
    <>
      <g>
        <Piece d="M18 66a8 6 0 1 0 16 0a8 6 0 1 0-16 0Z" fill={c.skin} edge={c.skinEdge} w={3.5} />
        <Piece d="M56 66a8 6 0 1 0 16 0a8 6 0 1 0-16 0Z" fill={c.skin} edge={c.skinEdge} w={3.5} />
        <Piece d="M14 58 6 62l9 3Z" fill={c.skin} edge={c.skinEdge} w={3.5} />
        <Piece
          d="M69 50a10 10 0 1 0 20 0a10 10 0 1 0-20 0Z"
          fill={c.skin}
          edge={c.skinEdge}
          w={3.5}
        />
      </g>
      <circle cx={82} cy={47} r={2.8} fill={BEAD} />
      <Smile d="M78 55c2 1 5 1 7-1" w={2.4} />
      <Piece d="M14 60c0-20 14-32 31-32s30 12 30 32Z" fill={c.shell} edge={c.shellEdge} />
      <Piece d="M37 38h16l6 10-6 10H37l-6-10Z" fill={c.plate} edge={c.shellEdge} w={3} />
      <path
        d="M37 38 29 32M53 38l7-6M59 48h14M31 48H16M37 58l-5 2M53 58l5 2"
        stroke={c.shellEdge}
        strokeWidth={2.8}
        {...ROUND}
      />
      <Stitch d="M19.5 55c1.5-14 12-23 25.5-23s24 9 25.5 23" />
      <Piece
        d="M13.5 58h63a3.5 3.5 0 0 1 0 7h-63a3.5 3.5 0 0 1 0-7Z"
        fill={c.belly}
        edge={c.shellEdge}
        w={3}
      />
    </>
  );
}

const ART: Record<PictureId, () => ReactNode> = {
  shell: Shell,
  fish: Fish,
  boat: Boat,
  sun: Sun,
  tree: Tree,
  crab: Crab,
  flower: Flower,
  kite: Kite,
  turtle: Turtle,
};

export const PICTURES: Record<PictureId, { key: NarrationKey; label: string }> = {
  shell: { key: 'ui.picture.shell', label: 'Shell' },
  fish: { key: 'ui.picture.fish', label: 'Fish' },
  boat: { key: 'ui.picture.boat', label: 'Boat' },
  sun: { key: 'ui.picture.sun', label: 'Sun' },
  tree: { key: 'ui.picture.tree', label: 'Palm tree' },
  crab: { key: 'ui.picture.crab', label: 'Crab' },
  flower: { key: 'ui.picture.flower', label: 'Flower' },
  kite: { key: 'ui.picture.kite', label: 'Kite' },
  turtle: { key: 'ui.picture.turtle', label: 'Turtle' },
};

/** A picture, decorative (the button around it carries the name). */
export function PictureArt({ id, className }: { id: PictureId; className?: string }) {
  const Art = ART[id];
  return (
    <svg
      viewBox="0 0 96 96"
      className={className}
      aria-hidden="true"
      focusable="false"
      data-picture={id}
      data-felt=""
    >
      <g style={LIFT}>
        <Art />
      </g>
    </svg>
  );
}

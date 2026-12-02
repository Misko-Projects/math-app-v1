import { contrastRatio } from '../../tokens/tokens';
import { circle, ellipse, Fill, P, roundRect, Thread, useDoll } from './kit';
import { BEAD, CREAM, edgeOn, HAIR, IRIS, MOUTH, mix, type SkinFelt } from './palette';

/*
 * The head and face (05 §9). One drawing for every child, the proportions of a young child's felt
 * doll: a big round head, bead eyes set in a narrow cream rim (so they read on the deepest skin as on
 * the lightest), felt brows, felt cheeks, a felt mouth. No stitch ever runs on skin. Each face part
 * keeps 2:1 on the skin it sits on, by its own felt or by a thin same-hue edge (palette.edgeOn).
 */

/** The doll's head anchors, in doll units (the doll is 200 wide). */
export const HEAD = { cx: 100, cy: 84 } as const;
export const EYE_Y = 90;
export const EYE_DX = 20;
export const BROW_Y = 71;
export const MOUTH_Y = 114;
/** Hats sit on this line; a worn hat hides every hair part above it. */
export const BRIM_Y = 50;
/** Where the head turns for an expression's tilt (the neck). */
export const NECK = { x: 100, y: 132 } as const;

export type Expression = 'happy' | 'proud' | 'curious' | 'oops';

const FACE: Readonly<Record<string, string>> = {
  round: ellipse(100, 84, 52, 50),
  oval: ellipse(100, 86, 47, 53),
  heart: 'M48,76C48,46 72,33 100,33C128,33 152,46 152,76C152,106 128,130 100,137C72,130 48,106 48,76Z',
  square: roundRect(49, 34, 102, 100, 32),
};

export function faceOutline(shape: string): string {
  return FACE[shape] ?? (FACE.round as string);
}

export function Ears({ skin }: { skin: SkinFelt }) {
  return (
    <g data-layer="ears">
      {[49, 151].map((x) => (
        <g key={x}>
          <P d={ellipse(x, 91, 8.5, 11)} fill={skin.fill} />
          <Fill min="md">
            <P inner d={ellipse(x + (x < 100 ? 1.5 : -1.5), 92, 4.2, 6.5)} fill={skin.shade} />
          </Fill>
        </g>
      ))}
    </g>
  );
}

export function Head({ skin, shape }: { skin: SkinFelt; shape: string }) {
  return (
    <g data-layer="head">
      <P d={faceOutline(shape)} fill={skin.fill} part="skin" grain />
    </g>
  );
}

/** The colour a fine face part is sewn in on this skin: its own, or its same-hue edge. */
function onSkin(color: string, skin: SkinFelt, ratio = 2): string {
  return edgeOn(color, skin.fill, ratio) ?? color;
}

/** Freckles and the beauty mark: a deeper skin felt on light skin, a lighter one on deep skin. */
function speckOn(skin: SkinFelt, depth: number): string {
  const deeper = mix(skin.fill, '#5a2a14', depth);
  if (contrastRatio(deeper, skin.fill) >= 1.5) return deeper;
  return mix(skin.fill, '#f2b48a', depth + 0.1);
}

// ---------------------------------------------------------------- eyes

interface EyeGeom {
  /** The cream rim the bead is set in. */
  rim: (s: 1 | -1) => string;
  bead: number;
  /** A skin lid over the top of the eye (hooded), drawn over the rim. */
  lid?: (s: 1 | -1) => string;
  tilt?: number;
}

const almond = (w: number, up: number, down: number) => (s: 1 | -1) =>
  `M${-w * s},0C${-w * 0.5 * s},${-up} ${w * 0.5 * s},${-up} ${w * s},0C${w * 0.5 * s},${down} ${-w * 0.5 * s},${down} ${-w * s},0Z`;

const EYES: Readonly<Record<string, EyeGeom>> = {
  round: { rim: () => circle(0, 0, 10), bead: 7.6 },
  wide: { rim: () => circle(0, 0, 11.6), bead: 8.8 },
  almond: { rim: almond(12, 10.4, 9.4), bead: 7 },
  monolid: { rim: almond(12, 7.4, 8.4), bead: 6.3 },
  hooded: {
    rim: () => circle(0, 0, 9.8),
    bead: 7.2,
    lid: () => 'M-11.5,-2.6C-7,-12.5 7,-12.5 11.5,-2.6C7,-5.8 -7,-5.8 -11.5,-2.6Z',
  },
  upturned: { rim: almond(12, 10, 8.6), bead: 7, tilt: 9 },
};

function Eye({
  x,
  side,
  geom,
  iris,
  skin,
  look,
}: {
  x: number;
  side: 1 | -1;
  geom: EyeGeom;
  iris: string;
  skin: SkinFelt;
  look: [number, number];
}) {
  const { tier } = useDoll();
  // `side` is -1 for the child's right eye (on the left of the picture); tilts lift the outer corner.
  const tilt = geom.tilt ? -geom.tilt * side : 0;
  const r = tier === 'sm' ? geom.bead + 0.8 : geom.bead;
  const [lx, ly] = look;
  return (
    <g transform={`translate(${x} ${EYE_Y}) rotate(${tilt})`} data-part="eye">
      <path d={geom.rim(side)} fill={CREAM} />
      <circle cx={lx} cy={ly} r={r} fill={tier === 'sm' ? BEAD : iris} data-part="bead" />
      {tier !== 'sm' ? <circle cx={lx} cy={ly} r={r * 0.56} fill={BEAD} /> : null}
      <circle cx={lx - r * 0.34} cy={ly - r * 0.38} r={r * 0.3} fill="#fff" />
      {geom.lid ? <path d={geom.lid(side)} fill={skin.fill} /> : null}
      {geom.lid ? (
        <path
          d="M-11,-6C-6,-13.5 6,-13.5 11,-6"
          fill="none"
          stroke={onSkin(skin.shade, skin, 1.4)}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
      ) : null}
    </g>
  );
}

/** A closed eye (a blink's lid, a proud smile): a sewn arc in a colour that reads on the skin. */
function ClosedEye({ x, skin, happy }: { x: number; skin: SkinFelt; happy: boolean }) {
  const c = onSkin(BEAD, skin, 2.4);
  const d = happy
    ? `M${x - 9},${EYE_Y + 2}Q${x},${EYE_Y - 9} ${x + 9},${EYE_Y + 2}`
    : `M${x - 9},${EYE_Y}Q${x},${EYE_Y + 6} ${x + 9},${EYE_Y}`;
  return <Thread d={d} color={c} width={3.2} />;
}

// ---------------------------------------------------------------- brows

const BROWS: Readonly<Record<string, string>> = {
  soft: 'M-10.5,2.6C-6,-4.2 6,-4.4 10.5,0.8C6,-0.8 -6,-0.6 -10.5,2.6Z',
  straight: 'M-10.5,0.6L10.5,-0.8C11.6,-0.8 11.6,2.4 10.5,2.4L-10.5,3.6C-11.6,3.6 -11.6,0.6 -10.5,0.6Z',
  arched: 'M-10.5,3.4C-6,-6.2 4,-6.4 10.5,-0.4C4,-2.6 -5,-2.4 -10.5,3.4Z',
  thick: 'M-11.5,3.2C-7,-5.6 7,-5.8 11.5,0.6C7,2.4 -7,2.6 -11.5,3.2Z',
  fine: 'M-10,2.2C-6,-3 6,-3.2 10,0.6C6,-1.2 -6,-1 -10,2.2Z',
};

function Brow({
  x,
  side,
  shape,
  color,
  skin,
  lift,
  turn,
}: {
  x: number;
  side: 1 | -1;
  shape: string;
  color: string;
  skin: SkinFelt;
  lift: number;
  turn: number;
}) {
  const d = BROWS[shape] ?? (BROWS.soft as string);
  // Drawn for the left of the picture with its outer end on the left; mirrored for the other side.
  return (
    <g
      transform={`translate(${x} ${BROW_Y - lift}) rotate(${turn * side}) scale(${-side} 1)`}
      data-part="brow"
    >
      <path
        d={d}
        fill={color}
        stroke={edgeOn(color, skin.fill) ?? 'none'}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
    </g>
  );
}

// ---------------------------------------------------------------- mouth

function Mouth({ expression, skin }: { expression: Expression; skin: SkinFelt }) {
  const edge = edgeOn(MOUTH.fill, skin.fill);
  const stroke = edge ? { stroke: edge, strokeWidth: 1.4, strokeLinejoin: 'round' as const } : {};
  const y = MOUTH_Y;
  if (expression === 'proud') {
    return (
      <path
        d={`M83,${y - 3}C91,${y + 9} 109,${y + 9} 117,${y - 3}C109,${y + 3} 91,${y + 3} 83,${y - 3}Z`}
        fill={MOUTH.fill}
        {...stroke}
        data-part="mouth"
      />
    );
  }
  if (expression === 'curious') {
    return <path d={ellipse(103, y + 2, 4.6, 5.6)} fill={MOUTH.fill} {...stroke} data-part="mouth" />;
  }
  if (expression === 'oops') {
    return (
      <path
        d={`M88,${y + 4}C92,${y} 96,${y + 6} 100,${y + 2}C104,${y - 2} 108,${y + 4} 112,${y}L112.6,${y + 3.4}C108,${y + 7.4} 104,${y + 1.6} 100,${y + 5.6}C96,${y + 9.6} 92,${y + 3.6} 88.6,${y + 7.4}Z`}
        fill={MOUTH.fill}
        {...stroke}
        data-part="mouth"
      />
    );
  }
  return (
    <g data-part="mouth">
      <path
        d={`M85,${y - 4}C93,${y + 6} 107,${y + 6} 115,${y - 4}C114,${y + 9} 108,${y + 15} 100,${y + 15}C92,${y + 15} 86,${y + 9} 85,${y - 4}Z`}
        fill={MOUTH.fill}
        {...stroke}
      />
      <path
        d={`M92,${y + 9}C96,${y + 6} 104,${y + 6} 108,${y + 9}C105,${y + 13} 102,${y + 14} 100,${y + 14}C98,${y + 14} 95,${y + 13} 92,${y + 9}Z`}
        fill={MOUTH.tongue}
      />
    </g>
  );
}

// ---------------------------------------------------------------- the face

export interface FaceProps {
  skin: SkinFelt;
  eyeShape: string;
  eyeColor: string;
  eyebrows: string;
  hairColor: string;
  freckles: boolean;
  beautyMark: boolean;
  expression: Expression;
  /** Blink: the open eyes and the closed lids swap for a moment (art.css). */
  blink: boolean;
}

const LOOK: Readonly<Record<Expression, [number, number]>> = {
  happy: [0, 0],
  proud: [0, 0],
  curious: [1.6, -1.8],
  oops: [-0.6, 1.6],
};

export function Face(p: FaceProps) {
  const { tier, edge } = useDoll();
  if (edge) return null;
  const geom = EYES[p.eyeShape] ?? (EYES.round as EyeGeom);
  const iris = IRIS[p.eyeColor] ?? (IRIS.brown as string);
  const brow = HAIR[p.hairColor] ?? (HAIR.brown as string);
  const look = LOOK[p.expression];
  const browLift = p.expression === 'proud' ? 2 : p.expression === 'oops' ? 2.5 : 0;
  // A worried brow lifts its inner end; a curious one lifts on one side only.
  const browTurn = p.expression === 'oops' ? 9 : 0;
  const speck = speckOn(p.skin, 0.42);
  const open = (
    <g>
      <Eye x={100 - EYE_DX} side={-1} geom={geom} iris={iris} skin={p.skin} look={look} />
      <Eye x={100 + EYE_DX} side={1} geom={geom} iris={iris} skin={p.skin} look={look} />
    </g>
  );
  return (
    <g data-layer="face">
      {[68, 132].map((x) => (
        <path key={x} d={circle(x, 109, tier === 'sm' ? 9 : 8)} fill={p.skin.cheek} data-part="cheek" />
      ))}
      {tier !== 'sm' && p.freckles
        ? [-1, 1].flatMap((s) =>
            [
              [31, 104],
              [26, 109],
              [36, 110],
              [30, 115],
            ].map(([dx = 0, y = 0]) => (
              <circle
                key={`${s}${dx}${y}`}
                cx={100 + s * dx}
                cy={y - 6}
                r={1.7}
                fill={speck}
                data-part="freckle"
              />
            )),
          )
        : null}
      {tier !== 'sm' && p.beautyMark ? (
        <circle cx={123} cy={122} r={2.1} fill={speckOn(p.skin, 0.55)} data-part="beauty-mark" />
      ) : null}
      {tier !== 'sm' ? (
        <path d={ellipse(100, 102, 4.6, 3.4)} fill={p.skin.shade} data-part="nose" />
      ) : null}
      {p.expression === 'proud' ? (
        <g>
          <ClosedEye x={100 - EYE_DX} skin={p.skin} happy />
          <ClosedEye x={100 + EYE_DX} skin={p.skin} happy />
        </g>
      ) : p.blink ? (
        <g data-part="blink">
          <g className="motion-loop art-blink-open">{open}</g>
          <g className="motion-loop art-blink-lid" data-part="lids">
            <ClosedEye x={100 - EYE_DX} skin={p.skin} happy={false} />
            <ClosedEye x={100 + EYE_DX} skin={p.skin} happy={false} />
          </g>
        </g>
      ) : (
        open
      )}
      <Brow
        x={100 - EYE_DX}
        side={-1}
        shape={p.eyebrows}
        color={brow}
        skin={p.skin}
        lift={browLift}
        turn={browTurn}
      />
      <Brow
        x={100 + EYE_DX}
        side={1}
        shape={p.eyebrows}
        color={brow}
        skin={p.skin}
        lift={browLift + (p.expression === 'curious' ? 4 : 0)}
        turn={browTurn}
      />
      <Mouth expression={p.expression} skin={p.skin} />
    </g>
  );
}

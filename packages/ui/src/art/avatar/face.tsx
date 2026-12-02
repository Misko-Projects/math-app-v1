import { contrastRatio } from '../../tokens/tokens';
import { circle, ellipse, Fill, P, roundRect, Thread, useDoll } from './kit';
import { BEAD, edgeOn, HAIR, IRIS, MOUTH, mix, type SkinFelt, warmEdgeOn } from './palette';

/*
 * The head and face (05 §9), sewn like the guides: a big stuffed head, glossy button-bead eyes in a
 * thin felt ring of the eye colour, short stitched brows, felt cheeks and a small embroidered smile.
 * An open mouth appears only for "oops" (small, no tongue). No stitch ever runs on skin. Every face
 * part keeps 2:1 on the skin it sits on, by its own felt or by a thin same-hue edge (palette.edgeOn),
 * so a face reads the same on s01 and s12.
 */

/** The doll's head anchors, in head units (the head group is drawn larger, AvatarDoll HEAD_SCALE). */
export const HEAD = { cx: 100, cy: 84 } as const;
export const EYE_Y = 91;
export const EYE_DX = 20;
export const BROW_Y = 74;
export const MOUTH_Y = 114;
/** Hats sit on this line; a worn hat hides every hair part above it. */
export const BRIM_Y = 50;
/** Where the head turns for an expression's tilt (the neck). */
export const NECK = { x: 100, y: 132 } as const;

export type Expression = 'happy' | 'proud' | 'curious' | 'oops';

const FACE: Readonly<Record<string, string>> = {
  round: ellipse(100, 84, 52, 50),
  oval: ellipse(100, 86, 47, 53),
  heart:
    'M48,76C48,46 72,33 100,33C128,33 152,46 152,76C152,106 128,130 100,137C72,130 48,106 48,76Z',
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
          <P d={ellipse(x, 91, 8.5, 11)} fill={skin.fill} puff />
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
      <P d={faceOutline(shape)} fill={skin.fill} part="skin" grain puff lift />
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

/**
 * What a doll-maker varies for an eye "shape": the bead's size, the eyes' spacing, and a stitch at
 * the lid (a crease, a straight lid, lashes).
 */
interface EyeSet {
  r: number;
  dx: number;
  /** A thread at the lid, drawn for the eye on the right of the picture (mirrored for the other). */
  lid?: string;
}

const EYES: Readonly<Record<string, EyeSet>> = {
  round: { r: 8, dx: EYE_DX },
  wide: { r: 9.4, dx: EYE_DX + 2 },
  almond: { r: 7.4, dx: EYE_DX, lid: 'M-9,-6.5Q0,-12.5 10,-5' },
  monolid: { r: 7, dx: EYE_DX + 1, lid: 'M-9.5,-5.5Q0,-8.5 9.5,-5.5' },
  hooded: { r: 7.4, dx: EYE_DX, lid: 'M-10,-8Q0,-15 10,-8' },
  upturned: { r: 7.6, dx: EYE_DX, lid: 'M7,-5.5L11.5,-9.5M4,-7.5L7,-12' },
};

function Eye({
  x,
  side,
  set,
  iris,
  skin,
  look,
}: {
  x: number;
  side: 1 | -1;
  set: EyeSet;
  iris: string;
  skin: SkinFelt;
  look: [number, number];
}) {
  const { tier } = useDoll();
  const r = tier === 'sm' ? set.r + 1 : set.r;
  const [lx, ly] = look;
  const ring = edgeOn(iris, skin.fill);
  return (
    <g transform={`translate(${x} ${EYE_Y})`} data-part="eye">
      {/* The eye colour: a thin felt ring round the bead (with a same-hue edge where the ring would
          not hold 2:1 on the skin). At the small tier the bead alone. */}
      {tier !== 'sm' ? (
        <circle
          cx={lx}
          cy={ly}
          r={r}
          fill={iris}
          stroke={ring ?? 'none'}
          strokeWidth={1.3}
          data-part="iris"
        />
      ) : null}
      <circle cx={lx} cy={ly} r={tier === 'sm' ? r : r * 0.74} fill={BEAD} data-part="bead" />
      <circle cx={lx - r * 0.3} cy={ly - r * 0.32} r={r * 0.24} fill="#fff" />
      {set.lid && tier !== 'sm' ? (
        <path
          d={set.lid}
          transform={`scale(${side} 1)`}
          fill="none"
          stroke={onSkin(BEAD, skin, 2.4)}
          strokeWidth={1.8}
          strokeLinecap="round"
          data-part="lid"
        />
      ) : null}
    </g>
  );
}

/** A closed eye (a blink's lid, a proud smile): a sewn arc in a colour that reads on the skin. */
function ClosedEye({ x, skin, happy }: { x: number; skin: SkinFelt; happy: boolean }) {
  const c = onSkin(BEAD, skin, 2.4);
  const d = happy
    ? `M${x - 8},${EYE_Y + 2}Q${x},${EYE_Y - 7} ${x + 8},${EYE_Y + 2}`
    : `M${x - 8},${EYE_Y}Q${x},${EYE_Y + 5} ${x + 8},${EYE_Y}`;
  return <Thread d={d} color={c} width={2.8} />;
}

// ---------------------------------------------------------------- brows

/** Short stitched arcs: the line and the thread's weight. */
const BROWS: Readonly<Record<string, { d: string; w: number }>> = {
  soft: { d: 'M-7,2Q0,-3 7,0.5', w: 2.8 },
  straight: { d: 'M-7,0.8Q0,-1 7,0', w: 2.8 },
  arched: { d: 'M-7,2.6Q-1,-5 7,0', w: 2.6 },
  thick: { d: 'M-7.5,2Q0,-3.4 7.5,0.6', w: 4 },
  fine: { d: 'M-7,1.8Q0,-2.6 7,0.4', w: 1.8 },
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
  const b = BROWS[shape] ?? (BROWS.soft as { d: string; w: number });
  const { tier } = useDoll();
  return (
    <g
      transform={`translate(${x} ${BROW_Y - lift}) rotate(${turn * side}) scale(${-side} 1)`}
      data-part="brow"
    >
      <path
        d={b.d}
        fill="none"
        stroke={warmEdgeOn(color, skin.fill) ?? color}
        strokeWidth={tier === 'sm' ? b.w + 1 : b.w}
        strokeLinecap="round"
      />
    </g>
  );
}

// ---------------------------------------------------------------- mouth

function Mouth({ expression, skin }: { expression: Expression; skin: SkinFelt }) {
  const thread = onSkin(MOUTH.fill, skin);
  const y = MOUTH_Y;
  if (expression === 'curious') {
    return (
      <path
        d={ellipse(102, y + 1, 3.2, 3.8)}
        fill={MOUTH.fill}
        stroke={edgeOn(MOUTH.fill, skin.fill) ?? 'none'}
        strokeWidth={1.2}
        data-part="mouth"
      />
    );
  }
  if (expression === 'oops') {
    return (
      <path
        d={`M94,${y + 2}Q100,${y - 3} 106,${y + 2}Q105,${y + 7} 100,${y + 7}Q95,${y + 7} 94,${y + 2}Z`}
        fill={MOUTH.fill}
        stroke={edgeOn(MOUTH.fill, skin.fill) ?? 'none'}
        strokeWidth={1.2}
        data-part="mouth"
      />
    );
  }
  const d =
    expression === 'proud'
      ? `M88,${y - 1}Q100,${y + 9} 112,${y - 1}`
      : `M91,${y - 1}Q100,${y + 7} 109,${y - 1}`;
  return (
    <g data-part="mouth">
      <Thread d={d} color={thread} width={2.8} />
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
  curious: [1.4, -1.6],
  oops: [-0.5, 1.4],
};

export function Face(p: FaceProps) {
  const { tier, edge } = useDoll();
  if (edge) return null;
  const set = EYES[p.eyeShape] ?? (EYES.round as EyeSet);
  const iris = IRIS[p.eyeColor] ?? (IRIS.brown as string);
  const brow = HAIR[p.hairColor] ?? (HAIR.brown as string);
  const look = LOOK[p.expression];
  const browLift = p.expression === 'proud' ? 2 : p.expression === 'oops' ? 2.5 : 0;
  // A worried brow lifts its inner end; a curious one lifts on one side only.
  const browTurn = p.expression === 'oops' ? 12 : 0;
  const speck = speckOn(p.skin, 0.42);
  const open = (
    <g>
      <Eye x={100 - set.dx} side={-1} set={set} iris={iris} skin={p.skin} look={look} />
      <Eye x={100 + set.dx} side={1} set={set} iris={iris} skin={p.skin} look={look} />
    </g>
  );
  return (
    <g data-layer="face">
      {[68, 132].map((x) => (
        <path
          key={x}
          d={circle(x, 107, tier === 'sm' ? 9 : 8)}
          fill={p.skin.cheek}
          data-part="cheek"
        />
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
                r={1.6}
                fill={speck}
                data-part="freckle"
              />
            )),
          )
        : null}
      {tier !== 'sm' && p.beautyMark ? (
        <circle cx={122} cy={121} r={2} fill={speckOn(p.skin, 0.55)} data-part="beauty-mark" />
      ) : null}
      {tier !== 'sm' ? (
        <path d={ellipse(100, 103, 3.8, 2.8)} fill={p.skin.shade} data-part="nose" />
      ) : null}
      {p.expression === 'proud' ? (
        <g>
          <ClosedEye x={100 - set.dx} skin={p.skin} happy />
          <ClosedEye x={100 + set.dx} skin={p.skin} happy />
        </g>
      ) : p.blink ? (
        <g data-part="blink">
          <g className="motion-loop art-blink-open">{open}</g>
          <g className="motion-loop art-blink-lid" data-part="lids">
            <ClosedEye x={100 - set.dx} skin={p.skin} happy={false} />
            <ClosedEye x={100 + set.dx} skin={p.skin} happy={false} />
          </g>
        </g>
      ) : (
        open
      )}
      <Brow
        x={100 - set.dx}
        side={-1}
        shape={p.eyebrows}
        color={brow}
        skin={p.skin}
        lift={browLift}
        turn={browTurn}
      />
      <Brow
        x={100 + set.dx}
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

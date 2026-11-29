import { PIECE_CORNERS } from '@number-island/engine';
import {
  QUAD_GEOMETRY,
  QUAD_R,
  type QuadForm,
  quadMarks,
  type ShapeCard,
  type ShapeKind,
} from '@number-island/shared';
import { pictureProps } from './a11y';
import { GrainDefs, useGrainId } from './feltSvg';
import './shapes.css';

/**
 * Shape cards (03 §5.1 `ShapeCard`, the `shape` stimulus and shape-sort cards), drawn exactly: a
 * square's four sides are equal and its corners square, a rhombus has four equal sides and no
 * square corner, a trapezoid exactly one pair of parallel sides, regular polygons are regular, an
 * open figure is visibly open, and solids are drawn as solids (front, top and side faces, hidden
 * edges dashed). `rotationDeg` turns the shape about its centre and `scale` resizes it; shapes in
 * one picture share one scale (`extent`), so a card at scale 1.5 really is 1.5 × as big.
 *
 * Geometry is in design units: y down, centred on (0, 0); one piece side is `PIECE_SIDE` (52).
 */

type Pt = [number, number];

export type ShapeGeometry =
  | { type: 'polygon'; points: Pt[] }
  | { type: 'open'; points: Pt[] }
  | { type: 'circle'; r: number }
  | { type: 'ellipse'; rx: number; ry: number }
  | { type: 'solid'; solid: SolidKind };

export type SolidKind = 'cube' | 'rect-prism' | 'pyramid' | 'cylinder' | 'cone' | 'sphere';

const SQ3 = Math.sqrt(3);

/** A regular polygon with `n` corners and circumradius `r`, a flat side at the bottom. */
export function regularPolygon(n: number, r: number): Pt[] {
  const start = Math.PI / 2 + Math.PI / n; // the bottom side is horizontal
  return Array.from({ length: n }, (_, i) => {
    const a = start + (2 * Math.PI * i) / n;
    return [round(r * Math.cos(a)), round(r * Math.sin(a))] as Pt;
  });
}

const round = (x: number) => Math.round(x * 1e6) / 1e6;

/** Centres a polygon's vertex average on (0, 0). */
function centred(points: Pt[]): Pt[] {
  const cx = points.reduce((s, p) => s + p[0], 0) / points.length;
  const cy = points.reduce((s, p) => s + p[1], 0) / points.length;
  return points.map(([x, y]) => [round(x - cx), round(y - cy)]);
}

/**
 * Design units per piece side. The pattern-block kinds and the 2 × 1 rectangle are drawn from the
 * engine's own piece corners (`PIECE_CORNERS`, the compose.fill geometry), so pieces and the shapes
 * they make share one scale: a square card is 1 × 1 sides, a rectangle 2 × 1, a trapezoid three
 * triangles. A composition picture (GEO.10, GEO.11) is therefore true to scale (review CR-1.2).
 */
export const PIECE_SIDE = 52;

/** The other kinds are sized to sit beside the pieces (about a piece and a half across). */
const K = 0.8;

/** A piece kind's corners: y flipped to y down, one side = PIECE_SIDE, centred. */
function pieceOutline(kind: string): Pt[] | undefined {
  if (!Object.hasOwn(PIECE_CORNERS, kind)) return undefined;
  const corners = PIECE_CORNERS[kind] as [number, number][];
  return centred(corners.map(([x, y]) => [x * PIECE_SIDE, -y * PIECE_SIDE] as Pt));
}

const scaled = (points: Pt[], k: number): Pt[] =>
  points.map(([x, y]) => [round(x * k), round(y * k)]);

/** The exact geometry of a shape kind (design units, y down, centred). */
export function shapeGeometry(kind: ShapeKind): ShapeGeometry {
  const piece = pieceOutline(kind);
  if (piece) return { type: 'polygon', points: piece };
  switch (kind) {
    case 'circle':
      return { type: 'circle', r: 30 };
    case 'oval':
      return { type: 'ellipse', rx: 35, ry: 21 };
    case 'kite':
      return {
        type: 'polygon',
        points: scaled(
          [
            [0, -42],
            [28, -12],
            [0, 44],
            [-28, -12],
          ],
          K,
        ),
      };
    case 'quadrilateral':
      // Clearly irregular: four different side lengths, no parallel sides, no square corner.
      return {
        type: 'polygon',
        points: scaled(
          [
            [-44, -30],
            [10, -34],
            [44, 30],
            [-30, 18],
          ],
          K,
        ),
      };
    case 'pentagon':
      return { type: 'polygon', points: regularPolygon(5, 42 * K) };
    case 'octagon':
      return { type: 'polygon', points: regularPolygon(8, 42 * K) };
    case 'open-figure': {
      // A triangle with a gap at its top: three sides, two corners, not closed.
      const side = 80 * K;
      const h = (side * SQ3) / 2;
      const [l, top, r] = centred([
        [-side / 2, h / 2],
        [0, -h / 2],
        [side / 2, h / 2],
      ]) as [Pt, Pt, Pt];
      const gap = 0.35; // each side stops 35 % short of the top corner
      const short = (from: Pt): Pt => [
        round(top[0] + (from[0] - top[0]) * gap),
        round(top[1] + (from[1] - top[1]) * gap),
      ];
      return { type: 'open', points: [short(l), l, r, short(r)] };
    }
    default:
      return { type: 'solid', solid: kind as SolidKind };
  }
}

/** Solids are drawn about ±50 design units and shrunk by K to sit beside the flat shapes. */
const SOLID_R = 50 * K;

/**
 * A card's drawing: a grade 3 quadrilateral form's exact corners (03 §5.6 `quads3`), or its kind's
 * one drawing. Cards without a form (every K–2 card) are drawn exactly as before.
 */
export function cardGeometry(card: { shape: ShapeKind; form?: QuadForm }): ShapeGeometry {
  if (card.form) {
    return { type: 'polygon', points: QUAD_GEOMETRY[card.form].points.map(([x, y]) => [x, y]) };
  }
  return shapeGeometry(card.shape);
}

/** The radius of the circle (about the centre) that holds a card at scale 1, unrotated or not. */
export function baseRadius(kind: ShapeKind): number {
  const g = shapeGeometry(kind);
  switch (g.type) {
    case 'circle':
      return g.r;
    case 'ellipse':
      return Math.max(g.rx, g.ry);
    case 'solid':
      return SOLID_R;
    default:
      return Math.max(...g.points.map(([x, y]) => Math.hypot(x, y)));
  }
}

/** Room around a drawing for its outline and corner marks (design units). */
const PAD = 8;
/**
 * Room around a grade 3 form for its tick marks, which cross a side by QUAD_TICK_PX / 2 at a fixed
 * screen size (design units: about 6 px on a sort card at 960 × 600; quadMarks.test.ts checks every
 * tick stays inside).
 */
const QUAD_PAD = 7;
const padOf = (card: { form?: QuadForm }) => (card.form ? QUAD_PAD : PAD);

/** Half the side of the square box a card needs: radius × scale plus room for the outline. */
export const shapeExtent = (card: Pick<ShapeCard, 'shape' | 'scale' | 'form'>): number =>
  (card.form ? QUAD_R : baseRadius(card.shape)) * card.scale + padOf(card);

export interface ShapeBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The tight box a card's drawing needs, turned and scaled, outline room included (design units). */
export function shapeBox(
  card: Pick<ShapeCard, 'shape' | 'scale' | 'rotationDeg' | 'form'>,
): ShapeBox {
  const g = cardGeometry(card);
  const PAD = padOf(card);
  const k = card.scale;
  const a = g.type === 'solid' ? 0 : (card.rotationDeg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  let x0: number;
  let y0: number;
  let x1: number;
  let y1: number;
  if (g.type === 'polygon' || g.type === 'open') {
    // SVG rotate(a) with y down: (x, y) → (x cos − y sin, x sin + y cos).
    const pts = g.points.map(([x, y]) => [k * (x * c - y * s), k * (x * s + y * c)] as Pt);
    x0 = Math.min(...pts.map((p) => p[0]));
    y0 = Math.min(...pts.map((p) => p[1]));
    x1 = Math.max(...pts.map((p) => p[0]));
    y1 = Math.max(...pts.map((p) => p[1]));
  } else {
    const [hx, hy] =
      g.type === 'circle'
        ? [g.r * k, g.r * k]
        : g.type === 'ellipse'
          ? [k * Math.hypot(g.rx * c, g.ry * s), k * Math.hypot(g.rx * s, g.ry * c)]
          : [SOLID_R * k, SOLID_R * k];
    [x0, y0, x1, y1] = [-hx, -hy, hx, hy];
  }
  return { x: x0 - PAD, y: y0 - PAD, width: x1 - x0 + 2 * PAD, height: y1 - y0 + 2 * PAD };
}

// ---------- colours ----------

/**
 * Card colour names (generators/geo/shapes.ts COLORS plus `tan`) → a felt fill, its edge and the
 * thread of its stitch (Felt & Stitch, slice 4b). No dark outlines: a felt that holds 3:1 on the
 * paper and horizon cards (coral 3.48/3.25, sea 3.80/3.56, sea-deep 5.72) is edged in its own
 * colour, so its silhouette is unchanged and no line is drawn; a light felt gets a same-hue edge
 * only as dark as 3:1 needs on both cards (yellow 3.43/3.21, green 3.74/3.50, orange 3.66/3.43,
 * tan 3.28 on paper). feltPictures.test.ts holds these numbers.
 */
const CREAM_THREAD = 'color-mix(in srgb, var(--color-cloud) 75%, transparent)';
type ShapePaint = { fill: string; line: string; thread: string; seam: string };
/**
 * `seam`: the edge of a piece that sits edge to edge with others (shape-compose), where the line
 * between two pieces is the maths (how many pieces): the fill's own darker shade, never ink.
 */
const COLOR: Record<string, ShapePaint> = {
  red: {
    fill: 'var(--color-coral)',
    line: 'var(--color-coral)',
    thread: CREAM_THREAD,
    seam: 'var(--color-coral-deep)',
  },
  blue: {
    fill: 'var(--color-sea)',
    line: 'var(--color-sea)',
    thread: CREAM_THREAD,
    seam: 'var(--color-sea-dark)',
  },
  yellow: {
    fill: 'var(--color-sunshine)',
    line: 'color-mix(in srgb, var(--color-sunshine-deep) 60%, var(--color-wood-deep))',
    thread: 'var(--color-sunshine-light)',
    seam: 'var(--color-sunshine-deep)',
  },
  green: {
    fill: 'var(--color-leaf)',
    line: 'color-mix(in srgb, var(--color-leaf-deep) 50%, var(--color-leaf))',
    thread: 'var(--color-leaf-light)',
    seam: 'var(--color-leaf-dark)',
  },
  orange: {
    fill: 'var(--color-sun)',
    line: 'color-mix(in srgb, var(--color-sun-deep) 70%, var(--color-coral-deep))',
    thread: CREAM_THREAD,
    seam: 'var(--color-sun-deep)',
  },
  purple: {
    fill: 'var(--color-sea-deep)',
    line: 'var(--color-sea-deep)',
    thread: CREAM_THREAD,
    seam: 'var(--color-sea-dark)',
  },
  tan: {
    fill: 'var(--color-sand-deep)',
    line: 'var(--felt-edge)',
    thread: 'var(--color-sand)',
    seam: 'var(--color-wood-deep)',
  },
};
export const shapeColor = (name: string): ShapePaint => COLOR[name] ?? (COLOR.tan as ShapePaint);

/**
 * How the shapes of ONE screen are dressed: every shape the same, decided by the smallest, so the
 * decoration never adds a cue that lines up with an answer. Grain when the smallest shape is at
 * least SHAPE_GRAIN_MIN_PX in its smaller dimension; the stitch only when every shape carries a
 * clean inset (SHAPE_STITCH_MIN_PX across, and the stitched inside still SHAPE_STITCH_ROOM_PX
 * across). Open figures and solids carry neither, so a set with one of them is flat.
 */
export interface ShapeFelt {
  grain: boolean;
  stitch: boolean;
}
export const SHAPE_GRAIN_MIN_PX = 48;
export const SHAPE_STITCH_MIN_PX = 64;
export const SHAPE_STITCH_ROOM_PX = 32;
/** The stitch's inset from the edge, CSS px (the theme's --stitch-inset). */
const STITCH_INSET_PX = 5;
const FLAT: ShapeFelt = { grain: false, stitch: false };

/** The smaller dimension of a card's flat shape in design units, and of its stitched inside; null for open figures and solids. */
function feltMeasure(
  card: Pick<ShapeCard, 'shape' | 'scale' | 'form'>,
  unit: number,
): { across: number; inner: number } | null {
  const g = cardGeometry(card);
  const k = card.scale;
  const d = STITCH_INSET_PX / unit;
  switch (g.type) {
    case 'circle':
      return { across: 2 * g.r * k, inner: 2 * (g.r * k - d) };
    case 'ellipse': {
      const r = Math.min(g.rx, g.ry) * k;
      return { across: 2 * r, inner: 2 * (r - d) };
    }
    case 'polygon': {
      const pts = g.points.map(([x, y]) => [x * k, y * k] as Pt);
      const span = (q: Pt[]) =>
        Math.min(
          Math.max(...q.map((p) => p[0])) - Math.min(...q.map((p) => p[0])),
          Math.max(...q.map((p) => p[1])) - Math.min(...q.map((p) => p[1])),
        );
      const inner = insetPolygon(pts, d);
      return { across: span(pts), inner: inner ? span(inner) : 0 };
    }
    default:
      return null;
  }
}

/** The one treatment for a set of shapes drawn at `unit` CSS px per design unit. */
export function shapeSetFelt(
  shapes: readonly Pick<ShapeCard, 'shape' | 'scale' | 'form'>[],
  unit: number,
): ShapeFelt {
  if (shapes.length === 0) return FLAT;
  // Grade 3 forms carry their maths marks along every side and in every square corner: a stitch
  // would run through them, so their set is grain only.
  const marked = shapes.some((s) => s.form);
  const m = shapes.map((s) => feltMeasure(s, unit));
  if (m.some((x) => x === null)) return FLAT;
  const across = Math.min(...m.map((x) => (x as { across: number }).across)) * unit;
  const inner = Math.min(...m.map((x) => (x as { inner: number }).inner)) * unit;
  return {
    grain: across >= SHAPE_GRAIN_MIN_PX,
    stitch: !marked && across >= SHAPE_STITCH_MIN_PX && inner >= SHAPE_STITCH_ROOM_PX,
  };
}

/**
 * A true inset of a simple polygon by `d` (each side moved inward by exactly `d`, corners where
 * the moved sides meet), so the stitch runs parallel to every side at the same distance, also at
 * acute corners. Null when the polygon is too small to hold it.
 */
export function insetPolygon(points: readonly Pt[], d: number): Pt[] | null {
  const n = points.length;
  if (n < 3) return null;
  let area = 0;
  for (let i = 0; i < n; i += 1) {
    const [x0, y0] = points[i] as Pt;
    const [x1, y1] = points[(i + 1) % n] as Pt;
    area += x0 * y1 - x1 * y0;
  }
  // The inside lies left of every side when the signed area is positive, right when negative.
  const s = area > 0 ? 1 : -1;
  const lines = points.map((p, i) => {
    const q = points[(i + 1) % n] as Pt;
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const nx = (-(q[1] - p[1]) / len) * s;
    const ny = ((q[0] - p[0]) / len) * s;
    return { p: [p[0] + nx * d, p[1] + ny * d] as Pt, v: [q[0] - p[0], q[1] - p[1]] as Pt };
  });
  const out: Pt[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = lines[(i + n - 1) % n] as { p: Pt; v: Pt };
    const b = lines[i] as { p: Pt; v: Pt };
    const den = a.v[0] * b.v[1] - a.v[1] * b.v[0];
    if (Math.abs(den) < 1e-9) return null;
    const t = ((b.p[0] - a.p[0]) * b.v[1] - (b.p[1] - a.p[1]) * b.v[0]) / den;
    out.push([round(a.p[0] + a.v[0] * t), round(a.p[1] + a.v[1] * t)]);
  }
  // Every side keeps its direction: a side that flipped means the shape is too small for the inset.
  for (let i = 0; i < n; i += 1) {
    const p = out[i] as Pt;
    const q = out[(i + 1) % n] as Pt;
    const v = (lines[i] as { v: Pt }).v;
    if ((q[0] - p[0]) * v[0] + (q[1] - p[1]) * v[1] <= 0) return null;
  }
  return out;
}

// ---------- attribute marks ----------

/** What a card's overlay marks (`highlight-attribute {prop}`, `count-sides`). */
export type ShapeMark = 'sides' | 'corners' | 'rightAngles' | 'equalSides' | 'shape' | null;

export function markFor(prop: string | null | undefined): ShapeMark {
  switch (prop) {
    case 'sides':
    case 'parallelPairs':
      return 'sides';
    case 'corners':
      return 'corners';
    case 'rightAngles':
      return 'rightAngles';
    case 'equalSides':
      return 'equalSides';
    case null:
    case undefined:
      return null;
    default:
      return 'shape';
  }
}

const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Groups of equal side lengths: side i's group number (sides of one length share one). */
export function equalSideGroups(points: Pt[]): number[] {
  const lens = points.map((p, i) => dist(p, points[(i + 1) % points.length] as Pt));
  const groups: number[] = [];
  const reps: number[] = [];
  for (const l of lens) {
    let g = reps.findIndex((r) => Math.abs(r - l) < 0.5);
    if (g < 0) {
      reps.push(l);
      g = reps.length - 1;
    }
    groups.push(g);
  }
  return groups;
}

/** Corners whose inside angle is square (90° ± 0.5°). */
export function squareCorners(points: Pt[]): number[] {
  return points
    .map((b, i) => {
      const a = points[(i - 1 + points.length) % points.length] as Pt;
      const c = points[(i + 1) % points.length] as Pt;
      const dot = (a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1]);
      const cos = dot / (dist(a, b) * dist(b, c));
      return Math.abs(cos) < Math.cos((89.5 * Math.PI) / 180) ? i : -1;
    })
    .filter((i) => i >= 0);
}

/** The sides and corners a mark counts on a drawn polygon or open figure. */
export function countedParts(points: readonly Pt[], open: boolean) {
  const n = points.length;
  const sides = Array.from(
    { length: open ? n - 1 : n },
    (_, i) => [points[i], points[(i + 1) % n]] as [Pt, Pt],
  );
  return { sides, corners: open ? points.slice(1, -1) : [...points] };
}

/**
 * Attribute marks. Sides and corners light up one by one (`upto` of them, all by default); the
 * widget shows the count as a numeral beside the card (numerals ≥ 32 px, outside the drawing).
 */
function Marks({
  points,
  mark,
  open,
  upto,
}: {
  points: Pt[];
  mark: ShapeMark;
  open: boolean;
  upto?: number;
}) {
  if (!mark || mark === 'shape') return null;
  const n = points.length;
  const { sides, corners } = countedParts(points, open);
  if (mark === 'sides') {
    return (
      <g className="ni-shape__marks" data-mark="sides">
        {sides.slice(0, upto ?? sides.length).map(([a, b], i) => (
          <line
            // biome-ignore lint/suspicious/noArrayIndexKey: sides are a fixed list
            key={i}
            className="ni-shape__side-mark"
            data-side={i}
            x1={(a as Pt)[0]}
            y1={(a as Pt)[1]}
            x2={(b as Pt)[0]}
            y2={(b as Pt)[1]}
          />
        ))}
      </g>
    );
  }
  if (mark === 'corners') {
    return (
      <g className="ni-shape__marks" data-mark="corners">
        {corners.slice(0, upto ?? corners.length).map((p, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: corners are a fixed list
          <circle key={i} className="ni-shape__corner" data-corner={i} cx={p[0]} cy={p[1]} r={7} />
        ))}
      </g>
    );
  }
  if (mark === 'rightAngles') {
    const square = open ? [] : squareCorners(points);
    return (
      <g className="ni-shape__marks" data-mark="rightAngles">
        {square.map((i) => {
          const b = points[i] as Pt;
          const a = points[(i - 1 + n) % n] as Pt;
          const c = points[(i + 1) % n] as Pt;
          const u = (p: Pt): Pt => {
            const d = dist(b, p);
            return [((p[0] - b[0]) / d) * 10, ((p[1] - b[1]) / d) * 10];
          };
          const [ux, uy] = u(a);
          const [vx, vy] = u(c);
          return (
            <path
              key={i}
              className="ni-shape__right"
              d={`M${b[0] + ux} ${b[1] + uy} L${b[0] + ux + vx} ${b[1] + uy + vy} L${b[0] + vx} ${b[1] + vy}`}
            />
          );
        })}
      </g>
    );
  }
  // equalSides: hash marks, the same number on sides of the same length.
  const groups = open ? [] : equalSideGroups(points);
  return (
    <g className="ni-shape__marks" data-mark="equalSides">
      {sides.map(([a, b], i) => {
        if (open) return null;
        const pa = a as Pt;
        const pb = b as Pt;
        const mx = (pa[0] + pb[0]) / 2;
        const my = (pa[1] + pb[1]) / 2;
        const d = dist(pa, pb) || 1;
        const tx = (pb[0] - pa[0]) / d;
        const ty = (pb[1] - pa[1]) / d;
        const count = (groups[i] ?? 0) + 1;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: sides are a fixed list
          <g key={i}>
            {Array.from({ length: count }, (_, k) => {
              const off = (k - (count - 1) / 2) * 6;
              const x = mx + tx * off;
              const y = my + ty * off;
              return (
                <line
                  // biome-ignore lint/suspicious/noArrayIndexKey: hash marks are a fixed list
                  key={k}
                  className="ni-shape__hash"
                  x1={x - ty * 8}
                  y1={y + tx * 8}
                  x2={x + ty * 8}
                  y2={y - tx * 8}
                />
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

// ---------- solids ----------

/**
 * A solid in oblique view: faces in one hue, the top lighter and the side darker (token tints).
 * The edges between faces are maths (a child counts faces), so they are drawn in the fill's own
 * darker shade (`seam`), never in the fill itself, whatever the flat-shape felt rule (review R1).
 */
function Solid({ kind, c }: { kind: SolidKind; c: { fill: string; seam: string } }) {
  const face = { fill: c.fill, stroke: c.seam, strokeWidth: 3, strokeLinejoin: 'round' as const };
  switch (kind) {
    case 'cube':
    case 'rect-prism': {
      const [w, h] = kind === 'cube' ? [52, 52] : [76, 38];
      const d: Pt = kind === 'cube' ? [18, -18] : [20, -16];
      const x0 = -(w + d[0]) / 2;
      const y0 = (h - d[1]) / 2;
      const at = (x: number, y: number) => `${round(x0 + x)} ${round(y0 + y)}`;
      return (
        <g data-solid={kind}>
          {/* hidden edges */}
          <path
            className="ni-shape__hidden"
            d={`M${at(d[0], d[1])} L${at(d[0], d[1] - h)} M${at(d[0], d[1])} L${at(0, 0)} M${at(d[0], d[1])} L${at(w + d[0], d[1])}`}
          />
          <path {...face} d={`M${at(0, 0)} L${at(w, 0)} L${at(w, -h)} L${at(0, -h)} Z`} />
          <path
            {...face}
            d={`M${at(0, -h)} L${at(w, -h)} L${at(w + d[0], d[1] - h)} L${at(d[0], d[1] - h)} Z`}
          />
          <path
            className="ni-shape__tint-light"
            d={`M${at(0, -h)} L${at(w, -h)} L${at(w + d[0], d[1] - h)} L${at(d[0], d[1] - h)} Z`}
          />
          <path
            {...face}
            d={`M${at(w, 0)} L${at(w + d[0], d[1])} L${at(w + d[0], d[1] - h)} L${at(w, -h)} Z`}
          />
          <path
            className="ni-shape__tint-dark"
            d={`M${at(w, 0)} L${at(w + d[0], d[1])} L${at(w + d[0], d[1] - h)} L${at(w, -h)} Z`}
          />
        </g>
      );
    }
    case 'pyramid': {
      // Square base seen from the front and above; apex over the base centre.
      const fl: Pt = [-40, 32];
      const fr: Pt = [20, 32];
      const br: Pt = [40, 14];
      const bl: Pt = [-20, 14];
      const apex: Pt = [0, -44];
      const pt = (p: Pt) => `${p[0]} ${p[1]}`;
      return (
        <g data-solid="pyramid">
          <path
            className="ni-shape__hidden"
            d={`M${pt(fl)} L${pt(bl)} L${pt(br)} M${pt(bl)} L${pt(apex)}`}
          />
          <path {...face} d={`M${pt(fl)} L${pt(fr)} L${pt(apex)} Z`} />
          <path {...face} d={`M${pt(fr)} L${pt(br)} L${pt(apex)} Z`} />
          <path className="ni-shape__tint-dark" d={`M${pt(fr)} L${pt(br)} L${pt(apex)} Z`} />
        </g>
      );
    }
    case 'cylinder':
      return (
        <g data-solid="cylinder">
          <path {...face} d="M-32 -30 L-32 30 A32 11 0 0 0 32 30 L32 -30 A32 11 0 0 1 -32 -30 Z" />
          <path className="ni-shape__hidden" d="M-32 30 A32 11 0 0 1 32 30" />
          <ellipse {...face} cx={0} cy={-30} rx={32} ry={11} />
          <ellipse className="ni-shape__tint-light" cx={0} cy={-30} rx={32} ry={11} />
        </g>
      );
    case 'cone':
      return (
        <g data-solid="cone">
          <path {...face} d="M0 -46 L-34 30 A34 11 0 0 0 34 30 Z" />
          <path className="ni-shape__hidden" d="M-34 30 A34 11 0 0 1 34 30" />
          <path className="ni-shape__tint-dark" d="M0 -46 L14 32 A34 11 0 0 0 34 30 Z" />
        </g>
      );
    case 'sphere':
      return (
        <g data-solid="sphere">
          <circle {...face} cx={0} cy={0} r={40} />
          <path className="ni-shape__hidden" d="M-40 0 A40 12 0 0 1 40 0" />
          <path className="ni-shape__equator" d="M-40 0 A40 12 0 0 0 40 0" />
          <path className="ni-shape__shine" d="M-22 -20 A28 28 0 0 1 -4 -30" />
        </g>
      );
  }
}

// ---------- grade 3 forms: marks always drawn ----------

/** A tick mark's length across its side, CSS px (it crosses the side at its middle). */
export const QUAD_TICK_PX = 14;
/** Centre to centre of two ticks on one side (3 px strokes, 5 px apart). */
export const QUAD_TICK_GAP_PX = 8;
/** A square-corner box's side, CSS px. */
export const QUAD_BOX_PX = 11;
/** Every mark's stroke, CSS px. */
export const QUAD_MARK_STROKE_PX = 3;
/**
 * The smallest scale (CSS px per design unit) the marks keep their full size at: a sort card at
 * 960 × 600 (a 72 px face: 0.84). A card drawn smaller (a crowded bin) is the same picture scaled down,
 * marks with it, so no two marks ever touch.
 */
export const QUAD_MARK_FULL_UNIT = 0.8;
/** The marks' size factor at `unit` CSS px per design unit (1 at and above QUAD_MARK_FULL_UNIT). */
export const quadMarkScale = (unit: number, form?: QuadForm) =>
  Math.min(1, unit / (form ? quadFullUnit(form) : QUAD_MARK_FULL_UNIT));

/** Shortest distance between segments ab and cd (they never cross here: marks are apart). */
function segDist(a: Pt, b: Pt, c: Pt, d: Pt): number {
  const pd = (p: Pt, q: Pt, r: Pt) => {
    const dx = r[0] - q[0];
    const dy = r[1] - q[1];
    const t = Math.max(
      0,
      Math.min(1, ((p[0] - q[0]) * dx + (p[1] - q[1]) * dy) / (dx * dx + dy * dy || 1)),
    );
    return Math.hypot(p[0] - q[0] - t * dx, p[1] - q[1] - t * dy);
  };
  return Math.min(pd(a, c, d), pd(b, c, d), pd(c, a, b), pd(d, a, b));
}

/**
 * The centre lines of a form's marks drawn full size on its corners at `unit` CSS px per design
 * unit (CSS px): each box two segments, each tick one. FormMarks draws exactly these.
 */
export function formMarkSegments(points: readonly Pt[], unit: number, k = 1) {
  const m = quadMarks(points);
  const n = points.length;
  const P = points.map(([x, y]) => [x * unit, y * unit] as Pt);
  const along = (from: Pt, to: Pt, len: number): Pt => {
    const d = dist(from, to) || 1;
    return [((to[0] - from[0]) / d) * len, ((to[1] - from[1]) / d) * len];
  };
  const marks: { kind: 'box' | 'tick'; segs: [Pt, Pt][] }[] = [];
  for (const i of m.squareCorners) {
    const b = P[i] as Pt;
    const [ux, uy] = along(b, P[(i - 1 + n) % n] as Pt, QUAD_BOX_PX * k);
    const [vx, vy] = along(b, P[(i + 1) % n] as Pt, QUAD_BOX_PX * k);
    const p1: Pt = [b[0] + ux, b[1] + uy];
    const p2: Pt = [b[0] + ux + vx, b[1] + uy + vy];
    const p3: Pt = [b[0] + vx, b[1] + vy];
    marks.push({
      kind: 'box',
      segs: [
        [p1, p2],
        [p2, p3],
      ],
    });
  }
  m.ticks.forEach((count, i) => {
    const a = P[i] as Pt;
    const b = P[(i + 1) % n] as Pt;
    const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const [tx, ty] = along(a, b, 1);
    const half = (QUAD_TICK_PX / 2) * k;
    for (let j = 0; j < count; j += 1) {
      const off = (j - (count - 1) / 2) * QUAD_TICK_GAP_PX * k;
      const x = mid[0] + tx * off;
      const y = mid[1] + ty * off;
      marks.push({
        kind: 'tick',
        segs: [
          [
            [x - ty * half, y + tx * half],
            [x + ty * half, y - tx * half],
          ],
        ],
      });
    }
  });
  return { marks, corners: P };
}

/**
 * Whether a form's full-size marks keep 3 px of felt between any two of them and between a tick
 * and a corner (stroke edges: centre lines 6 px apart, 4.5 px from a corner) at `unit`.
 */
export function formMarksClear(form: QuadForm, unit: number): boolean {
  const { marks, corners } = formMarkSegments(QUAD_GEOMETRY[form].points as Pt[], unit);
  for (let i = 0; i < marks.length; i += 1) {
    const mi = marks[i] as (typeof marks)[number];
    for (let j = i + 1; j < marks.length; j += 1) {
      const mj = marks[j] as (typeof marks)[number];
      for (const [a, b] of mi.segs)
        for (const [c, d] of mj.segs)
          if (segDist(a, b, c, d) < 2 * QUAD_MARK_STROKE_PX) return false;
    }
    if (mi.kind === 'tick')
      for (const [a, b] of mi.segs)
        for (const c of corners)
          if (segDist(a, b, c, c) < 3 + QUAD_MARK_STROKE_PX / 2) return false;
  }
  return true;
}

const FULL_UNIT = new Map<QuadForm, number>();
/**
 * The smallest scale (CSS px per design unit) at which a form's marks are drawn full size: at
 * least QUAD_MARK_FULL_UNIT, and enough that `formMarksClear` holds (the kite's ticks near its 44°
 * corner need about 1.2). Drawn smaller, the marks shrink with the shape (a scaled copy), so they
 * never come closer than this.
 */
export function quadFullUnit(form: QuadForm): number {
  const known = FULL_UNIT.get(form);
  if (known !== undefined) return known;
  let u = QUAD_MARK_FULL_UNIT;
  while (u < 4 && !formMarksClear(form, u)) u += 0.01;
  const full = Math.round(u * 100) / 100;
  FULL_UNIT.set(form, full);
  return full;
}

/**
 * The marks of a grade 3 form at a fixed screen size, inside the card's turned group so they turn
 * with the shape: a box in each square corner, and one or two ticks across the middle of each
 * side that has an equal partner (`quadMarks`). `unit` is CSS px per design unit.
 */
function FormMarks({
  points,
  unit,
  form,
  scale,
}: {
  points: Pt[];
  unit: number;
  form: QuadForm;
  scale: number;
}) {
  const m = quadMarks(points);
  const n = points.length;
  // Design units per CSS px of mark: fixed on screen, or scaled with a card drawn small (each
  // form's own threshold: `quadFullUnit`, on the shape as drawn, its scale included).
  const u = quadMarkScale(unit * scale, form) / unit;
  const stroke = { strokeWidth: QUAD_MARK_STROKE_PX * u };
  const along = (from: Pt, to: Pt, len: number): Pt => {
    const d = dist(from, to) || 1;
    return [((to[0] - from[0]) / d) * len, ((to[1] - from[1]) / d) * len];
  };
  return (
    <g className="ni-shape__form-marks" data-ticks={m.ticks.join('')}>
      {m.squareCorners.map((i) => {
        const b = points[i] as Pt;
        const [ux, uy] = along(b, points[(i - 1 + n) % n] as Pt, QUAD_BOX_PX * u);
        const [vx, vy] = along(b, points[(i + 1) % n] as Pt, QUAD_BOX_PX * u);
        return (
          <path
            key={`b${i}`}
            className="ni-shape__box"
            data-corner={i}
            style={stroke}
            d={`M${b[0] + ux} ${b[1] + uy} L${b[0] + ux + vx} ${b[1] + uy + vy} L${b[0] + vx} ${b[1] + vy}`}
          />
        );
      })}
      {m.ticks.map((count, i) => {
        if (count === 0) return null;
        const a = points[i] as Pt;
        const b = points[(i + 1) % n] as Pt;
        const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const [tx, ty] = along(a, b, 1);
        const half = (QUAD_TICK_PX / 2) * u;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: sides are a fixed list
          <g key={`t${i}`} data-side={i}>
            {Array.from({ length: count }, (_, k) => {
              const off = (k - (count - 1) / 2) * QUAD_TICK_GAP_PX * u;
              const x = mid[0] + tx * off;
              const y = mid[1] + ty * off;
              return (
                <line
                  // biome-ignore lint/suspicious/noArrayIndexKey: ticks are a fixed list
                  key={k}
                  className="ni-shape__tick"
                  style={stroke}
                  x1={x - ty * half}
                  y1={y + tx * half}
                  x2={x + ty * half}
                  y2={y - tx * half}
                />
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

// ---------- the card ----------

export interface ShapeViewProps {
  card: Pick<ShapeCard, 'shape' | 'rotationDeg' | 'scale' | 'color' | 'form'>;
  /** Half the side of the drawing box in design units; pass one value for a whole set. */
  extent?: number;
  /** Size in CSS px (the drawing is square). */
  size?: number;
  /**
   * CSS px per design unit. When set, the drawing is boxed tightly (`shapeBox`) at this scale
   * instead of in a square of `size`, so cards in separate pictures still share one scale.
   */
  unitPx?: number;
  mark?: ShapeMark;
  /** How many sides or corners the mark has reached (counting one by one); all by default. */
  upto?: number;
  /** Accessible name; decorative (aria-hidden) without one. */
  label?: string;
  className?: string;
  /** The treatment of the whole set on screen (`shapeSetFelt`); a shape alone decides its own. */
  setFelt?: ShapeFelt;
}

export function ShapeView({
  card,
  extent,
  size = 120,
  unitPx,
  mark = null,
  upto,
  label,
  className,
  setFelt,
}: ShapeViewProps) {
  const e = extent ?? shapeExtent(card);
  const tight = unitPx === undefined ? null : shapeBox(card);
  const view = tight
    ? {
        box: `${tight.x} ${tight.y} ${tight.width} ${tight.height}`,
        w: tight.width,
        h: tight.height,
      }
    : { box: `${-e} ${-e} ${2 * e} ${2 * e}`, w: size, h: size };
  const px = unitPx ?? 1;
  const g = cardGeometry(card);
  const c = shapeColor(card.color);
  const rotation = g.type === 'solid' ? 0 : card.rotationDeg;
  const k = card.scale;
  const scalePts = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [round(x * k), round(y * k)]);
  // CSS px per design unit, and the stitch inset in design units.
  const unit = tight ? px : size / (2 * e);
  const d = STITCH_INSET_PX / unit;
  const grainId = useGrainId('ni-shape-grain');
  // The set's one treatment (a shape alone is a set of one).
  const dress = setFelt ?? shapeSetFelt([card], unit);
  /** The felt layers over a flat shape: grain, then the inset stitch, as the set's treatment says. */
  const felt = (shape: React.ReactElement, stitch: React.ReactElement | null) =>
    dress.grain || dress.stitch ? (
      <g className="ni-shape__felt" data-felt={dress.stitch ? 'stitched' : 'grain'}>
        {dress.grain ? (
          <>
            <GrainDefs id={grainId} />
            <g className="ni-shape__grain" fill={`url(#${grainId})`}>
              {shape}
            </g>
          </>
        ) : null}
        {dress.stitch && stitch ? (
          <g className="ni-shape__stitch" stroke={c.thread}>
            {stitch}
          </g>
        ) : null}
      </g>
    ) : null;
  let body: React.ReactNode;
  switch (g.type) {
    case 'circle':
      body = (
        <>
          <circle
            className="ni-shape__fill"
            cx={0}
            cy={0}
            r={g.r * k}
            fill={c.fill}
            stroke={c.line}
          />
          {felt(<circle cx={0} cy={0} r={g.r * k} />, <circle cx={0} cy={0} r={g.r * k - d} />)}
        </>
      );
      break;
    case 'ellipse':
      body = (
        <>
          <ellipse
            className="ni-shape__fill"
            cx={0}
            cy={0}
            rx={g.rx * k}
            ry={g.ry * k}
            fill={c.fill}
            stroke={c.line}
          />
          {felt(
            <ellipse cx={0} cy={0} rx={g.rx * k} ry={g.ry * k} />,
            <ellipse cx={0} cy={0} rx={g.rx * k - d} ry={g.ry * k - d} />,
          )}
        </>
      );
      break;
    case 'polygon': {
      const pts = scalePts(g.points);
      const inner = dress.stitch ? insetPolygon(pts, d) : null;
      const list = (q: Pt[]) => q.map((p) => p.join(',')).join(' ');
      body = (
        <>
          <polygon className="ni-shape__fill" points={list(pts)} fill={c.fill} stroke={c.line} />
          {felt(<polygon points={list(pts)} />, inner ? <polygon points={list(inner)} /> : null)}
          {card.form ? (
            <FormMarks points={pts} unit={unit} form={card.form} scale={card.scale} />
          ) : null}
          {/* A form's ticks and boxes are always on: a hint that marks them adds nothing. */}
          <Marks
            points={pts}
            mark={card.form && (mark === 'rightAngles' || mark === 'equalSides') ? null : mark}
            open={false}
            upto={upto}
          />
        </>
      );
      break;
    }
    case 'open': {
      const pts = scalePts(g.points);
      body = (
        <>
          <polyline
            className="ni-shape__open"
            points={pts.map((p) => p.join(',')).join(' ')}
            stroke={c.line}
          />
          <Marks points={pts} mark={mark} open upto={upto} />
        </>
      );
      break;
    }
    case 'solid':
      body = (
        <g transform={`scale(${k * K})`}>
          <Solid kind={g.solid} c={c} />
        </g>
      );
      break;
  }
  return (
    // biome-ignore lint/a11y/noSvgWithoutTitle: a named img when labelled, aria-hidden otherwise (pictureProps)
    <svg
      className={['ni-shape', className].filter(Boolean).join(' ')}
      width={view.w * px}
      height={view.h * px}
      viewBox={view.box}
      focusable="false"
      data-shape={card.shape}
      data-form={card.form}
      data-mark={mark ?? undefined}
      {...pictureProps(label)}
    >
      <g
        transform={rotation ? `rotate(${rotation})` : undefined}
        data-highlight={mark === 'shape' ? 'true' : undefined}
      >
        {body}
      </g>
    </svg>
  );
}

/** The largest scale a shape picture is drawn at (CSS px per design unit). */
const MAX_UNIT_PX = 2.4;
const SET_GAP = 16;

/**
 * The scale (CSS px per design unit) that fits a set of shapes in a box: as large as the box
 * allows, one row when it fits, but never so small that the biggest card is under 96 px across (a
 * long set wraps onto more rows instead), and never a card bigger than the box.
 */
export function shapeSetUnit(
  shapes: readonly Pick<ShapeCard, 'shape' | 'scale' | 'rotationDeg' | 'form'>[],
  maxWidth: number,
  maxHeight: number,
): number {
  if (shapes.length === 0) return 1;
  const boxes = shapes.map(shapeBox);
  const w = Math.max(...boxes.map((b) => b.width));
  const h = Math.max(...boxes.map((b) => b.height));
  const row = (maxWidth - SET_GAP * (shapes.length - 1)) / boxes.reduce((s, b) => s + b.width, 0);
  return Math.min(MAX_UNIT_PX, maxWidth / w, maxHeight / h, Math.max(row, 96 / Math.max(w, h)));
}

/**
 * Several shapes on one scale (the `shape` stimulus): a row of cards, no controls. `unitPx` puts
 * separate pictures on one scale: a composition's target and the pieces in its choices
 * (numeral-pick passes the smallest `shapeSetUnit` of its pictures).
 */
export function ShapeSetView({
  shapes,
  maxWidth = 720,
  maxHeight = 240,
  unitPx,
  label,
  setFelt,
}: {
  shapes: readonly ShapeCard[];
  maxWidth?: number;
  maxHeight?: number;
  unitPx?: number;
  label?: string;
  /** The treatment of every shape on screen; by default this set's own (`shapeSetFelt`). */
  setFelt?: ShapeFelt;
}) {
  const unit = unitPx ?? shapeSetUnit(shapes, maxWidth, maxHeight);
  const dress = setFelt ?? shapeSetFelt(shapes, unit);
  return (
    <div className="ni-shapes" style={{ gap: SET_GAP }} {...pictureProps(label)}>
      {shapes.map((s) => (
        <ShapeView key={s.id} card={s} unitPx={unit} setFelt={dress} />
      ))}
    </div>
  );
}

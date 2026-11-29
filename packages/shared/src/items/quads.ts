// Grade 3 quadrilateral drawings (03 §5.6 geo.identify `set: quads3`, GEO.13 and GEO.14): the
// exact corners of each `QuadForm`, and the attributes the marks on it show. One source for the
// generator (a card's props), the picture (its tick marks and square-corner boxes) and the tests
// that hold the two together, so a card is never said to have an attribute it is not drawn with.
//
// Every form fits one circle of radius QUAD_R about its centre, so cards share a scale. Corners
// that are not square are at least 20° from square; sides of different lengths differ by at least
// a quarter of the longer one (task 0 floors, 15° and a quarter).

import type { QuadForm, ShapeKind } from './core';

export type QuadPt = readonly [number, number];

/** The circle every grade 3 quadrilateral fits (design units, about its centre). */
export const QUAD_R = 36;

const d2r = Math.PI / 180;

/**
 * A quadrilateral from its first two sides and first three corners (degrees, counterclockwise):
 * the fourth corner closes it, so every corner is exact.
 */
function quadFromAngles(a: number, b: number, [A, B, C]: [number, number, number]): QuadPt[] {
  const v1: QuadPt = [a, 0];
  const h1 = (180 - B) * d2r;
  const v2: QuadPt = [a + b * Math.cos(h1), b * Math.sin(h1)];
  // v3 lies on the ray from v0 at A and on the ray from v2 turned by 180° − C.
  const h2 = h1 + (180 - C) * d2r;
  const [ux, uy] = [Math.cos(A * d2r), Math.sin(A * d2r)];
  const [wx, wy] = [Math.cos(h2), Math.sin(h2)];
  // d·u = v2 + t·w  →  solve for d.
  const det = ux * -wy - -wx * uy;
  const d = (v2[0] * -wy - -wx * v2[1]) / det;
  return [[0, 0], v1, v2, [d * ux, d * uy]];
}

/** Corners in drawing order, x right, y up, any scale (normalised below). */
const RAW: Record<QuadForm, { kind: ShapeKind; corners: QuadPt[] }> = {
  square: {
    kind: 'square',
    corners: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
  // The near-miss rectangle: sides 3 and 2 (a third shorter).
  'rect-3-2': {
    kind: 'rectangle',
    corners: [
      [0, 0],
      [3, 0],
      [3, 2],
      [0, 2],
    ],
  },
  'rhombus-60': {
    kind: 'rhombus',
    corners: [
      [0, 0],
      [1, 0],
      [1 + Math.cos(60 * d2r), Math.sin(60 * d2r)],
      [Math.cos(60 * d2r), Math.sin(60 * d2r)],
    ],
  },
  // The near-miss rhombus: corners 70° and 110°.
  'rhombus-70': {
    kind: 'rhombus',
    corners: [
      [0, 0],
      [1, 0],
      [1 + Math.cos(70 * d2r), Math.sin(70 * d2r)],
      [Math.cos(70 * d2r), Math.sin(70 * d2r)],
    ],
  },
  // Base 2, legs 1.4 at 70° (top about 1.04): legs a quarter shorter than the base and longer
  // than the top.
  'trapezoid-iso': {
    kind: 'trapezoid',
    corners: [
      [0, 0],
      [2, 0],
      [2 - 1.4 * Math.cos(70 * d2r), 1.4 * Math.sin(70 * d2r)],
      [1.4 * Math.cos(70 * d2r), 1.4 * Math.sin(70 * d2r)],
    ],
  },
  // Top corner 66°, bottom 44°, side corners 125°: the short pair about a third shorter.
  kite: {
    kind: 'kite',
    corners: [
      [0, 1 / Math.tan(33 * d2r)],
      [-1, 0],
      [0, -1 / Math.tan(22 * d2r)],
      [1, 0],
    ],
  },
  // No parallel sides (no two neighbouring corners within 15° of adding to 180°), corners 50°,
  // 115°, 125° and 70° (never so wide that it reads as a triangle), every side at least a quarter
  // from the others.
  quad: { kind: 'quadrilateral', corners: quadFromAngles(1.3, 0.65, [50, 115, 125]) },
};

const dist = (a: QuadPt, b: QuadPt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The centre and radius of the smallest circle holding the corners (a 4-point brute force). */
function enclosing(pts: readonly QuadPt[]): { c: QuadPt; r: number } {
  const holds = (c: QuadPt, r: number) => pts.every((p) => dist(c, p) <= r + 1e-9);
  let best: { c: QuadPt; r: number } | null = null;
  const consider = (c: QuadPt) => {
    const r = Math.max(...pts.map((p) => dist(c, p)));
    if (holds(c, r) && (!best || r < best.r)) best = { c, r };
  };
  for (let i = 0; i < pts.length; i += 1) {
    for (let j = i + 1; j < pts.length; j += 1) {
      const a = pts[i] as QuadPt;
      const b = pts[j] as QuadPt;
      consider([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      for (let k = j + 1; k < pts.length; k += 1) {
        const c = pts[k] as QuadPt;
        // Circumcentre of a, b, c.
        const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
        if (Math.abs(d) < 1e-12) continue;
        const a2 = a[0] ** 2 + a[1] ** 2;
        const b2 = b[0] ** 2 + b[1] ** 2;
        const c2 = c[0] ** 2 + c[1] ** 2;
        consider([
          (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d,
          (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d,
        ]);
      }
    }
  }
  return best as unknown as { c: QuadPt; r: number };
}

/** Corners centred, scaled to QUAD_R, y flipped to y down (SVG). */
function normalise(corners: readonly QuadPt[]): QuadPt[] {
  const { c, r } = enclosing(corners);
  const k = QUAD_R / r;
  return corners.map(([x, y]) => [(x - c[0]) * k, -(y - c[1]) * k] as const);
}

/** Each form's kind and corners (design units, y down, centred on the enclosing circle). */
export const QUAD_GEOMETRY: Record<QuadForm, { kind: ShapeKind; points: QuadPt[] }> =
  Object.fromEntries(
    Object.entries(RAW).map(([f, v]) => [f, { kind: v.kind, points: normalise(v.corners) }]),
  ) as Record<QuadForm, { kind: ShapeKind; points: QuadPt[] }>;

/** Inside angle at each corner, degrees. */
export function quadAngles(points: readonly QuadPt[]): number[] {
  const n = points.length;
  return points.map((b, i) => {
    const a = points[(i - 1 + n) % n] as QuadPt;
    const c = points[(i + 1) % n] as QuadPt;
    const dot = (a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1]);
    return Math.acos(Math.max(-1, Math.min(1, dot / (dist(a, b) * dist(b, c))))) / d2r;
  });
}

/** Side i runs from corner i to corner i + 1. */
export function quadSides(points: readonly QuadPt[]): number[] {
  return points.map((p, i) => dist(p, points[(i + 1) % points.length] as QuadPt));
}

/** How the equal sides of a quadrilateral pair up (what its tick marks show). */
export type QuadSidePattern = 'all' | 'opposite-pairs' | 'adjacent-pairs' | 'one-pair' | 'none';

export interface QuadMarks {
  /** Corners drawn with a square-corner box. */
  squareCorners: number[];
  /** Tick marks on each side: 0 (a length no other side has), 1 or 2. */
  ticks: number[];
  pattern: QuadSidePattern;
}

/** Sides within this fraction of each other count as the same length (exact forms: ~1e-15). */
const SAME = 1e-6;

/**
 * The marks a form is drawn with: a box at each square corner (90° to within 0.5°), and ticks on
 * sides of the same length, one tick on the shorter group of equal sides and two on the longer
 * (as textbooks tell two pairs apart). A side with no equal partner has none.
 */
export function quadMarks(points: readonly QuadPt[]): QuadMarks {
  const squareCorners = quadAngles(points)
    .map((a, i) => (Math.abs(a - 90) < 0.5 ? i : -1))
    .filter((i) => i >= 0);
  const lens = quadSides(points);
  const groups: { len: number; sides: number[] }[] = [];
  lens.forEach((l, i) => {
    const g = groups.find((x) => Math.abs(x.len - l) <= SAME * Math.max(x.len, l));
    if (g) g.sides.push(i);
    else groups.push({ len: l, sides: [i] });
  });
  const paired = groups.filter((g) => g.sides.length > 1).sort((a, b) => a.len - b.len);
  const ticks = lens.map(() => 0);
  paired.forEach((g, gi) => {
    for (const s of g.sides) ticks[s] = gi + 1;
  });
  let pattern: QuadSidePattern = 'none';
  if (paired.length === 1 && paired[0]?.sides.length === 4) pattern = 'all';
  else if (paired.length === 2) {
    const [a, b] = paired[0]?.sides ?? [0, 0];
    pattern = Math.abs((a as number) - (b as number)) === 2 ? 'opposite-pairs' : 'adjacent-pairs';
  } else if (paired.length === 1) pattern = 'one-pair';
  return { squareCorners, ticks, pattern };
}

/** A form's sort props: square corners, all sides equal, pairs of parallel sides. */
export function quadAttributes(form: QuadForm): {
  kind: ShapeKind;
  rightAngles: number;
  equalSides: boolean;
  parallelPairs: number;
  pattern: QuadSidePattern;
} {
  const g = QUAD_GEOMETRY[form];
  const m = quadMarks(g.points);
  const p = g.points;
  let parallelPairs = 0;
  for (let i = 0; i < 2; i += 1) {
    const a = p[i] as QuadPt;
    const b = p[i + 1] as QuadPt;
    const c = p[i + 2] as QuadPt;
    const d = p[(i + 3) % 4] as QuadPt;
    const cross = (b[0] - a[0]) * (c[1] - d[1]) - (b[1] - a[1]) * (c[0] - d[0]);
    if (Math.abs(cross) < 1e-6 * dist(a, b) * dist(c, d)) parallelPairs += 1;
  }
  return {
    kind: g.kind,
    rightAngles: m.squareCorners.length,
    equalSides: m.pattern === 'all',
    parallelPairs,
    pattern: m.pattern,
  };
}

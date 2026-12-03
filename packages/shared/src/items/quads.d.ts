import type { QuadForm, ShapeKind } from './core';
export type QuadPt = readonly [number, number];
/** The circle every grade 3 quadrilateral fits (design units, about its centre). */
export declare const QUAD_R = 36;
/** Each form's kind and corners (design units, y down, centred on the enclosing circle). */
export declare const QUAD_GEOMETRY: Record<QuadForm, {
    kind: ShapeKind;
    points: QuadPt[];
}>;
/** Inside angle at each corner, degrees. */
export declare function quadAngles(points: readonly QuadPt[]): number[];
/** Side i runs from corner i to corner i + 1. */
export declare function quadSides(points: readonly QuadPt[]): number[];
/** How the equal sides of a quadrilateral pair up (what its tick marks show). */
export type QuadSidePattern = 'all' | 'opposite-pairs' | 'adjacent-pairs' | 'one-pair' | 'none';
export interface QuadMarks {
    /** Corners drawn with a square-corner box. */
    squareCorners: number[];
    /** Tick marks on each side: 0 (a length no other side has), 1 or 2. */
    ticks: number[];
    pattern: QuadSidePattern;
}
/**
 * The marks a form is drawn with: a box at each square corner (90° to within 0.5°), and ticks on
 * sides of the same length, one tick on the shorter group of equal sides and two on the longer
 * (as textbooks tell two pairs apart). A side with no equal partner has none.
 */
export declare function quadMarks(points: readonly QuadPt[]): QuadMarks;
/** A form's sort props: square corners, all sides equal, pairs of parallel sides. */
export declare function quadAttributes(form: QuadForm): {
    kind: ShapeKind;
    rightAngles: number;
    equalSides: boolean;
    parallelPairs: number;
    pattern: QuadSidePattern;
};
//# sourceMappingURL=quads.d.ts.map
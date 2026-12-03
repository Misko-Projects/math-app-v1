export type CutShape = 'circle' | 'rect' | 'square' | 'bar' | 'loaf' | 'grid';
export type PictureShape = 'circle' | 'rect' | 'bar' | 'loaf';
/** An axis-aligned part of a rectangle-like whole, in unit-box coordinates. */
export interface RectPart {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}
/** A sector of a circle: from `a0` to `a1` degrees clockwise from 12 o'clock (a0 < a1 ≤ a0 + 360). */
export interface SectorPart {
    a0: number;
    a1: number;
}
/**
 * A guided cut line (03 §5.5 "guided cuts snap to symmetric lines"): a full-length vertical (`v`,
 * at x) or horizontal (`h`, at y) line across a rectangle-like whole, or the radii a circle cut adds
 * (two for a diameter, one for a radius).
 */
export type GuidedLine = {
    kind: 'v';
    at: number;
} | {
    kind: 'h';
    at: number;
} | {
    kind: 'radii';
    angles: number[];
};
/** Normalises an angle to [0, 360). */
export declare function normAngle(a: number): number;
/** Whether a grid of `cols × rows` cells can be cut into `parts` equal strips along cell lines. */
export declare function gridStrips(parts: number, gridSize: readonly [number, number]): 'v' | 'h' | null;
/**
 * The guided cut lines for `parts` equal parts, numbered from 0 (the solution's `cut {line}`
 * indices; their count is `cutLines` in generators/frac/partition.ts). A circle: diameters for an
 * even count, radii for an odd one, from 12 o'clock. A rect or square in fourths: the cross
 * (vertical, then horizontal). A grid: strips along cell lines. Anything else: parallel vertical
 * lines (a strip, a loaf's slices).
 */
export declare function guidedLines(shape: CutShape, parts: number, gridSize?: readonly [number, number]): GuidedLine[];
export declare const rectArea: (r: RectPart) => number;
/** Reading order: top to bottom, then left to right. */
export declare function sortRects<T extends RectPart>(rs: readonly T[]): T[];
/**
 * Splits every part the line crosses (or only `only`, a part index, for a cut inside one part).
 * Each new part keeps the rest of its part's fields (a shaded part's halves stay shaded).
 */
export declare function splitRects<T extends RectPart>(rs: readonly T[], dir: 'v' | 'h', at: number, only?: number): T[];
/** The index of the part that holds a point (x, y) of the unit box, or -1. */
export declare function rectAt(rs: readonly RectPart[], x: number, y: number): number;
export declare const sectorArea: (s: SectorPart) => number;
/**
 * The sectors a set of radii cut a circle into, clockwise from 12 o'clock. Fewer than two radii
 * leave the circle whole (one radius is only a slit).
 */
export declare function sectorsOf(radii: readonly number[]): SectorPart[];
/** The index of the sector that holds an angle (clockwise from 12 o'clock), or -1. */
export declare function sectorAt(ss: readonly SectorPart[], angle: number): number;
/**
 * Relative sizes for parts that are not equal. Every prefix of two or more holds a part at least
 * 1.8 times another, so an unequal picture always looks unequal.
 */
export declare const UNEQUAL_WEIGHTS: readonly [1.8, 1, 1.4, 0.6, 1.2, 0.8, 1.6, 0.7, 1.1, 0.9, 1.5, 0.65];
/** A circle's chord split: the line x = `offset` (unit radius, centre 0), left piece first. */
export interface ChordSplit {
    offset: number;
}
/** The off-centre chord used for two unequal "halves" of a circle (x = 0.42 of the radius). */
export declare const UNEQUAL_CHORD: ChordSplit;
/** Area share of the part of a unit circle left of the chord x = d (−1 < d < 1). */
export declare function chordLeftShare(d: number): number;
export type FractionPicture = {
    shape: 'circle';
    kind: 'sectors';
    sectors: SectorPart[];
} | {
    shape: 'circle';
    kind: 'chord';
    chord: ChordSplit;
} | {
    shape: 'rect' | 'bar' | 'loaf';
    kind: 'rects';
    rects: RectPart[];
};
/**
 * The parts of a `fraction` picture (03 §5.1). Equal parts are the guided cut of the whole, so
 * they are exactly equal by construction; parts that are not equal use UNEQUAL_WEIGHTS (a rect in
 * fourths: an off-centre cross; a circle in two: an off-centre chord), so they are visibly unequal
 * and there are still exactly `parts` of them. Parts are in reading order (circle: clockwise
 * from 12 o'clock); the first `shaded` are the filled ones.
 */
export declare function fractionPicture(shape: PictureShape, parts: number, equalParts: boolean): FractionPicture;
/** Each part's share of the whole's area, in part order (the chord split: left piece, right piece). */
export declare function pictureShares(p: FractionPicture): number[];
//# sourceMappingURL=fraction-geometry.d.ts.map
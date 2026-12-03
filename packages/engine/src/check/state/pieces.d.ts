export type Vec = [number, number];
export declare const PIECE_CORNERS: Record<string, Vec[]>;
/** The smallest turn (degrees) that maps the piece onto itself. */
export declare const PIECE_SYMMETRY: Record<string, number>;
export interface Placement {
    kind: string;
    at: Vec;
    rot: number;
}
export declare function placeCorners(p: Placement): Vec[] | undefined;
export declare function signedArea(p: Vec[]): number;
export declare const area: (p: Vec[]) => number;
/**
 * Sutherland–Hodgman: the part of `subject` (any simple polygon) inside the convex polygon `clip`.
 * The area of the result is the area of the intersection.
 */
export declare function clipConvex(subject: Vec[], clip: Vec[]): Vec[];
export declare const overlapArea: (subject: Vec[], convex: Vec[]) => number;
/** Share of the outline a placement may leave uncovered, and of a piece that may overlap (03 §5.5). */
export declare const FILL_TOLERANCE = 0.02;
/**
 * Whether the placements cover the outline (03 §5.5 compose.fill): every piece inside it (at most 2%
 * of the piece outside), no overlap (all pairwise overlaps together at most 2% of the outline, and
 * each at most 2% of the smaller piece), and at most 2% of the outline uncovered.
 *
 * Coverage is the exact area of the union of the pieces inside the outline (`unionInside`), not the
 * sum of the pieces' areas: pieces that each poke a little outside or overlap a little can add up
 * to the outline's area while leaving part of it bare. The overlap limits read the whole overlap.
 */
export declare function coversOutline(outline: Vec[], placed: Placement[]): boolean;
/**
 * The exact area of (p1 ∪ … ∪ pn) ∩ outline for convex pieces, by inclusion–exclusion over every
 * non-empty subset S: Σ (−1)^(|S|+1) |outline ∩ ⋂S|. Clipping the outline by each convex piece of S
 * in turn gives outline ∩ ⋂S (Sutherland–Hodgman keeps the area right for a concave subject). A
 * subset whose intersection is already empty is skipped together with all its supersets, so the
 * work follows the pieces that really overlap: a tiling (neighbours share only edges) tries each
 * pair once and goes no deeper, O(n²) clips for n pieces. `coversOutline` rejects heavy overlap
 * before calling this.
 */
export declare function unionInside(outline: Vec[], pieces: readonly Vec[][]): number;
//# sourceMappingURL=pieces.d.ts.map
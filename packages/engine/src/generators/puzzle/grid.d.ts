import type { ParamValues } from '@number-island/shared';
import type { Rng } from '../../rng';
import type { GeneratorDef } from '../types';
type Cell = [number, number];
/** Hundred-chart puzzle pieces: [row, column] offsets from the anchor cell. */
export declare const PIECES: Readonly<Record<string, readonly Cell[]>>;
/** The hundred-chart cells (1–99) of a piece anchored at `at`, ascending; null when it does not fit. */
export declare function pieceCells(piece: string, at: number): number[] | null;
/** The six sum-triangle cells on a 3 × 5 grid. */
export declare const TRIANGLE: Readonly<Record<'T' | 'L' | 'R' | 'BL' | 'B' | 'BR', Cell>>;
type Spot = keyof typeof TRIANGLE;
/** The blank cells of each blank set; each is solvable one side at a time. */
export declare const BLANKS: Readonly<Record<string, readonly Spot[]>>;
export declare function triangleValues(p: ParamValues): Record<Spot, number>;
/** Whether repeatedly solving a side with one blank fills every blank. */
export declare function solvesBySides(blanks: readonly Spot[]): boolean;
/** A snake path through every cell of a rows × cols grid, from a corner, by rows or by columns. */
export declare function snakePath(rows: number, cols: number, rng: Rng): Cell[];
export declare const puzzleGrid: GeneratorDef;
/**
 * The order a sum triangle's blanks are solved in: repeatedly the first side (in `SIDES` order,
 * which is the `line-sum` order) with exactly one blank left, and that blank. Throws when the
 * blanks cannot be solved one side at a time (`accepts` never builds such a puzzle).
 */
export declare function triangleOrder(blanks: readonly Spot[]): {
    side: number;
    spot: Spot;
}[];
/**
 * The order a number path's blanks are filled in, as path indices: each one next to a known cell.
 * Blanks after a known cell count on in path order; blanks before the first given count back from
 * it (PR #84 review round 2: filling path order put the first cell before the number it comes
 * from).
 */
export declare function pathOrder(blank: readonly boolean[]): number[];
export {};
//# sourceMappingURL=grid.d.ts.map
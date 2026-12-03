import type { StateChecker } from './types';
export type Cell = [number, number];
/** Piece sizes (cells) on the shape-fill grid. */
export declare const GRID_PIECES: Record<string, number>;
/** Whether the cells can be paired into side-by-side dominoes. */
export declare function pairsUp(cells: Cell[]): boolean;
/**
 * Every distinct fill (as label grids, joined to strings) of `cells` with exactly `rects`
 * rectangles and squares for the rest, up to `cap`.
 */
export declare function shapeFills(cells: Cell[], rects: number, rows: number, cols: number, cap?: number): string[][][];
export declare const puzzleSatisfies: StateChecker;
//# sourceMappingURL=puzzle.satisfies.d.ts.map
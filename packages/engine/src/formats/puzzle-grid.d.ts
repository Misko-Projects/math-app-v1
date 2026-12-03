import { type AnswerSpec, type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'puzzle-grid'>;
export type PuzzleValue = number | string;
export interface PuzzleGridState extends FormatState<'puzzle-grid'> {
    /** rows × cols: a puzzle cell's value ('' while a blank is empty), '' outside the puzzle. */
    fill: PuzzleValue[][];
    highlightedCage: string | null;
    checkedLine: number | null;
}
/** Blank cells in reading order. */
export declare function puzzleBlanks(c: Config): {
    r: number;
    c: number;
}[];
export declare const PUZZLE_VARIANTS: readonly ["number-path", "sum-triangle", "all-ways", "shape-fill", "cage-sum", "magic-square", "missing-digit", "rect-ways"];
export type PuzzleVariant = (typeof PUZZLE_VARIANTS)[number];
/** The grid sizes each variant is drawn at: [fewest, most] rows and columns. */
export declare const PUZZLE_GRID: Readonly<Record<PuzzleVariant, {
    rows: readonly [number, number];
    cols: readonly [number, number];
}>>;
/** A missing-digit puzzle's cells hold digits. */
export declare const DIGITS: readonly number[];
/** Every number in a number puzzle (a given, a tray number, a sum) is a whole number up to this. */
export declare const PUZZLE_NUMBER_MAX = 99;
/** The tray holds at most this many cards. */
export declare const PUZZLE_PALETTE_MAX = 14;
/** A KenKen cage has at most this many cells (its label sits in one of them). */
export declare const PUZZLE_CAGE_CELLS_MAX = 4;
/** A number path counts on by a whole number up to this. */
export declare const PUZZLE_STEP_MAX = 10;
export type GridCell = readonly [number, number];
/** The six sum-triangle cells on the 3 × 5 grid, and its sides in `line-sum` order. */
export declare const TRIANGLE_CELLS: readonly GridCell[];
export declare const TRIANGLE_SIDES: readonly (readonly GridCell[])[];
/** A straight line of a grid that a sum can be printed at the end of. */
export type PuzzleLine = {
    kind: 'row';
    index: number;
} | {
    kind: 'col';
    index: number;
} | {
    kind: 'diagonal';
} | {
    kind: 'anti-diagonal';
};
/**
 * The straight line a `line-sum` runs along: every puzzle cell of one row or one column (two or
 * more), or a whole diagonal of a square grid; undefined for any other set of cells.
 */
export declare function puzzleLine(c: Pick<Config, 'rows' | 'cols' | 'cells'>, line: readonly GridCell[]): PuzzleLine | undefined;
/**
 * The cells paired into side-by-side rectangles, as many as can be (a maximum matching on the
 * checkerboard graph), and the cells left over. Every cell pairs up exactly when `alone` is empty,
 * which is the checker's `pairsUp`. The widget draws these pairs as the rectangles.
 */
export declare function rectanglePairs(list: readonly GridCell[]): {
    pairs: [GridCell, GridCell][];
    alone: GridCell[];
};
/** The rule a fill does not meet, and the cells to look at again. */
export interface PuzzleMark {
    kind: 'row' | 'col' | 'cage' | 'line' | 'step' | 'ways' | 'pieces' | 'pairs';
    cells: GridCell[];
    /** The index of the constraint in `config.constraints` (none for `ways` and `pairs`). */
    constraint?: number;
}
/** A column sum's row `row`, its digits read left to right as one number. */
export declare function rowNumber(c: Pick<Config, 'cols'>, fill: readonly (readonly PuzzleValue[])[], row: number): number;
/**
 * The first rule of the puzzle that `fill` does not meet, or null when it meets them all. A rule
 * is read only where its cells are filled, so on a fill with every blank filled from the tray
 * null means exactly what `puzzle.satisfies` accepts (`answerIssues` holds the checker's target
 * to this config; a property test holds the two readings together on every shipped template).
 * The widget shows the mark at the grid after a Check that left a rule unmet.
 */
export declare function puzzleUnmet(c: Config, fill: readonly (readonly PuzzleValue[])[]): PuzzleMark | null;
/**
 * Why an item's answer is not the one this config asks for (FormatModel.answerIssues): the
 * answer is `puzzle.satisfies`, and its target is this config's own puzzle: the same variant,
 * size, cells (a number path in path order), givens, rules and tray. The widget reads the rules
 * from the config (`puzzleUnmet`), so its mark and the checker never disagree.
 */
export declare function puzzleAnswerIssues(c: Config, answer: AnswerSpec): string[];
export declare const puzzleGrid: FormatModel<'puzzle-grid', PuzzleGridState>;
export {};
//# sourceMappingURL=puzzle-grid.d.ts.map
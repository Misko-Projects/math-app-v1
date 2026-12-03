import type { LessonStep, ParamValues, ResponseValue } from '@number-island/shared';
import type { Rng } from '../../rng';
type Cell = [number, number];
/** Every 3 × 3 square of the digits 1–3 with each digit once in every row and column (12). */
export declare const SQUARES3: readonly (readonly (readonly number[])[])[];
/**
 * Cage layouts of the 3 × 3 grid, a letter per cell in reading order. Every cage touches, has 2
 * or 3 cells, and no cage is a whole row or column (its sum would always be 6 and tell nothing).
 */
export declare const CAGE_LAYOUTS: readonly string[];
/** The cells shown when `givens` > 0, in order. */
export declare const GIVEN_ORDER: readonly Cell[];
export declare const CAGE_GIVENS_MAX: number;
export declare function cagesOf(layout: string): Map<string, Cell[]>;
/** The squares that fit a layout's cage sums (from `square`) and its first `givens` cells. */
export declare function cageSolutions(squareIdx: number, layout: string, givens: number): number[];
export declare const digitsOf: (p: ParamValues) => number[];
/** The digits in the order that makes the wanted number: biggest first for the biggest. */
export declare function digitOrder(p: ParamValues): number[];
export declare const numberOf: (ds: readonly number[]) => number;
export declare const CLUE_SETS: readonly ["fives", "near"];
export type ClueSet = (typeof CLUE_SETS)[number];
/** The mystery number of a clue puzzle. */
export declare function mystery(p: ParamValues): number;
/** Each clue as a test over a candidate (1–100), in the order the prompt says them. */
export declare function clueTests(p: ParamValues): ((k: number) => boolean)[];
/** The numbers 1–100 that pass every clue but the `skip`-th (none skipped: −1). */
export declare function clueCandidates(p: ParamValues, skip?: number): number[];
export declare const K02_VARIANTS: readonly ["cage-sum", "digit-cards", "clues"];
export type K02Variant = (typeof K02_VARIANTS)[number];
export declare const isK02Variant: (v: string) => v is K02Variant;
export declare function k02Accepts(p: ParamValues, format: string): boolean;
export interface K02Build {
    vars: Record<string, string | number>;
    math: Record<string, number>;
    widget: any;
    answer: any;
}
export declare function k02Build(p: ParamValues, format: string, rng: Rng): K02Build;
/** The solved 3 × 3 grid of a cage puzzle. */
export declare function cageFill(p: ParamValues): number[][];
/**
 * The cage puzzle's fill order: repeatedly the first cage with one empty box (its sum gives it),
 * else the first row or column with one empty box (it needs the digit missing there).
 */
export declare function cageOrder(p: ParamValues): {
    cell: Cell;
    by: 'cage' | 'line' | 'try';
    id: string;
}[];
export declare function k02Solution(p: ParamValues, w: any): LessonStep[];
export declare function k02Example(p: ParamValues): ResponseValue | null;
export declare const K02_NARRATION: string[];
export {};
//# sourceMappingURL=k02.d.ts.map
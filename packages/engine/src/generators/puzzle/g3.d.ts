import type { LessonStep, ParamValues, ResponseValue } from '@number-island/shared';
import type { Rng } from '../../rng';
type Cell = [number, number];
export declare const G3_VARIANTS: readonly ["rect-ways", "missing-digit"];
export type G3Variant = (typeof G3_VARIANTS)[number];
export declare const isG3Variant: (v: string) => v is G3Variant;
/** The board array-build gives a garden: always 10 × 10, so its size tells nothing. */
export declare const GARDEN_BOARD = 10;
/** The puzzle-grid rows (one a rectangle): 2 to 4. */
export declare const RECT_WAYS_MAX = 4;
/** Every rectangle of area `area`, as [shorter, longer] side, shortest first. */
export declare function rectanglesOfArea(area: number): Cell[];
/** The rectangles that fit the garden board (both sides at most 10). */
export declare const boardRectangles: (area: number) => Cell[];
/** Every factor of `area`, smallest first (the tray of a rect-ways puzzle). */
export declare const factorsOf: (area: number) => number[];
/** The rectangles listed as found on array-build: the first `found` that fit, fewest rows first. */
export declare function foundGardens(p: ParamValues): Cell[];
/** The digits of `n`, written in `width` places (leading zeros if it is shorter). */
export declare const digitsIn: (n: number, width: number) => number[];
/** The three rows of a column sum: a, b and the result. */
export declare function columnRows(p: ParamValues): [number, number, number];
/** Whether a column needs a ten carried into the next one (+) or a ten traded from it (−). */
export declare function regroups(p: ParamValues): boolean[];
/**
 * Which cell of each column is missing (the row, or -1): drawn once per item, or pinned by
 * `pattern` (a character a column: 0, 1 or 2 for the row, - for none; misconception examples).
 */
export declare function blankRows(p: ParamValues, rng: Rng): number[];
export declare function g3Accepts(p: ParamValues, format: string): boolean;
export interface G3Build {
    vars: Record<string, string | number>;
    math: Record<string, number>;
    widget: any;
    answer: any;
}
export declare function g3Build(p: ParamValues, format: string, rng: Rng): G3Build;
export declare function g3Solution(p: ParamValues, w: any): LessonStep[];
export declare function g3Example(p: ParamValues, format: string): ResponseValue;
export declare const G3_NARRATION: string[];
export {};
//# sourceMappingURL=g3.d.ts.map
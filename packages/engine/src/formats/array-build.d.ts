import { type AnswerSpec, type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'array-build'>;
export interface ArrayBuildState extends FormatState<'array-build'> {
    rows: number;
    cols: number;
    /** `split`: the split line sits after this column (1 … cols − 1). */
    split: number | null;
    value: number | null;
    /** Row highlight from `count-rows` / `skip-count-rows`. */
    counting: 'rows' | 'skip' | null;
}
/**
 * The supported domain (U04 #13). Fixed numbers, the same in every widget area and age mode: a
 * board of ARRAY_SIDE_MAX rows and columns draws every sprite at least 22 px wide in the smallest
 * widget area (906 × 373).
 */
export declare const ARRAY_SIDE_MAX = 10;
/** `new-way` lists at most this many rectangles already found (one line of numerals). */
export declare const ARRAY_FOUND_MAX = 2;
/**
 * The largest number the answer control offers (`read`, `split`): from the board's size, never
 * from the answer. 0 to 20 for a board of at most 20 cells, otherwise 0 to 100.
 */
export declare function arrayAnswerMax(c: Pick<Config, 'maxRows' | 'maxCols'>): number;
/**
 * Why an item's answer is not the one this config asks for (FormatModel.answerIssues): `read`
 * answers rows × cols as a number; `split` and `build-dims` are checked by `array.dims` with this
 * config's rows, cols and orientation rule; `build-total` and `new-way` by `array.area` with this
 * config's total and found list.
 */
export declare function arrayAnswerIssues(c: Config, answer: AnswerSpec): string[];
/** Every rectangle (rows ≤ maxRows, cols ≤ maxCols) of area `total`, as [rows, cols]. */
export declare function rectanglesOf(c: Config, total: number): [number, number][];
/** Whether [r, c] (either way round) is among the rectangles already found. */
export declare function alreadyFound(found: readonly [number, number][] | undefined, r: number, c: number): boolean;
export declare const arrayBuild: FormatModel<'array-build', ArrayBuildState>;
export {};
//# sourceMappingURL=array-build.d.ts.map
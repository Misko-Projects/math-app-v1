import { type AnswerSpec, type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'area-tiles'>;
export interface Split {
    dir: 'v' | 'h';
    at: number;
}
export interface AreaTilesState extends FormatState<'area-tiles'> {
    /** Row-major tile flags, one per cell. */
    tiles: boolean[];
    /** Split lines, in the order drawn. */
    splits: Split[];
    labelled: string[];
    value: number | null;
}
/**
 * The supported domain (U04 #13). Fixed numbers, the same in every widget area and age mode: a
 * region to read (`count`, `multiply`) is at most AREA_SIDE_MAX squares each way; a region the
 * child works on (`tile`, `decompose`, `partition`) at most AREA_WORK_W_MAX wide and
 * AREA_WORK_H_MAX tall, so every unit square is drawn at least 22 px (to read) or 40 px (to work
 * on) in the smallest widget area (906 × 373).
 */
export declare const AREA_SIDE_MAX = 10;
export declare const AREA_WORK_W_MAX = 10;
export declare const AREA_WORK_H_MAX = 6;
/** Whether the child works on the region (lays tiles or draws lines) before answering. */
export declare const areaWorked: (mode: Config["mode"]) => boolean;
/**
 * The largest number the answer control offers: from the region's box, never from the answer.
 * 0 to 20 for a box of at most 20 squares, otherwise 0 to 100.
 */
export declare function areaAnswerMax(c: Pick<Config, 'region'>): number;
/**
 * Why an item's answer is not the one this config asks for (FormatModel.answerIssues): `count`
 * and `multiply` answer the region's area as a number; `tile` and `decompose` are checked by
 * `tiles.cover` over this region with `value` its area; `partition` by `array.dims` with this
 * region's rows and columns (a turned partition cannot be drawn, so the orientation rule is free).
 */
export declare function areaAnswerIssues(c: Config, answer: AnswerSpec): string[];
/** The area of a mask: its '1' cells. */
export declare const maskArea: (mask: string) => number;
/** Whether the mask fills its whole w × h box. */
export declare const isRectangle: (mask: string) => boolean;
/**
 * The pieces full-length split lines cut a region into: connected groups of region cells that
 * no line separates, each as its list of [r, c] cells.
 */
export declare function regionPieces(w: number, h: number, mask: string, splits: readonly Split[]): [number, number][][];
/** Whether the mask has a cell in its first and last row and column (no empty margin). */
export declare function fillsBox(w: number, h: number, mask: string): boolean;
/** Whether a piece's cells fill their bounding box (the piece is a rectangle). */
export declare function isRectPiece(cells: readonly [number, number][]): boolean;
export declare const areaTiles: FormatModel<'area-tiles', AreaTilesState>;
export {};
//# sourceMappingURL=area-tiles.d.ts.map
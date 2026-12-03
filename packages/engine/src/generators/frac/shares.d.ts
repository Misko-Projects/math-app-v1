import type { GridPartsSpec } from '@number-island/shared';
import type { GeneratorDef } from '../types';
/** A part: a rectangle `w` × `h` squares at column `c`, row `r`. */
type Rect = [c: number, r: number, w: number, h: number];
interface Cut {
    cols: number;
    rows: number;
    rects: Rect[];
}
/** Equal parts that look different (squares and bars of the same number of squares). */
export declare const SHARE_CUTS: readonly Cut[];
/** Parts that are not equal: on the same grids, sizes that differ by at least one square. */
export declare const UNEQUAL_CUTS: readonly Cut[];
/** The squares of each part, in the picture's order. */
export declare const partSizes: (g: GridPartsSpec) => number[];
/** The grid-parts picture of a cut, mirrored left to right when asked; parts in reading order. */
export declare function sharePicture(cut: Cut, mirror: boolean): GridPartsSpec;
export declare const fracShares: GeneratorDef;
export {};
//# sourceMappingURL=shares.d.ts.map
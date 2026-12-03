import type { ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
/** The most shaded parts a same-numerator item shows (03 §3.11 FRA.13; num < every den). */
export declare const MAX_SAME_NUM = 3;
/** Denominators whose pieces are whole 24ths, so piece sizes are integers. */
export declare const PIECE_DENS: readonly [2, 3, 4, 6, 8];
/** Piece size in 24ths of the whole. */
export declare const pieceSize: (den: number) => number;
/** The dens an item compares (den3 = 0: two). With `sameDen` every whole has `den`. */
export declare function itemDens(p: ParamValues): number[];
/** The shaded parts of each whole an item compares: `num` each, or with `sameDen` num, num2 (num3). */
export declare function itemNums(p: ParamValues): number[];
/** A fraction's size in 24ths of the whole. */
export declare const fractionSize: (num: number, den: number) => number;
/**
 * Closeness of the hardest pair of sizes: smaller ÷ larger of the two closest different values (0
 * when none differ). For one part of each whole this is denRatio.
 */
export declare function sizeRatio(values: readonly number[]): number;
/**
 * Closeness of the hardest pair: smaller ÷ larger denominator of the two closest wholes (0 when
 * two are equal, which the `equal` feature weighs instead). 2 and 4 → 0.5; 6 and 8 → 0.75.
 */
export declare function denRatio(dens: readonly number[]): number;
export declare const fracCompare: GeneratorDef;
/** Which side of one half (or of 1) a/b is: −1 below, 0 at, 1 above. */
export declare function benchSide(num: number, den: number, bench: 'half' | 'one'): -1 | 0 | 1;
//# sourceMappingURL=compare.d.ts.map
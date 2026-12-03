import type { GeneratorDef } from '../types';
/**
 * start, then `length` more terms. The first `tens` steps are tens and the rest `step` (34, 44, 54,
 * 55, 56 for tens 2, step 1, length 4).
 */
export declare function sequenceTerms(start: number, step: number, dir: number, length: number, tens?: number): number[];
/**
 * The one hundred chart (03 §5.5: first 0, 1, 101, 201, …; 10 rows, or 12 for 1–120) that shows
 * every number from lo to hi, or null when no single chart does.
 */
export declare function chartFor(lo: number, hi: number): {
    first: number;
    rows: number;
} | null;
/** The `groups` picture (CNT.11): at most this many plates, each of at most this many objects. */
export declare const MAX_PLATES = 6;
export declare const MAX_PER_PLATE = 5;
declare const HIDE: readonly ["last", "all-after", "between"];
type Hide = (typeof HIDE)[number];
/** The terms a number-pad or hundred-chart item hides (03 §5.6 `hide`). */
export declare function hiddenTerms(terms: number[], hide: Hide): number[];
export declare const countSequence: GeneratorDef;
export {};
//# sourceMappingURL=sequence.d.ts.map
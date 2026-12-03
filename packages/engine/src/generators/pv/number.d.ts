import { type ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
export declare const PV_MODES: readonly ["auto", "build", "read", "write", "words", "expanded", "digit-value", "exact"];
export type PvMode = (typeof PV_MODES)[number];
export declare const PV_ZEROS: readonly ["any", "none", "internal", "trailing", "some"];
/** The digits of n, ones first (0 → [0]). */
export declare function digitsOf(n: number): number[];
/** A 0 digit with a non-zero digit to its right (305, 1,045); 340 and 300 have none. */
export declare function zeroInternal(n: number): boolean;
/** Ends in a zero (60, 450, 300). */
export declare function zeroTrailing(n: number): boolean;
export declare function zerosMatch(n: number, zeros: string): boolean;
/**
 * How many units of each place the item shows, ones first: the digits, or with `nonCanonical` one
 * unit of the lowest non-zero place above the ones broken into ten of the place below
 * (34 → 2 tens 14 ones; 305 → 2 hundreds 10 tens 5 ones; 340 → 3 hundreds 3 tens 10 ones).
 */
export declare function placeCounts(n: number, nonCanonical: boolean): number[];
/** The non-zero expanded-form terms, largest place first (345 → 300, 40, 5; 34 regrouped → 20, 14). */
export declare function expandedTerms(counts: readonly number[]): {
    place: number;
    value: number;
}[];
/**
 * The mode an item uses: `auto` (the default) is the format's natural task: build on base-ten-build,
 * tenframe-fill and rekenrek, the expanded form to the number on expanded-form, find the number
 * from its tens and ones (write) on the hundred chart, and read a picture on the others.
 */
export declare function pvMode(p: ParamValues, format: string): Exclude<PvMode, 'auto'>;
/**
 * The trade a `nonCanonical` base-ten-build `build` forces (03 §5.6). The tray holds one piece too
 * few at the lowest non-zero place of n (34: 3 ones) and none below it, so no set of tray pieces
 * is worth n: a tray mat's pieces at that place fall short of n's digit there, and every other
 * piece is a whole number of the next place. The child splits one piece of the next place up
 * (fusing and splitting never use the tray, and keep the value) and puts back what is not needed.
 * Null when the lowest non-zero place is above the tens, or nothing above it can be split (40).
 */
export declare function forcedTrade(n: number): {
    place: 'ones' | 'tens';
    up: 'tens' | 'hundreds';
    digit: number;
    limits: Partial<Record<'hundreds' | 'tens' | 'ones', number>>;
} | null;
/**
 * The options of a numeral-pick `words` item (PR #83 review): n's name class, two reversal pairs
 * of the digits 1 … digitMax. The unordered digit pairs {p < q} are listed in order (12, 13, …,
 * 45) and paired off two at a time, so every class has exactly four options (numeral-pick allows
 * at most five). Every member of a class has the same options, the set never depends on which
 * member is the key, every option is a possible key, and each option's reversal (the
 * MC.place-swap and MC.teen-reversal answer) is an option too. Ascending; null when n's digits are
 * not two distinct digits in 1 … digitMax, or n's pair is the unpaired last one when the count of
 * pairs is odd (PR #83 review round 2: it used to join the class before it, making six options).
 */
export declare function nameClass(n: number, digitMax: number): number[] | null;
/** The math features of an item: a function of its params and the template's format only. */
export declare function pvFeatures(p: ParamValues, format: string): Record<string, number>;
export declare const pvNumber: GeneratorDef;
//# sourceMappingURL=number.d.ts.map
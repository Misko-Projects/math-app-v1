import type { MisconceptionRule } from '../rules';
/**
 * v (20–999) with its tens and ones swapped, when the ones digit is non-zero and differs from the
 * tens: reverse(v) for a two-digit number, and the hundreds unchanged for a three-digit one.
 */
export declare function placeSwapped(v: number): number | null;
export declare const placeSwap: MisconceptionRule;
//# sourceMappingURL=placeSwap.d.ts.map
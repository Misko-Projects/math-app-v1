import type { ExpressionToken, ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
export declare const MDA_STRATEGIES: readonly ["none", "tens-ones", "next-ten", "count-up", "algorithm"];
/** The most numbers one item adds (MDA.04: up to four two-digit numbers). */
export declare const MDA_ADDENDS_MAX = 4;
type Strategy = (typeof MDA_STRATEGIES)[number];
/** Columns that carry in a + b (+ more addends) with the standard algorithm. */
export declare function carriesOf(a: number, b: number, ...more: number[]): number;
/** Column borrows of a − b (a ≥ b) with the standard algorithm. */
export declare function borrowsOf(a: number, b: number): number;
/**
 * Zero digits of a that a borrow of a − b passes through with the standard algorithm: the column
 * lends to the one on its right, has nothing, and borrows in turn (403 − 127 and 400 − 168: 1).
 */
export declare function acrossZerosOf(a: number, b: number): number;
/** The addends after a and b: c, then d (`addends` 3 or 4, MDA.04). */
export declare const moreAddends: (p: ParamValues) => number[];
/** The hops a number-line solution takes from a, per strategy (all within 1–10). */
export declare function jumpPath(a: number, b: number, plus: boolean, strategy: Strategy): number[];
/**
 * The next-ten split of a ± b (37 + 5: gap 3 to 40, rest 2; 42 − 5: gap 2 to 40, rest 3), or null
 * when a is a ten already or b does not reach the ten. rest 0 is an exact landing (37 + 3).
 */
export declare function nextTenSplit(a: number, b: number, plus: boolean): {
    gap: number;
    ten: number;
    rest: number;
} | null;
/**
 * A difference item on the open line (count-up subtraction, or a change unknown): the child jumps
 * up from `from` to `to` and types the total jump, `value`. Null for a landing item.
 */
export declare function differenceLine(p: ParamValues): {
    from: number;
    to: number;
    value: number;
} | null;
/** The hundred-chart moves: one row per ten of b, then b's ones along the row. */
export declare function chartMoves(b: number, plus: boolean): ('up' | 'down' | 'left' | 'right')[];
/** Math features: a function of the params only. */
export declare function mdaFeatures(p: ParamValues): Record<string, number>;
/**
 * (40 + 30) + (7 + 2): the tens and the ones grouped, a zero term dropped. A two-digit subtraction
 * with a borrow shows the traded ten (K02, MDA.12): 52 − 27 is (40 − 20) + (12 − 7).
 */
export declare function groupedTokens(a: number, b: number, plus: boolean, more?: number[]): ExpressionToken[];
export declare const mdaAddSub: GeneratorDef;
export {};
//# sourceMappingURL=addsub.d.ts.map
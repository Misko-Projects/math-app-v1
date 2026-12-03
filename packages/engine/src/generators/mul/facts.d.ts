import type { ExpressionToken, ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
/** The largest factor of a fact (10 × 10). */
export declare const FACTOR_MAX = 10;
/** The largest product of three factors (MUL.16: 3 × 5 × 2; 2 × 5 × 10). */
export declare const THREE_PRODUCT_MAX = 100;
export declare const FACT_FAMILIES: readonly ["x0x1", "x2", "x5", "x10", "x4", "x8", "x3", "x6", "x9", "x7", "squares", "any"];
export declare const FACT_STRATEGIES: readonly ["none", "double", "add-group", "break-apart"];
/** The family factor f and the other factor o of a × b (f = a when a belongs to the family). */
export declare function familyFactor(a: number, b: number, family: string): {
    f: number;
    o: number;
};
export interface FactPlan {
    a: number;
    b: number;
    result: number;
    f: number;
    o: number;
    strategy: (typeof FACT_STRATEGIES)[number];
    /** The values asked, in reading order (the last is the total, or `a` for a turn-around). */
    values: number[];
    tokens: ExpressionToken[];
    /** add-group: the known number of groups k (2, 5 or 10) and whether one group is taken away. */
    k: number;
    takeAway: boolean;
    /** break-apart: the rest after 5. */
    rest: number;
    /** Three factors (c > 0): the pair multiplied first, its product, and the factor left. */
    c: number;
    pair: [number, number] | null;
    left: number;
    /** `op` ÷ or an unknown factor (K02 slice 3c): what the sentence asks, else 'result'. */
    unknown: (typeof FACT_UNKNOWNS)[number];
    op: (typeof FACT_OPS)[number];
    /**
     * The picture's rows (or groups) and the number in each: a and b, or for ÷ the divisor and the
     * quotient (the dividend shared into divisor rows).
     */
    rows: number;
    perRow: number;
}
export declare const FACT_OPS: readonly ["×", "÷"];
/** result: the product or quotient; factor: a missing factor (× ) or the divisor (÷); dividend: ? ÷ d = q. */
export declare const FACT_UNKNOWNS: readonly ["result", "factor", "dividend"];
/**
 * The pair of a × b × c to multiply first: the first pair (a b, b c, a c) whose product is a
 * multiple of ten, else a × b. Returns the pair's positions.
 */
export declare function easyPair(a: number, b: number, c: number): [0 | 1, 1 | 2];
/** The item's sentence and asked values. */
export declare function factPlan(p: ParamValues): FactPlan;
export declare const mulFacts: GeneratorDef;
/** The most equal parts a number-pad bar model draws (fit at 960 × 600, K02 slice 3c). */
export declare const BAR_PARTS_MAX = 6;
/** Numeral-pick × facts: the neighbour grid's base factors stay in this range (2–9 asked). */
export declare const PICK_FACTOR_MIN = 2;
export declare const PICK_FACTOR_MAX = 9;
/** The options of a pick item, smallest first. */
export declare function pickSet(p: ParamValues, plan: FactPlan): number[];
//# sourceMappingURL=facts.d.ts.map
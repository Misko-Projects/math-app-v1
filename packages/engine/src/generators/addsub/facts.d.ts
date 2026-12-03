import type { ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
export declare const FAMILIES: readonly ["any", "plus1", "plus2", "doubles", "near-doubles", "make-ten", "plus9", "ten-plus", "teen-minus-ten", "back-to-ten", "count-up", "think-add"];
/**
 * Whether (a, b, op) belongs to the family.
 * - plus1, plus2: adding 1 or 2 (either addend), or taking away 1 or 2 (ADD.15).
 * - make-ten: both addends 2–9 and the sum 11–18, so it passes ten (8 + 5 = 8 + 2 + 3, ADD.08).
 * - back-to-ten: a teen minus a one-digit number that reaches or passes ten (13 − 4, ADD.18).
 * - count-up: addition with an addend ≤ 4 to count on (ADD.03); subtraction where counting up
 *   from b to a is no longer than counting back b, a − b ≤ b (13 − 8, ADD.04 and ADD.19).
 */
export declare function inFamily(family: string, a: number, b: number, op: string): boolean;
/** The strategy a fact's solution follows (from its family; `count` counts on or back). */
export type FactStrategy = 'count' | 'double' | 'near-double' | 'make-ten' | 'nine' | 'ten-plus' | 'take-ten' | 'back-to-ten' | 'count-up' | 'think-add';
export declare function factStrategy(family: string, op: string): FactStrategy;
export declare function factResult(a: number, b: number, op: string): number;
/** The numbers a fact's strategy talks about (solution lines and prompt or hint slots). */
export interface FactParts {
    a: number;
    b: number;
    op: string;
    result: number;
    strategy: FactStrategy;
    /** make-ten: a is made ten (it sits in frame 0); b splits into give (moved over) and keep. */
    give: number;
    keep: number;
    /** near doubles: the smaller addend and its double. */
    small: number;
    double: number;
    /** plus9: the addend that is not 9. */
    other: number;
    /** teens: the ones of a; back-to-ten: what is taken after reaching ten. */
    ones: number;
    rest: number;
}
export declare function factParts(p: ParamValues): FactParts;
export declare const addsubFacts: GeneratorDef;
//# sourceMappingURL=facts.d.ts.map
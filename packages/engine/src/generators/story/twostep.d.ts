import type { ParamValues, StimulusSpec } from '@number-island/shared';
import type { GeneratorDef } from '../types';
export declare const TWOSTEP_OPS: readonly ["++", "+-", "--", "-+", "×+", "×-", "+÷", "-÷"];
/** The MDA.20 operations: a × or ÷ step. */
export declare const MULDIV_OPS: readonly string[];
/** The most equal parts a bar of an MDA.20 story shows (groups or bags). */
export declare const TWOSTEP_PARTS_MAX = 6;
export type TwoStepOps = (typeof TWOSTEP_OPS)[number];
export declare const TWOSTEP_CONTEXTS: readonly ["beach-shells", "sawmill-planks", "market-stall"];
/** The largest number a two-step story tells or reaches (MDA.19: within 100). */
export declare const TWOSTEP_MAX_N = 100;
export interface TwoStep {
    ops: TwoStepOps;
    a: number;
    b: number;
    c: number;
    /** The first step's result (never told). */
    r1: number;
    result: number;
}
/**
 * Every pair of operations that turns the told numbers, in any order, into `value`, as "o1o2"
 * ((x o1 y) o2 z, each step a whole number from 0). A fair two-step story has exactly one.
 */
export declare function keyRoutes(nums: readonly [number, number, number], value: number): Set<string>;
export declare function twoStep(p: ParamValues): TwoStep;
type Line = {
    key: string;
    vars: Record<string, string | number>;
};
/** The story: the start, the two changes in turn, and the question. */
export declare function twoStepLines(s: TwoStep, context: string, unit: string): Line[];
/** The two bars: the first step over the second, sharing the first step's result (null). */
export declare function twoStepBar(s: TwoStep): StimulusSpec;
export declare const storyTwostep: GeneratorDef;
export {};
//# sourceMappingURL=twostep.d.ts.map
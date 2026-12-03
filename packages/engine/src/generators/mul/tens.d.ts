import type { ExpressionToken } from '@number-island/shared';
import type { GeneratorDef } from '../types';
export declare const TENS_A_MIN = 2;
export declare const TENS_A_MAX = 9;
export declare const TENS_B_MAX = 90;
/** The most rods a base-ten-build read lays on the mat (a × b ÷ 10). */
export declare const TENS_READ_MAX = 12;
/** The sentence and the asked values of a × b (a × b = a × t × 10 = [p] × 10 = [x] with steps). */
export declare function tensPlan(a: number, b: number, steps: boolean): {
    t: number;
    values: number[];
    tokens: ExpressionToken[];
};
export declare const mulTens: GeneratorDef;
//# sourceMappingURL=tens.d.ts.map
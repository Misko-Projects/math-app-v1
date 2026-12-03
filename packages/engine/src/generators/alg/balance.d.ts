import type { GeneratorDef } from '../types';
/** The heavier thing and the unit it is weighed in (the clue: 1 heavy = k units). */
export declare const RIDDLE_HEAVY = "crab";
export declare const RIDDLE_UNIT = "shell";
export declare const RIDDLE_K: readonly [2, 4];
export declare const RIDDLE_M: readonly [1, 2];
export declare const RIDDLE_N: readonly [1, 2];
/** The most things on the question's left pan (02 K20 RIDDLE_PAN_OBJECTS_MAX). */
export declare const RIDDLE_THINGS_MAX = 3;
export interface Riddle {
    k: number;
    m: number;
    n: number;
}
/** The riddle the params draw, or null when they are out of bounds. */
export declare function riddleOf(p: Record<string, unknown>): Riddle | null;
/** How many units the question's pan weighs: the answer. */
export declare const riddleAnswer: (r: Riddle) => number;
export declare const algBalance: GeneratorDef;
//# sourceMappingURL=balance.d.ts.map
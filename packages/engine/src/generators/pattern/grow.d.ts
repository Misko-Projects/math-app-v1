import type { GeneratorDef } from '../types';
/** A growing shape pattern grows by 1 to this many squares a step. */
export declare const SHAPE_STEP_MAX = 3;
/** The multiples of 3–9 (start = step), a times-table row; other steps are 1, 2 or 10. */
export declare const MULTIPLES_STEPS: readonly [3, 4, 5, 6, 7, 8, 9];
/** The k-th term (0 = start). */
export declare const term: (start: number, step: number, k: number) => number;
export declare const patternGrow: GeneratorDef;
//# sourceMappingURL=grow.d.ts.map
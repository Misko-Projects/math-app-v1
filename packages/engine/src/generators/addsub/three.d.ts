import type { ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
export interface ThreeParts {
    a: number;
    b: number;
    c: number;
    result: number;
    /** The two addends added first (the ten pair when there is one) and the one left. */
    first: [number, number];
    firstIdx: [number, number];
    other: number;
    tenPair: boolean;
}
export declare function threeParts(p: ParamValues): ThreeParts;
export declare const addsubThree: GeneratorDef;
//# sourceMappingURL=three.d.ts.map
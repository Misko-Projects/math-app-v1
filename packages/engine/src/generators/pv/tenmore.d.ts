import type { ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
/** The parts of an item: start, the value after the tens (hundreds) moves, and the result. */
export declare function tenMoreParts(p: ParamValues): {
    n: number;
    delta: number;
    moves: number;
    ones: number;
    mid: number;
    result: number;
};
/** The math features of an item: a function of its params only. */
export declare function tenMoreFeatures(p: ParamValues): Record<string, number>;
export declare const pvTenMore: GeneratorDef;
//# sourceMappingURL=tenmore.d.ts.map
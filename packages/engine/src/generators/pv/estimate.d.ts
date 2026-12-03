import type { ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
/** The numbers of an item: a, b, the place, both rounded, the exact result and the estimate. */
export declare function estimateParts(p: ParamValues): {
    a: number;
    b: number;
    plus: boolean;
    place: number;
    ra: number;
    rb: number;
    result: number;
    estimate: number;
};
/**
 * The estimate with both numbers cut down to the place, or null when that is the estimate. A
 * typed 0 (180 − 120 cut down to 100 − 100) is a slip MC.round-down-always reads; as an option
 * (`positive`) it is left out.
 */
export declare function roundedDownEstimate(p: ParamValues, positive?: boolean): number | null;
/** The three numeral-pick values: the estimate first (see the header). */
export declare function estimateOptions(p: ParamValues): number[];
export declare const pvEstimate: GeneratorDef;
//# sourceMappingURL=estimate.d.ts.map
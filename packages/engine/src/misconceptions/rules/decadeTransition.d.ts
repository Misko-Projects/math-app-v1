import type { MisconceptionRule } from '../rules';
/** The predicted buggy number for asked term v, or null when v is not a decade transition. */
export declare function decadeSlip(v: number, back: boolean): number | null;
/** Every buggy form of asked term v, the predicted one first. */
export declare function decadeSlips(v: number, back: boolean): number[];
export declare const decadeTransition: MisconceptionRule;
//# sourceMappingURL=decadeTransition.d.ts.map
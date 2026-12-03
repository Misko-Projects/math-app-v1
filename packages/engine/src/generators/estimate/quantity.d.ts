import type { GeneratorDef } from '../types';
/** 03 §5.5 dot-flash `estimate`: answers within this percentage of n are correct. */
export declare const ESTIMATE_TOLERANCE_PCT = 25;
/** Estimates flash long enough to see the whole group, too short to count it. */
export declare const ESTIMATE_FLASH_MS = 2000;
/** n to the nearest ten: what the dot-flash and number-pad solutions say (numeral-pick answers with estimateRung). */
export declare const estimateAnswer: (n: number) => number;
/** The numeral-pick options of every item: estimate to a benchmark, never to a near neighbour. */
export declare const ESTIMATE_LADDER: readonly number[];
/** A numeral-pick n lies within this share of its rung. */
export declare const ESTIMATE_RUNG_BAND = 0.2;
/** The rung n estimates to (the numeral-pick answer), or null when n is not near one. */
export declare function estimateRung(n: number): number | null;
export declare const estimateQuantity: GeneratorDef;
//# sourceMappingURL=quantity.d.ts.map
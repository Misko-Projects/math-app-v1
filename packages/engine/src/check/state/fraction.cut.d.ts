import { type StateChecker } from './types';
/** Each region may differ from 1/parts by this share of the whole area (03 §5.5: ±3%). */
export declare const FRACTION_AREA_TOLERANCE = 0.03;
/** Whether every region is within the tolerance of an equal share. */
export declare function equalRegions(regions: readonly number[], parts: number): boolean;
/** The regions cover the whole shape once (shares sum to 1, none empty). */
export declare function coversWhole(regions: readonly number[]): boolean;
export declare const fractionCut: StateChecker;
//# sourceMappingURL=fraction.cut.d.ts.map
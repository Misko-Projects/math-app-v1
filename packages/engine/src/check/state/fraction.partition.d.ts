import { type StateChecker } from './types';
export declare const PARTITION_TOLERANCE = 0.02;
/** The marks a partition into `denominator` parts per whole needs (wholes excluded). */
export declare function partitionPoints(denominator: number, max: number): number[];
/** The child's marks without those on a whole inside the strip, sorted. */
export declare function innerCuts(cuts: readonly number[], max: number): number[];
export declare const fractionPartition: StateChecker;
//# sourceMappingURL=fraction.partition.d.ts.map
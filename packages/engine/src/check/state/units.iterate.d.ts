import { type StateChecker } from './types';
export declare const DEFAULT_GAP_TOLERANCE = 0.1;
/** The unit starts in order, or undefined when the value has no well-formed `units` list. */
export declare function unitStarts(value: Readonly<Record<string, unknown>>): number[] | undefined;
/**
 * The largest gap (positive) or overlap (negative) between neighbouring units, including the space
 * between the object's start and the first unit, in unit lengths. 0 for a perfect layout.
 */
export declare function worstSpacing(starts: readonly number[]): number;
/**
 * How far the last unit's end lies past (positive) or short of (negative) the object's end, in unit
 * lengths. 0 when the units reach exactly to the end.
 */
export declare function endSpacing(starts: readonly number[], length: number): number;
export declare const unitsIterate: StateChecker;
//# sourceMappingURL=units.iterate.d.ts.map
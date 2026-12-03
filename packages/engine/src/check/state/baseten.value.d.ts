import { type Pieces } from '../../formats/place-value';
import { type StateChecker } from './types';
/**
 * The mat's piece counts, or undefined when a count is missing or not a whole number ≥ 0.
 * `thousands` may be omitted (0).
 */
export declare function matPieces(value: Readonly<Record<string, unknown>>): Pieces | undefined;
export declare const basetenValue: StateChecker;
//# sourceMappingURL=baseten.value.d.ts.map
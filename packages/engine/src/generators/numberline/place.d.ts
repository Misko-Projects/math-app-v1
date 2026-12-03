import type { GeneratorDef } from '../types';
import { type LineSpec } from './line';
/** A number read off a line with no ticks is an estimate: correct within this % of the line. */
export declare const READ_ESTIMATE_PCT = 10;
/** The number-pad tolerance for reading a line with no ticks (READ_ESTIMATE_PCT of the line). */
export declare function readTolerance(line: LineSpec): number;
/** The line a param set describes. */
export declare function lineOf(p: Record<string, unknown>): LineSpec;
/** The benchmark pair `k` apart around `target`, counted from `min`. */
export declare function benchmarkPair(min: number, target: number, k: number): [number, number];
/**
 * Two distractor values for a number-reading pick: one and two ticks away when the target sits on
 * a tick, else a quarter and a half of the line away. Only values on the line; null when fewer than
 * two fit.
 */
export declare function readingDistractors(line: LineSpec, target: number): number[] | null;
export declare const numberlinePlace: GeneratorDef;
//# sourceMappingURL=place.d.ts.map
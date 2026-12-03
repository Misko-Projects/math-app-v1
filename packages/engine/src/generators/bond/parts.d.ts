import type { ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
/** Hops from `from` up to `to` on an open line: to the next ten first, then tens, then the rest. */
export declare function tenHops(from: number, to: number): number[];
/** The canonical split a demo shows: as even as possible, both parts non-zero. */
export declare function demoSplit(whole: number): [number, number];
/**
 * The ways a new-way item shows as already found, in a fixed order so they depend on the params
 * only: ten and the rest (13 is 10 and 3), then one less and one, then the near double, then the
 * remaining splits from the top. Both parts are non-zero; turn-arounds count once.
 */
export declare function knownWays(whole: number, count: number): [number, number][];
/**
 * CPS.06 (all the ways): every way to split `whole` into two non-zero parts, turn-arounds once,
 * in order (1 and whole − 1 first), except the one whose smaller part is `gap`.
 */
export declare function gapWays(whole: number, gap: number): [number, number][];
/** The ways a new-way item shows as found: the `gap` list, or the `found` first ways. */
export declare function shownWays(whole: number, p: ParamValues): [number, number][];
/**
 * The split a demo shows that is not already found and fits the widget (`cap` per part: ten cells
 * in a frame, ten beads on a row, five fingers on a hand): the most even one available. Null when
 * none is left.
 */
export declare function freshSplit(whole: number, found: readonly [number, number][], cap?: number): [number, number] | null;
export declare const bondParts: GeneratorDef;
//# sourceMappingURL=parts.d.ts.map
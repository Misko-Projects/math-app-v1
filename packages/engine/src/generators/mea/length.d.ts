import type { ItemFormat, ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
export declare const LENGTH_MODES: readonly ["compare", "order", "indirect", "difference", "iterate", "two-units", "read", "estimate", "unit-sort"];
export type LengthMode = (typeof LENGTH_MODES)[number];
/**
 * Relative sizes of the non-standard units (cube 1, shell 2, stick 4), so an object can be
 * measured exactly in two of them (MEA.22) and widgets draw them to scale.
 */
export declare const NONSTANDARD_UNIT_SIZE: Readonly<Record<'cube' | 'shell' | 'stick', number>>;
/** Stretchable objects to compare or measure (art-kit sprite ids). */
export declare const LENGTH_SPRITES: readonly ["rope", "ribbon", "plank", "log", "vine"];
/**
 * Objects read to the half or quarter inch (MEA.21): only those whose two ends are flat edges
 * exactly on their marks. A ribbon's forked end, a vine's curl or a rope's knot leaves the end
 * between two quarter marks (PR #160 evidence review).
 */
export declare const FLAT_END_SPRITES: readonly ["plank", "log"];
/** Things measured in inches, and in feet (MEA.08 unit-sort): sizes a second-grader knows. */
export declare const INCH_THINGS: readonly ["pencil", "shoe", "spoon", "cup", "button"];
export declare const FOOT_THINGS: readonly ["door", "table", "fishing-rod"];
/** The three estimate options: about a third, the length, three times (MEA.08). */
export declare function estimateOptions(length: number): number[];
/** The object lengths of an item: `length`, then `length2` … `length<objects>`. */
export declare function objectLengths(p: Readonly<ParamValues>): number[];
/** The closest pair's ratio (shorter ÷ longer), 0–1: 03 §5.5 compare-length `closeness`. */
export declare function lengthCloseness(ls: number[]): number;
export declare const meaLength: GeneratorDef;
/** Formats whose items the generator builds in a mode (exported for tests). */
export declare function lengthModesFor(format: ItemFormat): readonly LengthMode[];
//# sourceMappingURL=length.d.ts.map
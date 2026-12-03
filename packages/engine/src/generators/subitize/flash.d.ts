import type { GeneratorDef } from '../types';
declare const ARRANGEMENTS: readonly ["dice", "scatter", "five-frame", "ten-frame", "double-ten-frame", "fingers", "groups"];
type Arrangement = (typeof ARRANGEMENTS)[number];
/**
 * The visible groups of an arrangement (03 §5.1 StimulusSpec `dots.groups`). For `groups`, `part`
 * (> 0 and < n) fixes the first group's size and the rest of n is split as evenly as possible over
 * the other groups. `groups` 0 means automatic: 2 when n ≥ 6 or a part is given, else 1.
 */
export declare function arrangementGroups(n: number, arrangement: Arrangement, groups: number, part?: number): number[];
export declare const subitizeFlash: GeneratorDef;
export {};
//# sourceMappingURL=flash.d.ts.map
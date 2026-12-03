import type { PatternToken } from '@number-island/shared';
import type { GeneratorDef } from '../types';
export declare const CORES: readonly ["AB", "AAB", "ABB", "ABC", "AABB"];
/** Object units by theme (art-kit sprites). */
export declare const OBJECT_THEMES: readonly (readonly string[])[];
/** Shape units by theme: each unit differs in both shape and colour. */
export declare const SHAPE_THEMES: readonly (readonly PatternToken[])[];
/** The units of a theme (A, B, C order). */
export declare function themeUnits(theme: number, shapes: boolean): PatternToken[];
/** The token at position i of the pattern. */
export declare function tokenAt(core: string, units: PatternToken[], i: number): PatternToken;
/** fill: the first hidden position (the gap ends one before the last token). */
export declare const fillStart: (shown: number, ask: number) => number;
export declare const patternRepeat: GeneratorDef;
//# sourceMappingURL=repeat.d.ts.map
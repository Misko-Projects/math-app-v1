import type { GeneratorDef } from '../types';
export declare const LINE_DENS: readonly [2, 3, 4, 6, 8];
/** The most parts on a line the child taps (≥ 64 px a tick at 960 × 600). */
export declare const PLACE_MAX_PARTS = 8;
/** The most parts on a line the child only counts (≥ 22 px a tick beside the pads). */
export declare const READ_MAX_PARTS = 8;
/** Whether `den` parts a whole on `max` wholes fit the mode's bound. */
export declare function lineFits(mode: string, den: number, max: number): boolean;
/** The labels a line draws: wholes past 1; a whole target labels only the ends (FRA.12). */
export declare function lineLabels(num: number, den: number, max: number): 'ends' | 'wholes';
export declare const fracLine: GeneratorDef;
//# sourceMappingURL=line.d.ts.map
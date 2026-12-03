import type { GeneratorDef } from '../types';
/** Most marks on a line plot the child reads (a 960 × 600 screen keeps 12 px between labels). */
export declare const READ_POSITIONS_MAX = 6;
/** Most measurements on a line plot the child reads. */
export declare const READ_MEASUREMENTS_MAX = 20;
/** The largest first mark (whole units). */
export declare const LINEPLOT_MIN_MAX = 20;
/** The Xs above each mark, first to last. */
export declare function lineCounts(p: Record<string, unknown>): number[];
export declare const dataLineplot: GeneratorDef;
//# sourceMappingURL=lineplot.d.ts.map
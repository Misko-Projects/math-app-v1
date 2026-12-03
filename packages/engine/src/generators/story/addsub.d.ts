import type { ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
import { type Story } from './model';
export { STORY_SITUATIONS, story } from './model';
/** The largest number a story may tell or ask (MDA.06, MEA.04, MON.03: within 100). */
export declare const STORY_MAX_N = 100;
export interface GridEquation {
    x: number;
    y: number;
    op: '+' | '-';
}
/**
 * The 2 × 2 grid of equations a numeral-pick item offers, and which one is the key. The grid is
 * x0 or x0 + 1 with y0 or y0 + 1, in the order (x0, y0), (x0 + 1, y0), (x0, y0 + 1),
 * (x0 + 1, y0 + 1); `corner` (0–3) is the key's cell, so x0 = a − (corner & 1) and
 * y0 = b − (corner >> 1). The set depends on (x0, y0) only, and every cell is the key of the draw
 * that tells it with that corner. Null (the draw is rejected) when a cell is not a story the
 * template could tell (a number below 1 or past maxTold, a result under 1 or past maxN), or when
 * an addition grid has x0 = y0 and so a turn-around pair (x + y and y + x).
 */
export declare function equationGrid(p: ParamValues): {
    options: GridEquation[];
    key: number;
} | null;
type Line = {
    key: string;
    vars: Record<string, string | number>;
};
/** The story lines (story-problem `lines`), in telling order; the last one asks the question. */
export declare function storyLines(s: Story, context: string, unit?: string, dollar?: number): Line[];
/**
 * 03 §5.6 `regroups` (MDA.06): the computation makes or breaks a ten in the ones, for a template
 * past 20 (within 20 `bridge10` says it, so K–1 templates keep 0 and their stats).
 */
export declare function regroups(s: Story, maxN: number): number;
export declare const storyAddsub: GeneratorDef;
//# sourceMappingURL=addsub.d.ts.map
import { type PolygonRequire, type Pt } from '../../check/state/grid.polygon';
import type { GeneratorDef } from '../types';
export declare function requirementOf(p: Record<string, unknown>): PolygonRequire;
/**
 * The first example polygon that meets the requirement and fits a `cols` × `rows` dot grid
 * (`rows` defaults to `cols`: a square grid).
 */
export declare function examplePolygon(req: PolygonRequire, cols: number, rows?: number): Pt[] | undefined;
/**
 * A dot grid's size from the params: `cols` and `rows`; either one missing or 0 takes `grid` (the
 * older square-grid param, kept for back-compat), else the wide grid every dot target fits:
 * 6 columns × 3 rows.
 */
export declare function gridOf(p: Record<string, unknown>): {
    cols: number;
    rows: number;
};
export declare const geoDraw: GeneratorDef;
//# sourceMappingURL=draw.d.ts.map
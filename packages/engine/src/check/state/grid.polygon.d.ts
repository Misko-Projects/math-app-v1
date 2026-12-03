import type { ShapeKind } from '@number-island/shared';
import { type StateChecker } from './types';
export type Pt = [number, number];
export interface PolygonRequire {
    sides?: number;
    rightAngles?: number;
    equalSides?: boolean;
    kind?: ShapeKind;
}
export interface PolygonInfo {
    points: Pt[];
    sides: number;
    rightAngles: number;
    equalSides: boolean;
    parallelPairs: number;
    kinds: ShapeKind[];
}
/** Twice the signed area (positive = counterclockwise in x-right, y-up axes). */
export declare function area2(p: Pt[]): number;
/** Drops repeated points and corners on a straight line (a side drawn in two strokes). */
export declare function simplify(points: Pt[]): Pt[];
/** A closed simple polygon's attributes, or null when the points do not make one. */
export declare function polygonInfo(raw: Pt[]): PolygonInfo | null;
export declare function meetsRequire(info: PolygonInfo, req: PolygonRequire): boolean;
export declare const gridPolygon: StateChecker;
//# sourceMappingURL=grid.polygon.d.ts.map
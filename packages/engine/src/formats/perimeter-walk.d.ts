import { type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'perimeter-walk'>;
export type Pt = [number, number];
export interface PerimeterWalkState extends FormatState<'perimeter-walk'> {
    /** Sides the Pebbling has walked, in order. */
    walked: number[];
    /** Sides whose number shows. */
    labelled: number[];
    value: number | null;
    /** design: the rectangle the child built. */
    size: {
        w: number;
        h: number;
    } | null;
}
/**
 * Every side's length, the missing one worked out: a rectangle's from its opposite side, an L's
 * from the sides that close it, any other shape's from the perimeter. Null when the config does
 * not say (design without a reference, a missing side with no perimeter).
 */
export declare function resolvedSides(c: Config): number[] | null;
/**
 * The corners of a convex polygon with these sides, all on one circle (x right, y down), side 0
 * across the top. With radius R a side s subtends 2·asin(s / 2R). When the centre is inside, the
 * angles add up to a full turn; when it is outside (one long side), the other sides together
 * subtend the long side's angle, and the long side closes the polygon going back.
 */
export declare function cyclicPolygon(sides: readonly number[]): Pt[];
/**
 * The corners of the fence in side units (x right, y down), clockwise from the top left, corner i
 * starting side i. Drawn to scale: every side is exactly its length.
 */
export declare function polygonPoints(c: Config): Pt[] | null;
/** Whether the drawn polygon's sides match the stated lengths (maths truth for the picture). */
export declare function sidesMatch(c: Config, pts: readonly Pt[], eps?: number): boolean;
/** Every rectangle (w ≤ h first, then turned) meeting design constraints, up to `max` per side. */
export declare function designRectangles(c: Config, max?: number): {
    w: number;
    h: number;
}[];
/**
 * The supported domain, inside what the widget's stress stories draw at 906 × 373 (a 20 × 15
 * garden, an L with sides to 20); no K–1 template uses the format yet.
 */
/** Sides of a figure (an L has 6). */
export declare const PW_SIDES_MAX = 6;
/** A side's length in units. */
export declare const PW_SIDE_MAX = 20;
/** The largest perimeter: every side at its bound. */
export declare const PW_PERIMETER_MAX: number;
/** How tall a figure may be drawn, in units (it is at most `PW_SIDE_MAX` wide). */
export declare const PW_HEIGHT_MAX = 15;
/** Design: the longest side of any rectangle a child may have to build (the grid's columns). */
export declare const PW_DESIGN_SIDE_MAX = 12;
/** Design: the shorter side of any such rectangle (the grid's rows). */
export declare const PW_DESIGN_SHORT_SIDE_MAX = 5;
/** Design: the target perimeter and area a grid of that size holds. */
export declare const PW_DESIGN_PERIMETER_MAX: number;
export declare const PW_DESIGN_AREA_MAX = 36;
/** Where a config leaves the supported domain: every number and every list has a bound. */
export declare function domainIssues(c: Config): {
    path: (string | number)[];
    message: string;
}[];
export declare const perimeterWalk: FormatModel<'perimeter-walk', PerimeterWalkState>;
export {};
//# sourceMappingURL=perimeter-walk.d.ts.map
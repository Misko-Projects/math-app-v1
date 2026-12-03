import type { ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
export interface AreaShape {
    w: number;
    h: number;
    /** The notch cut from the bottom right corner; 0 × 0 for a rectangle. */
    nw: number;
    nh: number;
}
/** The shape a param set draws: a rectangle, or the L with its notch. */
export declare function areaShape(p: ParamValues): AreaShape;
/** Row-major '1'/'0' cells of the shape in its w × h box. */
export declare function areaMask(s: AreaShape): string;
/** The shape's area in unit squares. */
export declare const shapeArea: (s: AreaShape) => number;
/** The shape's distance around: an L's notch moves two sides in, so it is its box's. */
export declare const shapePerimeter: (s: AreaShape) => number;
/** Squares in each row, top to bottom. */
export declare const shapeRowCounts: (s: AreaShape) => number[];
/** The two rectangles one line down the notch's edge makes: left (w − nw) × h, right nw × (h − nh). */
export declare const splitParts: (s: AreaShape) => {
    lw: number;
    lh: number;
    rw: number;
    rh: number;
};
export declare const meaArea: GeneratorDef;
//# sourceMappingURL=area.d.ts.map
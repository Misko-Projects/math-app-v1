import { type WidgetConfigOf } from '@number-island/shared';
import { type CutShape, type GuidedLine, type RectPart, type SectorPart } from './fraction-geometry';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'fraction-cut'>;
export interface CutRect extends RectPart {
    shaded: boolean;
}
export interface CutSector extends SectorPart {
    shaded: boolean;
}
export interface FractionCutState extends FormatState<'fraction-cut'> {
    /** Rectangle-like wholes: the parts, in reading order (empty for a circle). */
    rects: CutRect[];
    /** Circles: the radii cut so far, degrees clockwise from 12 o'clock (empty otherwise). */
    radii: number[];
    /** Circles: the sectors, clockwise from 12 o'clock (one whole sector before two radii). */
    sectors: CutSector[];
    /** Guided line indices cut, in the order cut. */
    linesCut: number[];
    separated: boolean;
    stacked: boolean;
    /** The typed name [a, b] (`thenName`), or null. */
    name: [number, number] | null;
}
/** Most parts a whole is cut into (layout and narration limit). */
export declare const MAX_CUT_PARTS = 12;
/** Most cells along one side of a grid (a cell stays a finger wide in the smallest area). */
export declare const MAX_GRID_SIDE = 12;
/**
 * The narrowest piece a free cut may leave, as a share of the whole's side. A twelfth less the
 * checker's 3 % of area is 0.053 of the whole, so every part `fraction.cut` accepts is wider.
 */
export declare const MIN_CUT_SPAN: number;
/** The narrowest sector a free radius may leave, in degrees (MIN_CUT_SPAN of a turn). */
export declare const MIN_CUT_ANGLE = 15;
/** The largest number a typed name holds (two digits on the pad). */
export declare const MAX_NAME_NUMBER = 99;
/** The config's guided lines (03 §5.5; their count is `cutLines` in generators/frac/partition.ts). */
export declare const cutGuides: (c: Config) => GuidedLine[];
/** Each part's share of the whole, in part order. */
export declare function cutShares(s: FractionCutState): number[];
/** How many parts the whole is in now. */
export declare const partCount: (s: FractionCutState) => number;
/** Indices of the filled parts. */
export declare function shadedParts(s: FractionCutState): number[];
/** Snaps a free cut position to the grid's cell lines (a grid), or keeps it (any other whole). */
export declare function snapAt(c: Config, dir: 'v' | 'h', at: number): number;
export declare const fractionCut: FormatModel<'fraction-cut', FractionCutState>;
/** Whether a shape is drawn as a unit box (everything but the circle). */
export declare const isRectLike: (shape: CutShape) => boolean;
export {};
//# sourceMappingURL=fraction-cut.d.ts.map
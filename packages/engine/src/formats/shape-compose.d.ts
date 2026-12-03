import { type ShapeComposeConfig } from '@number-island/shared';
import { type Vec } from '../check/state/pieces';
import { type FormatModel, type FormatState } from './types';
type Pt = [number, number];
/** The scene of place-relative items (geo.position `SCENE`): x right, y down. */
export declare const SCENE_SIZE: {
    readonly w: 100;
    readonly h: 60;
};
export interface PlacedPiece {
    /** `<tray piece id>:<n>`. */
    id: string;
    /** The tray piece it came from. */
    piece: string;
    kind: string;
    at: Vec;
    rot: number;
}
export interface ShapeComposeState extends FormatState<'shape-compose'> {
    /** fill-outline: pieces on the outline, in the order placed. */
    placed: PlacedPiece[];
    /** fill-outline: each tray piece's current turn (degrees counterclockwise). */
    trayRot: Record<string, number>;
    /** place-relative: where the item is, and whether in front of or behind the anchors. */
    item: {
        at: Pt;
        layer: 'front' | 'back';
    } | null;
    /** place-relative: the relation region the widget shows (`highlight-region`). */
    region: string | null;
    /** draw-on-grid / build-sticks: the lines (sticks), in the order drawn. */
    edges: [Pt, Pt][];
}
/** The centre (vertex average) of a placed piece. */
export declare function pieceCentre(p: {
    kind: string;
    at: Vec;
    rot: number;
}): Vec;
/** The placement that turns `p` by `by` degrees about its own centre. */
export declare function turnAboutCentre(p: {
    kind: string;
    at: Vec;
    rot: number;
}, by: number): {
    kind: string;
    at: Vec;
    rot: number;
};
/**
 * The points a drawing answers (draw-on-grid, build-sticks): the corners of the one closed loop
 * the lines make, in drawing order from the first line; otherwise the walk along every line and
 * back (each component from its first line), which repeats a dot.
 */
export declare function drawingPoints(edges: readonly [Pt, Pt][]): Pt[];
/** Sticks offered in build-sticks (the `stick` pieces). */
export declare const stickCount: (c: ShapeComposeConfig) => number;
/**
 * The supported domain, at or above shipped content (four kinds and nine blocks, 12-corner
 * outlines up to 3.5 block sides across, 16 sticks and corners, 6 × 3 dots, two anchors) and
 * inside what the widget draws at 906 × 373 (a block side is never drawn under 40 px).
 */
/** Fill-outline: kinds of block offered, and blocks in all. */
export declare const SC_PIECE_KINDS_MAX = 4;
export declare const SC_PIECES_MAX = 12;
/** Build-sticks: sticks and corners in all. */
export declare const SC_STICKS_MAX = 20;
/** Corners of an outline, and its width and height in block sides. */
export declare const SC_OUTLINE_POINTS_MAX = 16;
export declare const SC_OUTLINE_EXTENT_MAX = 5;
/** Anchors in a place-relative scene. */
export declare const SC_ANCHORS_MAX = 2;
/** The dot grid: every dot is its own target, so three rows are all the smallest area holds. */
export declare const SC_GRID_COLS_MAX = 6;
export declare const SC_GRID_ROWS_MAX = 3;
/** Sides or right angles a drawn shape may be asked to have. */
export declare const SC_REQUIRE_MAX = 8;
/** Where a config leaves the supported domain: every number and every list has a bound. */
export declare function domainIssues(c: ShapeComposeConfig): {
    path: (string | number)[];
    message: string;
}[];
/**
 * Whether some set of the offered pieces has the outline's area, within what compose.fill
 * tolerates. A tray that cannot even cover the area cannot fill the outline, whatever the
 * shapes; a tray that can is then proved fillable by the generator's own solution, which the
 * property test replays (this is the necessary half of solvability, cheap enough for a schema).
 */
export declare function piecesCanCover(c: ShapeComposeConfig): boolean;
export declare const shapeCompose: FormatModel<'shape-compose', ShapeComposeState>;
export {};
//# sourceMappingURL=shape-compose.d.ts.map
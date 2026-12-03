import type { ShapeKind } from '@number-island/shared';
import type { Placement, Vec } from '../../check/state/pieces';
export interface Outline {
    id: string;
    kit: 'pattern-blocks' | 'shapes' | 'grid';
    points: Vec[];
    /** A reference tiling (pattern-blocks and shapes kits). */
    tiling: Placement[];
    /** The named shape the outline is, when it is one (numeral-pick items). */
    result?: ShapeKind;
    resultScale?: number;
}
export declare const OUTLINES: Outline[];
export declare const OUTLINE_IDS: string[];
export declare function outline(id: string): Outline | undefined;
/** The cells of a grid outline, as [row, column], in reading order. */
export declare function gridCells(o: Outline): [number, number][];
//# sourceMappingURL=outlines.d.ts.map
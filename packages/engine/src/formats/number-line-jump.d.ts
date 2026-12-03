import { type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'number-line-jump'>;
export interface NumberLineJumpState extends FormatState<'number-line-jump'> {
    position: number;
    jumps: number[];
    value: number | null;
    highlighted: number | null;
}
/** Fewest allowed jumps from start to target (BFS over the line's range), or null. */
export declare function fewestJumps(c: Config): number | null;
/**
 * The supported domain of a jump road, beyond a number line's (`lineDomainIssues`, which bounds
 * every path's ends and so its hops): a road of stepping stones has at most `STONE_ROAD_MAX`
 * stones after its first (shipped roads have 10 to 22), and no hop on it is longer than `HOP_MAX`.
 * The stone road is drawn stone by stone and slid under the hopper; these bounds keep every pixel
 * offset far inside a browser's layout range.
 */
export declare const STONE_ROAD_MAX = 10000;
export declare const HOP_MAX = 10000;
export declare const numberLineJump: FormatModel<'number-line-jump', NumberLineJumpState>;
export {};
//# sourceMappingURL=number-line-jump.d.ts.map
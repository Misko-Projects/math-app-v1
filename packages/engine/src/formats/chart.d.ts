import { type ChartSpec, chartAxisTop, chartLinePositions } from '@number-island/shared';
export { chartIssues } from '@number-island/shared';
export interface ChartSlot {
    /** Category id, or the position as a string on a line plot ("1.5"). */
    id: string;
    /** The category's label narration key (line-plot positions have none: they show the numeral). */
    label?: string;
    /** Line-plot position. */
    at?: number;
}
/** Rounds away binary noise (0.1 + 0.2), so positions and part symbols compare exactly. */
export declare const tidy: (x: number) => number;
/** The id of a line-plot position: the number as written ("2", "1.5", "0.25"). */
export declare const positionId: (at: number) => string;
/** The positions of a line plot's scale, min to max by step. */
export declare const linePositions: typeof chartLinePositions;
/** The chart's slots in order (categories, or line-plot positions). */
export declare function chartSlots(chart: ChartSpec): ChartSlot[];
/** The count in each slot, in slot order (line-plot positions without a category hold 0). */
export declare function slotValues(chart: ChartSpec): number[];
/** A picture graph's symbols for a value: whole symbols, then the part of one more (0 ≤ part < 1). */
export declare function symbolParts(value: number, scale: number): {
    whole: number;
    part: number;
};
/** Tally marks in groups of five (four strokes and a gate): 13 → [5, 5, 3]. */
export declare function tallyGroups(n: number): number[];
/** The axis runs from 0 to axisMax rounded up to the scale: its labelled values (0, s, 2s, …). */
export declare function axisTicks(chart: Pick<ChartSpec, 'axisMax' | 'scale'>): number[];
/** The top of the axis: axisMax rounded up to a multiple of the scale (at least one step). */
export declare const axisTop: typeof chartAxisTop;
/** Whether a value is a whole number of half symbols at this scale (picture graphs). */
export declare const halvesOfScale: (value: number, scale: number) => boolean;
/** Whether some value needs a part symbol (picture graphs: an odd count at scale 2). */
export declare function needsPartSymbol(values: readonly number[], scale: number): boolean;
//# sourceMappingURL=chart.d.ts.map
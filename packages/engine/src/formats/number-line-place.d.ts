import { type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'number-line-place'>;
export type BenchmarkId = 'b0' | 'b1';
export interface NumberLinePlaceState extends FormatState<'number-line-place'> {
    /** Where the marker sits on the line (snapped when `snap: 'tick'`), or null before a drop. */
    placed: number | null;
    /** The typed value in `read` mode. */
    value: number | null;
    /** The picked benchmark in `closer` mode. */
    choice: BenchmarkId | null;
    /** Ticks a demo revealed (`show-tick`), in order, without duplicates. */
    shownTicks: number[];
    /** The tick run a demo counted (`count-ticks`). */
    counted: {
        from: number;
        to: number;
    } | null;
    /** The segment a demo zoomed into (`zoom`). */
    zoom: {
        from: number;
        to: number;
    } | null;
}
/** Most steps a line ever gets; a finer line is drawn (and snapped) by its two ends only. */
export declare const LINE_STEPS_CAP = 2000;
/**
 * The multiples of `every` inside [min, max], ascending: THE tick and label positions of a number
 * line. The model and the kit's `NumberLineView` (through `stepsBetween`) both use this one
 * function, so a drawn tick is always a tick the model snaps to.
 *
 * Each multiple `k × every` is rounded to the step's own decimal places (the step read to 12
 * significant digits, so a computed step such as 0.1 / 10 counts as 0.01) and then compared with
 * min and max exactly, with no slack: 3 × 0.1 is 0.3, 7 × 0.01 is 0.07, and a 0–19.999999995 line
 * by tens stops at 10. The index runs on its own bounded counter: a line that would need more
 * than `LINE_STEPS_CAP` steps, or whose indexes or values are not exactly representable, gets
 * just its two ends.
 */
export declare function lineSteps(min: number, max: number, every: number | null): number[];
/** Ticks drawn on the line: multiples of `ticksEvery` inside [min, max] (as the kit draws them). */
export declare function lineTicks(c: Config): number[];
/**
 * Numbers printed on the line: multiples of `labelsEvery`, plus both ends (an estimation line
 * with `labelsEvery: null` still shows where it starts and ends).
 */
export declare function lineLabels(c: Config): number[];
/**
 * Where a drop at `at` lands: clamped to the line, then snapped to the nearest tick when
 * `snap: 'tick'` (ties go to the smaller tick).
 */
export declare function snapPlacement(c: Config, at: number): number;
/**
 * The supported domain of a number line (number-line-place and number-line-jump): its ends lie
 * within ± `LINE_MAX_MAGNITUDE`, and its length, tick spacing and label spacing are at least
 * `LINE_MIN_STEP` (the six decimal places placements are rounded to). Shipped lines run from
 * hundredths to the thousands; outside this domain the arithmetic and the drawing are not
 * defined, so such a config is rejected rather than drawn.
 */
export declare const LINE_MAX_MAGNITUDE = 1000000;
export declare const LINE_MIN_STEP = 0.000001;
/** The issues of a line outside the supported domain (`[path, message]`), none when inside. */
export declare function lineDomainIssues(c: {
    min: number;
    max: number;
    ticksEvery?: number | null;
    labelsEvery?: number | null;
}): [string, string][];
export declare const numberLinePlace: FormatModel<'number-line-place', NumberLinePlaceState>;
export {};
//# sourceMappingURL=number-line-place.d.ts.map
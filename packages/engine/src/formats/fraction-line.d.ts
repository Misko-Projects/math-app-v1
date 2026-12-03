import { type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'fraction-line'>;
export interface FractionLineState extends FormatState<'fraction-line'> {
    /** partition: the marks placed, in units from 0, sorted. */
    cuts: number[];
    /** place: where the point is, in units (null until placed). */
    marker: number | null;
    /** Hops drawn from 0 (visual; in place mode they also move the point). */
    hops: number;
    /** Fraction labels written under ticks (visual). */
    labels: {
        a: number;
        b: number;
    }[];
    /** partition {b} as a hint outside partition mode: the b-ticks drawn. */
    hintPartition: number | null;
    /** read / equivalent: the typed fraction [a, b] (an entry is null until typed). */
    values: [number | null, number | null];
    /** read with decimal labels: the typed decimal. */
    value: number | null;
}
/** Most parts per whole the line draws (ticks stay ≥ 32 px numerals apart at 1 whole). */
export declare const MAX_LINE_DENOMINATOR = 12;
/** Most parts on the whole line: MAX_LINE_DENOMINATOR parts a whole on 3 wholes. */
export declare const MAX_LINE_TICKS: number;
/** Most parts a partition asks for on the whole line (denominator × max): pins stay a finger apart. */
export declare const MAX_PARTITION_PARTS = 6;
/** Largest denominator of a target (a point to place, read or match). */
export declare const MAX_TARGET_DENOMINATOR = 24;
/** Most marks a child can put on a line (more than any partition needs). */
export declare const MAX_LINE_MARKS = 12;
/** The largest number typed on the pad (two digits). */
export declare const MAX_TYPED_NUMBER = 99;
/** The tick positions k/denominator from 0 to max, wholes included. */
export declare function fractionLineTicks(denominator: number, max: number): number[];
/** The target's value in units. */
export declare const targetValue: (c: Config) => number | null;
/**
 * Where a point dropped at `at` lands: on the line, then on the nearest tick when ticks are shown
 * (a tie goes to the smaller tick), else at the place itself to a millionth.
 */
export declare function snapPlacement(c: Config, at: number): number;
/**
 * The tolerance of a `place` answer (03 §5.5): when ticks are shown (it must hit the tick) half the
 * finer of a tick space and a part of b, 1/(2·max(b, denominator)) (1/(2b) whenever the line is cut
 * in b parts or fewer); 1/(4b) otherwise. Null without a target.
 */
export declare function placeTolerance(c: Config): number | null;
export declare const fractionLine: FormatModel<'fraction-line', FractionLineState>;
export {};
//# sourceMappingURL=fraction-line.d.ts.map
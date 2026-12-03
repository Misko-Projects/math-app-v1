import { type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'measure-length'>;
export type LengthUnit = Config['unit'];
/** Relative unit sizes (cube 1, shell 2, stick 4); standard units are 1 on their own scale. */
export declare const UNIT_SIZE: Readonly<Record<LengthUnit, number>>;
export declare const isNonStandard: (u: LengthUnit) => boolean;
/** Lengths are in sixteenths of the unit when precision < 1 (03 §5.5). */
export declare const SIXTEENTHS = 16;
/** The object's length in whole units (fractional with precision < 1). */
export declare const objectUnits: (c: Config) => number;
/** Centimeters in an inch. */
export declare const CM_PER_INCH = 2.54;
/** A two-unit ruler (MEA.09) runs to 10 cm: the widest that labels every centimeter at 960 × 600. */
export declare const TWO_RULER_CM = 10;
/** On a two-unit ruler the object's end is at least this far (inches) from a half inch. */
export declare const TWO_RULER_HALF_CLEAR = 0.2;
/**
 * K02 slice 6d (MEA.21): the longest object read on an inch ruler at each sub-inch precision. The
 * ruler runs one inch past it; at 960 × 600 a ruler to 7 in draws 90 px an inch (quarter marks
 * 22.5 px apart) and one to 9 in 79 px (half marks 39 px apart).
 */
export declare const INCH_PART_WHOLE_MAX: Readonly<Record<0.5 | 0.25, number>>;
/** A told length (`objectHidden`) is marked on a ruler from 0 this long, whatever the length. */
export declare const TOLD_RULER_MAX: Readonly<Record<1 | 0.5 | 0.25, number>>;
/**
 * A ruler read in inches to the half or quarter inch on the pad (MEA.21): the child builds the
 * length from whole inches and a part of an inch (½, or ¼ ½ ¾), never a decimal.
 */
export declare const isInchParts: (c: Config) => boolean;
/** A two-units item measured on rulers (MEA.09): centimeters and inches. */
export declare const isTwoRuler: (c: Config) => boolean;
/** The object's length in inches, exactly (a two-unit ruler's object is whole centimeters). */
export declare const exactInches: (c: Config) => number;
/**
 * The object's length in `alt` units, when it is a whole number of them (two-units); on a two-unit
 * ruler, the inches to the nearest inch.
 */
export declare function lengthIn(c: Config, alt: LengthUnit): number | null;
export interface LaidUnit {
    /** `<unit>-<index>`, the unit's trace id. */
    id: string;
    unit: LengthUnit;
    /** Where the unit starts, in lengths of its own unit from the object's start. */
    at: number;
}
export interface MeasureLengthState extends FormatState<'measure-length'> {
    units: LaidUnit[];
    /** The ruler mark under the object's start (read; `slide-ruler`). */
    rulerStart: number;
    startShown: boolean;
    endShown: boolean;
    /** Units numbered by `count-units`. */
    counted: LengthUnit[];
    value: number | null;
    values: [number | null, number | null];
    choice: string | null;
}
/**
 * The supported domain, above shipped content (lengths to 12, units laid to 12, no offsets) and
 * inside what the widget's stress stories draw at 906 × 373: a 30 cm ruler, 16 units laid.
 */
/** The object's length in its unit (a ruler's last numeral). */
export declare const ML_LENGTH_MAX = 30;
/** Units of one kind a child lays along the object (iterate, and each unit of two-units). */
export declare const ML_LAID_MAX = 16;
/** Where the object starts on the ruler; the object still ends by `ML_LENGTH_MAX`. */
export declare const ML_OFFSET_MAX = 10;
/** Choices of a pick or an estimate. */
export declare const ML_OPTIONS_MAX = 4;
/** The largest number offered as a choice (the pad's two digits). */
export declare const ML_OPTION_MAX = 99;
/** Where a config leaves the supported domain: every number and every list has a bound. */
export declare function domainIssues(c: Config): {
    path: (string | number)[];
    message: string;
}[];
export declare const measureLength: FormatModel<'measure-length', MeasureLengthState>;
export {};
//# sourceMappingURL=measure-length.d.ts.map
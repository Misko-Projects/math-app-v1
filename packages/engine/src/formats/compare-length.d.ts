import { type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
export interface CompareLengthState extends FormatState<'compare-length'> {
    /** Objects slid to the start line (`align`). */
    aligned: string[];
    /** Objects a string has been laid along (`lay-string`), in order. */
    strings: string[];
    differenceShown: boolean;
    /** longer / shorter / indirect: the picked object. */
    choice: string | null;
    /** order: the object in each slot (slot 0 first). */
    slots: (string | null)[];
    /** how-much-longer: the typed difference. */
    value: number | null;
}
/** The closest pair's ratio (shorter ÷ longer), rounded to hundredths (03 §5.5 `closeness`). */
export declare function closeness(lengths: readonly number[]): number;
/** Where an object starts now: at the start line once aligned, else at its offset. */
export declare const startOf: (s: CompareLengthState, id: string) => number;
/**
 * The supported domain, above shipped content (lengths to 12, offsets to 4) and inside what the
 * widget draws at 906 × 373 (three lanes; a unit never under 8 px).
 */
/** Lanes: three kindergarten-size lanes (with their number slots) are all the height holds. */
export declare const CL_OBJECTS_MAX = 3;
/** An object's length in units. */
export declare const CL_LENGTH_MAX = 20;
/** How far from the start line an object may begin. */
export declare const CL_OFFSET_MAX = 8;
/** The farthest any object may reach (offset + length): the lanes' width in units. */
export declare const CL_END_MAX = 24;
/** Where a config leaves the supported domain: every number and every list has a bound. */
export declare function domainIssues(c: WidgetConfigOf<'compare-length'>): {
    path: (string | number)[];
    message: string;
}[];
export declare const compareLength: FormatModel<'compare-length', CompareLengthState>;
//# sourceMappingURL=compare-length.d.ts.map
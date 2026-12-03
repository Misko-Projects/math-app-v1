import { type FormatModel, type FormatState } from './types';
export type ClockHand = 'hour' | 'minute';
export interface ClockSetState extends FormatState<'clock-set'> {
    /** Minutes after 12:00 the face shows (0–719). */
    t: number;
    /** A hand has moved (the start time is never an answer by itself). */
    moved: boolean;
    highlighted: ClockHand | null;
    /** The five-minute steps `count-fives` counted, in minutes. */
    fives: {
        from: number;
        to: number;
    } | null;
}
export declare const clockSet: FormatModel<'clock-set', ClockSetState>;
//# sourceMappingURL=clock-set.d.ts.map
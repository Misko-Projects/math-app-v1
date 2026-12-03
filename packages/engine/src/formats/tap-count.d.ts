import { type FormatModel, type FormatState } from './types';
export interface TapCountState extends FormatState<'tap-count'> {
    /** Object indexes in tap order (a double tap appears twice). */
    taps: number[];
    /** Ordinal mode: the ringed object. */
    ringed: number | null;
    /** The entered count (numeral tray, pad or pick), or the spoken total. */
    answer: number | null;
}
export declare const tapCount: FormatModel<'tap-count', TapCountState>;
//# sourceMappingURL=tap-count.d.ts.map
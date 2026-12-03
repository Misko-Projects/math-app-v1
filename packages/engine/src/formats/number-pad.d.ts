import { type FormatModel, type FormatState } from './types';
export interface NumberPadState extends FormatState<'number-pad'> {
    entries: (number | null)[];
    highlighted: string | null;
    stimulusShown: boolean;
}
export declare const numberPad: FormatModel<'number-pad', NumberPadState>;
//# sourceMappingURL=number-pad.d.ts.map
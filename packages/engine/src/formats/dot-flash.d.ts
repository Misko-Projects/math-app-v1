import { type StimulusSpec } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
export interface DotFlashState extends FormatState<'dot-flash'> {
    flashes: number;
    shown: boolean;
    circledGroups: number[] | null;
    answer: number | null;
}
/** The quantity a flash stimulus shows (sum of its groups or object count). */
export declare function stimulusQuantity(s: StimulusSpec): number | null;
/** Visible groups in a flash stimulus (dots groups, filled frames, rekenrek rows in use). */
export declare function stimulusGroups(s: StimulusSpec): number;
export declare const dotFlash: FormatModel<'dot-flash', DotFlashState>;
//# sourceMappingURL=dot-flash.d.ts.map
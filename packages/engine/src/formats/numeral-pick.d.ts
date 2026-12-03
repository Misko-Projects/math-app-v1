import { type ResponseValue } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
export interface NumeralPickState extends FormatState<'numeral-pick'> {
    highlighted: string | null;
    selected: string | null;
}
/** Option id for a numeric option. */
export declare const numberOptionId: (value: number) => string;
/** The number a numeric option id stands for, or null. */
export declare function optionNumber(id: string): number | null;
/** A number response or a numeric pick, read as a number (misconception rules). */
export declare function responseNumber(r: ResponseValue): number | null;
export declare const numeralPick: FormatModel<'numeral-pick', NumeralPickState>;
//# sourceMappingURL=numeral-pick.d.ts.map
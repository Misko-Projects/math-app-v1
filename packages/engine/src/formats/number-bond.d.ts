import { type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'number-bond'>;
export interface NumberBondState extends FormatState<'number-bond'> {
    whole: number | null;
    parts: (number | null)[];
    highlighted: string | null;
}
/** The slot a missing-part/missing-whole item asks for. */
export declare function missingSlot(c: Config): string;
export declare const numberBond: FormatModel<'number-bond', NumberBondState>;
export {};
//# sourceMappingURL=number-bond.d.ts.map
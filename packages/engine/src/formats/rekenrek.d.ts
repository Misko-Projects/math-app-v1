import { type FormatModel, type FormatState } from './types';
export declare const BEADS_PER_ROW = 10;
export interface RekenrekState extends FormatState<'rekenrek'> {
    rows: [number, number];
    value: number | null;
    highlighted: {
        row: number;
        upTo: number;
    } | null;
}
export declare const rekenrek: FormatModel<'rekenrek', RekenrekState>;
//# sourceMappingURL=rekenrek.d.ts.map
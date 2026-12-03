import { type FormatModel, type FormatState } from './types';
export interface TenframeState extends FormatState<'tenframe-fill'> {
    cells: number[][];
    value: number | null;
    highlighted: string | null;
}
export declare function tenframeTotal(cells: number[][]): number;
export declare const tenframeFill: FormatModel<'tenframe-fill', TenframeState>;
//# sourceMappingURL=tenframe-fill.d.ts.map
import { type FormatModel, type FormatState } from './types';
export interface OrderState extends FormatState<'order'> {
    slots: (string | null)[];
    highlighted: string | null;
}
export declare const order: FormatModel<'order', OrderState>;
//# sourceMappingURL=order.d.ts.map
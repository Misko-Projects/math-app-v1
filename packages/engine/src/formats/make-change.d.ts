import { type WidgetConfigOf } from '@number-island/shared';
import { type CoinTrayState } from './coin-pay';
import { PIECE_CENTS } from './money';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'make-change'>;
export interface MakeChangeState extends FormatState<'make-change'>, CoinTrayState {
}
/**
 * The pieces a make-change tray holds: `TRAY_NARROW_PIECES_MAX`, one hop of the count-up line a
 * piece. The board sits beside the price and paid tags (and the line, when it has one), so it is
 * a narrow board either way: a one-row purse over a one-row tray.
 */
export declare const changeTrayCapacity: (_c?: Pick<Config, "countUpLine">) => number;
/** The change owed. */
export declare const changeOwed: (c: Pick<Config, "price" | "paid">) => number;
/** Whether counting up from `price` to `paid` passes a whole dollar on the way. */
export declare function crossesDollar(price: number, paid: number): boolean;
/**
 * The count-up an item teaches (MON.07): from the price, each piece is the biggest one of the
 * purse that the count so far is a whole number of and that does not pass the amount paid. So
 * pennies to the next five, a nickel to the next ten, dimes to the next quarter-step, quarters to
 * the next dollar, then bills: 65¢ to $1.00 is a nickel and three dimes, not a quarter and a
 * dime. Returns the pieces in order, or null when the purse cannot count up that way (it runs
 * out, or has no piece that fits). This is the path a hint or worked solution walks, so it is
 * the one that must fit the tray (`changeTrayCapacity`), not only the fewest pieces.
 */
export declare function countUpPath(c: Pick<Config, 'price' | 'paid' | 'purse'>): (keyof typeof PIECE_CENTS)[] | null;
/** Where the count-up stands: the price plus the change given so far, after each piece. */
export declare function countUpStops(price: number, order: readonly string[]): number[];
export declare const makeChange: FormatModel<'make-change', MakeChangeState>;
export {};
//# sourceMappingURL=make-change.d.ts.map
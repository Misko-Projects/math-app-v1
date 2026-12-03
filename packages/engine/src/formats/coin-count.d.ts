import { BILL_SLOTS, type CoinKind, type WidgetConfigOf } from '@number-island/shared';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'coin-count'>;
/** Bill values a purse can show, in dollars. */
export declare const BILL_VALUES: readonly number[];
/**
 * Room in one purse, in coin slots: the widget draws every piece as its own tap target (≥ 64 px)
 * beside the number pad at the smallest landscape area, and a bill takes three coin slots.
 */
export declare const MAX_COUNT_SLOTS = 12;
/**
 * Room in each of two purses side by side (`compareWith`): two rows of coins (or two bills) a
 * purse, with the choices under them, fit the smallest landscape area.
 */
export declare const MAX_COMPARE_SLOTS = 6;
export { BILL_SLOTS };
/** The coin slots a purse takes. */
export declare const purseSlots: (side: {
    coins: readonly unknown[];
    bills: readonly unknown[];
}) => number;
/** The most one purse holds, in cents: what the four-digit cents pad can answer. */
export declare const MAX_COUNT_CENTS = 9999;
export type CountSide = 'left' | 'right';
/** One piece as drawn: a bill (value in dollars) or a coin, with its id. */
export type CountPiece = {
    id: string;
    kind: 'bill';
    dollars: number;
    cents: number;
} | {
    id: string;
    kind: 'coin';
    coin: CoinKind;
    cents: number;
};
export interface CoinCountState extends FormatState<'coin-count'> {
    sorted: boolean;
    /** The last piece counted on each side (index in the order shown), −1 for none. */
    counted: Record<CountSide, number>;
    /** The running total `say-running` said last. */
    said: number | null;
    value: number | null;
    values: number[] | null;
    choice: string | null;
}
/** The pieces of one side in config order: bills first, then coins. */
export declare function sidePieces(coins: readonly CoinKind[], bills: readonly number[], side: CountSide): CountPiece[];
/** The pieces in the order shown: config order, or biggest first once sorted (stable). */
export declare function shownPieces(c: Pick<Config, 'coins' | 'bills' | 'compareWith'>, side: CountSide, sorted: boolean): CountPiece[];
/** The money on one side, in cents. */
export declare function sideCents(coins: readonly CoinKind[], bills: readonly number[]): number;
/** The running total after counting the first `index + 1` pieces shown. */
export declare function runningTotal(pieces: readonly CountPiece[], index: number): number;
export declare const coinCount: FormatModel<'coin-count', CoinCountState>;
//# sourceMappingURL=coin-count.d.ts.map
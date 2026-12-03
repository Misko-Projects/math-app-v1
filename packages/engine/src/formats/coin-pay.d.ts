import { type WidgetConfigOf } from '@number-island/shared';
import { type PurseKind, type Tray } from './money';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'coin-pay'>;
type Purse = Config['purse'];
/** The most a coin item asks for: $10 (the tray has to show every piece). */
export declare const MAX_PAY_CENTS = 1000;
/**
 * The most pieces the tray holds (shared `TRAY_PIECES_MAX`): a drop into a full tray does nothing,
 * and a config whose answer needs more is refused, so the tray never has to draw a pile it cannot.
 */
export declare const MAX_TRAY_PIECES = 12;
/**
 * The pieces this item's tray holds: `TRAY_NARROW_PIECES_MAX` on the narrow `new-way` board (the
 * ways found sit beside the purse), else `TRAY_PIECES_MAX`.
 */
export declare const payTrayCapacity: (c: Pick<Config, "mode">) => number;
/** Why a narrow board refuses a wide purse (make-change; coin-pay `new-way`). */
export declare const NARROW_PURSE_MESSAGE = "on this board (make-change; coin-pay new-way) the purse is one row: at most 4 coin kinds, the dollar bill counting as 2";
export interface CoinTrayState {
    /** The pieces in the tray, in the order they went in. */
    order: PurseKind[];
    /** The running total said by the last `count-up` (null before any). */
    counted: number | null;
    /** `say-total` was played. */
    totalSaid: boolean;
}
export interface CoinPayState extends FormatState<'coin-pay'>, CoinTrayState {
}
/** The tray's counts, from the pieces in it. */
export declare function trayOf(order: readonly PurseKind[]): Tray;
/**
 * One `drop`: a piece from the purse into the tray (when the purse still has one), or with
 * `to: 'purse'` back out of it. Shared with make-change.
 */
export declare function dropPiece(order: readonly PurseKind[], purse: Purse, coin: unknown, to: string | undefined, index: number | undefined, capacity?: number): PurseKind[];
/** A tray from the generic `answer {coins}` op, in the purse's order, or null when it does not fit. */
export declare function answerOrder(coins: unknown, purse: Purse, capacity?: number): PurseKind[] | null;
/** The response tray: every coin kind, and `dollar` when the purse has bills. */
export declare function responseTray(order: readonly PurseKind[], purse: Purse): Tray;
/**
 * Whether the tray answers the item, as its checker will judge it (`coins.total`, or
 * `coins.fewest` with `requireFewest`; `found` ways do not count again): the right amount, the
 * fewest pieces when asked, and not a way already found. The widget uses it to tell a full tray
 * that is the answer from one the child has to take a coin back out of.
 */
export declare function trayAnswers(c: Config, order: readonly PurseKind[]): boolean;
export declare const coinPay: FormatModel<'coin-pay', CoinPayState>;
export {};
//# sourceMappingURL=coin-pay.d.ts.map
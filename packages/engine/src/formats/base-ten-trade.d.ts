import { type WidgetConfigOf } from '@number-island/shared';
import { type Column, type Hto } from './place-value';
import { type FormatModel, type FormatState } from './types';
type Config = WidgetConfigOf<'base-ten-trade'>;
export interface BaseTenTradeState extends FormatState<'base-ten-trade'> {
    mat: Hto;
    /** `+` only: operand pieces not yet combined onto the mat. */
    pending: Hto;
    /** `-` only: pieces taken off the mat so far, per column. */
    taken: Hto;
    /** Digits written under the algorithm (`showAlgorithm`), per column. */
    written: Record<Column, number | null>;
    value: number | null;
}
export declare const htoValue: (h: Hto) => number;
/** The result a `compute` item asks for (start ± operand), or the start value. */
export declare function computeResult(c: Config): number;
/**
 * Trades the item needs. `compute`: carries (`+`) or borrows (`-`) in the column algorithm on the
 * mat's own columns. `regroup-to`: the single trades from `start` to `regroupTarget`.
 */
export declare function regroupCount(c: Config): number;
/** A subtraction whose ones borrow must cross an empty tens column (304 − 128). */
export declare function borrowsAcrossZero(c: Config): boolean;
/**
 * The supported domain (PR #74): three-digit numbers, well above shipped content (sums to 177,
 * regroups to 99) and inside what the mat draws at 1280 × 800 in K and Grade 1 (the widget's
 * layout test walks every corner).
 * - Every number the mat shows (start, operand, result, regroup target) is at most 999: the mat
 *   has no thousands column.
 * - `compute` writes its numbers in the column algorithm, one digit a column: at most 9 each.
 * - An addition's operand waits in the tray: at most 2 hundreds there, beside a start of at most
 *   8 hundreds.
 * - `regroup-to` shows a number another way: one place traded down (up to 19 tens or ones), or
 *   a two-digit number as all ones (up to 99 ones, with nothing in the other columns).
 */
export declare const TRADE_VALUE_MAX = 999;
/**
 * Whether the mat draws place-value disks (place-value.ts): hundreds are in play, that is a flat
 * is on the mat or in the tray at the start, is asked for, or can be made (the pieces are worth
 * 100 or more). The caps below keep every column of such a mat within DISK_COLUMN_MAX on the way
 * to the answer (at most 19 tens or ones, and 11 hundreds when an addition carries).
 */
export declare function tradeShowsDisks(c: Config): boolean;
export declare const TRADE_COLUMN_MAX = 9;
export declare const TRADE_REGROUP_COLUMN_MAX: Readonly<Hto>;
/** A regroup-to mat that holds only ones (pv.regroup's `ones` decomposition). */
export declare const TRADE_ALL_ONES_MAX = 99;
export declare const TRADE_ADD_START_HUNDREDS_MAX = 8;
export declare const TRADE_ADD_OPERAND_HUNDREDS_MAX = 2;
/**
 * The most pieces one `take` moves, off the mat or (negative) back onto it: a column never holds
 * more (TRADE_ALL_ONES_MAX). A count outside ±this, or one that is not a whole number, is ignored.
 */
export declare const TRADE_TAKE_COUNT_MAX = 99;
/** Where a config leaves the supported domain. */
export declare function domainIssues(c: Config): {
    path: string[];
    message: string;
}[];
export declare const baseTenTrade: FormatModel<'base-ten-trade', BaseTenTradeState>;
export {};
//# sourceMappingURL=base-ten-trade.d.ts.map
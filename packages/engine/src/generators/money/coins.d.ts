import type { CoinKind } from '@number-island/shared';
import { type Purse, type Tray } from '../../formats/money';
import type { GeneratorDef } from '../types';
/** The most coins one counted purse shows (coin-count, one purse): it fits 960 × 600. */
export declare const COUNT_COINS_MAX = 10;
/** The most coins each of two compared purses shows (side by side). */
export declare const COMPARE_COINS_MAX = 6;
/** The most coins an order card's purse shows (three cards in a row). */
export declare const ORDER_COINS_MAX = 4;
/** The most a pay or count item asks for, in cents ($2.00). */
export declare const MONEY_COINS_CENTS_MAX = 200;
/** The most one-dollar bills a dollars item draws. */
export declare const BILLS_MAX = 1;
/** The fewest coins making `cents` (US coins: biggest first is fewest). */
export declare function fewestCoins(cents: number, kinds?: readonly CoinKind[]): CoinKind[];
/** The coins of a purse given by counts, biggest value first. */
export declare function purseCoins(q: number, d: number, n: number, p: number): CoinKind[];
export declare const centsOf: (coins: readonly CoinKind[]) => number;
/** The purse of a pay item: each kind in `kinds` (q, d, n, p, $), unlimited. */
export declare function payPurse(kinds: string): Purse;
/** The most ways a `ways` item asks a child to count (number-pad). */
export declare const WAYS_COUNT_MAX = 6;
/** The ways of a `ways` item on coin-pay: at most a narrow tray's pieces, fewest first, by key. */
export declare function waysList(cents: number, kinds: string): Tray[];
/** How many ways pay `cents` from the kinds (any number of pieces). */
export declare const waysCount: (cents: number, kinds: string) => number;
/** The two purses of a compare item: the fewest coins each, or the poorer in small coins. */
export declare function comparePurses(a: number, b: number, conflict: boolean): [CoinKind[], CoinKind[]];
/** The three writings of an amount (dollars items on numeral-pick): right, no dot, both signs. */
export declare function writings(cents: number): {
    id: string;
    label: string;
}[];
export declare const moneyCoins: GeneratorDef;
/** A tray that pays `cents` from the purse: the fewest pieces, biggest first (greedy over kinds). */
export declare function payTray(cents: number, purse: Purse): Record<string, number>;
//# sourceMappingURL=coins.d.ts.map
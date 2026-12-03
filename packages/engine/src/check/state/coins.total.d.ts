import { type Purse, type Tray } from '../../formats/money';
import { type StateChecker } from './types';
/**
 * The tray a response pays with, when it is worth `target.cents`, fits the target's purse and is
 * not a way already found. Shared by coins.total and coins.fewest.
 */
export declare function paidTray(target: Readonly<Record<string, unknown>>, value: Readonly<Record<string, unknown>>): {
    tray: Tray;
    purse: Purse | undefined;
    cents: number;
} | null;
export declare const coinsTotal: StateChecker;
//# sourceMappingURL=coins.total.d.ts.map
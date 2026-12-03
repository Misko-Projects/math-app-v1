import { type Purse } from '../../formats/money';
/** The purse change is given from: every coin, as many as needed (no forced way). */
export declare const CHANGE_PURSE: Purse;
/** The amounts a shopper pays with. */
export declare const CHANGE_PAID: readonly number[];
/** The count-up from the price to the amount paid, as the pieces' values in cents. */
export declare function changeHops(price: number, paid: number): number[] | null;
/**
 * Whether a change item can be drawn and told truthfully: the price is under the amount paid, the
 * change takes at most a tray of pieces both the fewest way and the counted-up way, and neither the
 * price nor any stop of the count-up before the end equals the change (so no tag, spoken count or
 * worked step says it early, and MC.change-is-price can be told from a right answer).
 */
export declare function changeOk(price: number, paid: number): boolean;
/** The coins of the counted-up change, as a make-change response's `coins`. */
export declare function changeTray(price: number, paid: number): Record<string, number>;
//# sourceMappingURL=change.d.ts.map
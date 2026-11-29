// money.coins `change` (MON.07, K02 slice 6b): something costs `price` cents and the shopper pays
// `paid` (50¢ or a dollar); the change is given by counting up from the price. The helpers here
// decide which items are drawable and true: the count-up the item teaches (`countUpPath`, the
// make-change format's) fits the tray, and no number the item shows or says before the end (the
// price, the stops of the count-up) equals the change.

import { TRAY_NARROW_PIECES_MAX } from '@number-island/shared';
import { countUpPath, countUpStops } from '../../formats/make-change';
import { ALL_COINS, fewestPieces, PIECE_CENTS, type Purse } from '../../formats/money';

/** The purse change is given from: every coin, as many as needed (no forced way). */
export const CHANGE_PURSE: Purse = ALL_COINS;

/** The amounts a shopper pays with. */
export const CHANGE_PAID: readonly number[] = [50, 100];

/** The count-up from the price to the amount paid, as the pieces' values in cents. */
export function changeHops(price: number, paid: number): number[] | null {
  const path = countUpPath({ price, paid, purse: CHANGE_PURSE });
  return path ? path.map((k) => PIECE_CENTS[k]) : null;
}

/**
 * Whether a change item can be drawn and told truthfully: the price is under the amount paid, the
 * change takes at most a tray of pieces both the fewest way and the counted-up way, and neither the
 * price nor any stop of the count-up before the end equals the change (so no tag, spoken count or
 * worked step says it early, and MC.change-is-price can be told from a right answer).
 */
export function changeOk(price: number, paid: number): boolean {
  if (!CHANGE_PAID.includes(paid)) return false;
  if (!Number.isInteger(price) || price < 1 || price >= paid) return false;
  const change = paid - price;
  if (price === change) return false;
  const fewest = fewestPieces(change, CHANGE_PURSE);
  if (fewest === null || fewest > TRAY_NARROW_PIECES_MAX) return false;
  const path = countUpPath({ price, paid, purse: CHANGE_PURSE });
  if (!path || path.length > TRAY_NARROW_PIECES_MAX) return false;
  const stops = countUpStops(price, path).slice(0, -1);
  return !stops.includes(change);
}

/** The coins of the counted-up change, as a make-change response's `coins`. */
export function changeTray(price: number, paid: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of countUpPath({ price, paid, purse: CHANGE_PURSE }) ?? [])
    out[k] = (out[k] ?? 0) + 1;
  return out;
}

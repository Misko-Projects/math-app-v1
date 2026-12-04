// What the Market's foot shows for an answer (05 §4 W8). It comes only from the item's own widget
// and the response the checker accepted (`SceneMoment.given`), and only after a right answer; a
// wrong answer (or a lesson turn answered wrong) is the empty paper bag. Framework-free, and it
// imports no engine code (the item core stays out of the Market's chunk).
//
// - The held count, for make-change: the price, then the child's own change coins smallest first
//   (the order a count up from the price takes: pennies to the next five, then nickels, dimes,
//   quarters, bills), each with the count reached, ending on what was paid. The response is the
//   number of each piece the child gave, not their order. It shows only when the price and the
//   coins really make what was paid, and when it fits (`COUNT_STEPS_MAX`, the change tray's size).
// - The till, for coin-pay and coin-count: the pieces biggest first (the widgets' counting order)
//   and their one total. coin-pay: the child's coins, which make the price. coin-count: the
//   purse's own pieces, which make the total the child gave. At most `TILL_UNITS_MAX` (a bill
//   takes two coins' room).
// - The product coin alone: every other right answer (a story problem, two purses compared, a
//   count too big for the band).

import type { ResponseValue, WidgetConfig } from '@number-island/shared';

export type Piece = 'penny' | 'nickel' | 'dime' | 'quarter' | 'dollar';

export const PIECE_CENTS: Readonly<Record<Piece, number>> = {
  penny: 1,
  nickel: 5,
  dime: 10,
  quarter: 25,
  dollar: 100,
};

/** Smallest first: the order of a count up. */
export const SMALL_FIRST: readonly Piece[] = ['penny', 'nickel', 'dime', 'quarter', 'dollar'];

/** The most coins a held count shows: the make-change tray's size (TRAY_NARROW_PIECES_MAX). */
export const COUNT_STEPS_MAX = 5;
/** The most room the till's pieces take, in coins (a bill takes two). */
export const TILL_UNITS_MAX = 10;

export interface CountStep {
  piece: Piece;
  /** The count reached once this piece is given. */
  total: number;
}

/**
 * How the item writes its amounts, so the band writes them the same way: `money` as the money
 * widgets print a price ("40¢", "$1.35"); `cents` as a coin-count answered in cents ("113¢");
 * `dollars` as one answered on the `$ _ . _ _` pad ("$0.40", "$1.13").
 */
export type AmountUnit = 'money' | 'cents' | 'dollars';

/** An amount written in `unit` (`money` is the widgets' `moneyText`). */
export function amountText(cents: number, unit: AmountUnit): string {
  const dollars = `$${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
  if (unit === 'cents') return `${cents}¢`;
  if (unit === 'dollars') return dollars;
  return cents < 100 ? `${cents}¢` : dollars;
}

export type MarketView =
  | null
  | { kind: 'count'; price: number; steps: CountStep[]; paid: number }
  | { kind: 'till'; pieces: Piece[]; total: number; unit: AmountUnit }
  | { kind: 'coin' }
  | { kind: 'bag' };

const isPiece = (k: string): k is Piece => k in PIECE_CENTS;

/** The pieces of a response's `{ coins }` tray, smallest first, or null when it is not one. */
export function trayPieces(r: ResponseValue): Piece[] | null {
  if (r.kind !== 'state') return null;
  const coins = (r.value as { coins?: unknown }).coins;
  if (!coins || typeof coins !== 'object') return null;
  const out: Piece[] = [];
  for (const k of SMALL_FIRST) {
    const n = (coins as Record<string, unknown>)[k] ?? 0;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) return null;
    for (let i = 0; i < n; i++) out.push(k);
  }
  for (const k of Object.keys(coins)) if (!isPiece(k)) return null;
  return out;
}

export const centsOf = (pieces: readonly Piece[]): number =>
  pieces.reduce((a, p) => a + PIECE_CENTS[p], 0);

const tillUnits = (pieces: readonly Piece[]): number =>
  pieces.reduce((a, p) => a + (p === 'dollar' ? 2 : 1), 0);

/** The held count of a make-change answer, or null when it would not be true or does not fit. */
export function heldCount(
  widget: Extract<WidgetConfig, { format: 'make-change' }>,
  r: ResponseValue,
): Extract<MarketView, { kind: 'count' }> | null {
  const given = trayPieces(r);
  if (!given || given.length === 0 || given.length > COUNT_STEPS_MAX) return null;
  if (widget.price + centsOf(given) !== widget.paid) return null;
  let at = widget.price;
  const steps = given.map((piece) => {
    at += PIECE_CENTS[piece];
    return { piece, total: at };
  });
  return { kind: 'count', price: widget.price, steps, paid: widget.paid };
}

function till(pieces: Piece[], total: number, unit: AmountUnit): MarketView {
  if (pieces.length === 0 || tillUnits(pieces) > TILL_UNITS_MAX || centsOf(pieces) !== total) {
    return { kind: 'coin' };
  }
  return { kind: 'till', pieces: [...pieces].reverse(), total, unit };
}

/** The cents a coin-count answer names: `{n}¢`, or dollars and cents. */
function countAnswer(r: ResponseValue): number | null {
  if (r.kind === 'number') return r.value;
  if (r.kind === 'numbers' && r.values.length === 2) {
    const [d, c] = r.values as [number, number];
    return d * 100 + c;
  }
  return null;
}

/** What the Market shows for `given`, answered right (`right`) or not. */
export function marketView(
  given: { widget: WidgetConfig; response: ResponseValue } | null,
  right: boolean,
): MarketView {
  if (!given) return null;
  if (!right) return { kind: 'bag' };
  const { widget, response } = given;
  switch (widget.format) {
    case 'make-change':
      return heldCount(widget, response) ?? { kind: 'coin' };
    case 'coin-pay': {
      const pieces = trayPieces(response);
      return pieces ? till(pieces, widget.target, 'money') : { kind: 'coin' };
    }
    case 'coin-count': {
      if (widget.compareWith) return { kind: 'coin' };
      const pieces: Piece[] = [...widget.coins];
      for (const b of widget.bills) {
        // Only one-dollar bills are drawn as a piece of the till.
        if (b !== 1) return { kind: 'coin' };
        pieces.push('dollar');
      }
      const total = centsOf(pieces);
      if (countAnswer(response) !== total) return { kind: 'coin' };
      return till(
        SMALL_FIRST.flatMap((k) => pieces.filter((p) => p === k)),
        total,
        widget.answerUnit === 'cents' ? 'cents' : 'dollars',
      );
    }
    default:
      return { kind: 'coin' };
  }
}

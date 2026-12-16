// K27 (#240): the spoken-number card. A format WITHOUT a picture slot (number-line-jump, base-ten-build,
// coin-pay, …) shows the numbers its prompt says on this card, drawn beside the work area; a format
// WITH a picture slot shows them in its picture (K26, #231) and never carries a card. The card holds
// what the prompt SAYS, in the prompt's own form ("+7" for "jump on 7", "46" for "build 46", "35¢"
// for "pay 35¢"), never the finished answer state.

import { z } from 'zod';
import { assertType, type Equals } from '../internal/type-assert';
import type { ItemFormat } from './core';

/** The formats without a picture slot, the only ones whose items may carry a card (K27). */
export const SPOKEN_CARD_FORMATS = [
  'number-line-jump',
  'number-line-place',
  'base-ten-build',
  'base-ten-trade',
  'hundred-chart',
  'tenframe-fill',
  'rekenrek',
  'make-set',
  'expanded-form',
  'clock-set',
  'coin-pay',
  'number-bond',
  'puzzle-grid',
  // #240, second part: their prompts say how many parts, sides, corners, faces, rows or groups.
  'fraction-cut',
  'shape-sort',
  'area-tiles',
  'array-build',
  'equal-groups',
  'perimeter-walk',
] as const satisfies readonly ItemFormat[];

/**
 * What a `count` is a count of, each a small picture beside its number. The puzzle grid's pieces
 * (1–20); then one picture a meaning, each drawn as its activity draws it: an equal part of a whole
 * and a filled one (fraction-cut), a side, a side as long as the others, a square corner and a flat
 * face (shape-sort), a row, a column and a group of things, and one garden square (1–99).
 */
export const COUNT_PICS = [
  'rectangle',
  'square',
  'part',
  'filled',
  'side',
  'same-side',
  'corner',
  'face',
  'row',
  'column',
  'group',
  'tile',
] as const;
export type CountPic = (typeof COUNT_PICS)[number];

/** The minus and times signs the card draws (real typographic signs, never "-" or "x"). */
export const MINUS = '−';
export const TIMES = '×';

export type SpokenToken =
  /**
   * A number as said. An integer (|v| ≤ 999,999) or a decimal below 10 with `places` (1 or 2)
   * written to that many places ("0.29"). `mark`: the place (0 the ones) of a digit the prompt names,
   * drawn with the marked-digit bar (#252).
   */
  | { t: 'num'; v: number; places?: 1 | 2; mark?: number }
  /** A move: a signed whole number ("+7", "−20") with a hop that points its way; `min`: minutes. */
  | { t: 'move'; v: number; unit?: 'min' }
  /** An amount of money: "79¢" (`cents`) or "$1.10" (`dollars`), with a coin picture. */
  | { t: 'money'; cents: number; style: 'cents' | 'dollars' }
  /** A clock time as said ("6:55"). */
  | { t: 'time'; h: number; m: number }
  /** A count of things drawn beside a small picture of one ("3" and a rectangle, "6" and a side). */
  | { t: 'count'; v: number; pic: CountPic }
  /** A sign between them, as the prompt's words mean it ("more than" is ">"). */
  | { t: 'sign'; v: '+' | '−' | '×' | '=' | '?' | '>' | '<' };

export interface SpokenCard {
  tokens: SpokenToken[];
}

/** Most tokens, number-bearing tokens and drawn characters (spaces aside) a card may hold. */
export const SPOKEN_CARD_LIMITS = { tokens: 5, numbers: 3, chars: 14 } as const;

const int = (lo: number, hi: number) => z.number().int().min(lo).max(hi);
const numToken = z
  .object({
    t: z.literal('num'),
    v: z.number(),
    places: z.union([z.literal(1), z.literal(2)]).optional(),
    mark: int(0, 5).optional(),
  })
  // A whole number to 999,999 (a marked place one of its digits), or a decimal below 10 with its
  // places and no mark. NaN and Infinity fail both.
  .refine(
    (k) =>
      (k.places === undefined
        ? Number.isInteger(k.v) && Math.abs(k.v) <= 999_999
        : k.v >= 0 && k.v < 10 && Number(k.v.toFixed(k.places)) === k.v) &&
      (k.mark === undefined || (k.places === undefined && k.mark < String(Math.abs(k.v)).length)),
  );

export const spokenTokenSchema = z.union([
  numToken,
  z.object({
    t: z.literal('move'),
    v: int(-999, 999).refine((v) => v !== 0),
    unit: z.literal('min').optional(),
  }),
  z.object({ t: z.literal('money'), cents: int(1, 10_000), style: z.enum(['cents', 'dollars']) }),
  z.object({ t: z.literal('time'), h: int(1, 12), m: int(0, 59) }),
  z
    .object({ t: z.literal('count'), v: int(1, 99), pic: z.enum(COUNT_PICS) })
    // The puzzle pieces stay 1–20 as K27 shipped them.
    .refine((k) => k.v <= 20 || (k.pic !== 'rectangle' && k.pic !== 'square')),
  z.object({ t: z.literal('sign'), v: z.enum(['+', MINUS, TIMES, '=', '?', '>', '<']) }),
]);
assertType<Equals<z.infer<typeof spokenTokenSchema>, SpokenToken>>(true);

/**
 * Rejects a card the top bar cannot draw: empty, or too many tokens or numbers. Its width
 * (`spokenCardFits`, spoken-text.ts) is checked where a card is built, so boot skips the formatter.
 */
export const spokenCardSchema = z
  .object({ tokens: z.array(spokenTokenSchema).min(1).max(SPOKEN_CARD_LIMITS.tokens) })
  .refine((c) => {
    const values = c.tokens.filter((k) => k.t !== 'sign').length;
    return values > 0 && values <= SPOKEN_CARD_LIMITS.numbers;
  });
assertType<Equals<z.infer<typeof spokenCardSchema>, SpokenCard>>(true);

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
] as const satisfies readonly ItemFormat[];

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
  /** A count of things drawn beside a small picture of one ("3" and a rectangle). */
  | { t: 'count'; v: number; pic: 'rectangle' | 'square' | 'cell' }
  /** A sign between them, as the prompt's words mean it ("more than" is ">"). */
  | { t: 'sign'; v: '+' | '−' | '×' | '=' | '?' | '>' | '<' };

export interface SpokenCard {
  tokens: SpokenToken[];
}

/** Most tokens, number-bearing tokens and drawn characters (spaces aside) a card may hold. */
export const SPOKEN_CARD_LIMITS = { tokens: 5, numbers: 3, chars: 14 } as const;

/** "1,000" style grouping, as the prompts write numbers of 1,000 or more. */
const grouped = (n: number): string => {
  const s = String(Math.abs(n));
  const g = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return n < 0 ? `${MINUS}${g}` : g;
};

/** The text a token draws (the move's unit and the pictures aside). */
export function spokenTokenText(k: SpokenToken): string {
  switch (k.t) {
    case 'num':
      return k.places ? k.v.toFixed(k.places) : grouped(k.v);
    case 'move':
      return `${k.v < 0 ? MINUS : '+'}${grouped(Math.abs(k.v))}`;
    case 'money':
      return k.style === 'cents'
        ? `${k.cents}¢`
        : `$${Math.floor(k.cents / 100)}.${String(k.cents % 100).padStart(2, '0')}`;
    case 'time':
      return `${k.h}:${String(k.m).padStart(2, '0')}`;
    case 'count':
      return String(k.v);
    case 'sign':
      return k.v;
  }
}

const int = (lo: number, hi: number) => z.number().int().min(lo).max(hi);
const numToken = z
  .object({
    t: z.literal('num'),
    v: z.number().finite(),
    places: z.union([z.literal(1), z.literal(2)]).optional(),
    mark: int(0, 5).optional(),
  })
  .refine(
    (k) =>
      k.places === undefined
        ? Number.isInteger(k.v) && Math.abs(k.v) <= 999_999
        : k.v >= 0 && k.v < 10 && Number.isInteger(Math.round(k.v * 10 ** k.places * 1e6) / 1e6),
    { message: 'a whole number up to 999,999, or a decimal below 10 with its places' },
  )
  .refine(
    (k) =>
      k.mark === undefined || (k.places === undefined && k.mark < String(Math.abs(k.v)).length),
    {
      message: 'the marked place must be a digit of the number',
    },
  );

export const spokenTokenSchema = z.union([
  numToken,
  z.object({
    t: z.literal('move'),
    v: int(-999, 999).refine((v) => v !== 0, { message: 'a move is never 0' }),
    unit: z.literal('min').optional(),
  }),
  z.object({ t: z.literal('money'), cents: int(1, 10_000), style: z.enum(['cents', 'dollars']) }),
  z.object({ t: z.literal('time'), h: int(1, 12), m: int(0, 59) }),
  z.object({ t: z.literal('count'), v: int(1, 20), pic: z.enum(['rectangle', 'square', 'cell']) }),
  z.object({ t: z.literal('sign'), v: z.enum(['+', MINUS, TIMES, '=', '?', '>', '<']) }),
]);
assertType<Equals<z.infer<typeof spokenTokenSchema>, SpokenToken>>(true);

/** Rejects a card the top bar cannot draw: empty, too many tokens or numbers, or too wide. */
export const spokenCardSchema = z
  .object({ tokens: z.array(spokenTokenSchema).min(1).max(SPOKEN_CARD_LIMITS.tokens) })
  .refine((c) => c.tokens.filter((k) => k.t !== 'sign').length <= SPOKEN_CARD_LIMITS.numbers, {
    message: `at most ${SPOKEN_CARD_LIMITS.numbers} numbers on a card`,
  })
  .refine((c) => c.tokens.some((k) => k.t !== 'sign'), { message: 'a card says a number' })
  .refine((c) => c.tokens.map(spokenTokenText).join('').length <= SPOKEN_CARD_LIMITS.chars, {
    message: `at most ${SPOKEN_CARD_LIMITS.chars} characters on a card`,
  });
assertType<Equals<z.infer<typeof spokenCardSchema>, SpokenCard>>(true);

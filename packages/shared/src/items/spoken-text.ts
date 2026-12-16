// K27 (#240): the text a spoken-number card draws. Kept apart from the card's schema (spoken.ts),
// which items parse through at boot: only the card's view and the engine load this.

import { MINUS, SPOKEN_CARD_LIMITS, type SpokenCard, type SpokenToken } from './spoken';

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

/** True when the card's tokens, written out, fit one line of the top bar (14 characters). */
export function spokenCardFits(card: SpokenCard): boolean {
  return card.tokens.map(spokenTokenText).join('').length <= SPOKEN_CARD_LIMITS.chars;
}

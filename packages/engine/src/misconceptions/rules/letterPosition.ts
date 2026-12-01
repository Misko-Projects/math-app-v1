// MC.letter-position (03 §7.2, #17 slice 6f), answer: the child reads the letter for the unknown
// as its place in the alphabet ("n + 6 = 15" → 14, a = 1 … z = 26) instead of the number that
// makes the sentence true. It fires only when the typed value is the letter's place and that is
// not the answer.

import type { GeneratedItem, ResponseValue } from '@number-island/shared';
import type { MisconceptionRule } from '../rules';
import { askedNumbers, responseWith, rewritesAsked } from './asked';

/** The letter's place in the alphabet when the item has a letter for its unknown, else null. */
export function letterPlace(item: GeneratedItem): number | null {
  const l = item.params.letter;
  if (typeof l !== 'string' || !/^[a-z]$/.test(l)) return null;
  const place = l.charCodeAt(0) - 96;
  const asked = askedNumbers(item);
  if (asked?.length !== 1 || asked[0] === place) return null;
  return place;
}

export const letterPosition: MisconceptionRule = {
  id: 'letterPosition',
  kind: 'answer',
  applies: (item) => letterPlace(item) !== null,
  predict(item): ResponseValue | null {
    const v = letterPlace(item);
    return v === null ? null : responseWith(item, [v]);
  },
  match(item, r) {
    const v = letterPlace(item);
    if (v === null) return false;
    return rewritesAsked(item, r, (want, got) => want !== v && got === v);
  },
};

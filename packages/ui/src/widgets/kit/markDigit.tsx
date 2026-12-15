import type { ReactNode } from 'react';

/**
 * A written number with the digit at `place` (0 the ones, counted from the right past any comma or
 * point) in a mark: the digit a prompt names ("What is the 5 worth?"). No such place: as written.
 * A screen reader hears the number, then `said` ("the 9 is marked"), never what the digit is worth.
 */
export function markDigit(text: string, place: number, said: (d: string) => string): ReactNode {
  let seen = -1;
  for (let i = text.length - 1; i >= 0; i -= 1) {
    if (!/\p{Nd}/u.test(text[i] as string)) continue;
    seen += 1;
    if (seen === place) {
      return (
        <>
          {text.slice(0, i)}
          <span className="ni-expr__mark">{text[i]}</span>
          {text.slice(i + 1)}
          <span className="ni-visually-hidden"> {said(text[i] as string)}</span>
        </>
      );
    }
  }
  return text;
}

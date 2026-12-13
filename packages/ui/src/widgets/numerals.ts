import { createContext, useContext } from 'react';

/**
 * Whether this item draws every numeral of 1,000 or more with a thousands comma (the config's
 * `groupThousands`, #17 slice 7a). WidgetHost provides it, so pictures and entry boxes deep in a
 * widget format numerals the same way without each widget passing it down.
 */
export const GroupThousandsContext = createContext(false);

/** A whole number as drawn: "4,006" when grouping is on and the number has four digits or more. */
export function formatNumeral(n: number, group: boolean): string {
  if (!group || !Number.isSafeInteger(n) || Math.abs(n) < 1000) return String(n);
  return n.toLocaleString('en-US');
}

/** The formatter for the current item. */
export function useNumeral(): (n: number) => string {
  const group = useContext(GroupThousandsContext);
  return (n: number) => formatNumeral(n, group);
}

/**
 * The value of a numeral label, plain ("3852") or with thousands commas ("3,852", a grouping
 * item's option); null for anything else (a word, "$1.25", "1/2").
 */
export function numeralValue(label: string | undefined): number | null {
  if (label === undefined) return null;
  if (!/^-?\d+$/.test(label) && !/^-?\d{1,3}(?:,\d{3})+$/.test(label)) return null;
  const n = Number(label.replace(/,/g, ''));
  return Number.isSafeInteger(n) ? n : null;
}

/** The largest number spoken as a whole (`numberClips`); larger ones are read digit by digit. */
export const SPOKEN_WHOLE_MAX = 1_000_000;

/** The phrase parts that speak n: the whole number, or its digits past SPOKEN_WHOLE_MAX. */
export function numberPhrases(n: number): { number: number }[] {
  if (Math.abs(n) <= SPOKEN_WHOLE_MAX) return [{ number: n }];
  // A negative number's first digit carries the sign ("negative 1, 2, 3, …").
  const sign = n < 0 ? -1 : 1;
  return [...String(Math.abs(n))].map((d, i) => ({
    number: i === 0 ? sign * Number(d) : Number(d),
  }));
}

/** Typed digits as drawn: commas between groups of three when grouping is on ("4006" → "4,006"). */
export function groupDigitText(text: string, group: boolean): string {
  if (!group || !/^\d{4,}$/.test(text)) return text;
  return text.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

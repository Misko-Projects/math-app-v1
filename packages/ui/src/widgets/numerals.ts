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

/** Typed digits as drawn: commas between groups of three when grouping is on ("4006" → "4,006"). */
export function groupDigitText(text: string, group: boolean): string {
  if (!group || !/^\d{4,}$/.test(text)) return text;
  return text.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

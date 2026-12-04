// What the Bakery's foot shows for an answer (05 §4 W7): the counter's measuring line, the seagull
// with what was left over, the oven's new loaf, or the flat dough. It comes only from the item's
// own widget and the response the checker accepted (`SceneMoment.given`), never from a guess, and
// only after a right answer; a wrong answer (or a lesson turn answered wrong) is the flat dough.
// Framework-free.
//
// - The counter line, for a fraction: the line from 0 to `max` wholes, a tick at every 1/`parts`,
//   and the fraction (`mark`) where it sits. fraction-cut: the cut whole, its shaded parts out of
//   its parts (no shading: the cut only, no mark). fraction-pick: a named fraction as the child
//   typed it (an equivalent one where the item takes it); a picked picture cut into equal parts
//   shows that cut, no mark. fraction-line: the room line's own denominator and maximum, and its
//   target (place, read) or its cut (partition).
// - The seagull, for a share: exactly what cannot be shared, `items mod recipients` (two for
//   even-odd), from the item; nothing when the sharing is exact.
// - The oven's loaf: every other right answer (a fair-or-not choice, an unequal picture).

import type { ResponseValue, SpriteId, WidgetConfig } from '@number-island/shared';

export interface Fraction {
  a: number;
  b: number;
}

export type BakeryView =
  | null
  | { kind: 'line'; max: number; parts: number; mark: Fraction | null }
  | { kind: 'gull'; leftover: number; sprite: SpriteId }
  | { kind: 'loaf' }
  | { kind: 'flat' };

/** The most intervals the counter line draws (eighths of one, fourths of two): ~44 px apart at 960. */
export const LINE_INTERVALS_MAX = 8;

const whole = (n: number) => Number.isInteger(n) && n > 0;

function line(max: number, parts: number, mark: Fraction | null): BakeryView {
  if (!whole(max) || !whole(parts) || max * parts > LINE_INTERVALS_MAX) return { kind: 'loaf' };
  if (
    mark &&
    (!whole(mark.b) || mark.a < 0 || !Number.isInteger(mark.a) || mark.a / mark.b > max)
  ) {
    return { kind: 'loaf' };
  }
  return { kind: 'line', max, parts, mark };
}

function fractionPicked(
  widget: Extract<WidgetConfig, { format: 'fraction-pick' }>,
  r: ResponseValue,
) {
  if (widget.mode === 'name' && r.kind === 'numbers' && r.values.length === 2) {
    const [a, b] = r.values as [number, number];
    return whole(b) ? line(Math.max(1, Math.ceil(a / b)), b, { a, b }) : { kind: 'loaf' as const };
  }
  if (widget.mode === 'pick-picture' && r.kind === 'choice') {
    const s = widget.options?.find((o) => o.id === r.id)?.stimulus;
    // A whole cut into equal parts: the counter shows the cut. An unequal one has no place on a line.
    if (s?.kind === 'fraction' && s.equalParts && s.shaded === 0) return line(1, s.parts, null);
  }
  return { kind: 'loaf' as const };
}

/** What the Bakery shows for `given`, answered right (`right`) or not. */
export function bakeryView(
  given: { widget: WidgetConfig; response: ResponseValue } | null,
  right: boolean,
): BakeryView {
  if (!given) return null;
  if (!right) return { kind: 'flat' };
  const { widget, response } = given;
  switch (widget.format) {
    case 'fraction-cut': {
      const shade = widget.shade ?? 0;
      return line(1, widget.parts, shade > 0 ? { a: shade, b: widget.parts } : null);
    }
    case 'fraction-pick':
      return fractionPicked(widget, response);
    case 'fraction-line':
      if (widget.mode === 'partition') return line(widget.max, widget.denominator, null);
      return widget.target ? line(widget.max, widget.denominator, widget.target) : { kind: 'loaf' };
    case 'equal-share': {
      if (widget.ask === 'fair-or-not') return { kind: 'loaf' };
      const among = widget.ask === 'even-odd' ? 2 : widget.recipients;
      return { kind: 'gull', leftover: widget.items % among, sprite: widget.sprite };
    }
    default:
      return { kind: 'loaf' };
  }
}

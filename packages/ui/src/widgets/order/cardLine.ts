import type { StimulusSpec } from '@number-island/shared';
import { fittedLineNumeralPx, labelWidthPx, NUMERAL_FLOOR_PX } from '../kit';

type LineSpec = Extract<StimulusSpec, { kind: 'number-line' }>;

/**
 * The numerals of a line on a short card, before the card scales it (#333): drawn at its usual
 * 48 px the line's own headroom would leave them under the 32 px floor.
 */
const CARD_NUMERAL_PX = 60;

export interface CardLine {
  /** The picture's height on its card. */
  h: number;
  /** The px its numerals are drawn at (null: it prints none). */
  drawnPx: number | null;
  /** `FitPicture`'s `numeralPx` and `linePad`, the same on every card (absent: its own). */
  numeralPx?: number;
  pad?: number;
}

/**
 * How a set of order cards draws its number lines: as they were, `heights.normal` tall, where the
 * number a line prints reads at 32 px (05 §11). Where it does not, the line takes the card's
 * tighter margins (`heights.tight`) and larger numerals, with one end room for every card so a
 * place on one line is the same place on the next.
 */
export function cardLine(
  lines: readonly LineSpec[],
  heights: { normal: number; tight: number },
): CardLine {
  const smallest = (h: number, px?: number) =>
    lines.reduce<number | null>((least, spec) => {
      const drawn = fittedLineNumeralPx(spec, h, true, px);
      return drawn === null ? least : Math.min(least ?? drawn, drawn);
    }, null);
  const drawnPx = smallest(heights.normal);
  if (drawnPx === null || drawnPx >= NUMERAL_FLOOR_PX) return { h: heights.normal, drawnPx };
  const labels = lines.flatMap((spec) => (spec.marks ?? []).map((m) => m.label ?? ''));
  return {
    h: heights.tight,
    drawnPx: smallest(heights.tight, CARD_NUMERAL_PX),
    numeralPx: CARD_NUMERAL_PX,
    pad: Math.ceil(Math.max(...labels.map((l) => labelWidthPx(l, CARD_NUMERAL_PX))) / 2) + 2,
  };
}

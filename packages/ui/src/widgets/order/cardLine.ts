import type { StimulusSpec } from '@number-island/shared';
import {
  fittedLineNumeralPx,
  labelWidthPx,
  NUMERAL_FLOOR_PX,
  numberLineHeight,
  numberLineViewScale,
} from '../kit';
import { PICTURE_NUMERAL_PX } from '../kit/NumberLineView';

type LineSpec = Extract<StimulusSpec, { kind: 'number-line' }>;

/**
 * The numerals of a line on a short card, before the card scales it (#333): drawn at its usual
 * 48 px the line's own headroom would leave them under the 32 px floor. The larger one is for the
 * shortest picture a card gives, 48 px tall, under a number of the card's own.
 */
const CARD_NUMERAL_PX = 60;
const CARD_NUMERAL_MAX_PX = 140;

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
  const labels = lines.flatMap((spec) => (spec.marks ?? []).map((m) => m.label ?? ''));
  /** The end room that keeps the widest number inside its line, wherever its mark is. */
  const endRoom = (px: number) =>
    Math.ceil(Math.max(0, ...labels.map((l) => labelWidthPx(l, px))) / 2) + 2;

  const drawnPx = smallest(heights.normal);
  if (drawnPx === null) return { h: heights.normal, drawnPx };
  if (drawnPx >= NUMERAL_FLOOR_PX) {
    // A line's own end room holds its own end numbers; a mark's number may be wider ("0.95").
    const pad = endRoom(PICTURE_NUMERAL_PX);
    const own = lines.map(
      ({ min, max }) =>
        numberLineViewScale({ min, max, headroom: 0, numeralPx: PICTURE_NUMERAL_PX }).pad,
    );
    return { h: heights.normal, drawnPx, ...(pad > Math.min(...own) ? { pad } : {}) };
  }
  // The line's height is its numerals' and a fixed rest: the size that reads at 32 px follows.
  const rest = Math.max(...lines.map((spec) => numberLineHeight(spec, true, 0)));
  const need = (NUMERAL_FLOOR_PX * rest) / Math.max(1, heights.tight - NUMERAL_FLOOR_PX);
  const numeralPx = Math.min(CARD_NUMERAL_MAX_PX, Math.max(CARD_NUMERAL_PX, Math.ceil(need)));
  return {
    h: heights.tight,
    drawnPx: smallest(heights.tight, numeralPx),
    numeralPx,
    pad: endRoom(numeralPx),
  };
}

/**
 * A line's tick step, taken 2, 5, 10, 20… times as far apart, `by` times at least: the closest that
 * lands on both the line's ends, or where none does (0 to 101) the closest of all.
 */
export function thinnedTicks({ min, max, ticksEvery }: LineSpec, by: number): number | null {
  if (ticksEvery === null || by <= 1) return ticksEvery;
  const steps: number[] = [];
  for (let ten = 1; ten <= 10 * by; ten *= 10) {
    for (const k of [1, 2, 5]) if (ten * k >= by) steps.push(ticksEvery * ten * k);
  }
  const whole = (v: number) => Math.abs(v - Math.round(v)) < 1e-9;
  return steps.find((step) => whole(min / step) && whole(max / step)) ?? (steps[0] as number);
}

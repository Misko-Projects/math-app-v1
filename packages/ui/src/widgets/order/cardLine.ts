import type { StimulusSpec } from '@number-island/shared';
import {
  fittedLineNumeralPx,
  labelledPad,
  labelsClear,
  labelWidthPx,
  NUMERAL_FLOOR_PX,
  numberLineHeight,
  PICTURE_NUMERAL_PX,
} from '../kit';

type LineSpec = Extract<StimulusSpec, { kind: 'number-line' }>;

/**
 * The numerals of a line on a short card, before the card scales it (#333): drawn at its usual
 * 48 px the line's own headroom would leave them under the 32 px floor.
 */
const CARD_NUMERAL_PX = 60;
/** Clear px on screen between two numbers of one line (4 at least, 05 §11). */
const NUMBER_AIR = 4.5;

export interface CardLine {
  /** The picture's height on its card. */
  h: number;
  /** The px its numerals are drawn at (null: it prints none). */
  drawnPx: number | null;
  /** `FitPicture`'s `numeralPx` and `linePad`, the same on every card (absent: its own). */
  numeralPx?: number;
  pad?: number;
}

/** A card's line has several marks and prints a number at one: only its place says whose it is. */
export const severalMarks = (lines: readonly LineSpec[]): boolean =>
  lines.some(({ marks = [] }) => marks.length > 1 && marks.some((m) => m.label !== undefined));

/**
 * A line's tick step, thinned 2, 5, 10, 20… times so its ticks stand at least `by` times as far
 * apart and still land on both its ends. Null (no ticks) where no such step does.
 */
export function thinnedTicks({ min, max, ticksEvery }: LineSpec, by: number): number | null {
  if (ticksEvery === null || by <= 1) return ticksEvery;
  const whole = (v: number) => Math.abs(v - Math.round(v)) < 1e-9;
  for (let ten = 1; ten <= 10 * by; ten *= 10) {
    for (const k of [1, 2, 5]) {
      const step = ticksEvery * ten * k;
      if (ten * k >= by && whole(min / step) && whole(max / step)) return step;
    }
  }
  return null;
}

/**
 * Lines with several marks, `width` px wide on their cards: the largest numerals that keep every
 * number over its own mark, clear of the next. Where 32 px ones still touch (two marks closer than
 * their numbers are wide) they are drawn at 32 px all the same. Null: the cards are too short.
 */
function fitMarks(
  lines: readonly LineSpec[],
  heights: { normal: number; tight: number },
  width: number,
): CardLine | null {
  let fit: CardLine | null = null;
  for (const [h, largest] of [
    [heights.normal, PICTURE_NUMERAL_PX],
    [heights.tight, CARD_NUMERAL_PX],
  ] as const) {
    for (let px = largest; px >= NUMERAL_FLOOR_PX; px -= 1) {
      const drawnPx = Math.min(
        ...lines.map((spec) => fittedLineNumeralPx(spec, h, true, px) ?? Number.POSITIVE_INFINITY),
      );
      if (drawnPx < NUMERAL_FLOOR_PX) break;
      const drawn = lines.map((spec) => {
        const scale = Math.min(1, h / numberLineHeight(spec, true, px));
        return { spec, scale, w: Math.floor(width / scale) };
      });
      const pad = Math.ceil(Math.max(...drawn.map(({ spec, w }) => labelledPad(spec, px, w))));
      fit = { h, drawnPx, numeralPx: px, pad };
      if (
        drawn.every(({ spec, scale, w }) => labelsClear(spec, px, w - 2 * pad, NUMBER_AIR / scale))
      )
        return fit;
    }
  }
  return fit;
}

/**
 * How a set of order cards draws its number lines: as they were, `heights.normal` tall, where the
 * number a line prints reads at 32 px (05 §11). Where it does not, the line takes the card's
 * tighter margins (`heights.tight`) and larger numerals, with one end room for every card so a
 * place on one line is the same place on the next. A set with several marks on a card is sized by
 * its numbers in the card's `width` (`fitMarks`).
 */
export function cardLine(
  lines: readonly LineSpec[],
  heights: { normal: number; tight: number },
  width: number,
): CardLine {
  const marked = severalMarks(lines) ? fitMarks(lines, heights, width) : null;
  if (marked) return marked;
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

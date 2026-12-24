import type { StimulusSpec } from '@number-island/shared';
import {
  fittedLineNumeralPx,
  labelWidthPx,
  NUMERAL_FLOOR_PX,
  numberLineHeight,
  numberLineViewScale,
} from '../kit';
import { PICTURE_NUMERAL_PX, stepsBetween } from '../kit/NumberLineView';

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
 * A line's tick step where its ticks stand `pitch` px apart and `least` is wanted: 2, 5, 10, 20…
 * times as far apart, the closest far enough that lands on both the line's ends, or where none does
 * (0 to 101) the closest. A line too short for that keeps the ticks it can: at least one, if it has
 * any. What a step lands on is what `NumberLineView` draws at it.
 */
export function thinnedTicks(
  { min, max, ticksEvery }: LineSpec,
  pitch: number,
  least: number,
): number | null {
  if (ticksEvery === null || pitch >= least) return ticksEvery;
  const span = max - min;
  // The step wanted, in the line's own numbers: no more than the whole line.
  const wanted = pitch > 0 ? Math.min(span, (ticksEvery / pitch) * least) : span;
  // Ticks too fine to be counted exactly give way to those of a power of ten.
  const unit = Number.isSafeInteger(Math.ceil(span / ticksEvery))
    ? ticksEvery
    : 10 ** Math.floor(Math.log10(wanted));
  const by = wanted / unit;
  // A step too long or too short for a number to hold is no step to look for.
  if (!Number.isFinite(by)) return ticksEvery;
  const tens = Math.ceil(Math.log10(Math.max(1, by))) + 1;
  const times = Array.from({ length: tens + 1 }, (_, n) =>
    [1, 2, 5].map((k) => k * 10 ** n),
  ).flat();
  const drawn = (k: number) => stepsBetween(min, max, unit * k);
  const onLine = (k: number) => drawn(k).length > 0;
  const onEnds = (k: number) => {
    const ticks = drawn(k);
    return ticks[0] === min && ticks.at(-1) === max;
  };
  const apart = times.filter((k) => k >= by * (1 - 1e-9));
  const k = apart.find(onEnds) ?? apart.find(onLine) ?? times.reverse().find(onLine);
  return k === undefined ? ticksEvery : unit * k;
}

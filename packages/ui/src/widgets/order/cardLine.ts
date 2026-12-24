import type { StimulusSpec } from '@number-island/shared';
import {
  fittedLineNumeralPx,
  type LabelRow,
  LINE_BARE_PAD,
  LINE_MAX_W,
  labelledPad,
  labelsClear,
  labelWidthPx,
  NUMERAL_FLOOR_PX,
  numberLineHeight,
  PICTURE_NUMERAL_PX,
  rowWidth,
} from '../kit';

type LineSpec = Extract<StimulusSpec, { kind: 'number-line' }>;

/**
 * The numerals of a line on a short card, before the card scales it (#333): drawn at its usual
 * 48 px the line's own headroom would leave them under the 32 px floor.
 */
const CARD_NUMERAL_PX = 60;
/** Clear px on screen between two numbers of one line (4 at least, 05 §11). */
const NUMBER_AIR = 4.5;
/** Room for the leaders of numbers moved off their marks, in px before scaling. */
const LEADER_RISE = 24;

/** `from`, `from` ± 1, … `to`. */
const sizes = (from: number, to: number): number[] =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + Math.sign(to - from) * i);
/**
 * The numerals tried in a row that takes only its ink's room: the usual ones, largest first; then
 * larger ones, on a line drawn smaller, only as large as 32 px on screen needs.
 */
const ROW_SIZES = [...sizes(CARD_NUMERAL_PX, NUMERAL_FLOOR_PX), ...sizes(CARD_NUMERAL_PX + 1, 120)];

export interface CardLine {
  /** The picture's height on its card, and its width where a row of numbers needs more of it. */
  h: number;
  w?: number;
  /** The px its numerals are drawn at (null: it prints none). */
  drawnPx: number | null;
  /** `FitPicture`'s `numeralPx` and `linePad`, the same on every card (absent: its own). */
  numeralPx?: number;
  pad?: number;
  /** The numbers of a line with several marks, on a card too short to draw them the usual way. */
  labelRow?: LabelRow;
}

/** The scale a card draws a line at. */
export const cardScale = (
  spec: LineSpec,
  { h, numeralPx, labelRow }: Pick<CardLine, 'h' | 'numeralPx' | 'labelRow'>,
): number => Math.min(1, h / numberLineHeight(spec, true, numeralPx, labelRow));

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
 * Lines with several marks, `widths` px wide on their cards: the largest numerals that keep every
 * number over its own mark, clear of the next and at 32 px or more. A card too short for those
 * gives the numbers only their ink's room. Where two marks are closer than their numbers are wide,
 * the numbers move apart on their row, each joined to its own mark by a leader. Only a row too long
 * for the card at 32 px is drawn smaller: numbers that touch could not be read at any size.
 */
function fitMarks(
  lines: readonly LineSpec[],
  heights: { normal: number; tight: number },
  widths: { normal: number; tight: number },
): CardLine | null {
  const labelled = lines.filter(({ marks }) => marks?.some((m) => m.label !== undefined));
  type Line = Omit<CardLine, 'drawnPx' | 'numeralPx' | 'pad'>;
  const fit = (line: Line & { numeralPx: number }, floor: number) => {
    const { numeralPx: px, labelRow } = line;
    const scale = Math.min(...labelled.map((spec) => cardScale(spec, line)));
    const drawnPx = px * scale;
    if (drawnPx < floor || drawnPx > PICTURE_NUMERAL_PX) return null;
    const air = NUMBER_AIR / scale;
    const w = Math.min(LINE_MAX_W, Math.floor((line.w ?? widths.normal) / scale));
    if (labelRow && labelRow.rise > 0) {
      const texts = labelled.map(({ marks = [] }) => marks.flatMap((m) => m.label ?? []));
      return texts.every((row) => rowWidth(row, px, air) <= w)
        ? { ...line, drawnPx, pad: LINE_BARE_PAD, labelRow: { ...labelRow, air } }
        : null;
    }
    const pad = Math.ceil(Math.max(...labelled.map((spec) => labelledPad(spec, px, w))));
    return labelled.every((spec) => labelsClear(spec, px, w - 2 * pad, air))
      ? { ...line, drawnPx, pad }
      : null;
  };
  const row = (rise: number) => ({
    h: heights.tight,
    w: widths.tight,
    labelRow: { air: 0, rise },
  });
  const over = [
    { line: { h: heights.normal }, px: sizes(PICTURE_NUMERAL_PX, NUMERAL_FLOOR_PX) },
    { line: { h: heights.tight }, px: sizes(CARD_NUMERAL_PX, NUMERAL_FLOOR_PX) },
    { line: row(0), px: ROW_SIZES },
  ];
  const tries: { line: Line; px: number[]; floor?: number }[] = [
    // A tall card's numbers read at 40 px before it keeps its usual margins.
    ...over.map(({ line }) => ({ line, px: sizes(CARD_NUMERAL_PX, NUMERAL_FLOOR_PX), floor: 40 })),
    ...over,
    { line: row(LEADER_RISE), px: ROW_SIZES },
    { line: row(LEADER_RISE), px: sizes(120, 1), floor: 0 },
  ];
  for (const { line, px, floor = NUMERAL_FLOOR_PX } of tries) {
    for (const numeralPx of px) {
      const found = fit({ ...line, numeralPx }, floor);
      if (found) return found;
    }
  }
  return null;
}

/**
 * How a set of order cards draws its number lines: as they were, `heights.normal` tall, where the
 * number a line prints reads at 32 px (05 §11). Where it does not, the line takes the card's
 * tighter margins (`heights.tight`) and larger numerals, with one end room for every card so a
 * place on one line is the same place on the next. A set with several marks on a card is sized by
 * its numbers in the card's `widths` (`fitMarks`).
 */
export function cardLine(
  lines: readonly LineSpec[],
  heights: { normal: number; tight: number },
  widths: { normal: number; tight: number },
): CardLine {
  const marked = severalMarks(lines) ? fitMarks(lines, heights, widths) : null;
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

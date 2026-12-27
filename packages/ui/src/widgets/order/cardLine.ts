import type { StimulusSpec } from '@number-island/shared';
import {
  fittedLineNumeralPx,
  LINE_BARE_PAD,
  LINE_MAX_W,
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
  /** `FitPicture`'s `numeralPx`, the same on every card (absent: its own). */
  numeralPx?: number;
  /** `FitPicture`'s `lineHeight`, on every card the tallest line's: one scale for them all. */
  lineHeight: number;
  /** `FitPicture`'s `linePad`, on every card: the end room lines like these are drawn with. */
  pad: number;
  /** The least end room that still holds every number, for lines too short for `pad`. */
  leastPad: number;
}

/**
 * How a set of order cards draws its number lines: as they were, `heights.normal` tall, where the
 * number a line prints reads at `floorPx` (05 §11). Where it does not, the line takes the card's
 * tighter margins (`heights.tight`) and larger numerals. Every line of the set gets one height and
 * one end room, whichever cards print a number: equal ranges are equally long, and a place on one
 * line is the same place on the next.
 */
export function cardLine(
  lines: readonly LineSpec[],
  heights: { normal: number; tight: number },
  floorPx: number = NUMERAL_FLOOR_PX,
): CardLine {
  const smallest = (h: number, px?: number) =>
    lines.reduce<number | null>((least, spec) => {
      const drawn = fittedLineNumeralPx(spec, h, true, px);
      return drawn === null ? least : Math.min(least ?? drawn, drawn);
    }, null);
  const lineHeight = (px: number) =>
    Math.max(0, ...lines.map((spec) => numberLineHeight(spec, true, px)));
  const labels = lines.flatMap((spec) => (spec.marks ?? []).flatMap((m) => m.label ?? []));
  /** The end room that keeps the widest number inside its line, wherever its mark is. */
  const endRoom = (px: number) =>
    Math.max(
      LINE_BARE_PAD,
      Math.ceil(Math.max(0, ...labels.map((l) => labelWidthPx(l, px))) / 2) + 2,
    );

  const drawnPx = smallest(heights.normal);
  if (drawnPx === null || drawnPx >= floorPx) {
    const leastPad = endRoom(PICTURE_NUMERAL_PX);
    // Lines that all print a number keep the end room such a line has for its own end numbers.
    const pad = Math.min(
      ...lines.map(({ min, max, marks }) =>
        marks?.some((m) => m.label !== undefined)
          ? numberLineViewScale({ min, max, headroom: 0, numeralPx: PICTURE_NUMERAL_PX }).pad
          : LINE_BARE_PAD,
      ),
    );
    return {
      h: heights.normal,
      drawnPx,
      lineHeight: lineHeight(PICTURE_NUMERAL_PX),
      pad: lines.length > 0 ? Math.max(leastPad, pad) : leastPad,
      leastPad,
    };
  }
  // The line's height is its numerals' and a fixed rest: the size that reads at the floor follows.
  const rest = lineHeight(0);
  const need = (floorPx * rest) / Math.max(1, heights.tight - floorPx);
  const numeralPx = Math.min(CARD_NUMERAL_MAX_PX, Math.max(CARD_NUMERAL_PX, Math.ceil(need)));
  return {
    h: heights.tight,
    drawnPx: smallest(heights.tight, numeralPx),
    numeralPx,
    lineHeight: lineHeight(numeralPx),
    pad: endRoom(numeralPx),
    leastPad: endRoom(numeralPx),
  };
}

/** The smallest scale a line without numbers is drawn at to win length: ticks 2 px wide. */
const BARE_SCALE_MIN = 0.5;

/** The drawn px between a line's ticks where it is `length` px long (no ticks: its tenths). */
export const tickPitch = ({ min, max, ticksEvery }: LineSpec, length: number): number =>
  ticksEvery === null ? length / 10 : (length * ticksEvery) / (max - min || 1);

/** A set's lines in picture boxes of one size: how tall, with what end room, and how long. */
export interface CardLineRoom {
  h: number;
  pad: number;
  /** From the first value to the last, in drawn px. */
  length: number;
}

/**
 * The room a set's lines take in a picture box `w` px wide, the same on every card: as `cardLine`
 * has them where every line's ticks stand `least` px apart, else with only the end room their
 * numbers need. `tight`: for a box too narrow even for that, smaller as well, so that the end rooms
 * leave half the box to the line, but never with a number under `floorPx`.
 */
export function cardLineRoom(
  lines: readonly LineSpec[],
  line: CardLine,
  w: number,
  least: number,
  floorPx: number,
): { usual: CardLineRoom; crowded: boolean; tight: CardLineRoom } {
  const at = (scale: number, pad: number): CardLineRoom => ({
    h: Math.min(line.h, Math.ceil(scale * line.lineHeight)),
    pad,
    length: Math.min(w, LINE_MAX_W * scale) - 2 * pad * scale,
  });
  const crowded = ({ length }: CardLineRoom) =>
    lines.some((spec) => tickPitch(spec, length) < least);
  const scale = Math.min(1, line.h / Math.max(1, line.lineHeight));
  const wanted = { ...at(scale, line.pad), h: line.h };
  const usual = crowded(wanted) ? { ...at(scale, line.leastPad), h: line.h } : wanted;
  if (!crowded(usual)) return { usual, crowded: false, tight: usual };
  const smallest =
    line.drawnPx === null ? BARE_SCALE_MIN : floorPx / (line.numeralPx ?? PICTURE_NUMERAL_PX);
  const wide = w / (4 * line.leastPad);
  const tight = at(Math.min(scale, Math.max(smallest, wide)), line.leastPad);
  return { usual, crowded: true, tight };
}

/**
 * How long `FitPicture` draws a line in that room, to the px: at the scale of its height in whole px,
 * in a width of whole units. A px or so under `length`, which matters only to the shortest.
 */
export function drawnLength(line: CardLine, { h, pad }: CardLineRoom, w: number): number {
  const scale = Math.min(1, h / Math.max(1, line.lineHeight));
  return (Math.min(LINE_MAX_W, Math.floor(w / scale)) - 2 * pad) * scale;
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

/**
 * The ticks a line `length` px long keeps where its own stand too close: those of the even step
 * `every` (`thinnedTicks`), and always its first and last. A tick nearer to an end than `least` gives
 * way to it. Where none is left between the ends, the line's own tick nearest their middle stays, if
 * it has `least` px on both sides. Every one is at its own place, so where no even step fits a line
 * its gaps differ (81000, 81004, 81010), as on the short path of a 0 to 11 ruler (`CardPath`).
 */
export function keptTicks(
  { min, max, ticksEvery }: LineSpec,
  every: number | null,
  length: number,
  least: number,
): number[] {
  if (ticksEvery === null || every === null) return [];
  const drawn = stepsBetween(min, max, every);
  /** The line's own ticks within a step of `v`. */
  const near = (v: number) =>
    stepsBetween(Math.max(min, v - ticksEvery), Math.min(max, v + ticksEvery), ticksEvery);
  /** An end on a step has a tick, though its rounded value (2/3 in thirds) may be a hair outside. */
  const endTick = (end: number, tick: number | undefined) => {
    const lost = tick === undefined || Math.abs(end - tick) > ticksEvery / 2;
    return lost && Math.abs(end / ticksEvery - Math.round(end / ticksEvery)) < 1e-9 ? end : tick;
  };
  const [first, last] = [endTick(min, near(min)[0]), endTick(max, near(max).at(-1))];
  if (first === undefined || last === undefined) return drawn;
  const px = (from: number, to: number) => ((to - from) / (max - min || 1)) * length;
  const clear = (v: number, room: number) =>
    Math.min(px(first, v), px(v, last)) >= room * (1 - 1e-9);
  // An even step may stand a hair closer than `least`: a px is lost to whole units (`drawnLength`).
  const inner = drawn.filter((v) => clear(v, Math.min(least, px(0, every))));
  if (inner.length > 0) return [first, ...inner, last];
  if (px(first, last) < least) return drawn;
  // Halved first: two ends a number can hold may add up to more than one can.
  const middle = first / 2 + last / 2;
  const off = (v: number) => Math.abs(v - middle) / ticksEvery;
  const [nearest] = near(middle).sort((a, b) => off(a) - off(b));
  // More than half a step off, it is no tick: of steps it cannot count, `near` gives its own bounds.
  return nearest !== undefined && off(nearest) < 0.5 + 1e-9 && clear(nearest, least)
    ? [first, nearest, last]
    : [first, last];
}

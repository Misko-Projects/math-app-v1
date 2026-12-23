import type { StimulusSpec } from '@number-island/shared';
import { formatNumeral } from '../numerals';

/**
 * The area model (03 §5.1 `area-model`, MUL.23, #17 slice 6f): a felt rectangle drawn to its
 * sides' proportions (one px scale for both sides, so a 9 by 2 rectangle is long and thin), the
 * top side's length above it, the left side's beside it, the area inside, each with its unit; the
 * unknown is "?". No grid and no tick: the picture shows the story's structure, never something to
 * count or measure off.
 */
export type AreaModelSpec = Extract<StimulusSpec, { kind: 'area-model' }>;

/**
 * The side labels' and area numerals' size: the answer pad's digit size (48 px, #238), so the
 * numbers a child reads are as big as the ones they type. A unit word beside a side's numeral
 * ("ft") stays 32 px: it is a word, not a number to read.
 */
export const AREA_MODEL_NUMERAL_PX = 48;
/** The row above the rectangle for the top side's label (a 48 px numeral, 16 px clear). */
export const AREA_MODEL_TOP = 64;
/** The column left of the rectangle for the left side's label ("10 m": 54 + 8 + 36 px, clear). */
export const AREA_MODEL_LEFT = 120;
/** The most px a unit of length is drawn (small rectangles do not grow past it). */
export const AREA_MODEL_UNIT_MAX = 56;
/** The area label inside: a 48 px numeral line, 4 px, a 24 px unit line, 16 px clear. */
export const AREA_MODEL_INSIDE_H = 92;
/** "square meters" across at 24 px, with room inside the felt edge. */
export const AREA_MODEL_INSIDE_W = 184;

/**
 * A plain model with no unit (#234, GEO.04.t4 "4 rows of 5 squares"): bare numerals at the answer
 * pad's digit size (48 px), so its rows above and column beside are sized for them, and the area
 * inside is only "?".
 */
export const BARE_NUMERAL_PX = 48;
/** The row above for "5" at 48 px, 8 px clear; the column beside for "10" (about 54 px), 16 px clear. */
export const BARE_TOP = 56;
export const BARE_LEFT = 72;
/** The "?" inside at 48 px, inside the 3 px felt edge. */
export const BARE_INSIDE = 56;
/**
 * With no unit the rectangle is a structure, not a size, drawn large enough to read as a picture:
 * its short side at least BARE_SHORT_MIN where the box allows, its long side at most BARE_LONG_MAX,
 * and a unit of BARE_UNIT between (2 rows of 5: 240 × 96; 4 rows of 5: 200 × 160; 5 × 5: 200).
 */
export const BARE_SHORT_MIN = 96;
export const BARE_LONG_MAX = 300;
export const BARE_UNIT = 40;
/**
 * The stimulus card's padding and edge around the picture (kit.css `.ni-stimulus`: 20 × 28 + 3):
 * a bare model grows into its box, so it leaves this room or the question would be scaled.
 */
export const BARE_CARD_X = 62;
export const BARE_CARD_Y = 46;

export interface AreaModelLayout {
  /** px per unit of length, the same across and down. */
  k: number;
  rect: { x: number; y: number; w: number; h: number };
  w: number;
  h: number;
}

/**
 * The layout in a `maxWidth` × `maxHeight` box: the largest scale up to AREA_MODEL_UNIT_MAX that
 * fits, never below what the area label inside needs (the caller scales a picture that cannot
 * fit; the generator bounds sides to 2–10 with the longer one across, so every shipped draw fits
 * at 960 × 600).
 */
export function layoutAreaModel(
  spec: Pick<AreaModelSpec, 'w' | 'h'> & { unit?: AreaModelSpec['unit'] },
  maxWidth: number,
  maxHeight: number,
): AreaModelLayout {
  const bare = spec.unit === 'none';
  const left = bare ? BARE_LEFT : AREA_MODEL_LEFT;
  const top = bare ? BARE_TOP : AREA_MODEL_TOP;
  const short = Math.min(spec.w, spec.h);
  const long = Math.max(spec.w, spec.h);
  const fit = Math.min(
    (maxWidth - left) / spec.w,
    (maxHeight - top) / spec.h,
    bare
      ? Math.min(BARE_LONG_MAX / long, Math.max(BARE_SHORT_MIN / short, BARE_UNIT))
      : AREA_MODEL_UNIT_MAX,
  );
  const need = bare
    ? BARE_INSIDE / short
    : Math.max(AREA_MODEL_INSIDE_W / spec.w, AREA_MODEL_INSIDE_H / spec.h);
  const k = Math.max(fit, need);
  const rect = { x: left, y: top, w: spec.w * k, h: spec.h * k };
  return { k, rect, w: left + rect.w, h: top + rect.h };
}

// ---------- the split area model (#17 slice 7b: MUL.19, MUL.20) ----------

/** The column left of a split rectangle for its down side ("9" at 48 px, 12 px clear). */
export const SPLIT_LEFT = 48;
/** The tallest a split rectangle is drawn: its down side is never to scale (37 by 4 would be a strip). */
export const SPLIT_H_MAX = 140;
/** …and the least: a written product (48 px) with room above and below. */
export const SPLIT_H_MIN = 104;
/** A part is never narrower than this: its value over it and its product inside, 12 px clear. */
export const SPLIT_PART_MIN = 80;
/** Room each side of a label or product inside its part. */
export const SPLIT_PAD = 12;
/** The step between schematic parts: each is clearly narrower than the place before it. */
export const SPLIT_STEP = 14;
/** The most a schematic picture grows past its natural size to use its room. */
export const SPLIT_GROW_MAX = 1.5;

/**
 * The width a numeral takes at `AREA_MODEL_NUMERAL_PX` (48 px) in the display font, a little
 * generous: 1.5 × what was measured at 32 px ("81,000" 96 px, "8,100" 76 px, "9,999" 78 px,
 * "810" 50 px), 27 px a digit, 12 px a comma.
 */
export function numeralWidthPx(text: string): number {
  let w = 0;
  for (const ch of text) w += ch === ',' ? 12 : 27;
  return w;
}

export interface SplitAreaLayout {
  rect: { x: number; y: number; w: number; h: number };
  /** Each part's left edge and width, inside the rectangle's coordinates. */
  parts: { x: number; w: number }[];
  /** px per unit across (to scale only; 0 for schematic). */
  k: number;
  w: number;
  h: number;
}

type Fmt = (n: number) => string;
/** A split model's numerals always carry thousands commas (MUL.20 reaches 9,999). */
export const groupAll: Fmt = (n) => formatNumeral(n, true);

/**
 * The split rectangle in a `maxWidth` × `maxHeight` box. To scale: every part `part × k` wide,
 * k the largest that fits (the generator bounds the draw so the thinnest part stays at least
 * SPLIT_PART_MIN at 960 × 600; below that the caller's picture scales). Schematic: each part as
 * wide as its value and its product need, then at least SPLIT_STEP wider than the part
 * after it (largest place first), grown together by at most SPLIT_GROW_MAX to use the room.
 */
export function layoutSplitAreaModel(
  spec: AreaModelSpec,
  maxWidth: number,
  maxHeight: number,
  fmt: Fmt = groupAll,
): SplitAreaLayout {
  const split = spec.split ?? { parts: [spec.w], scale: 'true' as const };
  const room = Math.max(1, maxWidth - SPLIT_LEFT);
  const h = Math.max(SPLIT_H_MIN, Math.min(SPLIT_H_MAX, maxHeight - AREA_MODEL_TOP));
  let widths: number[];
  let k = 0;
  const need = split.parts.map((p) =>
    Math.max(
      SPLIT_PART_MIN,
      numeralWidthPx(fmt(p)) + 2 * SPLIT_PAD,
      // Room for the product even where none is written, so the hint picture (one product
      // written in) has the same parts as the question's.
      numeralWidthPx(fmt(p * spec.h)) + 2 * SPLIT_PAD,
    ),
  );
  if (split.scale === 'true') {
    // The box's scale, but never a part narrower than its labels need (#238: 48 px numerals): a
    // picture wider than its box is scaled down whole by its caller, its labels never collide.
    k = Math.max(room / spec.w, ...split.parts.map((p, i) => (need[i] as number) / p));
    widths = split.parts.map((p) => p * k);
  } else {
    widths = [...need];
    for (let i = widths.length - 2; i >= 0; i--) {
      widths[i] = Math.max(widths[i] as number, (widths[i + 1] as number) + SPLIT_STEP);
    }
    const total = widths.reduce((s, x) => s + x, 0);
    const grow = Math.min(SPLIT_GROW_MAX, room / total);
    if (grow > 1) widths = widths.map((x) => x * grow);
  }
  const parts: { x: number; w: number }[] = [];
  let x = 0;
  for (const pw of widths) {
    parts.push({ x, w: pw });
    x += pw;
  }
  const rect = { x: SPLIT_LEFT, y: AREA_MODEL_TOP, w: x, h };
  return { rect, parts, k, w: SPLIT_LEFT + x, h: AREA_MODEL_TOP + h };
}

/** The px a split model's numerals are drawn at when its card is scaled into `box` (#333). */
export function splitNumeralPx(spec: AreaModelSpec, box: { w: number; h: number }): number {
  const l = layoutSplitAreaModel(spec, box.w, box.h);
  const scale = Math.min(1, box.w / (l.w + BARE_CARD_X), box.h / (l.h + BARE_CARD_Y));
  return AREA_MODEL_NUMERAL_PX * scale;
}

type T = (key: string, vars?: Record<string, string | number>) => string;

/**
 * A split model's accessible name: the side down, the parts across and whether they are drawn to
 * scale, any product written in a part, and the part asked. Never the whole product.
 */
export function describeSplitAreaModel(spec: AreaModelSpec, t: T, fmt: Fmt = groupAll): string {
  const split = spec.split;
  if (!split) return '';
  const names = split.parts.map(fmt);
  const parts =
    names.length === 1
      ? (names[0] as string)
      : `${names.slice(0, -1).join(', ')} ${t('ui.widget.am.and')} ${names[names.length - 1]}`;
  const head = t(`ui.widget.am.split.${split.scale}`, { h: spec.h, parts });
  const written = (split.written ?? []).map((i) =>
    t('ui.widget.am.split.written', {
      part: fmt(split.parts[i] as number),
      product: fmt((split.parts[i] as number) * spec.h),
    }),
  );
  const asked =
    split.asked === undefined
      ? []
      : [t('ui.widget.am.split.asked', { part: fmt(split.parts[split.asked] as number) })];
  return [head, ...written, ...asked].join(' ');
}

/**
 * The picture's accessible name: both sides and the area with their units, "?" for the unknown.
 * With no unit (#234) the prompt's own numbers: "A rectangle of 4 rows of 5 squares".
 */
export function describeAreaModel(spec: AreaModelSpec, t: T): string {
  if (spec.split) return describeSplitAreaModel(spec, t);
  const v = (side: 'w' | 'h' | 'area', n: number) => (spec.unknown === side ? '?' : String(n));
  return t(`ui.widget.am.label.${spec.unit}`, {
    w: v('w', spec.w),
    h: v('h', spec.h),
    area: v('area', spec.w * spec.h),
  });
}

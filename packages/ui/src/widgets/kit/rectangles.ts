import type { RectanglesSpec, RectSide } from '@number-island/shared';

/**
 * The `rectangles` picture (03 §5.1, #239: MEA.06.t3, MEA.11.t2, MEA.13.t3, MEA.14.t3/t4), laid
 * out in CSS px. Not to scale, on purpose: a side of L units is drawn `sidePx(L)` long, which grows
 * with L (a longer side is always drawn longer) but is never proportional to it, so nothing can be
 * measured off the picture; an asked side ('?') is drawn at a fixed length whatever it hides. No
 * grid, so nothing can be counted either. Every numeral is the answer pad's 48 px.
 */

export const RECT_NUMERAL_PX = 48;
/** The row of side numerals over the rectangles. */
export const RECT_LABEL_H = 60;
/** Between a side's numeral and its rectangle, and before the "around" tag. */
export const RECT_LABEL_GAP = 12;
export const RECT_TAG_GAP = 28;
/** The "around" tag: its loop picture, a numeral, padding; one row tall. */
export const RECT_TAG_H = 72;
export const RECT_TAG_ICON = 44;
/** Between two rectangles: a clear gap, so two pieces never read as one figure. */
export const RECT_PAIR_GAP = 40;
/** The drawn length of a side of 1 unit, and what each further unit adds. */
const SIDE_PX_1 = 64;
const SIDE_PX_STEP = 9;
/**
 * Two compared rectangles (MEA.14) add 4 px a unit: their measures (a tag row under them, a
 * numeral inside) take room, and a 2 by 18 beside a 6 by 6 would otherwise stand too tall for its
 * numerals to stay 40 px at 1280 × 800. Still in order: a longer side is drawn longer.
 */
export const RECT_PAIR_STEP = 4;
/** An asked side's drawn length: the same for every answer. */
export const RECT_ASKED_PX = 140;

/** The drawn length of a told side: 64 px at 1, 9 px more a unit (235 px at 20). */
export const sidePx = (side: RectSide, step = SIDE_PX_STEP): number =>
  side === '?' ? RECT_ASKED_PX : SIDE_PX_1 + step * (side - 1);

/** How wide a numeral of `label` is at 48 px (Baloo 2 800: about 0.56 em a digit). */
export const numeralW = (label: string): number =>
  Math.ceil(0.56 * RECT_NUMERAL_PX * label.length + 8);

const text = (side: RectSide | number): string => String(side);

export interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface RectLabel extends RectBox {
  text: string;
  asked: boolean;
  /** Which edge it names: the top ('w') or a side ('h'). */
  edge: 'w' | 'h';
}
/** A measure drawn on a rectangle: an "around" tag or the number inside (told, or '?'). */
export interface RectMark extends RectBox {
  text: string;
  asked: boolean;
}
export interface RectanglesLayout {
  w: number;
  h: number;
  rects: RectBox[];
  labels: RectLabel[];
  /** The "around" tags: one rectangle's at its right; of two, each under its rectangle. */
  tags: RectMark[];
  /** The numbers inside (the squares inside, told or '?'), each over its whole rectangle. */
  areas: RectMark[];
}

/**
 * Which rectangles carry a measure: one rectangle its own; of two (MEA.14), a told measure both
 * (what they keep alike) and a "?" the second (what is asked about it).
 */
const carriers = (v: number | '?' | undefined, count: number): number[] =>
  v === undefined ? [] : count === 1 ? [0] : v === '?' ? [1] : [0, 1];

/** An "around" tag's width: its loop picture, the numeral, 36 px of gap and padding. */
const tagW = (label: string): number => RECT_TAG_ICON + numeralW(label) + 36;

/**
 * Lays the picture out at its own size (the fitting box scales it as a whole): the left side's
 * numeral, the rectangle(s) with their tops level, apart, and the top numerals over them, then the
 * right rectangle's side numeral (two) or the "around" tag (one). Two rectangles' "around" tags
 * stand in a row under them, each under its own; a number inside sits in the middle of its
 * rectangle, which is never narrower than that numeral.
 */
export function layoutRectangles(spec: RectanglesSpec): RectanglesLayout {
  const count = spec.rects.length;
  const inside = carriers(spec.area, count);
  const around = carriers(spec.around, count);
  const areaText = spec.area === undefined ? '' : text(spec.area);
  const aroundText = spec.around === undefined ? '' : text(spec.around);
  const sizes = spec.rects.map((r, i) => {
    const step = count > 1 && around.length + inside.length > 0 ? RECT_PAIR_STEP : SIDE_PX_STEP;
    const s = { w: sidePx(r.w, step), h: sidePx(r.h, step) };
    if (!inside.includes(i)) return s;
    return { w: Math.max(s.w, numeralW(areaText) + 16), h: Math.max(s.h, RECT_NUMERAL_PX + 16) };
  });
  const first = spec.rects[0] as RectanglesSpec['rects'][number];
  const leftW = numeralW(text(first.h));
  const x0 = leftW + RECT_LABEL_GAP;
  const y0 = RECT_LABEL_H;
  const under = count > 1;
  const rects: RectBox[] = [];
  const labels: RectLabel[] = [];
  let x = x0;
  spec.rects.forEach((r, i) => {
    const s = sizes[i] as { w: number; h: number };
    rects.push({ x, y: y0, w: s.w, h: s.h });
    labels.push({
      x,
      y: 0,
      w: s.w,
      h: RECT_LABEL_H - 8,
      text: text(r.w),
      asked: r.w === '?',
      edge: 'w',
    });
    if (i === count - 1) {
      x += s.w;
      return;
    }
    // A tag under a narrow rectangle keeps the next rectangle clear of it.
    x += (under && around.includes(i) ? Math.max(s.w, tagW(aroundText)) : s.w) + RECT_PAIR_GAP;
  });
  const tallest = Math.max(...sizes.map((s) => s.h));
  const firstSize = sizes[0] as { w: number; h: number };
  labels.push({
    x: 0,
    y: y0,
    w: leftW,
    h: firstSize.h,
    text: text(first.h),
    asked: first.h === '?',
    edge: 'h',
  });
  let right = x;
  const second = spec.rects[1];
  const secondSize = sizes[1];
  if (second && secondSize) {
    const rw = numeralW(text(second.h));
    labels.push({
      x: x + RECT_LABEL_GAP,
      y: y0,
      w: rw,
      h: secondSize.h,
      text: text(second.h),
      asked: second.h === '?',
      edge: 'h',
    });
    right = x + RECT_LABEL_GAP + rw;
  }
  const asked = spec.around === '?';
  const tags: RectMark[] = around.map((i) => {
    const r = rects[i] as RectBox;
    const w = tagW(aroundText);
    if (under)
      return {
        x: r.x,
        y: y0 + tallest + RECT_LABEL_GAP,
        w,
        h: RECT_TAG_H,
        text: aroundText,
        asked,
      };
    // Level with the rectangle's middle, never above the picture's top.
    const y = Math.max(0, y0 + firstSize.h / 2 - RECT_TAG_H / 2);
    return { x: x + RECT_TAG_GAP, y, w, h: RECT_TAG_H, text: aroundText, asked };
  });
  for (const tag of tags) right = Math.max(right, tag.x + tag.w);
  const areas: RectMark[] = inside.map((i) => ({
    ...(rects[i] as RectBox),
    text: areaText,
    asked: spec.area === '?',
  }));
  const bottom = Math.max(y0 + tallest, ...tags.map((tag) => tag.y + tag.h));
  return { w: Math.ceil(right), h: Math.ceil(bottom), rects, labels, tags, areas };
}

type T = (key: string, vars?: Record<string, string | number>) => string;

/**
 * The picture's accessible name: each rectangle's two sides as said ("4 by 9"), the told measures
 * (of two rectangles, "each"), and every "?" as "a missing number" (of two, "the second"), never
 * what it hides.
 */
export function describeRectangles(spec: RectanglesSpec, t: T): string {
  const say = (v: RectSide | number) => (v === '?' ? t('ui.widget.missing') : String(v));
  const size = (r: RectanglesSpec['rects'][number]) =>
    t('ui.widget.rects.size', { w: say(r.w), h: say(r.h) });
  const [a, b] = spec.rects as [RectanglesSpec['rects'][number], ...RectanglesSpec['rects']];
  const parts = [
    b
      ? t('ui.widget.rects.two', { a: size(a), b: size(b) })
      : t('ui.widget.rects.one', { size: size(a) }),
  ];
  const whose = (v: number | '?') => (b ? (v === '?' ? '-second' : '-each') : '');
  if (spec.around !== undefined)
    parts.push(t(`ui.widget.rects.around${whose(spec.around)}`, { n: say(spec.around) }));
  if (spec.area !== undefined)
    parts.push(t(`ui.widget.rects.area${whose(spec.area)}`, { n: say(spec.area) }));
  return parts.join(' ');
}

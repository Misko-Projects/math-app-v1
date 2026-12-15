import type { RectanglesSpec, RectSide } from '@number-island/shared';

/**
 * The `rectangles` picture (03 §5.1, #239: MEA.06.t3, MEA.11.t2, MEA.13.t3, MEA.14.t3/t4), laid
 * out in CSS px. Not to scale, on purpose, but shaped like its numbers: of any two told sides in a
 * picture, the longer is drawn at least 1.2 times as long, and at least 1.6 times when it is twice
 * as long or more (`sideRatio`); equal sides are drawn equal. The lengths come from the told sides'
 * order alone, so nothing can be measured off the picture, and an asked side ('?') is drawn
 * `RECT_ASKED_RATIO` times its told neighbour whatever it hides, crossed by a break mark. No grid,
 * so nothing can be counted either. Every numeral is the answer pad's 48 px; one that does not fit
 * inside its rectangle stands on a tag beside it, never widening the rectangle.
 */

export const RECT_NUMERAL_PX = 48;
/** The row of side numerals over the rectangles. */
export const RECT_LABEL_H = 60;
/** Between a side's numeral and its rectangle, and before the "around" tag. */
export const RECT_LABEL_GAP = 12;
export const RECT_TAG_GAP = 28;
/** A measure's tag ("around" or "inside"): its picture, a numeral, padding; one row tall. */
export const RECT_TAG_H = 64;
export const RECT_TAG_ICON = 32;
/** Between two tags in a row. */
const TAG_ROW_GAP = 8;
/** Between two rectangles: a clear gap, so two pieces never read as one figure. */
export const RECT_PAIR_GAP = 40;
/** The drawn length of a picture's shortest told side, at most (the fit may draw it shorter). */
export const RECT_BASE_MAX = 72;
/** The shortest the base is ever drawn: below it, the picture is scaled down as a whole instead. */
const RECT_BASE_MIN = 24;
/**
 * The largest picture, at 1×, that keeps its 48 px numerals at least 34 px in kindergarten's
 * 366 × 254 px picture at 960 × 600 (the stage drawn at 0.861) and at least 40 px in the 640 × 300
 * px one at 1180 × 820 and 1280 × 800: the base length shrinks until the picture fits it.
 */
export const RECT_FIT_W = 440;
export const RECT_FIT_H = 304;
/** An asked side's drawn length, as a multiple of the told side beside it (never "equal"). */
export const RECT_ASKED_RATIO = 1.5;

/**
 * How much longer side `b` is drawn than side `a < b`: at least 1.2 times, 1.6 times when `b` is
 * twice `a` or more, and (b / a) to the power `grow` past that, so a 1 by 20 is a strip when the
 * picture has room for it (`RECT_GROWS`, tried in turn).
 */
export const sideRatio = (a: number, b: number, grow = 0): number =>
  b === a ? 1 : Math.max(b >= 2 * a ? 1.6 : 1.2, (b / a) ** grow);
const RECT_GROWS = [0.5, 0.35, 0.2, 0];

/**
 * Each told side's drawn length over the shortest one's: every pair of told sides in the picture
 * keeps `sideRatio` (the longest of the chains through shorter sides).
 */
export function relativeSides(values: readonly number[], grow = 0): Map<number, number> {
  const sorted = [...new Set(values)].sort((x, y) => x - y);
  const rel = new Map<number, number>();
  for (const [j, v] of sorted.entries()) {
    let best = 1;
    for (const u of sorted.slice(0, j))
      best = Math.max(best, (rel.get(u) ?? 1) * sideRatio(u, v, grow));
    rel.set(v, best);
  }
  return rel;
}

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
/** A rectangle; `asked` names its edge of unknown length (drawn with a break mark), if any. */
export interface RectShape extends RectBox {
  asked?: 'w' | 'h';
}
/**
 * A measure drawn for a rectangle: an "around" tag, or the number inside (told, or '?'), in the
 * middle of its rectangle or, when it does not fit there, on an "inside" tag.
 */
export interface RectMark extends RectBox {
  text: string;
  asked: boolean;
  /** Which measure: the distance around, or the squares inside. */
  measure: 'around' | 'inside';
  /** A tag beside or under the rectangle (with its picture); otherwise inside the rectangle. */
  tag: boolean;
}
export interface RectanglesLayout {
  w: number;
  h: number;
  rects: RectShape[];
  labels: RectLabel[];
  /** The tags: one rectangle's at its right; of two, each rectangle's in a row under it. */
  tags: RectMark[];
  /** The numbers drawn inside their rectangle, each over its whole rectangle. */
  areas: RectMark[];
  /** The shortest told side's drawn length. */
  base: number;
}

type Measure = Omit<RectMark, keyof RectBox>;

/**
 * Which rectangles carry a measure: one rectangle its own; of two (MEA.14), a told measure both
 * (what they keep alike) and a "?" the second (what is asked about it).
 */
const carriers = (v: number | '?' | undefined, count: number): number[] =>
  v === undefined ? [] : count === 1 ? [0] : v === '?' ? [1] : [0, 1];

/** A tag's width: its picture, the numeral, 6 px between, 8 px of padding and a 3 px edge a side. */
const tagW = (label: string): number => RECT_TAG_ICON + numeralW(label) + 28;

/** Whether a numeral fits inside a drawn rectangle, 4 px clear of its edges each way. */
const fitsInside = (s: { w: number; h: number }, label: string): boolean =>
  s.w >= numeralW(label) + 8 && s.h >= RECT_NUMERAL_PX + 8;

/**
 * Lays the picture out at its own size (the fitting box scales it as a whole), at the longest base
 * that keeps it within `RECT_FIT_W` × `RECT_FIT_H`: the left side's numeral, the rectangle(s) with
 * their bottoms level on one ground line, apart, and each top numeral over its own rectangle, then the right rectangle's side numeral
 * (two) or the tags (one, at its right). Two rectangles' tags stand in a row under each one, the
 * told measure first; a column as wide as its tags keeps the next rectangle clear of them.
 */
export function layoutRectangles(spec: RectanglesSpec): RectanglesLayout {
  // The strongest growth, then the longest base, at the largest fit: a numeral that leaves a
  // shrinking rectangle for a tag can make a shorter base fit worse, so every base is tried.
  const fit = (l: RectanglesLayout) => Math.min(1, RECT_FIT_W / l.w, RECT_FIT_H / l.h);
  let best = layoutAt(spec, RECT_BASE_MAX, RECT_GROWS[0] ?? 0);
  for (const grow of RECT_GROWS) {
    for (let base = RECT_BASE_MAX; base >= RECT_BASE_MIN && fit(best) < 1; base -= 1) {
      const l = layoutAt(spec, base, grow);
      if (fit(l) > fit(best)) best = l;
    }
  }
  return best;
}

function layoutAt(spec: RectanglesSpec, base: number, grow: number): RectanglesLayout {
  const count = spec.rects.length;
  const told = spec.rects.flatMap((r) => [r.w, r.h]).filter((v): v is number => v !== '?');
  const rel = relativeSides(told, grow);
  const len = (v: number) => base * (rel.get(v) ?? 1);
  const sizes = spec.rects.map((r) => {
    if (r.w !== '?' && r.h !== '?') return { w: len(r.w), h: len(r.h) };
    // An asked side: a fixed multiple of its told neighbour (the contract gives one).
    const k = r.w === '?' ? (r.h === '?' ? base : len(r.h)) : len(r.w);
    return r.w === '?' ? { w: k * RECT_ASKED_RATIO, h: k } : { w: k, h: k * RECT_ASKED_RATIO };
  });
  const areaText = spec.area === undefined ? '' : text(spec.area);
  const aroundText = spec.around === undefined ? '' : text(spec.around);
  const inside = carriers(spec.area, count);
  const around = carriers(spec.around, count);
  const order: Measure['measure'][] =
    spec.area === '?' ? ['around', 'inside'] : ['inside', 'around'];
  /** Each rectangle's measures in drawing order: the told one first, then the "?". */
  // The number inside stands inside its rectangle only if it fits every rectangle that carries
  // it, so two compared rectangles always carry it alike: both inside, or both on a tag.
  const insideTag = inside.some((i) => !fitsInside(sizes[i] as { w: number; h: number }, areaText));
  const measures: Measure[][] = sizes.map((_, i) =>
    order
      .filter((m) => (m === 'around' ? around : inside).includes(i))
      .map((m) => {
        const label = m === 'around' ? aroundText : areaText;
        return {
          text: label,
          asked: label === '?',
          measure: m,
          tag: m === 'around' || insideTag,
        };
      }),
  );
  const tagRowW = (ms: Measure[]) =>
    ms
      .filter((m) => m.tag)
      .reduce((sum, m, k) => sum + tagW(m.text) + (k > 0 ? TAG_ROW_GAP : 0), 0);
  const first = spec.rects[0] as RectanglesSpec['rects'][number];
  const leftW = numeralW(text(first.h));
  const y0 = RECT_LABEL_H;
  const under = count > 1;
  const tallest = Math.max(...sizes.map((s) => s.h));
  const rects: RectShape[] = [];
  const labels: RectLabel[] = [];
  const tags: RectMark[] = [];
  const areas: RectMark[] = [];
  const placeTags = (ms: Measure[], x: number, y: number) => {
    let tx = x;
    for (const m of ms.filter((n) => n.tag)) {
      tags.push({ x: tx, y, w: tagW(m.text), h: RECT_TAG_H, ...m });
      tx += tagW(m.text) + TAG_ROW_GAP;
    }
  };
  let x = leftW + RECT_LABEL_GAP;
  let right = 0;
  spec.rects.forEach((r, i) => {
    const s = sizes[i] as { w: number; h: number };
    const ms = measures[i] ?? [];
    const asked = r.w === '?' ? 'w' : r.h === '?' ? 'h' : undefined;
    // Bottoms level: a shorter rectangle stands on the same ground line as the tallest, by its tag.
    const top = y0 + (tallest - s.h);
    rects.push({ x, y: top, w: s.w, h: s.h, ...(asked ? { asked } : {}) });
    labels.push({
      x,
      y: top - RECT_LABEL_H,
      w: s.w,
      h: RECT_LABEL_H - 8,
      text: text(r.w),
      asked: r.w === '?',
      edge: 'w',
    });
    for (const m of ms) if (!m.tag) areas.push({ x, y: top, w: s.w, h: s.h, ...m });
    if (under) placeTags(ms, x, y0 + tallest + RECT_LABEL_GAP);
    const col = under ? Math.max(s.w, tagRowW(ms)) : s.w;
    right = Math.max(right, x + col);
    x += i < count - 1 ? col + RECT_PAIR_GAP : s.w;
  });
  const firstSize = sizes[0] as { w: number; h: number };
  labels.push({
    x: 0,
    y: y0 + (tallest - firstSize.h),
    w: leftW,
    h: firstSize.h,
    text: text(first.h),
    asked: first.h === '?',
    edge: 'h',
  });
  const second = spec.rects[1];
  const secondSize = sizes[1];
  if (second && secondSize) {
    const rw = numeralW(text(second.h));
    labels.push({
      x: x + RECT_LABEL_GAP,
      y: y0 + (tallest - secondSize.h),
      w: rw,
      h: secondSize.h,
      text: text(second.h),
      asked: second.h === '?',
      edge: 'h',
    });
    right = Math.max(right, x + RECT_LABEL_GAP + rw);
  } else {
    // One rectangle: its tags at its right, level with its middle, never above the picture's top.
    placeTags(
      measures[0] ?? [],
      x + RECT_TAG_GAP,
      Math.max(0, y0 + firstSize.h / 2 - RECT_TAG_H / 2),
    );
  }
  for (const tag of tags) right = Math.max(right, tag.x + tag.w);
  const bottom = Math.max(y0 + tallest, ...tags.map((tag) => tag.y + tag.h));
  return { w: Math.ceil(right), h: Math.ceil(bottom), rects, labels, tags, areas, base };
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

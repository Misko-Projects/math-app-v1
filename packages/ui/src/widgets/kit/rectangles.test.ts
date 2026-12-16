// #239: rectangles said by their sides (03 §5.1, 02 K26), shaped like their numbers but not to
// scale: of any two told sides in a picture the longer is drawn at least 1.2 times as long (1.6
// times at twice or more), equal sides equal; a "?" side's length never depends on what it hides;
// a numeral never widens a rectangle; labels and tags never overlap; and every picture keeps its
// numerals readable on the tablets' smallest picture box.
import { RECT_SIDE_MAX, type RectanglesSpec, stimulusSpecSchema } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { BAR_ASKED_PARTS_MAX, describeBarModel, layoutBarModel, pieceNeed } from './barModel';
import {
  describeRectangles,
  layoutRectangles,
  numeralW,
  RECT_ASKED_RATIO,
  RECT_NUMERAL_PX,
  RECT_PAIR_GAP,
  type RectanglesLayout,
} from './rectangles';

const t = (key: string, vars?: Record<string, string | number>) =>
  `${key}${vars ? JSON.stringify(vars) : ''}`;
type Box = { x: number; y: number; w: number; h: number };
const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (box: Box, l: { w: number; h: number }) =>
  box.x >= 0 && box.y >= 0 && box.x + box.w <= l.w + 1e-9 && box.y + box.h <= l.h + 1e-9;
const key = (s: RectanglesSpec) => JSON.stringify(s);

/**
 * The picture boxes the number pad gives a rectangles picture, measured in WebKit (#239 repair):
 * kindergarten at 960 × 600 366 × 254 px, every mode at 1180 × 820 and 1280 × 800 640 × 300 px;
 * the stage draws them at 0.861 and a picture grows to at most 1.6 times. A 48 px numeral must stay
 * 34 px at 960 × 600 and 40 px on the iPad's own 1180 × 820 (and 1280 × 800).
 */
const STAGE = 0.861;
const numeralPx = (l: { w: number; h: number }, box: { w: number; h: number }) =>
  STAGE * RECT_NUMERAL_PX * Math.min(1.6, box.w / l.w, box.h / l.h);
const SMALL = { w: 366, h: 254 };
const IPAD = { w: 640, h: 300 };

/** Every one-rectangle picture the contract accepts (sides 1–20). */
function singles(): RectanglesSpec[] {
  const out: RectanglesSpec[] = [];
  for (let w = 1; w <= RECT_SIDE_MAX; w += 1)
    for (let h = 1; h <= RECT_SIDE_MAX; h += 1) {
      out.push({ kind: 'rectangles', rects: [{ w, h }], around: '?' });
      out.push({ kind: 'rectangles', rects: [{ w, h }], area: '?' });
      out.push({ kind: 'rectangles', rects: [{ w, h: '?' }], around: 2 * (w + h) });
    }
  return out.filter((s) => stimulusSpecSchema.safeParse(s).success);
}

/**
 * Every two-rectangle picture the generators can draw: an L's parts (MEA.13.t3: the box 3–10 by
 * 3–10 less a notch 1–6 by 1–6, split as splitParts does) and two compared (MEA.14.t3 keeps the squares inside, w and h 2–6 and w2 1–12;
 * MEA.14.t4 the distance around, w2 1–10), the second's other side whole and 1–20.
 */
function pairs(): RectanglesSpec[] {
  const out: RectanglesSpec[] = [];
  for (let w = 3; w <= 10; w += 1)
    for (let h = 3; h <= 10; h += 1)
      for (let nw = 1; nw <= Math.min(6, w - 1); nw += 1)
        for (let nh = 1; nh <= Math.min(6, h - 1); nh += 1)
          // splitParts (packages/engine/src/generators/mea/area.ts): the box w × h with the
          // nw × nh notch is (w − nw) × h beside nw × (h − nh).
          out.push({
            kind: 'rectangles',
            rects: [
              { w: w - nw, h },
              { w: nw, h: h - nh },
            ],
          });
  for (let w = 2; w <= 6; w += 1)
    for (let h = 2; h <= 6; h += 1)
      for (let w2 = 1; w2 <= 12; w2 += 1) {
        const byArea = (w * h) / w2;
        if (Number.isInteger(byArea) && byArea <= RECT_SIDE_MAX && w2 !== w)
          out.push({
            kind: 'rectangles',
            rects: [
              { w, h },
              { w: w2, h: byArea },
            ],
            around: '?',
            area: w * h,
          });
        const byAround = w + h - w2;
        if (w2 <= 10 && byAround >= 1 && w2 !== w)
          out.push({
            kind: 'rectangles',
            rects: [
              { w, h },
              { w: w2, h: byAround },
            ],
            around: 2 * (w + h),
            area: '?',
          });
      }
  return out.filter((s) => stimulusSpecSchema.safeParse(s).success);
}

/** Every pair of told sides in a picture, with their drawn lengths. */
function toldSides(spec: RectanglesSpec, l: RectanglesLayout): [number, number][] {
  return spec.rects.flatMap((r, i) => {
    const d = l.rects[i] as Box;
    return [
      ...(r.w === '?' ? [] : [[r.w, d.w] as [number, number]]),
      ...(r.h === '?' ? [] : [[r.h, d.h] as [number, number]]),
    ];
  });
}

describe('rectangles: shaped like their numbers, not to scale', () => {
  it('of any two told sides, the longer is drawn 1.2 times as long, 1.6 at double; equal equal', () => {
    let checked = 0;
    for (const spec of [...singles(), ...pairs()]) {
      const l = layoutRectangles(spec);
      const sides = toldSides(spec, l);
      for (const [a, da] of sides)
        for (const [b, db] of sides) {
          if (a === b) expect(Math.abs(da - db), key(spec)).toBeLessThan(1e-9);
          if (a >= b) continue;
          checked += 1;
          expect(db / da, key(spec)).toBeGreaterThanOrEqual((b >= 2 * a ? 1.6 : 1.2) - 1e-9);
        }
    }
    expect(checked).toBeGreaterThan(5000);
  });

  it('the 3 by 4 and 2 by 6 read as two shapes: taller than wide, the 2 by 6 the thinner', () => {
    const l = layoutRectangles({
      kind: 'rectangles',
      rects: [
        { w: 3, h: 4 },
        { w: 2, h: 6 },
      ],
      around: '?',
      area: 12,
    });
    const [a, b] = l.rects as [Box, Box];
    expect(a.h / a.w).toBeGreaterThanOrEqual(1.2 - 1e-9);
    expect(b.h / b.w).toBeGreaterThanOrEqual(1.6 - 1e-9);
  });

  it('a "?" side is drawn the same whatever it hides, never equal to its told side', () => {
    for (let w = 1; w <= RECT_SIDE_MAX; w += 1) {
      const drawn = new Set<string>();
      for (let around = 4; around <= 80; around += 2) {
        const spec: RectanglesSpec = { kind: 'rectangles', rects: [{ w, h: '?' }], around };
        if (!stimulusSpecSchema.safeParse(spec).success) continue;
        const [r] = layoutRectangles(spec).rects as [Box & { asked?: string }];
        expect(r.asked).toBe('h');
        expect(r.h / r.w).toBeCloseTo(RECT_ASKED_RATIO);
        drawn.add(`${r.w}x${r.h}`);
      }
      expect(drawn.size, `w ${w}`).toBe(1);
    }
  });

  it('numerals stay readable on the smallest box (34 px) and on the iPad (40 px)', () => {
    for (const spec of [...singles(), ...pairs()]) {
      const l = layoutRectangles(spec);
      expect(numeralPx(l, SMALL), key(spec)).toBeGreaterThanOrEqual(34);
      expect(numeralPx(l, IPAD), key(spec)).toBeGreaterThanOrEqual(40);
    }
  });

  it('a numeral never widens a rectangle: inside it only where it fits, else on a tag', () => {
    for (const spec of [...singles(), ...pairs()]) {
      const l = layoutRectangles(spec);
      for (const a of l.areas) {
        expect(a.w, key(spec)).toBeGreaterThanOrEqual(numeralW(a.text) + 8);
        expect(a.h, key(spec)).toBeGreaterThanOrEqual(RECT_NUMERAL_PX + 8);
      }
      // A pair carries its number inside alike: both inside their rectangle, or both on a tag.
      const onTags = l.tags.filter((m) => m.measure === 'inside').length;
      expect(l.areas.length === 0 || onTags === 0, key(spec)).toBe(true);
      // Every measure is drawn once a rectangle that carries it: inside, or on its tag.
      const told = (v: number | '?' | undefined, two: boolean) =>
        v === undefined ? 0 : two && v !== '?' ? 2 : 1;
      const two = spec.rects.length > 1;
      expect(l.areas.length + l.tags.filter((m) => m.measure === 'inside').length).toBe(
        told(spec.area, two),
      );
      expect(l.tags.filter((m) => m.measure === 'around').length).toBe(told(spec.around, two));
    }
  });

  it('every picture: inside its box, labels and tags apart from each other and the rectangles', () => {
    for (const spec of [...singles(), ...pairs()]) {
      const l = layoutRectangles(spec);
      for (const b of [...l.rects, ...l.labels, ...l.tags])
        expect(inside(b, l), key(spec)).toBe(true);
      const marks = [...l.labels, ...l.tags];
      for (const [i, a] of marks.entries()) {
        for (const b of marks.slice(i + 1)) expect(overlap(a, b), key(spec)).toBe(false);
        for (const r of l.rects) expect(overlap(a, r), key(spec)).toBe(false);
      }
      if (l.rects.length === 2) {
        const [a, b] = l.rects as [Box, Box];
        // Bottoms level: both stand on one ground line, each top numeral over its own rectangle.
        expect(a.y + a.h, key(spec)).toBeCloseTo(b.y + b.h, 9);
        for (const [i, r] of [a, b].entries()) {
          const over = l.labels.filter((s) => s.edge === 'w')[i] as Box;
          expect(over.y + over.h, key(spec)).toBeLessThanOrEqual(r.y);
          expect(r.y - (over.y + over.h), key(spec)).toBeLessThanOrEqual(8 + 1e-9);
        }
        expect(b.x - (a.x + a.w)).toBeGreaterThanOrEqual(RECT_PAIR_GAP - 1e-9);
      }
    }
  });

  it('two compared (MEA.14): the told measure on both, the "?" on the second', () => {
    for (const spec of pairs().filter((s) => s.area !== undefined)) {
      const l = layoutRectangles(spec);
      const marks = [...l.areas, ...l.tags];
      const [, b] = l.rects as [Box, Box];
      const asked = marks.filter((m) => m.asked);
      expect(asked, key(spec)).toHaveLength(1);
      expect((asked[0] as Box).x, key(spec)).toBeGreaterThanOrEqual(b.x);
      expect(marks.filter((m) => !m.asked)).toHaveLength(2);
    }
    const name = describeRectangles(
      {
        kind: 'rectangles',
        rects: [
          { w: 4, h: 6 },
          { w: 3, h: 8 },
        ],
        around: '?',
        area: 24,
      },
      t,
    );
    expect(name).toContain('ui.widget.rects.area-each{"n":"24"}');
    expect(name).toContain('ui.widget.rects.around-second{"n":"ui.widget.missing"}');
  });

  it('two rectangles: each side said once', () => {
    const spec: RectanglesSpec = {
      kind: 'rectangles',
      rects: [
        { w: 4, h: 10 },
        { w: 6, h: 9 },
      ],
    };
    const l = layoutRectangles(spec);
    expect(l.labels.map((x) => x.text).sort()).toEqual(['10', '4', '6', '9']);
    expect(l.tags).toEqual([]);
    expect(l.areas).toEqual([]);
    expect(describeRectangles(spec, t)).toContain('ui.widget.rects.two');
  });

  it('the contract refuses what is not drawn: a side past 20, a "?" with no number around', () => {
    const ok = (s: unknown) => stimulusSpecSchema.safeParse(s).success;
    expect(ok({ kind: 'rectangles', rects: [{ w: 21, h: 3 }], around: '?' })).toBe(false);
    expect(ok({ kind: 'rectangles', rects: [{ w: 0, h: 3 }], around: '?' })).toBe(false);
    expect(ok({ kind: 'rectangles', rects: [{ w: 5, h: '?' }] })).toBe(false);
    expect(ok({ kind: 'rectangles', rects: [{ w: 5, h: '?' }], around: 11 })).toBe(false);
    expect(ok({ kind: 'rectangles', rects: [{ w: 5, h: '?' }], around: 60 })).toBe(false);
    expect(ok({ kind: 'rectangles', rects: [{ w: 5, h: '?' }], around: 16 })).toBe(true);
    // An area is told only of two rectangles, beside a "?" around; two never take a "?" side.
    const two = [
      { w: 4, h: 6 },
      { w: 3, h: 8 },
    ];
    expect(ok({ kind: 'rectangles', rects: [{ w: 4, h: 6 }], area: 24 })).toBe(false);
    expect(ok({ kind: 'rectangles', rects: two, area: 24 })).toBe(false);
    expect(ok({ kind: 'rectangles', rects: two, around: '?', area: '?' })).toBe(false);
    expect(ok({ kind: 'rectangles', rects: two, around: 20, area: 24 })).toBe(false);
    expect(ok({ kind: 'rectangles', rects: two, around: '?', area: 24 })).toBe(true);
    // A told measure fits both rectangles (a 4 by 6 is 20 around, a 3 by 8 is 22).
    expect(ok({ kind: 'rectangles', rects: two, around: 20, area: '?' })).toBe(false);
    expect(ok({ kind: 'rectangles', rects: two, around: '?', area: 25 })).toBe(false);
    const sameAround = [
      { w: 4, h: 6 },
      { w: 3, h: 7 },
    ];
    expect(ok({ kind: 'rectangles', rects: sameAround, around: 20, area: '?' })).toBe(true);
    expect(
      ok({ kind: 'rectangles', rects: [sameAround[0], { w: 3, h: '?' }], around: 20, area: '?' }),
    ).toBe(false);
  });
});

describe('a bar of many equal unknown parts (MUL.10.t5)', () => {
  it('past six "?" parts: blank pieces, one "?" over the first, narrow enough for 960 × 600', () => {
    for (let d = 2; d <= 10; d += 1) {
      const spec = {
        kind: 'bar-model' as const,
        parts: Array.from({ length: d }, () => '?' as const),
        whole: 10 * d,
      };
      const l = layoutBarModel(spec, 1);
      const labelled = l.pieces.filter((p) => p.label === '?').length;
      if (d > BAR_ASKED_PARTS_MAX) {
        expect(labelled).toBe(0);
        expect(l.braces.filter((b) => b.label === '?' && b.side === 'above')).toHaveLength(1);
        expect(l.minWidth).toBeLessThanOrEqual(d * 36);
        // The "?" fits over its piece.
        expect(l.pieces[0]?.w ?? 0).toBeGreaterThanOrEqual(36);
      } else {
        expect(labelled).toBe(d);
        expect(l.minWidth).toBe(d * pieceNeed('?'));
      }
      expect(l.pieces.every((p) => Math.abs(p.w - (l.pieces[0]?.w ?? 0)) < 0.01)).toBe(true);
      expect(describeBarModel(spec, t)).toContain(String(10 * d));
    }
  });
});

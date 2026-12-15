// #239: rectangles said by their sides (03 §5.1, 02 K26), laid out not to scale: a longer side is
// drawn longer, a "?" side has one fixed size, every side the contract accepts (1–20) is drawn,
// labels never overlap, and two rectangles stand side by side with their tops level.
import { RECT_SIDE_MAX, type RectanglesSpec, stimulusSpecSchema } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { BAR_ASKED_PARTS_MAX, describeBarModel, layoutBarModel, pieceNeed } from './barModel';
import {
  describeRectangles,
  layoutRectangles,
  numeralW,
  RECT_ASKED_PX,
  RECT_PAIR_GAP,
  sidePx,
} from './rectangles';

const t = (key: string, vars?: Record<string, string | number>) =>
  `${key}${vars ? JSON.stringify(vars) : ''}`;
const overlap = (
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (box: { x: number; y: number; w: number; h: number }, l: { w: number; h: number }) =>
  box.x >= 0 && box.y >= 0 && box.x + box.w <= l.w && box.y + box.h <= l.h;

describe('rectangles: not to scale, in order', () => {
  it('a longer side is drawn longer, every side 1–20, a "?" side 140 px', () => {
    for (let a = 1; a < RECT_SIDE_MAX; a += 1) expect(sidePx(a + 1)).toBeGreaterThan(sidePx(a));
    expect(sidePx(1)).toBe(64);
    expect(sidePx(RECT_SIDE_MAX)).toBe(64 + 9 * 19);
    expect(sidePx('?')).toBe(RECT_ASKED_PX);
  });

  it('every one-rectangle picture the contract accepts: inside its box, labels apart', () => {
    let checked = 0;
    for (let w = 1; w <= RECT_SIDE_MAX; w += 1) {
      for (let h = 1; h <= RECT_SIDE_MAX; h += 1) {
        const specs: RectanglesSpec[] = [
          { kind: 'rectangles', rects: [{ w, h }], around: '?' },
          { kind: 'rectangles', rects: [{ w, h }], area: '?' },
          { kind: 'rectangles', rects: [{ w, h: '?' }], around: 2 * (w + h) },
        ];
        for (const spec of specs) {
          if (!stimulusSpecSchema.safeParse(spec).success) continue;
          checked += 1;
          const l = layoutRectangles(spec);
          const boxes = [...l.rects, ...l.labels, ...l.tags];
          for (const b of boxes) expect(inside(b, l), JSON.stringify(spec)).toBe(true);
          const tags = [...l.labels, ...l.tags];
          for (const [i, a] of tags.entries()) {
            for (const b of tags.slice(i + 1))
              expect(overlap(a, b), JSON.stringify(spec)).toBe(false);
            for (const r of l.rects) expect(overlap(a, r), JSON.stringify(spec)).toBe(false);
          }
          const [r] = l.rects;
          if (typeof spec.rects[0]?.h === 'number' && w !== h) {
            expect((r?.w ?? 0) > (r?.h ?? 0), JSON.stringify(spec)).toBe(w > h);
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(900);
  });

  it('two rectangles: side by side and apart, tops level, each side said once', () => {
    const spec: RectanglesSpec = {
      kind: 'rectangles',
      rects: [
        { w: 4, h: 10 },
        { w: 6, h: 9 },
      ],
    };
    const l = layoutRectangles(spec);
    const [a, b] = l.rects as [(typeof l.rects)[0], (typeof l.rects)[0]];
    expect(a.y).toBe(b.y);
    expect(b.x - (a.x + a.w)).toBe(RECT_PAIR_GAP);
    expect(l.labels.map((x) => x.text).sort()).toEqual(['10', '4', '6', '9']);
    expect(l.tags).toEqual([]);
    expect(l.areas).toEqual([]);
    expect(describeRectangles(spec, t)).toContain('ui.widget.rects.two');
  });

  it('two compared (MEA.14): the told measure on both, the "?" on the second, all apart', () => {
    let checked = 0;
    for (let w = 1; w <= RECT_SIDE_MAX; w += 1) {
      for (let h = 1; h <= RECT_SIDE_MAX; h += 1) {
        for (const w2 of [1, 2, 5, 12, RECT_SIDE_MAX]) {
          // Kept alike: the distance around (h2 = w + h - w2) or the squares inside (w h / w2).
          const specs: RectanglesSpec[] = [
            {
              kind: 'rectangles',
              rects: [
                { w, h },
                { w: w2, h: w + h - w2 },
              ],
              around: 2 * (w + h),
              area: '?',
            },
            {
              kind: 'rectangles',
              rects: [
                { w, h },
                { w: w2, h: (w * h) / w2 },
              ],
              around: '?',
              area: w * h,
            },
          ];
          for (const spec of specs) {
            const h2 = spec.rects[1]?.h as number;
            if (!Number.isInteger(h2) || h2 < 1 || h2 > RECT_SIDE_MAX) continue;
            expect(stimulusSpecSchema.safeParse(spec).success, JSON.stringify(spec)).toBe(true);
            checked += 1;
            const l = layoutRectangles(spec);
            const told = typeof spec.area === 'number' ? l.areas : l.tags;
            const asked = typeof spec.area === 'number' ? l.tags : l.areas;
            expect(told.map((m) => m.asked)).toEqual([false, false]);
            expect(asked.map((m) => m.asked)).toEqual([true]);
            const [a, b] = l.rects as [(typeof l.rects)[0], (typeof l.rects)[0]];
            // The "?" is the second rectangle's: under it or inside it.
            expect((asked[0] as (typeof asked)[0]).x).toBe(b.x);
            for (const box of [...l.rects, ...l.labels, ...l.tags])
              expect(inside(box, l), JSON.stringify(spec)).toBe(true);
            const marks = [...l.labels, ...l.tags];
            for (const [i, m] of marks.entries()) {
              for (const n of marks.slice(i + 1))
                expect(overlap(m, n), JSON.stringify(spec)).toBe(false);
              for (const rect of l.rects)
                expect(overlap(m, rect), JSON.stringify(spec)).toBe(false);
            }
            // A number inside fits its rectangle; the two stand apart.
            for (const m of l.areas) expect(m.w).toBeGreaterThanOrEqual(numeralW(m.text) + 16);
            expect(b.x - (a.x + a.w)).toBeGreaterThanOrEqual(RECT_PAIR_GAP);
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(1000);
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

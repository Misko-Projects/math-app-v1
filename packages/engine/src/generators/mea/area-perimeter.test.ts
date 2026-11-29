// mea.area and mea.perimeter (K02 slice 6a, #17) over their whole ranges: every accepted param set
// builds a config its format model accepts, with the answer the model expects; the example answer
// is correct; the worked solution replays through the model to a correct answer; the worked-step
// hint never plays the answering step; MC.area-perimeter-swap fires exactly on the other measure of
// the same shape and never when the two are equal; a design that is the reference turned gets the
// "turning it" line and no misconception.

import {
  type GeneratedItem,
  type ItemFormat,
  type ItemTemplate,
  type ParamValues,
  widgetConfigSchema,
} from '@number-island/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { initContent, resetContent } from '../../content/binding';
import { formatModel } from '../../formats';
import { AREA_SIDE_MAX, AREA_WORK_H_MAX, AREA_WORK_W_MAX } from '../../formats/area-tiles';
import { designRectangles } from '../../formats/perimeter-walk';
import { checkResponse } from '../../items/check';
import { generateItemFromParams } from '../../items/generate';
import { itemExampleCorrect, itemSolution, replaySteps } from '../../items/solution';
import { areaPerimeterSwap } from '../../misconceptions/rules/areaPerimeterSwap';
import { registry } from '..';
import { areaMask, areaShape, shapeArea, shapePerimeter } from './area';
import { perimeterSides } from './perimeter';

let nextId = 0;
function tpl(generator: 'mea.area' | 'mea.perimeter', format: ItemFormat): ItemTemplate {
  nextId += 1;
  return {
    id: `T.${generator}.${format}.${nextId}`,
    skillId: 'X.01',
    format,
    tier: 'pictorial',
    generator,
    params: {},
    difficulty: { base: 0, features: {} },
    narration: { prompt: 'p.x', hints: ['h.one', 'h.two', 'h.three'] },
  };
}

beforeEach(() => {
  resetContent();
  initContent({ templates: [], narration: {}, misconceptions: [] });
});

const area = registry.get('mea.area') as NonNullable<ReturnType<typeof registry.get>>;
const perim = registry.get('mea.perimeter') as NonNullable<ReturnType<typeof registry.get>>;

/** Builds the item and checks everything every item must satisfy. */
function checkItem(t: ItemTemplate, p: ParamValues): GeneratedItem {
  const item = generateItemFromParams(t, p);
  expect(widgetConfigSchema.safeParse(item.widget).success, JSON.stringify(p)).toBe(true);
  const model = formatModel(item.widget.format);
  if (model) {
    expect(model.configSchema.safeParse(item.widget).success, JSON.stringify(p)).toBe(true);
    expect(
      model.answerIssues?.(item.widget as never, item.answer) ?? [],
      JSON.stringify(p),
    ).toEqual([]);
  }
  expect(checkResponse(item, itemExampleCorrect(item, t)).correct, JSON.stringify(p)).toBe(true);
  const steps = itemSolution(item, t);
  const r = replaySteps(item, steps);
  expect(r, JSON.stringify(p)).not.toBeNull();
  expect(checkResponse(item, r as NonNullable<typeof r>).correct, JSON.stringify(p)).toBe(true);
  const worked = item.hints.find((h) => h.level === 4);
  expect(worked?.actions ?? []).not.toContainEqual(steps[steps.length - 1]?.action);
  return item;
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

describe('mea.area over the whole range', () => {
  const at = tpl('mea.area', 'area-tiles');
  const pad = tpl('mea.area', 'number-pad');

  it('area-tiles count, multiply (grid on and off) and tile: every rectangle the format allows', () => {
    let n = 0;
    for (const mode of ['count', 'multiply', 'tile'] as const) {
      const wMax = mode === 'tile' ? AREA_WORK_W_MAX : AREA_SIDE_MAX;
      const hMax = mode === 'tile' ? AREA_WORK_H_MAX : AREA_SIDE_MAX;
      for (const w of range(1, wMax + 1)) {
        for (const h of range(1, hMax + 1)) {
          for (const grid of mode === 'multiply' ? [true, false] : [true]) {
            const p = { w, h, shape: 'rect', mode, grid, unit: 'sq-units' };
            const ok = area.accepts?.(p, at) ?? true;
            expect(ok, JSON.stringify(p)).toBe(w <= wMax && h <= hMax);
            if (!ok) continue;
            const item = checkItem(at, p);
            if (item.answer.kind === 'number') expect(item.answer.value).toBe(w * h);
            n += 1;
          }
        }
      }
    }
    expect(n).toBeGreaterThan(250);
  });

  it('L shapes: count up to 10 × 10, decompose up to 10 × 6, every notch', () => {
    for (const mode of ['count', 'decompose'] as const) {
      const hMax = mode === 'decompose' ? AREA_WORK_H_MAX : AREA_SIDE_MAX;
      for (const w of range(2, AREA_SIDE_MAX)) {
        for (const h of range(2, hMax)) {
          for (const nw of range(1, w - 1)) {
            for (const nh of range(1, h - 1)) {
              const p = { w, h, nw, nh, shape: 'L', mode, unit: 'sq-units' };
              expect(area.accepts?.(p, at), JSON.stringify(p)).toBe(true);
              const item = checkItem(at, p);
              const s = areaShape(p);
              expect(shapeArea(s)).toBe(
                areaMask(s)
                  .split('')
                  .filter((x) => x === '1').length,
              );
              if (item.answer.kind === 'number') expect(item.answer.value).toBe(w * h - nw * nh);
            }
          }
        }
      }
    }
  });

  it('refuses what the format cannot draw or ask', () => {
    const ok = (p: ParamValues, t = at) => area.accepts?.(p, t);
    expect(ok({ w: 4, h: 3, shape: 'L', nw: 1, nh: 1, mode: 'multiply' })).toBe(false);
    expect(ok({ w: 4, h: 3, shape: 'rect', mode: 'decompose' })).toBe(false);
    expect(ok({ w: 4, h: 3, shape: 'L', nw: 4, nh: 1, mode: 'count' })).toBe(false);
    expect(ok({ w: 4, h: 7, shape: 'rect', mode: 'tile' })).toBe(false);
    expect(ok({ w: 11, h: 3, shape: 'rect', mode: 'count' })).toBe(false);
  });

  it('number-pad: every rectangle to 10 × 10, the unit beside the box', () => {
    for (const w of range(1, 10)) {
      for (const h of range(1, 10)) {
        const item = checkItem(pad, { w, h, shape: 'rect', unit: 'sq-units' });
        expect(item.answer).toEqual({ kind: 'number', value: w * h });
        expect(item.widget.format === 'number-pad' && item.widget.unit).toBe('sq-units');
      }
    }
    // An L named as its two rectangles, every notch to 10 × 10.
    for (const w of range(2, 10)) {
      for (const h of range(2, 10)) {
        for (const nw of range(1, w - 1)) {
          for (const nh of range(1, h - 1)) {
            const item = checkItem(pad, { w, h, nw, nh, shape: 'L', unit: 'sq-units' });
            expect(item.answer).toEqual({ kind: 'number', value: w * h - nw * nh });
          }
        }
      }
    }
    // A floor in square meters: the prompt names the unit; the pad prints none (never "square units").
    const m = checkItem(pad, { w: 5, h: 4, shape: 'rect', unit: 'sq-m' });
    expect(m.widget.format === 'number-pad' && m.widget.unit).toBeNull();
  });

  it('area-tiles carries the unit asked (sq-ft garden, sq-m floor)', () => {
    for (const unit of ['sq-ft', 'sq-m'] as const) {
      const item = checkItem(at, {
        w: 6,
        h: 4,
        shape: 'rect',
        mode: 'multiply',
        grid: false,
        unit,
      });
      expect(item.widget.format === 'area-tiles' && item.widget.unit).toBe(unit);
    }
  });
});

describe('mea.perimeter over the whole range', () => {
  const pw = tpl('mea.perimeter', 'perimeter-walk');
  const pad = tpl('mea.perimeter', 'number-pad');

  it('total: every rectangle to 12 × 8 (grid on and off) and every L to 12 × 8', () => {
    for (const w of range(1, 12)) {
      for (const h of range(1, 8)) {
        for (const grid of [true, false]) {
          const p = { shape: 'rect', w, h, mode: 'total', grid };
          expect(perim.accepts?.(p, pw), JSON.stringify(p)).toBe(true);
          const item = checkItem(pw, p);
          expect(item.answer).toEqual({ kind: 'number', value: 2 * (w + h) });
        }
        for (const nw of range(1, w - 1)) {
          for (const nh of range(1, h - 1)) {
            const p = { shape: 'L', w, h, nw, nh, mode: 'total', grid: false };
            expect(perim.accepts?.(p, pw), JSON.stringify(p)).toBe(true);
            const item = checkItem(pw, p);
            expect(item.answer).toEqual({ kind: 'number', value: 2 * (w + h) });
          }
        }
      }
    }
  });

  it('poly total and missing-side: every accepted 3–5-sided shape with sides 3–9', () => {
    let accepted = 0;
    let refused = 0;
    for (const n of [3, 4, 5]) {
      // Every side list up to rotation would be large; walk a diagonal-free sample of the cube.
      for (const s1 of range(3, 9)) {
        for (const s2 of range(3, 9)) {
          for (const s3 of [3, 5, 7, 9]) {
            const p: ParamValues = { shape: 'poly', n, s1, s2, s3, s4: s1, s5: s3 };
            for (const mode of ['total', 'missing-side'] as const) {
              for (const missing of mode === 'total' ? [0] : range(0, n - 1)) {
                const q = { ...p, mode, missing };
                if (!perim.accepts?.(q, pw)) {
                  refused += 1;
                  continue;
                }
                accepted += 1;
                const item = checkItem(pw, q);
                const sides = perimeterSides(q);
                // A missing side never equals a side shown (PR #155: a square would show it).
                if (mode === 'missing-side') {
                  expect(sides.filter((x) => x === sides[missing])).toHaveLength(1);
                }
                expect(item.answer).toEqual({
                  kind: 'number',
                  value: mode === 'total' ? sides.reduce((a, b) => a + b, 0) : sides[missing],
                });
              }
            }
          }
        }
      }
    }
    expect(accepted).toBeGreaterThan(500);
    // The triangle 3, 3, 9 cannot close: refused, never drawn.
    expect(refused).toBeGreaterThan(0);
    expect(perim.accepts?.({ shape: 'poly', n: 3, s1: 3, s2: 3, s3: 9, mode: 'total' }, pw)).toBe(
      false,
    );
  });

  it('a square or an equal-sided triangle never hides a side (PR #155 review)', () => {
    const miss = (n: number, s: number, missing: number) =>
      perim.accepts?.(
        { shape: 'poly', n, s1: s, s2: s, s3: s, s4: s, s5: s, mode: 'missing-side', missing },
        pw,
      );
    expect(miss(4, 5, 0)).toBe(false);
    expect(miss(3, 5, 2)).toBe(false);
    expect(
      perim.accepts?.(
        { shape: 'poly', n: 3, s1: 4, s2: 5, s3: 6, mode: 'missing-side', missing: 2 },
        pw,
      ),
    ).toBe(true);
  });

  it('a rectangle or an L never asks a missing side on the fence (the drawn sides give it)', () => {
    expect(
      perim.accepts?.({ shape: 'rect', w: 4, h: 3, mode: 'missing-side', missing: 1 }, pw),
    ).toBe(false);
    expect(
      perim.accepts?.(
        { shape: 'L', w: 6, h: 4, nw: 2, nh: 2, mode: 'missing-side', missing: 1 },
        pw,
      ),
    ).toBe(false);
  });

  it('design: every reference has another rectangle; the turned reference is the same one', () => {
    const accepted: string[] = [];
    for (const keep of ['area', 'perimeter'] as const) {
      for (const w of range(1, 12)) {
        for (const h of range(1, 12)) {
          const p = { shape: 'rect', w, h, mode: 'design', keep };
          if (!perim.accepts?.(p, pw)) continue;
          accepted.push(`${keep}:${w}x${h}`);
          const item = checkItem(pw, p);
          const others = designRectangles(item.widget as never);
          expect(others.length).toBeGreaterThan(0);
          // The reference and the reference turned: wrong, with the turning line, no misconception.
          for (const v of [
            { w, h },
            { w: h, h: w },
          ]) {
            const res = checkResponse(item, { kind: 'state', value: v });
            expect(res.correct).toBe(false);
            expect(res.feedback).toBe('fb.perimeter-walk.retry-turned');
            expect(res.misconceptionIds).toEqual([]);
          }
          // Every other rectangle that keeps the measure is right, in either orientation.
          for (const o of others) {
            expect(checkResponse(item, { kind: 'state', value: o }).correct).toBe(true);
          }
        }
      }
    }
    // Areas with another rectangle that fits the 12 × 5 grid: 4, 6, 8, 9, 10, 12 (a prime area has
    // only 1 × p; 16 needs 1 × 16). Perimeters 8 to 22 (a half-perimeter 4 to 11).
    const areas = new Set(
      accepted
        .filter((a) => a.startsWith('area:'))
        .map((a) => {
          const [w, h] = a.slice(5).split('x').map(Number) as [number, number];
          return w * h;
        }),
    );
    expect([...areas].sort((a, b) => a - b)).toEqual([4, 6, 8, 9, 10, 12]);
    const perims = new Set(
      accepted
        .filter((a) => a.startsWith('perimeter:'))
        .map((a) => {
          const [w, h] = a.slice(10).split('x').map(Number) as [number, number];
          return 2 * (w + h);
        }),
    );
    expect([...perims].sort((a, b) => a - b)).toEqual([8, 10, 12, 14, 16, 18, 20, 22]);
  });

  it('number-pad total, missing-side and compare over their ranges', () => {
    for (const w of range(1, 12)) {
      for (const h of range(1, 12)) {
        const tot = checkItem(pad, { shape: 'rect', w, h, mode: 'total' });
        expect(tot.answer).toEqual({ kind: 'number', value: 2 * (w + h) });
        const mis = checkItem(pad, { shape: 'rect', w, h, mode: 'missing-side' });
        expect(mis.answer).toEqual({ kind: 'number', value: h });
        for (const keep of ['area', 'perimeter'] as const) {
          for (const w2 of range(1, 12)) {
            const p = { shape: 'rect', w, h, w2, mode: 'compare', keep };
            if (!perim.accepts?.(p, pad)) continue;
            const item = checkItem(pad, p);
            const h2 = Number(item.params.h2);
            expect(w2 === w && h2 === h).toBe(false);
            expect(w2 === h && h2 === w).toBe(false);
            if (keep === 'area') {
              expect(w2 * h2).toBe(w * h);
              expect(item.answer).toEqual({ kind: 'number', value: 2 * (w2 + h2) });
            } else {
              expect(w2 + h2).toBe(w + h);
              expect(item.answer).toEqual({ kind: 'number', value: w2 * h2 });
            }
          }
        }
      }
    }
  });
});

describe('MC.area-perimeter-swap', () => {
  const at = tpl('mea.area', 'area-tiles');
  const apad = tpl('mea.area', 'number-pad');
  const pw = tpl('mea.perimeter', 'perimeter-walk');
  const ppad = tpl('mea.perimeter', 'number-pad');

  it('an area item: the same shape’s perimeter, only when it differs from the area', () => {
    for (const w of range(1, 10)) {
      for (const h of range(1, 10)) {
        const item = generateItemFromParams(apad, { w, h, shape: 'rect', unit: 'sq-units' });
        const per = 2 * (w + h);
        const hit = areaPerimeterSwap.match(item, { kind: 'number', value: per });
        expect(hit, `${w}x${h}`).toBe(per !== w * h);
        expect(areaPerimeterSwap.match(item, { kind: 'number', value: w * h })).toBe(false);
      }
    }
    // 4 × 4 and 3 × 6: area and perimeter are equal, so nothing is predicted.
    expect(areaPerimeterSwap.predict?.(generateItemFromParams(apad, { w: 4, h: 4 }))).toBeNull();
    expect(areaPerimeterSwap.predict?.(generateItemFromParams(apad, { w: 3, h: 6 }))).toBeNull();
    const L = generateItemFromParams(at, { w: 5, h: 4, nw: 2, nh: 2, shape: 'L', mode: 'count' });
    expect(
      areaPerimeterSwap.match(L, { kind: 'number', value: shapePerimeter(areaShape(L.params)) }),
    ).toBe(true);
  });

  it('a perimeter item: the same shape’s area; never on a poly, a missing side or a design', () => {
    const r = generateItemFromParams(pw, { shape: 'rect', w: 5, h: 3, mode: 'total' });
    expect(areaPerimeterSwap.match(r, { kind: 'number', value: 15 })).toBe(true);
    expect(areaPerimeterSwap.match(r, { kind: 'number', value: 16 })).toBe(false);
    const sq = generateItemFromParams(ppad, { shape: 'rect', w: 4, h: 4, mode: 'total' });
    expect(areaPerimeterSwap.predict?.(sq)).toBeNull();
    const poly = generateItemFromParams(pw, {
      shape: 'poly',
      n: 3,
      s1: 4,
      s2: 5,
      s3: 6,
      mode: 'total',
    });
    expect(areaPerimeterSwap.predict?.(poly)).toBeNull();
    const mis = generateItemFromParams(ppad, { shape: 'rect', w: 4, h: 3, mode: 'missing-side' });
    expect(areaPerimeterSwap.predict?.(mis)).toBeNull();
    const des = generateItemFromParams(pw, {
      shape: 'rect',
      w: 3,
      h: 4,
      mode: 'design',
      keep: 'area',
    });
    expect(areaPerimeterSwap.predict?.(des)).toBeNull();
  });

  it('compare: the other measure of the asked rectangle, not of the first one', () => {
    // 3 × 4 and 2 × 6 both have 12 squares inside; the 2 × 6 is 16 around.
    const a = generateItemFromParams(ppad, {
      shape: 'rect',
      w: 3,
      h: 4,
      w2: 2,
      mode: 'compare',
      keep: 'area',
    });
    expect(a.answer).toEqual({ kind: 'number', value: 16 });
    expect(areaPerimeterSwap.match(a, { kind: 'number', value: 12 })).toBe(true);
    expect(areaPerimeterSwap.match(a, { kind: 'number', value: 14 })).toBe(false);
    // 3 × 4 and 2 × 5 are both 14 around; the 2 × 5 has 10 squares inside.
    const b = generateItemFromParams(ppad, {
      shape: 'rect',
      w: 3,
      h: 4,
      w2: 2,
      mode: 'compare',
      keep: 'perimeter',
    });
    expect(b.answer).toEqual({ kind: 'number', value: 10 });
    expect(areaPerimeterSwap.match(b, { kind: 'number', value: 14 })).toBe(true);
  });
});

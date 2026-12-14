import type { StimulusSpec } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import {
  AREA_MODEL_NUMERAL_PX,
  BARE_LONG_MAX,
  BARE_SHORT_MIN,
  groupAll,
  layoutAreaModel,
  layoutSplitAreaModel,
  numeralWidthPx,
  SPLIT_PAD,
  SPLIT_PART_MIN,
} from './areaModel';

type AreaSpec = Extract<StimulusSpec, { kind: 'area-model' }>;

/** The number pad's picture box at 960 × 600 (measured, #17 slice 7b task 0). */
const BOX = { w: 440, h: 230 };

const placeParts = (a: number): number[] =>
  String(a)
    .split('')
    .map((d, i, all) => Number(d) * 10 ** (all.length - 1 - i))
    .filter((p) => p > 0);

const spec = (a: number, b: number, scale: 'true' | 'schematic', written?: number[]): AreaSpec => ({
  kind: 'area-model',
  w: a,
  h: b,
  unknown: 'area',
  unit: 'none',
  split: { parts: placeParts(a), scale, ...(written ? { written } : {}) },
});

/**
 * A split model wider than its box is scaled down whole (#238: its numerals are 48 px), never by
 * more than leaves them the 32 px floor (05 §11) at 960 × 600.
 */
const MIN_SCALE = 32 / AREA_MODEL_NUMERAL_PX;

/** Every part holds its value and any written product with SPLIT_PAD clear each side. */
function expectRoomy(s: AreaSpec, what: string) {
  const l = layoutSplitAreaModel(s, BOX.w, BOX.h);
  expect(l.w, `${what} width`).toBeLessThanOrEqual(BOX.w / MIN_SCALE + 0.5);
  expect(l.h, `${what} height`).toBeLessThanOrEqual(BOX.h);
  const parts = s.split?.parts ?? [];
  for (const [i, p] of l.parts.entries()) {
    const part = parts[i] as number;
    expect(p.w, `${what} part ${i}`).toBeGreaterThanOrEqual(SPLIT_PART_MIN);
    expect(
      numeralWidthPx(groupAll(part)) + 2 * SPLIT_PAD,
      `${what} label ${i}`,
    ).toBeLessThanOrEqual(p.w);
    expect(
      numeralWidthPx(groupAll(part * s.h)) + 2 * SPLIT_PAD,
      `${what} product ${i}`,
    ).toBeLessThanOrEqual(p.w);
  }
}

describe('split area model layout (#17 slice 7b)', () => {
  it('MUL.19 to scale: every drawn a (ones at least a sixth of a) and b 2–9 fits at 960 × 600, scaled at most to 32 px', () => {
    let n = 0;
    for (let a = 11; a <= 99; a++) {
      if (a % 10 === 0 || (a % 10) * 6 < a) continue;
      for (let b = 2; b <= 9; b++) {
        expectRoomy(spec(a, b, 'true'), `${b} × ${a}`);
        n++;
      }
    }
    expect(n).toBeGreaterThan(100);
  });

  it('to scale, part widths are proportional to the parts', () => {
    const l = layoutSplitAreaModel(spec(37, 4, 'true'), BOX.w, BOX.h);
    expect((l.parts[1]?.w ?? 0) / l.rect.w).toBeCloseTo(7 / 37, 5);
  });

  // About 18,000 layouts: a loaded CI runner took more than the default 5 s once (#238).
  it('MUL.20 schematic: every a 100–9,999 and b 2–9 fits, scaled at most to 32 px, widths step down by place', {
    timeout: 30_000,
  }, () => {
    for (let a = 100; a <= 9999; a++) {
      for (const b of [2, 9]) {
        const s = spec(a, b, 'schematic');
        expectRoomy(s, `${b} × ${a}`);
        const l = layoutSplitAreaModel(s, BOX.w, BOX.h);
        for (let i = 1; i < l.parts.length; i++) {
          expect((l.parts[i - 1]?.w ?? 0) > (l.parts[i]?.w ?? 0), `${b} × ${a} steps`).toBe(true);
        }
      }
    }
  });
});

describe('the plain area model with no unit (#234, GEO.04.t4)', () => {
  it('reads as a picture: to scale, short side at least 96 px, long side at most 300 px', () => {
    for (let rows = 2; rows <= 5; rows++) {
      for (let cols = 2; cols <= 5; cols++) {
        // FitPicture's natural box: the room the question is laid out in before any scaling.
        const l = layoutAreaModel({ w: cols, h: rows, unit: 'none' }, 520, 300);
        const what = `${rows} rows of ${cols}`;
        expect(l.rect.w / cols, `${what} to scale`).toBeCloseTo(l.rect.h / rows, 6);
        expect(Math.min(l.rect.w, l.rect.h), what).toBeGreaterThanOrEqual(BARE_SHORT_MIN);
        expect(Math.max(l.rect.w, l.rect.h), what).toBeLessThanOrEqual(BARE_LONG_MAX);
      }
    }
  });
  it('every shape the contract accepts (2–10 a side) keeps its long side at most 300 px', () => {
    for (let h = 2; h <= 10; h++) {
      for (let w = 2; w <= 10; w++) {
        const l = layoutAreaModel({ w, h, unit: 'none' }, 520, 300);
        expect(Math.max(l.rect.w, l.rect.h), `${h} × ${w}`).toBeLessThanOrEqual(BARE_LONG_MAX);
      }
    }
  });
});

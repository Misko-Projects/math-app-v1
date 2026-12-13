import type { StimulusSpec } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import {
  groupAll,
  layoutSplitAreaModel,
  numeralWidth32,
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

/** Every part holds its value and any written product with SPLIT_PAD clear each side. */
function expectRoomy(s: AreaSpec, what: string) {
  const l = layoutSplitAreaModel(s, BOX.w, BOX.h);
  expect(l.w, `${what} width`).toBeLessThanOrEqual(BOX.w + 0.5);
  expect(l.h, `${what} height`).toBeLessThanOrEqual(BOX.h);
  const parts = s.split?.parts ?? [];
  for (const [i, p] of l.parts.entries()) {
    const part = parts[i] as number;
    expect(p.w, `${what} part ${i}`).toBeGreaterThanOrEqual(SPLIT_PART_MIN);
    expect(
      numeralWidth32(groupAll(part)) + 2 * SPLIT_PAD,
      `${what} label ${i}`,
    ).toBeLessThanOrEqual(p.w);
    expect(
      numeralWidth32(groupAll(part * s.h)) + 2 * SPLIT_PAD,
      `${what} product ${i}`,
    ).toBeLessThanOrEqual(p.w);
  }
}

describe('split area model layout (#17 slice 7b)', () => {
  it('MUL.19 to scale: every drawn a (ones at least a sixth of a) and b 2–9 fits at 960 × 600', () => {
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

  it('MUL.20 schematic: every a 100–9,999 and b 2–9 fits, widths step down by place', () => {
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

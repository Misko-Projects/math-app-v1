import { registry, twoStep, twoStepBar } from '@number-island/engine';
import type { ItemTemplate } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { layoutBarModel } from './barModel';

// #17 slice 6f: every two-step bar model MDA.20 can draw is no wider and no taller at its least
// width than the widest and tallest one MDA.19 ships (which fits the story screen at 960 × 600),
// over the templates' whole ranges.
const g = registry.get('story.twostep');
const tpl = { format: 'story-problem', tier: 'pictorial' } as unknown as ItemTemplate;

function sizes(ops: readonly string[], a: number[], b: number[], c: number[]) {
  const out: { w: number; h: number; p: string }[] = [];
  for (const o of ops)
    for (let x = a[0] as number; x <= (a[1] as number); x++)
      for (let y = b[0] as number; y <= (b[1] as number); y++)
        for (let z = c[0] as number; z <= (c[1] as number); z++) {
          const p = { ops: o, a: x, b: y, c: z, context: 'beach-shells', maxN: 99 };
          if (!g?.accepts?.(p, tpl)) continue;
          const bar = twoStepBar(twoStep(p));
          if (bar.kind !== 'bar-model') continue;
          const l = layoutBarModel(bar, 0);
          out.push({ w: l.minWidth, h: l.h, p: `${o} ${x} ${y} ${z}` });
        }
  return out;
}

describe('MDA.20 bar models (slice 6f)', () => {
  const shipped = sizes(['++', '+-', '--', '-+'], [15, 70], [5, 40], [5, 40]);
  const maxW = shipped.reduce((m, s) => Math.max(m, s.w), 0);
  const maxH = shipped.reduce((m, s) => Math.max(m, s.h), 0);

  it.each([
    ['MDA.20.t1 (story-problem)', ['×+', '×-'], [2, 4], [3, 10], [2, 40]],
    ['MDA.20.t2 (number-pad)', ['+÷'], [10, 70], [3, 30], [2, 6]],
  ] as const)('%s draws within the MDA.19 bars', (_name, ops, a, b, c) => {
    const drawn = sizes(ops, [...a], [...b], [...c]);
    expect(drawn.length).toBeGreaterThan(20);
    const wide = drawn.filter((s) => s.w > maxW).map((s) => `${s.p}: ${s.w} > ${maxW}`);
    const tall = drawn.filter((s) => s.h > maxH).map((s) => `${s.p}: ${s.h} > ${maxH}`);
    expect(wide).toEqual([]);
    expect(tall).toEqual([]);
  });
});

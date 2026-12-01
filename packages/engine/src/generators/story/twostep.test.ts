import { describe, expect, it } from 'vitest';
import {
  keyRoutes,
  MULDIV_OPS,
  storyTwostep,
  TWOSTEP_PARTS_MAX,
  twoStep,
  twoStepBar,
} from './twostep';

// MDA.20 (#17 slice 6f): every draw the MDA.20 templates can make, over their whole ranges.
const RANGES: Record<string, { a: [number, number]; b: [number, number]; c: [number, number] }> = {
  '×+': { a: [2, 6], b: [3, 10], c: [2, 40] },
  '×-': { a: [2, 6], b: [3, 10], c: [2, 40] },
  '+÷': { a: [10, 70], b: [3, 30], c: [2, 6] },
  '-÷': { a: [10, 70], b: [3, 30], c: [2, 6] },
};
const tpl = { format: 'story-problem', tier: 'pictorial' } as never;

function* draws(ops: string) {
  const r = RANGES[ops];
  if (!r) return;
  for (let a = r.a[0]; a <= r.a[1]; a++)
    for (let b = r.b[0]; b <= r.b[1]; b++)
      for (let c = r.c[0]; c <= r.c[1]; c++) {
        const p = { ops, a, b, c, context: 'beach-shells', maxN: 99 };
        if (storyTwostep.accepts?.(p, tpl)) yield p;
      }
}

describe('story.twostep × and ÷ (MDA.20)', () => {
  for (const ops of MULDIV_OPS) {
    it(`${ops}: every draw is fair, whole and has one route to the key`, () => {
      let n = 0;
      for (const p of draws(ops)) {
        n += 1;
        const s = twoStep(p);
        expect(Number.isInteger(s.r1) && Number.isInteger(s.result)).toBe(true);
        expect(Math.min(s.a, s.b, s.c, s.r1, s.result)).toBeGreaterThanOrEqual(2);
        expect(Math.max(s.a, s.b, s.c, s.r1, s.result)).toBeLessThanOrEqual(99);
        // Exactly one operation pair on the told numbers gives the key: this one.
        expect([...keyRoutes([s.a, s.b, s.c], s.result)]).toEqual([ops]);
        expect([s.a, s.b, s.c]).not.toContain(s.result);
        expect([s.a, s.b, s.c]).not.toContain(s.r1);
        const bar = twoStepBar(s);
        if (bar.kind !== 'bar-model' || !bar.lower) throw new Error('two bars');
        const all = [...bar.parts, ...bar.lower.parts];
        // The bar never shows the asked value, as a part, a part count or a part size.
        expect(all).not.toContain(s.result);
        // Its equal-part bar: the groups (× first) or the bags (÷ second).
        const equal = ops[0] === '×' ? bar.parts : bar.lower.parts;
        expect(equal.length).not.toBe(s.result);
        expect(Math.max(bar.parts.length, bar.lower.parts.length)).toBeLessThanOrEqual(
          TWOSTEP_PARTS_MAX,
        );
      }
      expect(n).toBeGreaterThan(40);
    });
  }

  it('leaves the MDA.19 stories (+ and − only) as they were', () => {
    expect(storyTwostep.accepts?.({ ops: '+-', a: 50, b: 20, c: 15, maxN: 99 }, tpl)).toBe(true);
    expect(twoStep({ ops: '+-', a: 50, b: 20, c: 15 }).result).toBe(55);
  });

  it('rejects a draw where another operation gives the key', () => {
    // 2 bags of 2, find 4: 2 × 2 + 4 = 8 = 2 + 2 + 4.
    expect(keyRoutes([2, 2, 4], 8).size).toBeGreaterThan(1);
    expect(storyTwostep.accepts?.({ ops: '×+', a: 2, b: 2, c: 4, maxN: 99 }, tpl)).toBe(false);
    // Only beach shells tell × and ÷ stories.
    expect(
      storyTwostep.accepts?.(
        { ops: '×-', a: 4, b: 6, c: 5, context: 'market-stall', unit: 'cent', maxN: 99 },
        tpl,
      ),
    ).toBe(false);
  });
});

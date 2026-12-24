import type { StimulusSpec } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import {
  fitLabelledLine,
  type LabelledLine,
  labelledLineWidth,
  labelWidthPx,
  spreadRow,
} from './labelledLine';
import { plainLineNumeralPx } from './NumberLineView';

type LineSpec = Extract<StimulusSpec, { kind: 'number-line' }>;

/** CNT.18.t2's line: the given ends, a "?" for every number between, one empty step each end. */
const between = (first: number, last: number): LineSpec => ({
  kind: 'number-line',
  min: first - 1,
  max: last + 1,
  ticksEvery: 1,
  labelsEvery: null,
  marks: Array.from({ length: last - first + 1 }, (_, i) => ({
    at: first + i,
    label: i === 0 || i === last - first ? String(first + i) : '?',
  })),
});

/** Where the fitted line draws each label: its row, its middle and its two edges. */
function drawn(spec: LineSpec, l: LabelledLine) {
  const inner = l.width - 2 * l.pad;
  return (spec.marks ?? []).map((m) => {
    const x = l.pad + ((m.at - spec.min) / (spec.max - spec.min)) * inner;
    const half = labelWidthPx(m.label ?? '', l.numeralPx) / 2;
    return { row: l.levels === 2 && m.label !== '?' ? 'below' : 'above', a: x - half, b: x + half };
  });
}

/** The least clear space between two labels of one row. */
function clearSpace(spec: LineSpec, l: LabelledLine): number {
  const d = drawn(spec, l);
  let least = Number.POSITIVE_INFINITY;
  for (const row of ['above', 'below']) {
    const r = d.filter((x) => x.row === row);
    for (let i = 1; i < r.length; i += 1) {
      least = Math.min(least, (r[i] as { a: number }).a - (r[i - 1] as { b: number }).b);
    }
  }
  return least;
}

describe('fitLabelledLine (#333): a line sized to the labels it prints', () => {
  it('keeps every label on one row where they fit at 32 px or more', () => {
    const spec = between(47, 51);
    const l = fitLabelledLine(spec, { w: 330, h: 144 }) as LabelledLine;
    expect(l.levels).toBe(1);
    expect(l.numeralPx).toBeGreaterThanOrEqual(40);
    expect(clearSpace(spec, l)).toBeGreaterThanOrEqual(4);
  });

  it('puts the given numbers under the line only where one row cannot hold 32 px', () => {
    const spec = between(100, 104);
    const oneRow = labelledLineWidth(spec, 32, 1);
    expect(fitLabelledLine(spec, { w: oneRow, h: 144 })?.levels).toBe(1);
    const two = fitLabelledLine(spec, { w: oneRow - 1, h: 144 }) as LabelledLine;
    expect(two.levels).toBe(2);
    expect(two.numeralPx).toBeGreaterThanOrEqual(32);
    expect(clearSpace(spec, two)).toBeGreaterThanOrEqual(4);
  });

  it('is null where neither arrangement holds 32 px, and for a line it does not lay out', () => {
    const spec = between(100, 104);
    expect(fitLabelledLine(spec, { w: 138, h: 162 })).toBeNull();
    expect(fitLabelledLine(spec, { w: 330, h: 60 })).toBeNull();
    // Tick numerals and jump arcs have their own rules (NumberLineView).
    expect(fitLabelledLine({ ...spec, labelsEvery: 1 }, { w: 800, h: 300 })).toBeNull();
    expect(
      fitLabelledLine({ ...spec, jumps: [{ from: 100, to: 104 }] }, { w: 800, h: 300 }),
    ).toBeNull();
  });

  it('never draws a label past the edge, touching another or under 32 px, at any width', () => {
    const problems: string[] = [];
    let laidOut = 0;
    for (const first of [1, 8, 47, 88, 99, 100, 106, 115]) {
      for (const len of [2, 3, 4]) {
        const spec = between(first, first + len);
        for (let w = 100; w <= 640; w += 1) {
          for (const h of [120, 138, 144, 300]) {
            const l = fitLabelledLine(spec, { w, h });
            if (!l) continue;
            laidOut += 1;
            const holds =
              l.numeralPx >= 32 &&
              l.width <= w &&
              l.height <= h &&
              clearSpace(spec, l) >= 4 &&
              drawn(spec, l).every((d) => d.a >= 0 && d.b <= l.width);
            if (!holds) problems.push(`${first}..${first + len} in ${w} × ${h}`);
          }
        }
      }
    }
    expect(laidOut).toBeGreaterThan(10_000);
    expect(problems).toEqual([]);
  });

  it('measures labels in the numerals\u2019 own face', () => {
    expect(labelWidthPx('?', 40)).toBeCloseTo(19.92, 3);
    expect(labelWidthPx('104', 40)).toBeCloseTo((0.393 + 0.606 + 0.602) * 40, 3);
  });

  it('gives a character of another face a whole em', () => {
    expect(labelWidthPx('\uff18\uff18', 40)).toBe(80);
  });
});

describe('plainLineNumeralPx (#333): the numerals of the standard picture card', () => {
  it('is their drawn size where the labels stand clear, scaled with the card', () => {
    // 640 px of line in a 702 px card, in a 640 px box.
    expect(plainLineNumeralPx(between(47, 49), { w: 640, h: 300 })).toBeCloseTo(43.8, 1);
    expect(plainLineNumeralPx(between(47, 49), { w: 640, h: 86 })).toBeCloseTo(24, 1);
  });

  it('is 0 where they would touch', () => {
    expect(plainLineNumeralPx(between(100, 104), { w: 156, h: 180 })).toBe(0);
    expect(plainLineNumeralPx(between(100, 104), { w: 640, h: 300 })).toBeGreaterThan(40);
  });
});

describe('spreadRow (#333): numbers too wide to stand over close marks', () => {
  const row = (...xs: number[]) => xs.map((x) => ({ x, w: 40 }));

  it('leaves labels that are clear of each other where they are', () => {
    expect(spreadRow(row(30, 80, 170), 5, 200)).toEqual([30, 80, 170]);
    expect(spreadRow([], 5, 200)).toEqual([]);
  });

  it('moves touching ones apart by as little as it takes, the same each way', () => {
    expect(spreadRow(row(98, 102), 5, 200)).toEqual([77.5, 122.5]);
    expect(spreadRow(row(98, 102, 190), 5, 220)).toEqual([77.5, 122.5, 190]);
    // The second push reaches the first two: all three share it.
    expect(spreadRow(row(98, 102, 130), 5, 220)).toEqual([65, 110, 155]);
  });

  it('keeps them inside the drawing, in their order', () => {
    expect(spreadRow(row(10, 12), 5, 200)).toEqual([22, 67]);
    expect(spreadRow(row(188, 190), 5, 200)).toEqual([133, 178]);
    expect(spreadRow(row(5, 100, 195), 5, 200)).toEqual([22, 100, 178]);
  });
});

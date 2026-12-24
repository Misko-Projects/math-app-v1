import type { StimulusSpec } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { numberLineHeight } from '../kit';
import { labelWidthPx } from '../kit/labelledLine';
import { cardLine, severalMarks, thinnedTicks } from './cardLine';

type LineSpec = Extract<StimulusSpec, { kind: 'number-line' }>;

/** PV.06.t3's card: 0 to 1000 in hundreds, one number at its place. */
const line = (at: number, label?: string): LineSpec => ({
  kind: 'number-line',
  min: 0,
  max: 1000,
  ticksEvery: 100,
  labelsEvery: null,
  marks: [{ at, arrow: true, ...(label ? { label } : {}) }],
});
const CARDS = [line(120, '120'), line(480, '480'), line(909, '909')];

describe('cardLine (#333): a number line on an order card', () => {
  it('reads at 32 px or more on every card height the pier gives at 960 × 600', () => {
    // 104 px at the answer; 94 px once the feedback bar takes its row.
    for (const cardH of [94, 98, 104]) {
      const l = cardLine(CARDS, { normal: cardH - 32, tight: cardH - 20 }, 171);
      expect(l.drawnPx, `${cardH} px card`).toBeGreaterThanOrEqual(32);
      expect(l.h).toBe(cardH - 20);
    }
  });

  it('gives every card one end room, wide enough for the widest number', () => {
    const l = cardLine(CARDS, { normal: 72, tight: 84 }, 171);
    const widest = Math.max(...['120', '480', '909'].map((t) => labelWidthPx(t, l.numeralPx ?? 0)));
    expect(l.pad).toBeGreaterThanOrEqual(widest / 2);
  });

  it('leaves a line that reads already, or prints no number, as it was', () => {
    expect(cardLine(CARDS, { normal: 100, tight: 112 }, 171)).toEqual({
      h: 100,
      drawnPx: 48 * (100 / 118),
    });
    expect(cardLine([line(120)], { normal: 40, tight: 52 }, 171)).toEqual({ h: 40, drawnPx: null });
    expect(cardLine([], { normal: 40, tight: 52 }, 171)).toEqual({ h: 40, drawnPx: null });
  });
});

/** 0 to 10,000 in thousands, numbers at several places, in the order given. */
const marked = (...at: number[]): LineSpec => ({
  ...line(0),
  max: 10000,
  ticksEvery: 1000,
  marks: at.map((v) => ({ at: v, label: String(v), arrow: true })),
});

/** Where a card's numbers stand as drawn: each one's middle, from its mark, and its width. */
function drawn(spec: LineSpec, l: ReturnType<typeof cardLine>, width: number) {
  const px = l.numeralPx ?? 0;
  const pad = l.pad ?? 0;
  const scale = Math.min(1, l.h / numberLineHeight(spec, true, px));
  const inner = width / scale - 2 * pad;
  return (spec.marks ?? [])
    .map((m) => ({
      x: (pad + (m.at / spec.max) * inner) * scale,
      w: labelWidthPx(m.label ?? '', px) * scale,
    }))
    .sort((a, b) => a.x - b.x);
}

describe('cardLine: several marks on one card (#333, review round 2)', () => {
  // The cards kindergarten gets at 858 × 366 (203 × 104 px) and 858 × 400 (220 × 120 px).
  const ROOMS = [
    { card: '203 × 104', heights: { normal: 72, tight: 84 }, width: 171 },
    { card: '220 × 120', heights: { normal: 88, tight: 100 }, width: 188 },
  ];

  it.each(ROOMS)('keeps 32 px numbers clear, inside a $card card', ({ heights, width }) => {
    const tens = { ...marked(88, 12, 50), max: 100, ticksEvery: 10 };
    const missing = {
      ...marked(4560, 700),
      marks: [
        { at: 4560, label: '?' },
        { at: 700, label: '700' },
      ],
    };
    for (const spec of [marked(8888, 1204), marked(1204, 8888), missing, tens]) {
      const l = cardLine([marked(8888, 1204), spec, marked(4560)], heights, width);
      expect(l.drawnPx).toBeGreaterThanOrEqual(32);
      const numbers = drawn(spec, l, width);
      for (const [i, n] of numbers.entries()) {
        expect(n.x - n.w / 2).toBeGreaterThanOrEqual(0);
        expect(n.x + n.w / 2).toBeLessThanOrEqual(width);
        const next = numbers[i + 1];
        if (next) expect(next.x - next.w / 2 - (n.x + n.w / 2)).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('keeps 32 px numbers inside the card even where two marks are too close for both', () => {
    const l = cardLine([marked(4560, 4700)], { normal: 72, tight: 84 }, 171);
    expect(l.drawnPx).toBeGreaterThanOrEqual(32);
    expect(l.drawnPx).toBeLessThan(33);
  });

  it('is only for a line whose marks could be mistaken for one another', () => {
    expect(severalMarks([marked(1204, 8888)])).toBe(true);
    expect(severalMarks([marked(1204), marked(8888)])).toBe(false);
    expect(severalMarks([{ ...line(120), marks: [{ at: 120 }, { at: 480 }] }])).toBe(false);
    expect(severalMarks([{ ...line(120), marks: [{ at: 120, label: '120' }, { at: 480 }] }])).toBe(
      true,
    );
  });
});

describe('thinnedTicks', () => {
  it('takes the closest step far enough apart that lands on both ends', () => {
    const spec = marked(1204);
    expect(thinnedTicks(spec, 0.8)).toBe(1000);
    expect(thinnedTicks(spec, 1.2)).toBe(2000);
    expect(thinnedTicks(spec, 2.4)).toBe(5000);
    expect(thinnedTicks({ ...spec, max: 1000, ticksEvery: 1 }, 14)).toBe(20);
    expect(thinnedTicks({ ...spec, max: 1, ticksEvery: 0.1 }, 1.5)).toBeCloseTo(0.2);
  });

  it('draws none rather than ticks that miss an end', () => {
    expect(thinnedTicks({ ...line(3), max: 11, ticksEvery: 1 }, 1.5)).toBeNull();
    expect(thinnedTicks({ ...line(3), ticksEvery: null }, 3)).toBeNull();
  });
});

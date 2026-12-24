import type { StimulusSpec } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { labelWidthPx } from '../kit/labelledLine';
import { cardLine, thinnedTicks } from './cardLine';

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
      const l = cardLine(CARDS, { normal: cardH - 32, tight: cardH - 20 });
      expect(l.drawnPx, `${cardH} px card`).toBeGreaterThanOrEqual(32);
      expect(l.h).toBe(cardH - 20);
    }
  });

  it('gives every card one end room, wide enough for the widest number', () => {
    const l = cardLine(CARDS, { normal: 72, tight: 84 });
    const widest = Math.max(...['120', '480', '909'].map((t) => labelWidthPx(t, l.numeralPx ?? 0)));
    expect(l.pad).toBeGreaterThanOrEqual(widest / 2);
  });

  it("reads at 32 px or more under a number of the card's own", () => {
    // What the card's own number leaves of a 94, 104 and 120 px card.
    for (const [normal, tight] of [
      [36, 48],
      [46, 58],
      [62, 74],
    ] as const) {
      for (const cards of [CARDS, [line(120, '?')], [{ ...line(8888, '8888'), max: 10000 }]]) {
        const l = cardLine(cards, { normal, tight });
        expect(l.drawnPx, `${tight} px`).toBeGreaterThanOrEqual(32);
        expect(l.h).toBe(tight);
      }
    }
  });

  it("gives a number wider than the line's own numbers the end room it needs", () => {
    const unit = { ...line(0), max: 1, ticksEvery: 0.1 };
    const near = { ...unit, marks: [{ at: 0.95, label: '0.95' }] };
    const l = cardLine([near], { normal: 83, tight: 95 });
    expect(l.numeralPx).toBeUndefined();
    expect(l.pad).toBeGreaterThanOrEqual(labelWidthPx('0.95', 48) / 2);
    expect(
      cardLine([{ ...unit, marks: [{ at: 0.5, label: '?' }] }], { normal: 83, tight: 95 }).pad,
    ).toBe(undefined);
  });

  it('leaves a line that reads already, or prints no number, as it was', () => {
    expect(cardLine(CARDS, { normal: 100, tight: 112 })).toEqual({
      h: 100,
      drawnPx: 48 * (100 / 118),
    });
    expect(cardLine([line(120)], { normal: 40, tight: 52 })).toEqual({ h: 40, drawnPx: null });
    expect(cardLine([], { normal: 40, tight: 52 })).toEqual({ h: 40, drawnPx: null });
  });
});

describe('thinnedTicks (#333): ticks too close to draw every one', () => {
  const ticks = (max: number, every: number | null, min = 0) => ({
    ...line(0),
    min,
    max,
    ticksEvery: every,
  });
  /** The step for ticks `pitch` px apart now, 8 px wanted. */
  const step = (spec: ReturnType<typeof ticks>, pitch: number) => thinnedTicks(spec, pitch, 8);

  it('takes the closest step far enough apart that lands on both ends', () => {
    expect(step(ticks(100, 1), 10)).toBe(1);
    expect(step(ticks(100, 1), 8)).toBe(1);
    expect(step(ticks(100, 1), 6.6)).toBe(2);
    expect(step(ticks(100, 1), 3.3)).toBe(5);
    expect(step(ticks(1, 0.1), 5.3)).toBeCloseTo(0.2);
    expect(step(ticks(90, 1, 60), 3.3)).toBe(5);
  });

  it('is as strict on ticks less than a px apart', () => {
    expect(step(ticks(1, 0.01), 0.64)).toBeCloseTo(0.2);
    expect(step(ticks(1000, 1), 0.57)).toBe(20);
    expect(step(ticks(10000, 1), 0.01)).toBe(1000);
  });

  it('never leaves a line without ticks: where none lands on both ends, the closest far enough', () => {
    expect(step(ticks(101, 1), 3.3)).toBe(5);
    expect(step(ticks(11, 1), 5.3)).toBe(2);
    expect(step(ticks(20, 1, 1), 3.3)).toBe(5);
    // A line with no room for two ticks 8 px apart, or for any: one is still on it.
    expect(step(ticks(39, 1, 21), 0.4)).toBe(10);
    for (const none of [0, -2]) expect(step(ticks(39, 1, 21), none)).toBe(10);
  });

  it('leaves a line without ticks as it is', () => {
    expect(step(ticks(100, null), 3)).toBeNull();
  });
});

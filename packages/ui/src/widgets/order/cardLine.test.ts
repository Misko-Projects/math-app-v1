import type { StimulusSpec } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { labelWidthPx } from '../kit/labelledLine';
import { cardLine } from './cardLine';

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

  it('leaves a line that reads already, or prints no number, as it was', () => {
    expect(cardLine(CARDS, { normal: 100, tight: 112 })).toEqual({
      h: 100,
      drawnPx: 48 * (100 / 118),
    });
    expect(cardLine([line(120)], { normal: 40, tight: 52 })).toEqual({ h: 40, drawnPx: null });
    expect(cardLine([], { normal: 40, tight: 52 })).toEqual({ h: 40, drawnPx: null });
  });
});

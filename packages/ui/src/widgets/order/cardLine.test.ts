/// <reference types="node" />
import { runInNewContext } from 'node:vm';
import type { StimulusSpec } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { labelWidthPx } from '../kit/labelledLine';
import { stepsBetween } from '../kit/NumberLineView';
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

  /** The ticks the line draws at the step it is given for ticks `pitch` px apart. */
  const drawn = (spec: ReturnType<typeof ticks>, pitch: number) =>
    stepsBetween(spec.min, spec.max, step(spec, pitch));

  it('takes no step the line draws nothing at, however near its ends come to one', () => {
    // 0 and 10 are a hair outside this line: a step of 10 lands on neither, one of 5 on 5.
    const hair = ticks(9.9999999999, 0.01, 1e-10);
    expect(drawn(hair, 0.0079)).toEqual([5]);
    for (const pitch of [0.079, 0.2, 0.79]) expect(drawn(hair, pitch).length).toBeGreaterThan(1);
  });

  it('draws a tick, 8 px or more from the next, on every line that has room for two', () => {
    for (const every of [0.01, 0.25, 0.5, 1, 5, 25, 1000]) {
      for (const min of [0, 0.1, 3, 13, 199]) {
        for (const steps of [1, 2, 3, 7, 10, 11, 19, 101, 999]) {
          const line = ticks(min + every * steps, every, min);
          const all = stepsBetween(line.min, line.max, every).length;
          for (const width of [7, 20, 60, 150]) {
            const at = drawn(line, width / steps);
            const what = `${min} to ${line.max} by ${every}, ${width} px`;
            expect(at.length > 0, what).toBe(all > 0);
            const px =
              ((at[1] ?? Number.POSITIVE_INFINITY) - (at[0] ?? 0)) * (width / (line.max - min));
            if (width >= 60 && steps > 3) expect(px, what).toBeGreaterThan(7.99);
          }
        }
      }
    }
  });

  it('ends for the finest ticks the schema takes, and for a line too long to measure', () => {
    // Under a limit of its own: without one, a loop that never ends would hang the whole run.
    const within = <T>(work: () => T): T => runInNewContext('work()', { work }, { timeout: 500 });
    for (const every of [Number.MIN_VALUE, 1e-300, 1e-100, 1e-9]) {
      // The pitch as a card has it: its width over the line's length in ticks.
      const at = within(() => drawn(ticks(1, every), 158 * every));
      expect(at.length, `${every}`).toBeGreaterThan(5);
      expect(at.length, `${every}`).toBeLessThanOrEqual(158 / 8 + 1);
      expect([at[0], at.at(-1)]).toEqual([0, 1]);
    }
    for (const pitch of [0, Number.MIN_VALUE, Number.NaN, -1]) {
      expect(within(() => drawn(ticks(1e10, Number.MIN_VALUE), pitch)).length).toBeGreaterThan(0);
    }
    // A step wanted that is itself too small to have a power of ten under it.
    expect(within(() => thinnedTicks(ticks(1, Number.MIN_VALUE), 0.9, 1))).toBeGreaterThan(0);
    const { MAX_VALUE } = Number;
    expect(within(() => drawn(ticks(MAX_VALUE, 1, -MAX_VALUE), 0)).length).toBeGreaterThan(0);
  });
});

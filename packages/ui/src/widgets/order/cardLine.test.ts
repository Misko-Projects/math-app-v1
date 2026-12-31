/// <reference types="node" />
import { runInNewContext } from 'node:vm';
import type { StimulusSpec } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { labelWidthPx } from '../kit/labelledLine';
import { stepsBetween } from '../kit/NumberLineView';
import {
  cardLine,
  cardLineRoom,
  drawnLength,
  keptTicks,
  thinnedTicks,
  tickPitch,
} from './cardLine';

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
    // A "?" is narrower than that end room: the line keeps it, and says what it could do with.
    const asked = [{ ...unit, marks: [{ at: 0.5, label: '?' }] }];
    expect(cardLine(asked, { normal: 83, tight: 95 })).toMatchObject({ pad: 40, leastPad: 30 });
  });

  it('gives every line of a set one height and one end room, whichever print a number', () => {
    const bare = { ...line(0), marks: [] };
    for (const heights of [
      { normal: 100, tight: 112 },
      { normal: 72, tight: 84 },
    ]) {
      const numbered = cardLine([line(480, '480')], heights);
      const mixed = cardLine([line(120), line(480, '480'), bare], heights);
      expect(mixed.lineHeight).toBe(numbered.lineHeight);
      expect(mixed.pad).toBe(numbered.leastPad);
      expect(mixed.drawnPx).toBe(numbered.drawnPx);
    }
  });

  it('reads at 40 px where the screen asks for it', () => {
    const l = cardLine(CARDS, { normal: 83, tight: 95 }, 40);
    expect(l.drawnPx).toBeGreaterThanOrEqual(40);
    expect(cardLine(CARDS, { normal: 83, tight: 95 }).drawnPx).toBeLessThan(40);
  });

  it('leaves a line that reads already, or prints no number, as it was', () => {
    const read = cardLine(CARDS, { normal: 100, tight: 112 });
    expect(read).toMatchObject({ h: 100, drawnPx: 48 * (100 / 118), lineHeight: 118, pad: 69.6 });
    expect(read.numeralPx).toBeUndefined();
    const bare = { h: 40, drawnPx: null, pad: 30, leastPad: 30 };
    expect(cardLine([line(120)], { normal: 40, tight: 52 })).toEqual({ ...bare, lineHeight: 74 });
    expect(cardLine([], { normal: 40, tight: 52 })).toEqual({ ...bare, lineHeight: 0 });
  });
});

describe('cardLineRoom (#333): the lines of a set in boxes of one width', () => {
  const at = { normal: 100, tight: 112 };
  const roomOf = (lines: LineSpec[], w: number) =>
    cardLineRoom(lines, cardLine(lines, at), w, 8, 32);

  it('keeps the usual end room where the ticks have theirs', () => {
    const { usual, crowded } = roomOf(CARDS, 280);
    expect(crowded).toBe(false);
    expect(usual).toMatchObject({ h: 100, pad: 69.6 });
    expect(tickPitch(CARDS[0] as LineSpec, usual.length)).toBeGreaterThanOrEqual(8);
  });

  it("keeps only the numbers' own end room where it does not, and the size", () => {
    const { usual, crowded } = roomOf(CARDS, 174);
    expect(crowded).toBe(false);
    expect(usual.h).toBe(100);
    expect(usual.pad).toBeLessThan(69.6);
  });

  it('gives a box too narrow for that a smaller line, its number still at the floor', () => {
    const { usual, tight, crowded } = roomOf(CARDS, 80);
    expect(crowded).toBe(true);
    expect(tight.length).toBeGreaterThan(usual.length);
    expect(48 * (tight.h / 118)).toBeGreaterThanOrEqual(32);
    // With no number to keep, down to half the size.
    const bare = roomOf([line(120)], 60);
    expect(bare.tight).toMatchObject({ h: 37, length: 30 });
  });

  it('tells the length as drawn, at the scale of a height in whole px', () => {
    const cards = [line(120, '88000'), line(480, '45000'), line(909, '12000')];
    const drawn = cardLine(cards, { normal: 57, tight: 57 });
    const { tight } = cardLineRoom(cards, drawn, 114, 8, 32);
    const scale = tight.h / drawn.lineHeight;
    const units = Math.floor(114 / scale) - 2 * tight.pad;
    expect(drawnLength(drawn, tight, 114)).toBeCloseTo(units * scale, 5);
    expect(tight.length - drawnLength(drawn, tight, 114)).toBeGreaterThan(0);
  });

  it('judges a line without ticks by its tenths', () => {
    const none = { ...line(480, '480'), ticksEvery: null };
    expect(roomOf([none], 174).usual).toEqual(roomOf([line(480, '480')], 174).usual);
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

describe('keptTicks (#333): what a line too short for all its ticks keeps', () => {
  const ticks = (min: number, max: number, every: number | null) => ({
    ...line(0),
    min,
    max,
    ticksEvery: every,
  });
  /** What is drawn on a line `length` px long, thinned as a card thins it. */
  const kept = (spec: ReturnType<typeof ticks>, length: number) =>
    keptTicks(spec, thinnedTicks(spec, tickPitch(spec, length), 8), length, 8);

  it('leaves an even step that lands on both ends as it is', () => {
    expect(kept(ticks(0, 10, 1), 21)).toEqual([0, 5, 10]);
    expect(kept(ticks(0, 1, 0.1), 45)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
    expect(kept(ticks(60, 90, 1), 100)).toEqual([60, 65, 70, 75, 80, 85, 90]);
    // Every tick a hair closer than 8 px, as a px lost to rounding leaves them.
    expect(keptTicks(ticks(0, 10, 1), 2, 39.9, 8)).toEqual([0, 2, 4, 6, 8, 10]);
  });

  it('keeps a tick of its own between the ends where the even step leaves none', () => {
    // The review's line: 8.6 and 12.8 px.
    expect(kept(ticks(81000, 81010, 2), 21.4)).toEqual([81000, 81004, 81010]);
    expect(kept(ticks(0, 7, 1), 19)).toEqual([0, 3, 7]);
    // The very middle, where there is one.
    expect(kept(ticks(0, 50, 1), 39)).toEqual([0, 25, 50]);
    expect(kept(ticks(0, 5000, 1), 39)).toEqual([0, 2500, 5000]);
    // 8 px on both sides, to the digit.
    expect(kept(ticks(0.1, 0.12, 0.01), 16)).toEqual([0.1, 0.11, 0.12]);
  });

  it('keeps the last tick of a line no even step divides, without one that crowds it', () => {
    expect(kept(ticks(0, 11, 1), 60)).toEqual([0, 2, 4, 6, 8, 11]);
    expect(kept(ticks(0, 101, 1), 158)).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 101]);
    expect(kept(ticks(1, 20, 1), 60)).toEqual([1, 5, 10, 15, 20]);
  });

  it('has only the ends of a line none of whose ticks stands 8 px from both', () => {
    expect(kept(ticks(0, 3, 1), 23)).toEqual([0, 3]);
    expect(kept(ticks(0, 3, 1), 24)).toEqual([0, 1, 2, 3]);
    expect(kept(ticks(0, 5, 1), 19.9)).toEqual([0, 5]);
    expect(kept(ticks(0, 1, 1), 60)).toEqual([0, 1]);
  });

  it('begins and ends with its own first and last tick, not with ends that have none', () => {
    expect(kept(ticks(3, 37, 5), 30)).toEqual([5, 20, 35]);
    expect(kept(ticks(21, 39, 1), 7)).toEqual([30]);
    expect(kept(ticks(21, 39, 100), 60)).toEqual([]);
    expect(kept(ticks(0, 100, null), 60)).toEqual([]);
  });

  it('finds the middle of lines whose ends together are too big for a number', () => {
    const u = 2 ** 1014;
    expect(610 * u).toBeLessThan(Number.MAX_VALUE);
    expect(600 * u + 610 * u).toBe(Number.POSITIVE_INFINITY);
    // Thinned to its ends, as the short path of a card thins it (`CardPath`).
    const middle = (from: number, to: number) =>
      keptTicks(ticks(from * u, to * u, u), 10 * u, 39, 8).map((v) => v / u);
    expect(middle(600, 610)).toEqual([600, 605, 610]);
    expect(middle(-610, -600)).toEqual([-610, -605, -600]);
    // Longer than any number: no length to share out, and still no reason to stop the question.
    const { MAX_VALUE } = Number;
    const widest = ticks(-MAX_VALUE, MAX_VALUE, MAX_VALUE);
    expect(keptTicks(widest, MAX_VALUE, 39, 8)).toEqual([-MAX_VALUE, MAX_VALUE]);
  });

  it('begins and ends as the kit does, to the digit: no tick at an end only near a step', () => {
    // The kit's steps have no slack (`lineSteps`): by tens these stop at 90, not at their end.
    expect(kept(ticks(0, 99.999999995, 10), 60)).toEqual([0, 20, 40, 60, 90]);
    expect(kept(ticks(-99.999999995, 0, 10), 60)).toEqual([-90, -60, -40, -20, 0]);
    expect(kept(ticks(0, 19.999999995, 1), 60)).toEqual([0, 5, 10, 15, 19]);
    // Nor have fractions, whose rounded last step may be a hair past the end (2/3 in thirds).
    for (const parts of [3, 6, 7, 9, 11, 12]) {
      for (const from of [0, parts, 2 * parts + 1]) {
        for (let steps = 3; steps <= 40; steps += 1) {
          const line = ticks(from / parts, (from + steps) / parts, 1 / parts);
          const own = stepsBetween(line.min, line.max, 1 / parts);
          for (const length of [24, 39, 60, 150]) {
            if (tickPitch(line, length) >= 8) continue;
            const at = kept(line, length);
            const what = `${from}/${parts} to ${from + steps}/${parts}, ${length} px`;
            expect([at[0], at.at(-1)], what).toEqual([own[0], own.at(-1)]);
          }
        }
      }
    }
  });

  it('ends at its very ends, as the kit does, where it has more steps than the kit lists', () => {
    const to = 2999.9999999995;
    expect(stepsBetween(0, to, 1)).toEqual([0, to]);
    expect(kept(ticks(0, to, 1), 60)).toEqual([0, 500, 1000, 1500, 2000, 2500, to]);
    expect(kept(ticks(0.5, 3000, 1), 60)).toEqual([0.5, 500, 1000, 1500, 2000, 2500, 3000]);
    // With a middle tick of its own, and with few enough steps to list every one.
    expect(kept(ticks(0, 5000.5, 1), 20)).toEqual([0, 2500, 5000.5]);
    expect(kept(ticks(0, 1999.5, 1), 60)).toEqual([0, 500, 1000, 1500, 1999]);
  });

  it('keeps a middle tick where the numbers are too coarse for even steps', () => {
    // So far from 0 a number holds eighths: fifths stand 0.125 to 0.25 apart, none at the middle.
    const m = 1e15;
    const own = stepsBetween(m, m + 1.5, 0.2);
    expect(own.map((v) => v - m)).toEqual([0, 0.25, 0.5, 0.625, 0.875, 1, 1.25, 1.5]);
    expect(kept(ticks(m, m + 1.5, 0.2), 21.4).map((v) => v - m)).toEqual([0, 0.625, 1.5]);
    // The middle is rounded too, to 1: 0.75 is as near to it as 1.25, but has 6 px on one side.
    const n = 1.5e15;
    expect(stepsBetween(n + 0.25, n + 2, 0.3).map((v) => v - n)).toEqual([
      0.25, 0.5, 0.75, 1.25, 1.5, 1.75, 2,
    ]);
    expect(kept(ticks(n + 0.25, n + 2, 0.3), 21.4).map((v) => v - n)).toEqual([0.25, 1.25, 2]);
  });

  it('has its two ends where its steps are too small to count, not a tick off the middle', () => {
    const u = 2 ** -500;
    const at = keptTicks(ticks(600 * u, 610 * u, u), 10 * u, 39, 8);
    expect(at.map((v) => v / u)).toEqual([600, 610]);
    // Nor its very middle: whether a step lands there is more than a number can tell.
    expect(keptTicks(ticks(3e17, 3e17 + 6400, 3), 6400, 39, 8)).toEqual([3e17, 3e17 + 6400]);
  });

  it('draws only ticks the line has, in order and 8 px apart, on every line', () => {
    for (const every of [0.01, 0.25, 1, 5, 1000]) {
      for (const min of [0, 0.1, 3, 13, 199]) {
        for (const steps of [1, 2, 3, 5, 7, 9, 10, 11, 19, 25, 50, 101, 999]) {
          const spec = ticks(min, min + every * steps, every);
          const own = stepsBetween(spec.min, spec.max, every);
          const px = (a = 0, b = 0) => ((b - a) / (spec.max - spec.min)) * width;
          let width = 0;
          for (width of [16, 20, 21.4, 24, 39, 60, 150]) {
            const at = kept(spec, width);
            const what = `${min} to ${spec.max} by ${every}, ${width} px`;
            expect(
              at.filter((v) => !own.includes(v)),
              what,
            ).toEqual([]);
            if (px(own[0], own.at(-1)) < 8) continue;
            expect([at[0], at.at(-1)], what).toEqual([own[0], own.at(-1)]);
            const gaps = at.slice(1).map((v, i) => px(at[i], v));
            if (own.length > 1) expect(Math.min(...gaps), what).toBeGreaterThan(7.99);
            const third = own.some((v) => Math.min(px(own[0], v), px(v, own.at(-1))) > 7.9999);
            expect(at.length > 2, what).toBe(third);
          }
        }
      }
    }
  });
});

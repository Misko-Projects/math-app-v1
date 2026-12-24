import type { StimulusSpec } from '@number-island/shared';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { UiProvider, type UiProviderProps } from '../../preferences/UiProvider';
import { FitPicture } from '../kit';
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
/** The room for a picture across a 203 px card: its usual sides, and its tight ones. */
const WIDTHS = { normal: 171, tight: 183 };

describe('cardLine (#333): a number line on an order card', () => {
  it('reads at 32 px or more on every card height the pier gives at 960 × 600', () => {
    // 104 px at the answer; 94 px once the feedback bar takes its row.
    for (const cardH of [94, 98, 104]) {
      const l = cardLine(CARDS, { normal: cardH - 32, tight: cardH - 20 }, WIDTHS);
      expect(l.drawnPx, `${cardH} px card`).toBeGreaterThanOrEqual(32);
      expect(l.h).toBe(cardH - 20);
    }
  });

  it('gives every card one end room, wide enough for the widest number', () => {
    const l = cardLine(CARDS, { normal: 72, tight: 84 }, WIDTHS);
    const widest = Math.max(...['120', '480', '909'].map((t) => labelWidthPx(t, l.numeralPx ?? 0)));
    expect(l.pad).toBeGreaterThanOrEqual(widest / 2);
  });

  it('leaves a line that reads already, or prints no number, as it was', () => {
    expect(cardLine(CARDS, { normal: 100, tight: 112 }, WIDTHS)).toEqual({
      h: 100,
      drawnPx: 48 * (100 / 118),
    });
    expect(cardLine([line(120)], { normal: 40, tight: 52 }, WIDTHS)).toEqual({
      h: 40,
      drawnPx: null,
    });
    expect(cardLine([], { normal: 40, tight: 52 }, WIDTHS)).toEqual({ h: 40, drawnPx: null });
  });
});

/** 0 to 10,000 in thousands, numbers at several places, in the order given. */
const marked = (...at: number[]): LineSpec => ({
  ...line(0),
  max: 10000,
  ticksEvery: 1000,
  marks: at.map((v) => ({ at: v, label: String(v), arrow: true })),
});

/** The top of the tallest numeral's ink over its baseline, in em (Baloo 2 800, its "?"). */
const NUMERAL_INK = 0.636;

/** A card's line as it is drawn, in px on screen: each number, its pointer and its leader. */
function drawn(spec: LineSpec, l: ReturnType<typeof cardLine>, normal: number) {
  const width = l.w ?? normal;
  const picture = createElement(FitPicture, {
    spec,
    maxWidth: width,
    maxHeight: l.h,
    pointerMarks: true,
    numeralPx: l.numeralPx,
    linePad: l.pad,
    labelRow: l.labelRow,
  });
  // `children` is required by the props type; it is passed as the third argument instead.
  const props = { narrationText: (k: string) => k } as UiProviderProps;
  const html = renderToStaticMarkup(createElement(UiProvider, props, picture));
  const numbers = (text: string | undefined) => (text?.match(/-?[\d.]+/g) ?? []).map(Number);
  const [w = 0, h = 0] = numbers(html.match(/viewBox="0 0 ([^"]*)"/)?.[1]);
  const scale = Math.min(1, width / w, l.h / h);
  const marks = html.split('class="ni-numberline__mark"').slice(1);
  return marks
    .map((g) => {
      const [tip = 0, tipY = 0, half = 0] = numbers(
        g.match(/class="ni-numberline__pointer" d="([^"]*)"/)?.[1],
      );
      const leader = numbers(g.match(/class="ni-numberline__leader" d="([^"]*)"/)?.[1]);
      const [, x = 0, y = 0, px = 0, label = ''] =
        g.match(/<text[^>]* x="([^"]*)" y="([^"]*)" font-size="([^"]*)"[^>]*>([^<]*)</) ?? [];
      const size = Number(px);
      return {
        label,
        px: size * scale,
        x: Number(x) * scale,
        w: labelWidthPx(label, size) * scale,
        top: (Number(y) - NUMERAL_INK * size) * scale,
        bottom: Number(y) * scale,
        tip: tip * scale,
        pointer: { half: Math.abs(half) * scale, top: (tipY - 22) * scale, h: 22 * scale },
        leader: leader.map((v) => v * scale),
      };
    })
    .sort((m, n) => m.tip - n.tip);
}

/** Every number is 32 px or more, clear of the next, inside its picture and joined to its own mark. */
function expectReadable(spec: LineSpec, l: ReturnType<typeof cardLine>, normal: number) {
  const numbers = drawn(spec, l, normal);
  const width = l.w ?? normal;
  const labels = [...(spec.marks ?? [])].sort((a, b) => a.at - b.at).map((m) => m.label);
  expect(numbers.map((n) => n.label)).toEqual(labels);
  for (const [i, n] of numbers.entries()) {
    expect(n.px, n.label).toBeGreaterThanOrEqual(32);
    expect(n.x - n.w / 2, n.label).toBeGreaterThanOrEqual(0);
    expect(n.x + n.w / 2, n.label).toBeLessThanOrEqual(width);
    expect(n.top, n.label).toBeGreaterThanOrEqual(0);
    expect(n.bottom, n.label).toBeLessThan(n.pointer.top);
    if (n.leader.length > 0) {
      const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = n.leader;
      // From under the number to the middle of its own pointer.
      expect(x1).toBeCloseTo(n.x, 5);
      expect(y1).toBeGreaterThan(n.bottom);
      expect(x2).toBeCloseTo(n.tip, 5);
      expect(y2).toBeCloseTo(n.pointer.top, 5);
    } else {
      expect(Math.abs(n.x - n.tip), n.label).toBeLessThan(0.5);
    }
    const next = numbers[i + 1];
    // Numbers in the order of their marks: straight leaders between the two rows never cross.
    if (next) expect(next.x - next.w / 2 - (n.x + n.w / 2)).toBeGreaterThanOrEqual(4);
  }
  return numbers;
}

/** A line to `max` with its numbers at `at`. */
const upTo = (max: number, ...at: number[]): LineSpec => ({
  ...marked(...at),
  max,
  ticksEvery: max / 10,
});

describe('cardLine: several marks on one card (#333, review round 2)', () => {
  // The cards kindergarten gets at 858 × 366 (203 × 104 px; 94 px beside feedback) and 858 × 400
  // (220 × 120 px); `tagged`: what a separate label's row leaves of them.
  const ROOMS = [
    {
      card: '203 × 104',
      plain: { normal: 72, tight: 84 },
      tagged: { normal: 46, tight: 58 },
      widths: WIDTHS,
    },
    {
      card: '203 × 94',
      plain: { normal: 62, tight: 74 },
      tagged: { normal: 36, tight: 48 },
      widths: WIDTHS,
    },
    {
      card: '220 × 120',
      plain: { normal: 88, tight: 100 },
      tagged: { normal: 62, tight: 74 },
      widths: { normal: 188, tight: 200 },
    },
  ];
  const missing = {
    ...marked(4560, 700),
    marks: [
      { at: 4560, label: '?' },
      { at: 700, label: '700' },
    ],
  };
  const APART = [marked(8888, 1204), marked(1204, 8888), missing, upTo(100, 88, 12, 50)];
  // At either end, in the middle, and as close as one step of a 100-tick line.
  const CLOSE = [
    marked(8888, 8700),
    marked(4700, 4560),
    marked(1204, 1300),
    upTo(1000, 888, 878),
    upTo(1000, 100, 250),
    upTo(100, 81, 80),
    upTo(100, 50, 54, 52),
    marked(9000, 10000),
    {
      ...missing,
      marks: [
        { at: 4560, label: '?' },
        { at: 4700, label: '4700' },
      ],
    },
  ];

  it.each(ROOMS)('keeps each number over its mark on a $card card', (room) => {
    for (const spec of APART) {
      for (const heights of [room.plain, room.tagged]) {
        const l = cardLine([marked(8888, 1204), spec, marked(4560)], heights, room.widths);
        for (const n of expectReadable(spec, l, room.widths.normal)) expect(n.leader).toEqual([]);
      }
    }
  });

  it.each(ROOMS)('joins the numbers of close marks to them on a $card card', (room) => {
    for (const spec of CLOSE) {
      for (const heights of [room.plain, room.tagged]) {
        const l = cardLine([spec, marked(4560)], heights, room.widths);
        const numbers = expectReadable(spec, l, room.widths.normal);
        for (const n of numbers) expect(n.leader).toHaveLength(4);
        // The line is drawn no smaller than its numbers need.
        if (heights === room.plain) expect(numbers[0]?.pointer.h).toBeGreaterThan(11);
        // Each mark keeps its own place: the pointers never swap or meet at one point.
        for (const [i, n] of numbers.slice(1).entries()) {
          expect(n.tip).toBeGreaterThan(numbers[i]?.tip ?? 0);
        }
      }
    }
  });

  it.each(ROOMS)('fits three 3-digit numbers on a $card card', (room) => {
    for (const spec of [upTo(1000, 900, 500, 100), upTo(1000, 700, 800, 900)]) {
      for (const heights of [room.plain, room.tagged]) {
        expectReadable(spec, cardLine([spec], heights, room.widths), room.widths.normal);
      }
    }
  });

  it('moves no number on a card with room for it', () => {
    const l = cardLine(
      [marked(8888, 1204)],
      { normal: 130, tight: 142 },
      { normal: 300, tight: 312 },
    );
    expect(l).toEqual({ h: 130, drawnPx: 48, numeralPx: 48, pad: expect.any(Number) });
  });

  it('draws a row too long for the card smaller, never touching', () => {
    // Three 4-digit numbers side by side take 230 px at 32 px; the card has 183.
    const spec = marked(8888, 8800, 8700);
    const l = cardLine([spec], { normal: 72, tight: 84 }, WIDTHS);
    const numbers = drawn(spec, l, WIDTHS.normal);
    expect(numbers[0]?.px).toBeGreaterThan(24);
    for (const [i, n] of numbers.slice(1).entries()) {
      const before = numbers[i] as (typeof numbers)[number];
      expect(n.x - n.w / 2 - (before.x + before.w / 2)).toBeGreaterThanOrEqual(4);
    }
    expect((numbers[2]?.x ?? 0) + (numbers[2]?.w ?? 0) / 2).toBeLessThanOrEqual(183);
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

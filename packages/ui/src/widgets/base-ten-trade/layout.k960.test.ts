// Kindergarten trading at 960 × 600 (06 §4's base-ten-trade rows, #263): the widget's content box
// is 850 × 354 px, and K's 80 px parts fit it in no arrangement the planner knows, so the widget
// takes grade 1's sizes there (BaseTenTradeWidget g1Room). Each way is planned here at K and
// must fail, by the amount 06 §4 states; if a later change makes one fit, this fails and the row
// must go. The parts are those measured in the pier in kindergarten mode: the bare problem, the
// problem with its longest answer (or the algorithm's card), and an icon-only big button.
import type { WidgetConfigOf } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import {
  padSize,
  pathStates,
  planCaps,
  planStepsPad,
  ROOT_PAD_Y,
  type StepsPad,
  type StepsParts,
  sideLayout,
  workCardSize,
} from './layout';

type Config = WidgetConfigOf<'base-ten-trade'>;
/** The room at 960 × 600 (858 × 366) less the widget's padding. */
const W = 850;
const H = 354;
const BUDGET = H + 2 * ROOT_PAD_Y;

const hto = (v: number) => ({
  hundreds: Math.floor(v / 100),
  tens: Math.floor(v / 10) % 10,
  ones: v % 10,
});
const compute = (a: number, op: '+' | '-', b: number, showAlgorithm = false): Config => ({
  format: 'base-ten-trade',
  start: hto(a),
  operation: { op, operand: hto(b) },
  goal: 'compute',
  showAlgorithm,
  thenAsk: true,
});
/** K's problem card is 122 px tall (its 96 px answer box and the card's 26 px). */
const RODS: StepsParts = { bare: { w: 132, h: 122 }, card: { w: 298, h: 122 }, button: 80 };
const DISKS: StepsParts = { bare: { w: 149, h: 74 }, card: { w: 337, h: 74 }, button: 80 };
const algorithm = (places: number): StepsParts => ({
  bare: { w: 176, h: 86 },
  card: workCardSize(places, 'k'),
  button: 80,
});

const overBy = (c: Config, parts: StepsParts, pad: StepsPad, width = W, height = H) => {
  const p = planStepsPad({
    age: 'k',
    width,
    height,
    base: planCaps(c),
    path: pathStates(c),
    parts,
    pad,
  });
  return { fits: p.fits, w: p.over.w, h: p.over.h };
};

describe('kindergarten trading at 960 × 600: no arrangement fits at 80 px', () => {
  it('the pads: one row is wider than the room; two or three rows leave the mat too short', () => {
    expect(padSize('row', 'k').w - W).toBe(150);
    expect(H - 12 - padSize('rows', 'k').h).toBe(162);
    expect(H - 12 - padSize('4x3', 'k').h).toBe(66);
  });

  it('one step: the side panel is taller than the room in every way', () => {
    const limit = BUDGET - 2 * ROOT_PAD_Y;
    const base = {
      age: 'k' as const,
      goal: 'compute' as const,
      thenAsk: true,
      answerInWork: false,
      places: 3,
      budget: BUDGET,
    };
    // The 3 × 4 pad and Check under it: 372 + 12 + 86 = 470 px.
    expect(sideLayout({ ...base, showWork: false }).sideH).toBe(470);
    // The problem card in the side over the 4 × 3 pad, Check beside the card: 122 + 12 + 276.
    expect(sideLayout({ ...base, showWork: false, inSide: { w: 298, h: 122 } }).sideH).toBe(410);
    // The algorithm with Check beside the pad's foot: 242 + 12 + 372.
    const work = sideLayout({ ...base, showWork: true, answerInWork: true, places: 4 });
    expect(work.sideH).toBeGreaterThan(limit);
    for (const s of [470, 410, work.sideH]) expect(s).toBeGreaterThan(limit);
  });

  // Rods (MDA.03, .08, .10, .12): the mat keeps its trade strips in both steps.
  it.each([
    [
      'MDA.03: 49 + 49',
      compute(49, '+', 49),
      { row: [150, 20], rows: [17, 106], '4x3': [17, 202] },
    ],
    ['MDA.08: 59 + 17', compute(59, '+', 17), { row: [150, 20], rows: [0, 106], '4x3': [0, 202] }],
    [
      'MDA.12: 98 − 19',
      compute(98, '-', 19),
      { row: [150, 10], rows: [17, 106], '4x3': [17, 202] },
    ],
  ] as const)('%s: two steps with each pad', (_name, c, want) => {
    for (const pad of ['row', 'rows', '4x3'] as const) {
      const o = overBy(c, RODS, pad);
      expect(o.fits, pad).toBe(false);
      expect([o.w, o.h], pad).toEqual(want[pad]);
    }
  });

  // Three columns of disks (MDA.05, .17, .18.t1) and the algorithm (MDA.07, .18.t2, .21): the
  // read-only columns and the answer beside them, the pad under both.
  it.each([
    [
      'MDA.05: 717 + 55',
      compute(717, '+', 55),
      DISKS,
      { row: [150, 0], rows: [0, 72], '4x3': [0, 168] },
    ],
    [
      'MDA.07: 176 + 86 with the algorithm',
      compute(176, '+', 86, true),
      algorithm(4),
      { row: [150, 0], rows: [50, 80], '4x3': [50, 176] },
    ],
    [
      'MDA.21: 900 − 111 with the algorithm',
      compute(900, '-', 111, true),
      algorithm(3),
      { row: [150, 0], rows: [4, 80], '4x3': [4, 176] },
    ],
  ] as const)('%s: two steps with each pad', (_name, c, parts, want) => {
    for (const pad of ['row', 'rows', '4x3'] as const) {
      const o = overBy(c, parts, pad);
      expect(o.fits, pad).toBe(false);
      expect([o.w, o.h], pad).toEqual(want[pad]);
    }
  });
});

// Just past each family's edge, in the same terms: a landscape room is the viewport less 110 px
// across and 246 px down (960 × 600 gives 850 × 354), and there the one-row pad fits at 80 px, so
// kindergarten keeps its sizes; one pixel less and it does not. Disks and the algorithm need the
// row's 1000 px (1110 px wide; 600 px tall already holds them); rods need the height their mat and
// strips take over the row (MDA.03 and .08 620 px tall, MDA.12 610 px, at 1280 wide).
describe('kindergarten trading just past each edge: the one-row pad fits at 80 px', () => {
  it.each([
    ['MDA.05: 717 + 55 at 1110 × 600', compute(717, '+', 55), DISKS, [1000, 354], 'w'],
    [
      'MDA.07: 176 + 86 with the algorithm at 1110 × 600',
      compute(176, '+', 86, true),
      algorithm(4),
      [1000, 354],
      'w',
    ],
    [
      'MDA.21: 900 − 111 with the algorithm at 1110 × 600',
      compute(900, '-', 111, true),
      algorithm(3),
      [1000, 354],
      'w',
    ],
    ['MDA.03: 49 + 49 at 1280 × 620', compute(49, '+', 49), RODS, [1170, 374], 'h'],
    ['MDA.08: 59 + 17 at 1280 × 620', compute(59, '+', 17), RODS, [1170, 374], 'h'],
    ['MDA.12: 98 − 19 at 1280 × 610', compute(98, '-', 19), RODS, [1170, 364], 'h'],
  ] as const)('%s, and not one pixel less', (_name, c, parts, [w, h], edge) => {
    expect(overBy(c, parts, 'row', w, h)).toEqual({ fits: true, w: 0, h: 0 });
    const less =
      edge === 'w' ? overBy(c, parts, 'row', w - 1, h) : overBy(c, parts, 'row', w, h - 1);
    expect(less.fits).toBe(false);
    expect(edge === 'w' ? less.w : less.h).toBe(1);
  });
});

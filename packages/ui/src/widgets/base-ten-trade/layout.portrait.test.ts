// Portrait (06 §1, 800 × 1280; #263): one column, the mat on top, the answer group under it and
// "check" centred on its own row (portraitLayout); when that leaves the pieces too little room,
// the pieces then the answer in the same column (planPortraitSteps). The widget's room in the
// pier at 800 × 1280 is 698 × 1046 in kindergarten mode: content 690 px wide.
import { describe, expect, it } from 'vitest';
import {
  answerCardH,
  checkRowHeight,
  padSize,
  portraitLayout,
  ROOT_PAD_Y,
  ROW_GAP,
  SIDE_GAP,
  workCardSize,
} from './layout';

const W = 690;
const K_BUDGET = 1046;
const G1_BUDGET = 1014;

describe('the number pad in its shapes', () => {
  it('kindergarten: 80 px keys 12 px apart, each with its 4 px shadow', () => {
    expect(padSize('3x4', 'k')).toEqual({ w: 264, h: 372 });
    expect(padSize('4x3', 'k')).toEqual({ w: 356, h: 276 });
    expect(padSize('rows', 'k')).toEqual({ w: 540, h: 180 });
    // One row is wider than any landscape room below 1000 px of content.
    expect(padSize('row', 'k')).toEqual({ w: 1000, h: 84 });
  });

  it('grade 1: 64 px keys', () => {
    expect(padSize('3x4', 'g1-up')).toEqual({ w: 216, h: 308 });
    expect(padSize('rows', 'g1-up')).toEqual({ w: 444, h: 148 });
    expect(padSize('row', 'g1-up')).toEqual({ w: 824, h: 68 });
  });
});

describe('portraitLayout at 800 × 1280', () => {
  it('an expression card goes over the 6 × 2 pad: the shorter group', () => {
    const card = { w: 360, h: answerCardH('k') };
    const p = portraitLayout({ age: 'k', contentW: W, budget: K_BUDGET, card });
    // Beside the 3 × 4 pad the group is the pad's 372 px; over the 6 × 2 pad 122 + 12 + 180.
    expect(p).toMatchObject({ group: 'stacked', pad: 'rows', groupW: 540, groupH: 314 });
    expect(p.checkH).toBe(checkRowHeight('k'));
    expect(p.spaceH).toBe(K_BUDGET - 2 * ROOT_PAD_Y - (ROW_GAP + 314 + SIDE_GAP + 86));
    expect(p.fits).toBe(true);
  });

  it('a three-place algorithm stands beside the 3 × 4 pad; a four-place one is too wide for it', () => {
    const three = portraitLayout({
      age: 'k',
      contentW: W,
      budget: K_BUDGET,
      card: workCardSize(3, 'k'),
    });
    expect(workCardSize(3, 'k')).toEqual({ w: 338, h: 242 });
    expect(three).toMatchObject({ group: 'beside', pad: '3x4', groupW: 614, groupH: 372 });
    // 430 + 12 + 264 = 706 > 690: over the 6 × 2 pad instead, 242 + 12 + 180 tall.
    const four = portraitLayout({
      age: 'k',
      contentW: W,
      budget: K_BUDGET,
      card: workCardSize(4, 'k'),
    });
    expect(four).toMatchObject({ group: 'stacked', pad: 'rows', groupW: 540, groupH: 434 });
    expect(four.fits).toBe(true);
  });

  it('grade 1: the same choice at 64 px', () => {
    const p = portraitLayout({
      age: 'g1-up',
      contentW: W,
      budget: G1_BUDGET,
      card: { w: 300, h: answerCardH('g1-up') },
    });
    expect(p).toMatchObject({ group: 'stacked', pad: 'rows', groupW: 444, groupH: 262 });
    expect(p.spaceH).toBe(G1_BUDGET - 2 * ROOT_PAD_Y - (ROW_GAP + 262 + SIDE_GAP + 70));
  });

  it('a card wider than the column fits no group', () => {
    const p = portraitLayout({
      age: 'k',
      contentW: W,
      budget: K_BUDGET,
      card: { w: 700, h: 122 },
    });
    expect(p.fits).toBe(false);
    expect(p.spaceH).toBe(0);
  });
});

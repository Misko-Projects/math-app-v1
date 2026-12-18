// Portrait's trade row (#263, evidence round 1): at 800 × 1280 the sums with the most pieces drew
// their disks at the floor, the columns narrowed by the trade strips between them (five disks
// across a column are width-bound). The trade buttons stand in a row over the columns instead,
// each pair centred on the seam between the two columns it trades, and the columns take the
// mat's whole width. The widget's room at 800 × 1280: content 690 px wide, 1046 px tall in
// kindergarten, 1014 in grade 1 (layout.portrait.test.ts).
import type { WidgetConfigOf } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import {
  type AgeMode,
  ageSizes,
  answerCardH,
  chooseTradeRow,
  GAP,
  itemFit,
  itemStates,
  padFlanked,
  padSize,
  pathStates,
  planCaps,
  planPortraitSteps,
  planStepsPad,
  portraitLayout,
  rowColMinWidth,
  SEAM,
  SIDE_GAP,
  stripWidth,
  TRADE_LEDGE,
  TRADE_ROW_PAD,
  tradePairLefts,
  tradePairWidth,
  tradeRowHeight,
  workCardSize,
} from './layout';

type Config = WidgetConfigOf<'base-ten-trade'>;
const W = 690;
const BUDGET: Record<AgeMode, number> = { k: 1046, 'g1-up': 1014 };
const AGES: readonly AgeMode[] = ['k', 'g1-up'];

const hto = (v: number) => ({
  hundreds: Math.floor(v / 100),
  tens: Math.floor(v / 10) % 10,
  ones: v % 10,
});
const cfg = (a: number, b: number, alg: boolean): Config => ({
  format: 'base-ten-trade',
  start: hto(a),
  operation: { op: '+', operand: hto(b) },
  goal: 'compute',
  showAlgorithm: alg,
  thenAsk: true,
});

/** The item's disks in the one column at 800 × 1280, the trade buttons in a row or in strips. */
function oneScreen(c: Config, age: AgeMode, tradeRow: boolean) {
  const card = c.showAlgorithm ? workCardSize(3, age) : { w: 330, h: answerCardH(age) };
  const p = portraitLayout({ age, contentW: W, budget: BUDGET[age], card });
  return itemFit({
    age,
    width: W,
    height: p.spaceH,
    base: planCaps(c),
    path: itemStates(c),
    tradeRow,
  });
}

describe('the trade row’s parts', () => {
  it('a pair is two targets GAP apart; the row holds it, its ledge and GAP to the columns', () => {
    for (const age of AGES) {
      const sz = ageSizes(age);
      expect(tradePairWidth(age)).toBe(2 * sz.target + GAP);
      expect(tradeRowHeight(age)).toBe(TRADE_ROW_PAD + sz.tradeH + TRADE_LEDGE + GAP);
    }
    expect(tradePairWidth('k')).toBe(172);
    expect(tradePairWidth('g1-up')).toBe(140);
    // The seam is far narrower than the strip it replaces.
    expect(SEAM).toBeLessThan(stripWidth('g1-up'));
  });

  it('each pair is centred on the seam after its column', () => {
    for (const age of AGES) {
      const widths = [180, 230, 200];
      const lefts = tradePairLefts(widths, age);
      expect(lefts).toHaveLength(2);
      const seams = [180 + SEAM / 2, 180 + SEAM + 230 + SEAM / 2];
      lefts.forEach((left, i) => {
        expect(left + tradePairWidth(age) / 2).toBe(seams[i]);
      });
    }
    expect(tradePairLefts([300], 'k')).toEqual([]);
  });

  it('the columns are wide enough that the pairs keep GAP apart and stay over the mat', () => {
    for (const age of AGES) {
      for (const count of [2, 3]) {
        const widths = Array.from({ length: count }, (_, i) => rowColMinWidth(age, i, count));
        const lefts = tradePairLefts(widths, age);
        const pair = tradePairWidth(age);
        const matInner = widths.reduce((a, w) => a + w, 0) + (count - 1) * SEAM;
        expect(lefts[0]).toBeGreaterThanOrEqual(0);
        expect((lefts.at(-1) as number) + pair).toBeLessThanOrEqual(matInner);
        for (let i = 1; i < lefts.length; i++) {
          expect((lefts[i] as number) - ((lefts[i - 1] as number) + pair)).toBeGreaterThanOrEqual(
            GAP,
          );
        }
      }
      expect(rowColMinWidth(age, 0, 1)).toBe(0);
    }
  });

  it('the larger pieces win, a tie the row; neither fitting is null', () => {
    expect(chooseTradeRow({ unit: 33 }, { unit: 27 })).toBe(true);
    expect(chooseTradeRow({ unit: 30 }, { unit: 30 })).toBe(true);
    expect(chooseTradeRow({ unit: 28 }, { unit: 30 })).toBe(false);
    expect(chooseTradeRow(null, { unit: 26 })).toBe(false);
    expect(chooseTradeRow({ unit: 26 }, null)).toBe(true);
    expect(chooseTradeRow(null, null)).toBeNull();
  });
});

describe('the one column at 800 × 1280 with the trade row', () => {
  // The largest sums of evidence round 1, with the algorithm and with the pad: one screen at 33 px
  // with the row; with the strips they fit only at the floor's edge (G02, G09, G10).
  const LARGEST: [string, Config][] = [
    ['791 + 199, the algorithm', cfg(791, 199, true)],
    ['897 + 89, the algorithm', cfg(897, 89, true)],
    ['791 + 199, the pad', cfg(791, 199, false)],
    ['897 + 89, the pad', cfg(897, 89, false)],
  ];

  it.each(LARGEST)('%s: 33 px disks in both modes, kindergarten’s no smaller', (_, c) => {
    const units: Partial<Record<AgeMode, number>> = {};
    for (const age of AGES) {
      const row = oneScreen(c, age, true);
      const strips = oneScreen(c, age, false);
      expect(row.fits, age).toBe(true);
      expect(row.unit, age).toBeGreaterThanOrEqual(33);
      // The row wins: larger pieces than the strips leave.
      expect(row.unit, age).toBeGreaterThan(strips.fits ? strips.unit : 0);
      expect(chooseTradeRow(row, strips.fits ? strips : null)).toBe(true);
      units[age] = row.unit;
    }
    expect(units.k).toBeGreaterThanOrEqual(units['g1-up'] as number);
  });

  it('smaller sums: one screen, the row’s disks never smaller than the strips’', () => {
    for (const c of [cfg(300, 38, false), cfg(564, 40, false), cfg(308, 203, false)]) {
      for (const age of AGES) {
        const row = oneScreen(c, age, true);
        const strips = oneScreen(c, age, false);
        expect(row.fits).toBe(true);
        expect(row.unit).toBeGreaterThanOrEqual(33);
        expect(row.unit).toBeGreaterThanOrEqual(strips.fits ? strips.unit : 0);
      }
    }
  });

  it('two steps take the row by default and record it', () => {
    const c = cfg(791, 199, true);
    for (const age of AGES) {
      const parts = {
        bare: { w: 260, h: answerCardH(age) },
        card: workCardSize(3, age),
        button: age === 'k' ? 96 : 76,
      };
      const base = planCaps(c);
      const path = itemStates(c);
      const height = BUDGET[age] - 12;
      const row = planPortraitSteps({ age, width: W, height, base, path, parts });
      const strips = planPortraitSteps({
        age,
        width: W,
        height,
        base,
        path,
        parts,
        tradeRow: false,
      });
      expect(row.fits).toBe(true);
      expect(row.portrait?.tradeRow).toBe(true);
      expect(strips.portrait?.tradeRow).toBe(false);
      expect(row.unit).toBeGreaterThan(strips.unit);
    }
  });
});

describe('a short room’s answer step: a pad of two or three rows, centred, Back and check beside it', () => {
  // Evidence round 1 (S12): kindergarten at 1024 × 768 drew its two-row pad from the left, "check"
  // and Back over it. Back on the pad's left and "check" on its right, SIDE_GAP from it, when the
  // three fit the widget's width; the one-row pad keeps its place.
  it('fits when the pad and two buttons with their gaps fit the width', () => {
    const k = padSize('rows', 'k').w + 2 * (SIDE_GAP + 80);
    expect(k).toBe(724);
    expect(padFlanked('rows', 'k', k, 80)).toBe(true);
    expect(padFlanked('rows', 'k', k - 1, 80)).toBe(false);
    expect(padFlanked('4x3', 'k', padSize('4x3', 'k').w + 2 * (SIDE_GAP + 80), 80)).toBe(true);
    expect(padFlanked('row', 'k', 2000, 80)).toBe(false);
    const g1 = padSize('rows', 'g1-up').w + 2 * (SIDE_GAP + 64);
    expect(padFlanked('rows', 'g1-up', g1, 64)).toBe(true);
  });

  it('kindergarten’s plan for a room 914 px wide records it; the one-row pad does not', () => {
    const c = cfg(791, 199, true);
    const parts = { bare: { w: 176, h: 86 }, card: workCardSize(3, 'k'), button: 80 };
    const plan = (pad: 'row' | 'rows' | '4x3') =>
      planStepsPad({
        age: 'k',
        width: 914,
        height: 522,
        base: planCaps(c),
        path: pathStates(c),
        parts,
        pad,
      });
    for (const pad of ['rows', '4x3'] as const) {
      expect(plan(pad).pad).toBe(pad);
      expect(plan(pad).flank).toBe(true);
    }
    expect(plan('row').flank).toBeUndefined();
  });
});

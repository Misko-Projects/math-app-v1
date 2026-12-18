import { COIN_SLOTS_MAX, type CoinKind } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { MIN_TARGET_PX } from '../../tokens/tokens';
import { coinPx } from '../kit/CoinArt';
import {
  billHeightFor,
  nextPortraitPlan,
  PIECE_GAP,
  PORTRAIT_RESERVE_PX,
  PURSE_FRAME,
  type PursePiece,
  pieceBox,
  portraitQuarterPx,
  purseContent,
  purseFits,
  QUARTER_MAX_PX,
  wrapRows,
} from './layout';

/**
 * The purse at 800 × 1280 in the Practice Pier (measured): the room's width less the widget's
 * padding, and the height the answer row and Check leave (grade 1+ has a 64 px pad, K an 80 px one).
 */
const PORTRAIT = { 'g1-up': { w: 674, h: 592 }, k: { w: 674, h: 516 } } as const;
/** What the widget plans for: the purse less the 48 px it keeps for a longer hint bubble. */
const RESERVE = 48;
/** main's quarter for a single purse in landscape (CoinCountWidget `quarterFor`). */
const baseQuarter = (slots: number) => (slots <= 5 ? 84 : slots <= 8 ? 72 : 60);
/** main's quarter at 1280 × 800 (the roomy area): CoinCountWidget's roomy rule. */
const tabletQuarter = (slots: number) =>
  Math.round(
    slots > 8
      ? baseQuarter(slots) * 1.3
      : Math.max(baseQuarter(slots), Math.min(150, 740 / slots - 28)),
  );
const slotsOf = (pieces: readonly PursePiece[]) =>
  pieces.reduce((s, p) => s + (p === 'bill' ? 3 : 1), 0);
const many = (kind: PursePiece, n: number): PursePiece[] => Array.from({ length: n }, () => kind);
const AGES = ['g1-up', 'k'] as const;

/** Purses the format allows (02 §5: at most COIN_SLOTS_MAX slots, a bill three). */
const PURSES: Record<string, PursePiece[]> = {
  'two nickels (the smallest count)': many('nickel', 2),
  'ten mixed coins (the most a counted purse shows: COUNT_COINS_MAX)': [
    'penny',
    'nickel',
    'dime',
    'quarter',
    'nickel',
    'quarter',
    'dime',
    'penny',
    'penny',
    'quarter',
  ],
  'ten dimes': many('dime', 10),
  'a bill and six coins (MON.06.t2 seed 3)': [
    'bill',
    'quarter',
    'dime',
    'dime',
    'dime',
    'nickel',
    'nickel',
  ],
  'a bill and nine quarters (every slot, the widest coins)': ['bill', ...many('quarter', 9)],
  'twelve quarters (every slot as coins)': many('quarter', COIN_SLOTS_MAX),
};

describe('coin-count portrait layout: pieces', () => {
  it('draws every coin at one scale: each box follows its coin’s diameter, the quarter the largest', () => {
    const q = 120;
    const kinds: CoinKind[] = ['penny', 'nickel', 'dime', 'quarter'];
    for (const k of kinds) {
      // The art's box is the disc plus 2 art units each side: the same ratio for every coin.
      const box = pieceBox(k, q, 0);
      const disc = coinPx(k, q);
      expect(box.w).toBeCloseTo(disc + (4 * q) / 88, 6);
    }
    const w = (k: CoinKind) => pieceBox(k, q, 0).w;
    expect(w('dime')).toBeLessThan(w('penny'));
    expect(w('penny')).toBeLessThan(w('nickel'));
    expect(w('nickel')).toBeLessThan(w('quarter'));
  });

  it('never makes a piece smaller than the tap target', () => {
    for (const age of AGES) {
      const t = MIN_TARGET_PX[age];
      for (const k of ['penny', 'nickel', 'dime', 'quarter', 'bill'] as const) {
        const box = pieceBox(k, 40, t);
        expect(box.w).toBeGreaterThanOrEqual(t);
        expect(box.h).toBeGreaterThanOrEqual(t);
      }
    }
  });

  it('keeps main’s bill height for the quarter (74 px beside 60, 96 beside 78)', () => {
    expect(billHeightFor(60)).toBe(74);
    expect(billHeightFor(78)).toBe(96);
    const bill = pieceBox('bill', 78, 0);
    expect(bill.w / bill.h).toBeCloseTo(235 / 104, 2);
  });
});

describe('coin-count portrait layout: rows', () => {
  it('breaks rows as a wrapping flex row does: greedily, the gap between pieces only', () => {
    expect(wrapRows([100, 100, 100], 340, 20)).toEqual([[0, 1, 2]]);
    expect(wrapRows([100, 100, 100], 339, 20)).toEqual([[0, 1], [2]]);
    expect(wrapRows([400, 10, 10], 300, 20)).toEqual([[0], [1, 2]]);
    expect(wrapRows([], 300, 20)).toEqual([]);
  });

  it('measures the rows: their widest width and the rows’ heights with the gaps', () => {
    const c = purseContent(many('quarter', 3), 88, 0, 1000);
    // A quarter at 88 px: its box is 92 × 97 (2 units round it, 5 more below).
    expect(c.rows).toEqual([[0, 1, 2]]);
    expect(c.w).toBeCloseTo(3 * 92 + 2 * PIECE_GAP, 6);
    expect(c.h).toBeCloseTo(97, 6);
  });
});

describe('coin-count portrait layout: the largest quarter that fits (800 × 1280)', () => {
  for (const age of AGES) {
    const purse = PORTRAIT[age];
    const t = MIN_TARGET_PX[age];
    for (const [name, pieces] of Object.entries(PURSES)) {
      it(`${age}: ${name}`, () => {
        const minPx = baseQuarter(slotsOf(pieces));
        const q = portraitQuarterPx(pieces, {
          purseW: purse.w,
          purseH: purse.h - RESERVE,
          targetPx: t,
          minPx,
        });
        // As large as fits, never past the cap, and one px more would not fit the planned room.
        expect(q).toBeLessThanOrEqual(QUARTER_MAX_PX);
        expect(purseFits(pieces, q, t, purse.w, purse.h - RESERVE)).toBe(true);
        if (q < QUARTER_MAX_PX) {
          expect(purseFits(pieces, q + 1, t, purse.w, purse.h - RESERVE)).toBe(false);
        }
        // At least as large as the 1280 × 800 tablet draws the same purse.
        expect(q).toBeGreaterThanOrEqual(tabletQuarter(slotsOf(pieces)));
        // The dime keeps its rim detail (kit COIN_DETAIL_MIN_PX).
        expect(coinPx('dime', q)).toBeGreaterThanOrEqual(48);
        // The plan still fits after the hint's bubble takes its line (the reserve).
        expect(purseFits(pieces, q, t, purse.w, purse.h - 24)).toBe(true);
      });
    }
  }

  it('returns main’s size when nothing larger fits', () => {
    const pieces = many('quarter', 12);
    expect(portraitQuarterPx(pieces, { purseW: 300, purseH: 200, targetPx: 64, minPx: 60 })).toBe(
      60,
    );
  });

  it('caps a lone coin at the largest quarter', () => {
    expect(
      portraitQuarterPx(['penny'], { purseW: 674, purseH: 600, targetPx: 64, minPx: 84 }),
    ).toBe(QUARTER_MAX_PX);
  });

  it('counts the purse’s frame: the inner box is the purse less border and padding', () => {
    const pieces = many('quarter', 1);
    const box = pieceBox('quarter', 100, 0);
    const w = box.w + PURSE_FRAME.w + 1;
    const h = box.h + PURSE_FRAME.h;
    expect(purseFits(pieces, 100, 0, w, h)).toBe(true);
    expect(purseFits(pieces, 100, 0, w - 1, h)).toBe(false);
    expect(purseFits(pieces, 100, 0, w, h - 1)).toBe(false);
  });
});

describe('nextPortraitPlan: one quarter size for the whole item, planned afresh after a turn', () => {
  // The review's case: twelve quarters in K (80 px target) in a 674 px wide purse.
  const pieces = many('quarter', 12);
  const at = (h: number) => ({ key: 'item', pieces, w: 674, h, targetPx: 80, minPx: 60 });
  const fresh = (h: number) => nextPortraitPlan(null, at(h));
  const sized = (h: number) =>
    portraitQuarterPx(pieces, { purseW: 674, purseH: h, targetPx: 80, minPx: 60 });

  it('plans for the purse less the reserve', () => {
    expect(fresh(564)?.q).toBe(sized(564 - PORTRAIT_RESERVE_PX));
  });

  it('keeps the plan while the header grows by up to the reserve', () => {
    const plan = fresh(564);
    expect(nextPortraitPlan(plan, at(564 - 24))).toBe(plan);
    expect(nextPortraitPlan(plan, at(564 - PORTRAIT_RESERVE_PX))).toBe(plan);
  });

  it('drops the plan outside portrait, so a turn back plans for the purse it returns to', () => {
    const before = fresh(564);
    // A turn to landscape, then back to a purse 48 px shorter (the header grew meanwhile).
    const landscape = nextPortraitPlan(before, null);
    expect(landscape).toBeNull();
    const back = nextPortraitPlan(landscape, at(516));
    expect(back?.q).toBe(fresh(516)?.q);
    expect(back?.q).toBeLessThan(before?.q ?? 0);
    // Its reserve is intact: the next hint's line does not resize the coins.
    expect(nextPortraitPlan(back, at(516 - 24))).toBe(back);
  });

  it('plans again for another item or another width', () => {
    const plan = fresh(564);
    expect(nextPortraitPlan(plan, { ...at(564), key: 'next' })).not.toBe(plan);
    expect(nextPortraitPlan(plan, { ...at(564), w: 600 })?.w).toBe(600);
  });
});

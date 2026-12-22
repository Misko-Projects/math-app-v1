import { COIN_SLOTS_MAX, type CoinKind } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { MIN_TARGET_PX } from '../../tokens/tokens';
import { coinPx } from '../kit/CoinArt';
import {
  balancedRows,
  billHeightFor,
  FEWER_ROWS_SHARE,
  nextPursePlan,
  PIECE_GAP,
  PLAN_RESERVE_PX,
  PLAN_RESERVE_STEADY_PX,
  PORTRAIT_GIVE_PX,
  PURSE_FRAME,
  type PursePiece,
  pieceBox,
  portraitQuarterPx,
  purseContent,
  purseFits,
  purseRows,
  QUARTER_LEAST_PX,
  QUARTER_MAX_PX,
  RUNNING_BAND_PX,
  RUNNING_GIVE_PX,
  rowedQuarterPx,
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

describe('nextPursePlan: one quarter size for the whole item, planned afresh after a turn', () => {
  // The review's case: twelve quarters in K (80 px target) in a 674 px wide purse.
  const pieces = many('quarter', 12);
  const at = (h: number) => ({ key: 'item', pieces, w: 674, h, targetPx: 80, minPx: 60 });
  const fresh = (h: number) => nextPursePlan(null, at(h));
  const sized = (h: number) =>
    portraitQuarterPx(pieces, { purseW: 674, purseH: h, targetPx: 80, minPx: 60 });

  it('plans for the purse less the reserve', () => {
    expect(fresh(564)?.q).toBe(sized(564 - PLAN_RESERVE_PX));
  });

  it('keeps the plan while the header grows by up to the reserve', () => {
    const plan = fresh(564);
    expect(nextPursePlan(plan, at(564 - 24))).toBe(plan);
    expect(nextPursePlan(plan, at(564 - PLAN_RESERVE_PX))).toBe(plan);
  });

  it('drops the plan outside portrait, so a turn back plans for the purse it returns to', () => {
    const before = fresh(564);
    // A turn to landscape, then back to a purse 48 px shorter (the header grew meanwhile).
    const landscape = nextPursePlan(before, null);
    expect(landscape).toBeNull();
    const back = nextPursePlan(landscape, at(516));
    expect(back?.q).toBe(fresh(516)?.q);
    expect(back?.q).toBeLessThan(before?.q ?? 0);
    // Its reserve is intact: the next hint's line does not resize the coins.
    expect(nextPursePlan(back, at(516 - 24))).toBe(back);
  });

  it('plans again for another item or another width', () => {
    const plan = fresh(564);
    expect(nextPursePlan(plan, { ...at(564), key: 'next' })).not.toBe(plan);
    expect(nextPursePlan(plan, { ...at(564), w: 600 })?.w).toBe(600);
  });
});

/**
 * The purse's room in landscape in the Practice Pier (measured by the widget: the area beside the
 * pad and over the answer row), and main's quarter there for a purse of so many slots.
 */
const LANDSCAPE = {
  '960x600 g1-up': { w: 586, h: 244, mode: 'g1-up', quarter: baseQuarter },
  '960x600 k': { w: 538, h: 232, mode: 'k', quarter: baseQuarter },
  '1280x800 g1-up': { w: 906, h: 444, mode: 'g1-up', quarter: tabletQuarter },
  '1280x800 k': { w: 858, h: 432, mode: 'k', quarter: tabletQuarter },
  '1440x900 g1-up': { w: 908, h: 544, mode: 'g1-up', quarter: tabletQuarter },
  '1440x900 k': { w: 860, h: 532, mode: 'k', quarter: tabletQuarter },
} as const;
const COINS: CoinKind[] = ['quarter', 'nickel', 'penny', 'dime'];
/** Every purse the format allows of 2 pieces or more, bills first, biggest coins first. */
function everyPurse(): PursePiece[][] {
  const out: PursePiece[][] = [];
  for (let bills = 0; 3 * bills <= COIN_SLOTS_MAX; bills += 1) {
    const grow = (kind: number, coins: PursePiece[]) => {
      const piece = COINS[kind];
      if (piece === undefined) {
        if (bills + coins.length >= 2) out.push([...many('bill', bills), ...coins]);
        return;
      }
      for (let n = 0; 3 * bills + coins.length + n <= COIN_SLOTS_MAX; n += 1) {
        grow(kind + 1, [...coins, ...many(piece, n)]);
      }
    };
    grow(0, []);
  }
  return out;
}
/** A purse with its coins mixed up (every third piece from the front), bills still first. */
const mixed = (pieces: readonly PursePiece[]): PursePiece[] => {
  const coins = pieces.filter((p) => p !== 'bill');
  const order = [0, 1, 2].flatMap((k) => coins.filter((_, i) => i % 3 === k));
  return [...pieces.filter((p) => p === 'bill'), ...order];
};
const lengths = (rows: readonly number[][]) => rows.map((r) => r.length);

describe('coin-count rows as even as they can be (#342)', () => {
  it('never leaves over what a wrap leaves over: ten coins stand five and five, not nine and one', () => {
    const ten = Array.from({ length: 10 }, () => 70);
    expect(lengths(wrapRows(ten, 800, 20))).toEqual([9, 1]);
    expect(lengths(balancedRows(ten, 800, 20))).toEqual([5, 5]);
    // Seven where three fit a row: three, two and two, not three, three and one.
    expect(
      lengths(
        balancedRows(
          Array.from({ length: 7 }, () => 100),
          340,
          20,
        ),
      ),
    ).toEqual([3, 2, 2]);
    // Of equally even rows the longer comes first.
    expect(
      lengths(
        balancedRows(
          Array.from({ length: 5 }, () => 100),
          340,
          20,
        ),
      ),
    ).toEqual([3, 2]);
  });

  it('goes by the pieces’ widths: a bill is as wide as three coins', () => {
    expect(balancedRows([300, 100, 100, 100], 500, 20)).toEqual([[0], [1, 2, 3]]);
  });

  it('keeps one row, an empty purse and a piece wider than the purse as a wrap does', () => {
    expect(balancedRows([100, 100, 100], 340, 20)).toEqual([[0, 1, 2]]);
    expect(balancedRows([], 300, 20)).toEqual([]);
    expect(balancedRows([400, 10, 10], 300, 20)).toEqual([[0], [1, 2]]);
  });

  it('for every purse the format allows: as many rows as a wrap, every piece once and in order, none too wide, none less even', () => {
    const wrong: string[] = [];
    for (const pieces of everyPurse()) {
      for (const order of [pieces, mixed(pieces)]) {
        for (const [q, inner] of [
          [60, 495],
          [78, 543],
          [150, 815],
        ] as const) {
          const widths = order.map((p) => pieceBox(p, q, 80).w);
          const wide = (row: readonly number[]) =>
            row.reduce((sum, i) => sum + (widths[i] ?? 0), PIECE_GAP * (row.length - 1));
          const unevenness = (rows: readonly number[][]) =>
            rows.reduce((sum, r) => sum + wide(r) ** 2, 0);
          const wrapped = wrapRows(widths, inner);
          const rows = balancedRows(widths, inner);
          const ok =
            rows.length === wrapped.length &&
            rows.flat().join() === order.map((_, i) => i).join() &&
            rows.every((row) => row.length === 1 || wide(row) <= inner) &&
            unevenness(rows) <= unevenness(wrapped) + 1;
          if (!ok) wrong.push(`${order.join(' ')} at ${q} in ${inner}: ${lengths(rows).join('+')}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('coin-count landscape layout: the coins fill the room beside the pad (#342)', () => {
  /** MON.02.t3 seed 1: ten mixed coins, 108 cents. */
  const TEN: PursePiece[] = [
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
  ];
  /** The fullest dollars purse (MON.06.t2): a bill and eight coins, $2.00. */
  const DOLLARS: PursePiece[] = [
    'bill',
    'quarter',
    'quarter',
    'dime',
    'dime',
    'dime',
    'dime',
    'nickel',
    'nickel',
  ];

  for (const [name, room] of Object.entries(LANDSCAPE)) {
    const t = MIN_TARGET_PX[room.mode];
    const plan = (pieces: readonly PursePiece[]) => {
      const minPx = room.quarter(slotsOf(pieces));
      const box = {
        purseW: room.w,
        purseH: room.h - PLAN_RESERVE_STEADY_PX,
        targetPx: t,
        minPx,
      };
      const rowsH = room.h - RUNNING_BAND_PX;
      const q = rowedQuarterPx(pieces, { ...box, rowsH });
      const counting = rowedQuarterPx(pieces, { ...box, purseH: rowsH, rowsH });
      return { q, minPx, counting, box: { ...box, purseH: rowsH } };
    };

    it(`${name}: the fullest purses stand in two even rows, larger than main draws them`, () => {
      for (const pieces of [TEN, DOLLARS]) {
        const { q, minPx } = plan(pieces);
        const rows = purseRows(pieces, q, t, room.w);
        expect(rows).toHaveLength(2);
        expect(rows.at(-1)?.length).toBeGreaterThan(1);
        expect(q).toBeGreaterThan(minPx);
        expect(purseFits(pieces, q, t, room.w, room.h)).toBe(true);
      }
      expect(lengths(purseRows(TEN, plan(TEN).q, t, room.w))).toEqual([5, 5]);
    });

    it(`${name}: a few coins stand in one row, as large as it takes them`, () => {
      for (const n of [2, 3, 4]) {
        const pieces = many('quarter', n);
        const { q, minPx, box } = plan(pieces);
        expect(purseRows(pieces, q, t, room.w)).toHaveLength(1);
        expect(q).toBeGreaterThanOrEqual(minPx);
        expect(q).toBeGreaterThanOrEqual(portraitQuarterPx(pieces, box) * FEWER_ROWS_SHARE);
      }
    });

    it.each([
      ['biggest first', (p: PursePiece[]) => p],
      ['mixed', mixed],
    ] as const)(
      `${name}, %s: every purse the format allows is at least main’s size, within its room where main’s size is, leaves no lone last coin, and keeps its rows while a demo counts it`,
      (_order, arrange) => {
        const wrong: string[] = [];
        for (const purse of everyPurse()) {
          const pieces = arrange(purse);
          const { q, minPx, counting } = plan(pieces);
          const rows = purseRows(pieces, q, t, room.w);
          const last = rows.at(-1) ?? [];
          const counted = purseRows(pieces, counting, t, room.w);
          const lone = rows.length > 1 && last.length === 1 && pieces[last[0] ?? 0] !== 'bill';
          const ok =
            q >= minPx &&
            q <= QUARTER_MAX_PX &&
            (q === minPx || purseFits(pieces, q, t, room.w, room.h)) &&
            counting >= minPx &&
            counted.length === rows.length &&
            !lone;
          if (!ok) wrong.push(`${pieces.join(' ')} at ${q}: ${lengths(rows).join('+')}`);
        }
        expect(wrong).toEqual([]);
      },
    );
  }
});

describe('coin-count landscape layout: a few big coins in a lower room (the tablet stories)', () => {
  // The 1280 × 800 story area leaves the purse about 900 × 325 px, and 852 × 305 in kindergarten.
  it.each([
    ['g1-up', 900, 325],
    ['k', 852, 305],
  ] as const)('%s: one to eight quarters stand in one row, nine in two', (mode, w, h) => {
    const targetPx = MIN_TARGET_PX[mode];
    const rowsOf = (n: number) => {
      const pieces = many('quarter', n);
      const minPx = tabletQuarter(n);
      const purseH = h - PLAN_RESERVE_STEADY_PX;
      const rowsH = h - RUNNING_BAND_PX;
      const q = rowedQuarterPx(pieces, { purseW: w, purseH, targetPx, minPx, rowsH });
      return lengths(purseRows(pieces, q, targetPx, w));
    };
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(rowsOf)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n]));
    expect(rowsOf(9)).toEqual([5, 4]);
  });
});

describe('nextPursePlan in landscape and in a demo (#342)', () => {
  const pieces = many('quarter', 10);
  const at = (h: number, more = {}) => ({
    key: 'item',
    pieces,
    w: 858,
    h,
    targetPx: 80,
    minPx: 78,
    landscape: true,
    ...more,
  });

  it('plans a landscape purse by the landscape rule, a turn plans afresh', () => {
    const box = { purseW: 858, purseH: 330 - PLAN_RESERVE_PX, targetPx: 80, minPx: 78 };
    const wide = nextPursePlan(null, at(330));
    expect(wide?.q).toBe(rowedQuarterPx(pieces, { ...box, rowsH: 330 - RUNNING_BAND_PX }));
    const turned = nextPursePlan(wide, at(330, { landscape: false }));
    expect(turned).not.toBe(wide);
    expect(turned?.q).toBe(portraitQuarterPx(pieces, box));
  });

  it('keeps less in hand where the bubble never grows a line, and still keeps the coins through the header’s 6 px', () => {
    const steady = nextPursePlan(null, at(330, { reservePx: PLAN_RESERVE_STEADY_PX }));
    expect(steady?.q).toBeGreaterThan(nextPursePlan(null, at(330))?.q ?? 0);
    expect(nextPursePlan(steady, at(324, { reservePx: PLAN_RESERVE_STEADY_PX }))).toBe(steady);
  });

  it('draws the coins smaller rather than under the running total when the reserve is less than its band', () => {
    const reservePx = PLAN_RESERVE_STEADY_PX;
    const plan = nextPursePlan(null, at(330, { reservePx }));
    const running = nextPursePlan(plan, at(330, { reservePx, counting: true }));
    expect(running?.q).toBeLessThan(plan?.q ?? 0);
    const under = 330 - RUNNING_BAND_PX + RUNNING_GIVE_PX;
    expect(purseFits(pieces, running?.q ?? 0, 80, 858, under)).toBe(true);
    expect(nextPursePlan(running, at(330, { reservePx })), 'the count over').toEqual(plan);
    // With words the reserve covers the band: the count starts without a jump.
    const worded = nextPursePlan(null, at(330));
    expect(nextPursePlan(worded, at(330, { counting: true }))).toBe(worded);
  });

  it('counts a kindergarten tray at 768 × 1024 no smaller than main counted it', () => {
    // main planned every purse 48 px short, so the band never resized one: ten coins stood at 73 px.
    const ten: PursePiece[] = [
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
    ];
    const room = (counting: boolean) => ({
      key: 'item',
      pieces: ten,
      w: 642,
      h: 260,
      targetPx: 80,
      minPx: 60,
      reservePx: PLAN_RESERVE_STEADY_PX,
      counting,
    });
    const plan = nextPursePlan(null, room(false));
    expect(plan?.q).toBeGreaterThanOrEqual(78);
    const running = nextPursePlan(plan, room(true));
    expect(running?.q).toBeGreaterThanOrEqual(73);
    expect(purseFits(ten, running?.q ?? 0, 80, 642, 260 - RUNNING_BAND_PX)).toBe(true);
  });

  /** The rooms whose coins a count draws smaller: less is kept in hand there than its band takes. */
  const COUNTING = [
    ['960x600 g1-up', { ...LANDSCAPE['960x600 g1-up'], landscape: true }],
    ['960x600 k', { ...LANDSCAPE['960x600 k'], landscape: true }],
    ['768x1024 k', { w: 642, h: 260, mode: 'k', quarter: baseQuarter, landscape: false }],
    ['800x1280 k', { w: 674, h: 516, mode: 'k', quarter: baseQuarter, landscape: false }],
  ] as const;

  it.each(COUNTING)(
    '%s: a count leaves every piece in the row it stands in, and draws it no larger',
    (_, { w, h, mode, quarter, landscape }) => {
      const moved: string[] = [];
      let smaller = 0;
      for (const purse of everyPurse()) {
        const now = {
          key: 'item',
          pieces: purse,
          w,
          h,
          targetPx: MIN_TARGET_PX[mode],
          minPx: quarter(slotsOf(purse)),
          landscape,
          reservePx: PLAN_RESERVE_STEADY_PX,
        };
        const rest = nextPursePlan(null, now);
        const count = nextPursePlan(rest, { ...now, counting: true });
        if (!rest || !count) throw new Error('no plan');
        const name = purse.join(' ');
        if (count.rows.join('/') !== rest.rows.join('/')) moved.push(name);
        if (count.q > rest.q) moved.push(`${name}: larger`);
        if (count.q < rest.q) smaller += 1;
        // Counted on, it is the same plan.
        if (nextPursePlan(count, { ...now, counting: true })?.q !== count.q) {
          moved.push(`${name}: again`);
        }
      }
      expect(moved).toEqual([]);
      expect(smaller, 'the case is real: some coins are drawn smaller').toBeGreaterThan(0);
    },
    // Every purse the format allows, twice: 2 s here, more on a busy machine.
    20_000,
  );

  it('chooses portrait rows a count can keep: six coins in one row, not in two it would shrink', () => {
    // At 768 × 1024 in K two rows draw these at 94 px, but a count would leave them 74 px there.
    const six: PursePiece[] = ['quarter', 'dime', 'dime', 'dime', 'dime', 'nickel'];
    const now = {
      key: 'item',
      pieces: six,
      w: 642,
      h: 260,
      targetPx: 80,
      minPx: baseQuarter(6),
      reservePx: PLAN_RESERVE_STEADY_PX,
    };
    const rest = nextPursePlan(null, now);
    expect(rest?.rows).toEqual([[0, 1, 2, 3, 4, 5]]);
    expect(nextPursePlan(rest, { ...now, counting: true })?.q).toBeGreaterThanOrEqual(85);
  });

  it('breaks the rows again when the demo sorts the coins, at the size they have', () => {
    const now = {
      key: 'item',
      pieces: PURSES[
        'ten mixed coins (the most a counted purse shows: COUNT_COINS_MAX)'
      ] as PursePiece[],
      w: 674,
      h: 516,
      targetPx: 80,
      minPx: 60,
      reservePx: PLAN_RESERVE_STEADY_PX,
    };
    const order: PursePiece[] = ['quarter', 'dime', 'nickel', 'penny'];
    const sorted = [...now.pieces].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const before = nextPursePlan(null, now);
    // The tall portrait purse keeps its three rows of larger coins; two rows would be landscape's rule.
    expect(before?.rows.length).toBe(3);
    const after = nextPursePlan(before, { ...now, pieces: sorted });
    expect(after?.q).toBe(before?.q);
    expect(after?.rows).toEqual(purseRows(sorted, after?.q ?? 0, 80, 674));
  });
});

describe('nextPursePlan: every purse inside its room, also where main’s size is not (PR #379 review)', () => {
  /** The pier's rooms, and the least a workshop gives a widget at 960 × 600 (06 §2), lower still. */
  const ROOMS = [
    ...Object.entries(LANDSCAPE).map(
      ([name, room]) => [name, { ...room, landscape: true }] as const,
    ),
    [
      '960x600 least area g1-up',
      { w: 580, h: 205, mode: 'g1-up', quarter: baseQuarter, landscape: true },
    ],
    ['768x1024 k', { w: 642, h: 260, mode: 'k', quarter: baseQuarter, landscape: false }],
    ['800x1280 k', { ...PORTRAIT.k, mode: 'k', quarter: baseQuarter, landscape: false }],
  ] as const;
  interface Room {
    w: number;
    h: number;
    mode: (typeof AGES)[number];
    quarter: (slots: number) => number;
    landscape: boolean;
  }
  const inRoom = (room: Room, pieces: readonly PursePiece[]) => ({
    key: 'item',
    pieces,
    w: room.w,
    h: room.h,
    targetPx: MIN_TARGET_PX[room.mode],
    minPx: room.quarter(slotsOf(pieces)),
    landscape: room.landscape,
    reservePx: PLAN_RESERVE_STEADY_PX,
  });
  const room = (name: string) => {
    const found = ROOMS.find(([n]) => n === name);
    if (!found) throw new Error(`no room ${name}`);
    return found[1];
  };
  /** How tall these rows stand, px, the purse's frame included. */
  const heightOf = (
    pieces: readonly PursePiece[],
    rows: readonly number[][],
    q: number,
    targetPx: number,
  ) => {
    const boxes = pieces.map((p) => pieceBox(p, q, targetPx));
    const tallest = rows.map((row) => Math.max(...row.map((i) => boxes[i]?.h ?? 0)));
    return tallest.reduce((a, b) => a + b, PIECE_GAP * (rows.length - 1)) + PURSE_FRAME.h;
  };

  it.each(ROOMS)(
    '%s: it fits at rest and while a demo counts it wherever any size from 60 px up does both, and is under main’s size only for that',
    (_, at) => {
      const wrong: string[] = [];
      for (const purse of everyPurse()) {
        for (const pieces of [purse, mixed(purse)]) {
          const now = inRoom(at, pieces);
          const { targetPx, minPx } = now;
          const fits = (q: number) => purseFits(pieces, q, targetPx, at.w, at.h);
          const rest = nextPursePlan(null, now);
          const count = nextPursePlan(rest, { ...now, counting: true });
          if (!rest || !count) throw new Error('no plan');
          const name = `${pieces.join(' ')} at ${rest.q}, counted at ${count.q}`;
          if (!fits(rest.q)) {
            // Only where the targets themselves are too many for the room, as they were on main.
            for (let q = QUARTER_LEAST_PX; q <= minPx; q += 1) {
              if (fits(q)) wrong.push(`${name}: outside its room, ${q} fits`);
            }
          }
          const under = at.h - RUNNING_BAND_PX + (at.landscape ? RUNNING_GIVE_PX : 0);
          /** Whether the rows these pieces stand in at `q` fit under the total, at the least size. */
          const counts = (q: number) => {
            const rows = purseRows(pieces, q, targetPx, at.w);
            return heightOf(pieces, rows, QUARTER_LEAST_PX, targetPx) <= under;
          };
          if (rest.q < minPx && fits(minPx) && (counts(minPx) || !counts(rest.q))) {
            wrong.push(`${name}: under main’s ${minPx}`);
          }
          const counted = heightOf(pieces, count.rows, count.q, targetPx);
          if (counted > under + 1e-6) {
            // Only where no rows fit both at rest and under the total; then no taller than targets.
            for (let q = QUARTER_LEAST_PX; q <= QUARTER_MAX_PX; q += 1) {
              if (fits(q) && counts(q))
                wrong.push(`${name}: its count outside its room, ${q} fits`);
            }
            if (counted > heightOf(pieces, count.rows, QUARTER_LEAST_PX, targetPx) + 1e-6) {
              wrong.push(`${name}: a count taller than its targets need`);
            }
          }
        }
      }
      expect(wrong).toEqual([]);
    },
    20_000,
  );

  it('draws two bills and two pennies smaller in the least area, in one row, not off its edge', () => {
    // main's 72 px quarter makes the bills 89 px tall: two rows of them need 228 px of the 205.
    const pieces: PursePiece[] = ['bill', 'bill', 'penny', 'penny'];
    const at = room('960x600 least area g1-up');
    expect(purseFits(pieces, baseQuarter(8), 64, at.w, at.h)).toBe(false);
    const plan = nextPursePlan(null, inRoom(at, pieces));
    expect(plan?.rows).toEqual([[0, 1, 2, 3]]);
    expect(purseFits(pieces, plan?.q ?? 0, 64, at.w, at.h)).toBe(true);
  });

  it('stands a bill and four quarters in one row in the least area, where a count could not keep two', () => {
    // Two rows would take a 66 px quarter, but even at 60 they need 190 px and a count leaves 169.
    const pieces: PursePiece[] = ['bill', ...many('quarter', 4)];
    const at = room('960x600 least area g1-up');
    const under = at.h - RUNNING_BAND_PX + RUNNING_GIVE_PX;
    const two = [
      [0, 1],
      [2, 3, 4],
    ];
    expect(purseRows(pieces, 66, 64, at.w)).toEqual(two);
    expect(purseFits(pieces, 66, 64, at.w, at.h)).toBe(true);
    expect(heightOf(pieces, two, QUARTER_LEAST_PX, 64)).toBeGreaterThan(under + 20);
    const now = inRoom(at, pieces);
    const plan = nextPursePlan(null, now);
    expect(plan?.q).toBe(65);
    expect(plan?.rows).toEqual([[0, 1, 2, 3, 4]]);
    // The count starts and no coin changes size.
    expect(nextPursePlan(plan, { ...now, counting: true })).toBe(plan);
    expect(purseFits(pieces, 65, 64, at.w, under)).toBe(true);
  });

  it('draws three quarters and two dimes just under main’s size in the smallest kindergarten room, in one row', () => {
    // main's 84 px does not fit, and two rows of 80 px targets would not fit under the total.
    const pieces: PursePiece[] = ['quarter', 'quarter', 'quarter', 'dime', 'dime'];
    const at = room('960x600 k');
    expect(purseFits(pieces, baseQuarter(5), 80, at.w, at.h)).toBe(false);
    const now = inRoom(at, pieces);
    const plan = nextPursePlan(null, now);
    expect(plan?.q).toBeGreaterThanOrEqual(81);
    expect(plan?.rows).toEqual([[0, 1, 2, 3, 4]]);
    expect(purseFits(pieces, plan?.q ?? 0, 80, at.w, at.h)).toBe(true);
    expect(nextPursePlan(plan, { ...now, counting: true })).toBe(plan);
  });

  it('keeps the coins’ rims while a grade 1+ tray at 960 × 600 is counted', () => {
    // Under a 66 px quarter the dime is under 48 px and the kit draws every coin without its rim.
    const at = room('960x600 g1-up');
    for (const coins of [
      ['quarter', 'quarter', 'dime', 'nickel'],
      ['quarter', 'quarter', 'quarter', 'dime', 'dime', 'nickel'],
      ['quarter', 'quarter', 'dime', 'dime', 'dime', 'dime', 'nickel', 'nickel'],
    ] as const) {
      const now = inRoom(at, ['bill', ...coins]);
      const count = nextPursePlan(nextPursePlan(null, now), { ...now, counting: true });
      expect(coinPx('dime', count?.q ?? 0), coins.join(' ')).toBeGreaterThanOrEqual(48);
    }
  });

  it('counts a kindergarten bill and three coins there in the one row they open in', () => {
    const now = inRoom(room('960x600 k'), ['bill', 'quarter', 'dime', 'penny']);
    const rest = nextPursePlan(null, now);
    expect(rest?.rows).toEqual([[0, 1, 2, 3]]);
    expect(nextPursePlan(rest, { ...now, counting: true })).toBe(rest);
  });

  it('counts a kindergarten bill and four coins there no taller than two rows of targets', () => {
    // At main's 72 px the bill stands 89 px tall: the purse would grow past the pad beside it.
    const now = inRoom(room('960x600 k'), ['bill', 'quarter', 'quarter', 'dime', 'nickel']);
    const count = nextPursePlan(nextPursePlan(null, now), { ...now, counting: true });
    expect(count?.rows).toHaveLength(2);
    expect(heightOf(now.pieces, count?.rows ?? [], count?.q ?? 0, 80)).toBeCloseTo(
      2 * 80 + PIECE_GAP + PURSE_FRAME.h,
      6,
    );
  });

  /** The coins as a worked solution sorts them. */
  const sortedOf = (pieces: readonly PursePiece[]) => {
    const order: PursePiece[] = ['bill', 'quarter', 'dime', 'nickel', 'penny'];
    return [...pieces].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  };
  /** How much taller than the room under the total this count stands, px. */
  const overCount = (
    now: { pieces: readonly PursePiece[]; targetPx: number; h: number; landscape: boolean },
    count: { rows: readonly number[][]; q: number } | null,
  ) =>
    heightOf(now.pieces, count?.rows ?? [], count?.q ?? 0, now.targetPx) -
    (now.h - RUNNING_BAND_PX + (now.landscape ? RUNNING_GIVE_PX : 0));

  it('chooses the rows again when the room shrinks under what a count needs of them', () => {
    // Two rows count at 227 px, not at 219, though the coins at rest still fit there.
    const pieces: PursePiece[] = ['bill', ...many('quarter', 4)];
    const wide = { ...inRoom(room('960x600 least area g1-up'), pieces), h: 227 };
    const open = nextPursePlan(null, wide);
    expect(open?.rows).toHaveLength(2);
    expect(overCount(wide, nextPursePlan(open, { ...wide, counting: true }))).toBeLessThanOrEqual(
      0,
    );

    const low = { ...wide, h: 219 };
    expect(purseFits(pieces, open?.q ?? 0, 64, low.w, low.h)).toBe(true);
    const rest = nextPursePlan(open, low);
    expect(rest?.rows).toEqual([[0, 1, 2, 3, 4]]);
    expect(nextPursePlan(rest, low), 'and once only').toBe(rest);
    const count = nextPursePlan(rest, { ...low, counting: true });
    expect(count, 'the count changes nothing').toBe(rest);
    expect(overCount(low, count)).toBeLessThanOrEqual(0);
  });

  it('chooses the size again when the sort breaks the coins into more rows than a count can hold', () => {
    // Eleven coins open six over five; sorted, the wide ones stand together and need a third row.
    const dealt: PursePiece[] = [
      ...many('nickel', 2),
      'penny',
      'nickel',
      'quarter',
      'dime',
      ...many('penny', 2),
      'dime',
      'penny',
      'nickel',
    ];
    const at = { w: 530, h: 287, mode: 'g1-up', quarter: baseQuarter, landscape: true } as const;
    const now = inRoom(at, dealt);
    const open = nextPursePlan(null, now);
    expect(open?.rows).toHaveLength(2);
    const pieces = sortedOf(dealt);
    expect(purseRows(pieces, open?.q ?? 0, 64, at.w), 'at the size they have').toHaveLength(3);
    const sorted = nextPursePlan(open, { ...now, pieces });
    expect(sorted?.rows).toHaveLength(2);
    const count = nextPursePlan(sorted, { ...now, pieces, counting: true });
    expect(count?.rows).toEqual(sorted?.rows);
    expect(overCount({ ...now, pieces }, count)).toBeLessThanOrEqual(0);
  });

  it('keeps the coins through the taller kindergarten header at 768 × 1024, where a count has the padding', () => {
    const now = inRoom(room('768x1024 k'), ['bill', ...many('dime', 4)]);
    const open = nextPursePlan(null, now);
    const low = { ...now, h: now.h - 6 };
    expect(nextPursePlan(open, low)).toBe(open);
    const over = overCount(low, nextPursePlan(open, { ...low, counting: true }));
    expect(over, 'the case is real').toBeGreaterThan(0);
    expect(over).toBeLessThanOrEqual(PORTRAIT_GIVE_PX);
  });

  it('leaves the coins alone in a lower room where no size would let a count hold them', () => {
    // Two rows of 80 px targets are taller than any count leaves there: a new size would gain nothing.
    const now = inRoom(room('960x600 k'), ['penny', ...many('quarter', 5)]);
    const open = nextPursePlan(null, now);
    const low = { ...now, h: now.h - 6 };
    expect(nextPursePlan(null, low)?.q).toBeLessThan(open?.q ?? 0);
    expect(nextPursePlan(open, low)).toBe(open);
  });

  /** The low rooms, and rooms as wide as the least area up to what two rows and a count take. */
  const SHRINKING: (readonly [string, Room])[] = [
    ...ROOMS.filter(([, at]) => at.h <= 260),
    ...[221, 229, 237].map(
      (h) => [`580x${h} g1-up`, { ...room('960x600 least area g1-up'), h }] as const,
    ),
  ];
  it.each(SHRINKING)(
    '%s: opened, then lower by all a kept plan allows, then sorted, its count fits wherever any size does',
    (_, at) => {
      const wrong: string[] = [];
      for (const purse of everyPurse()) {
        const dealt = mixed(purse);
        const pieces = sortedOf(dealt);
        const now = inRoom(at, dealt);
        const { targetPx } = now;
        const low = { ...now, h: now.h - PLAN_RESERVE_STEADY_PX };
        const rest = nextPursePlan(nextPursePlan(null, now), low);
        const sorted = nextPursePlan(rest, { ...low, pieces });
        const count = nextPursePlan(sorted, { ...low, pieces, counting: true });
        const over = overCount({ ...low, pieces }, count);
        if (over <= (at.landscape ? 0 : PORTRAIT_GIVE_PX) + 1e-6) continue;
        const under = low.h - RUNNING_BAND_PX + (at.landscape ? RUNNING_GIVE_PX : 0);
        for (let q = QUARTER_LEAST_PX; q <= QUARTER_MAX_PX; q += 1) {
          if (!purseFits(pieces, q, targetPx, at.w, low.h)) continue;
          const rows = purseRows(pieces, q, targetPx, at.w);
          if (heightOf(pieces, rows, QUARTER_LEAST_PX, targetPx) > under) continue;
          wrong.push(`${pieces.join(' ')}: ${over.toFixed(1)} px over, ${q} fits`);
          break;
        }
      }
      expect(wrong).toEqual([]);
    },
    20_000,
  );
});

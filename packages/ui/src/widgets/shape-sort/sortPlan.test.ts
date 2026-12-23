// The sort layout's plan (#332): in every room the pier gives a sort, for every way a child can
// pile the cards, each card is a full touch target 12 px from the next and nothing leaves the
// room. The sizes here are the pier's rooms as measured; the browser tests hold the drawn screen
// to the same rules (pierShapeSortFit.browser.test.tsx).
import { describe, expect, it } from 'vitest';
import { MIN_TARGET_PX } from '../../tokens/tokens';
import {
  checkTall,
  SORT_MAX_WIDTH,
  sortLayout,
  sortPlan,
  splits,
  WORD_SIZES,
  wordSize,
} from './sortPlan';

const GAP = 12;

/**
 * The pier's rooms: the widget's area at each supported screen, by age mode; and the smallest area
 * a workshop may give (06 §2, 60 % of 960 × 600), as the stories draw it.
 */
const ROOMS = {
  k: {
    'the least area at 960x600': { width: 852, height: 319 },
    '960x600': { width: 858, height: 366 },
    '1280x800': { width: 1178, height: 566 },
    '1440x900': { width: 1338, height: 666 },
    '800x1280': { width: 698, height: 1046 },
  },
  'g1-up': {
    'the least area at 960x600': { width: 852, height: 319 },
    '960x600': { width: 858, height: 334 },
    '1280x800': { width: 1178, height: 534 },
    '1440x900': { width: 1338, height: 634 },
    '800x1280': { width: 698, height: 1014 },
  },
} as const;

/** What the content makes: two bins of up to six cards, and three of up to nine in kindergarten. */
const SORTS = {
  k: [
    ...[2, 3, 4, 5, 6].map((cards) => ({ cards, bins: 2, min: 148 })),
    ...[3, 4, 5, 6, 7, 8, 9].map((cards) => ({ cards, bins: 3, min: 96 })),
  ],
  // Grade 1+ writes the bins' names: "more than a liter" is the longest.
  'g1-up': [3, 4, 5, 6].map((cards) => ({ cards, bins: 2, min: 322 })),
} as const;

const area = (
  mode: 'k' | 'g1-up',
  room: { width: number; height: number },
  state: readonly number[],
  min: number,
) => {
  const [tray = 0, ...bins] = state;
  return {
    ...room,
    compact: room.height < 400,
    kMode: mode === 'k',
    minT: MIN_TARGET_PX[mode],
    tray,
    bins,
    binMins: bins.map(() => min),
  };
};

/** Cards of `c` px a box `w` px wide holds in a row, inside its 16 px sides. */
const perRow = (w: number, c: number) => Math.floor((w - 32 + GAP) / (c + GAP));
const tall = (rows: number, c: number) => rows * c + (rows - 1) * GAP;

describe('sortPlan', () => {
  for (const mode of ['k', 'g1-up'] as const) {
    for (const [screen, room] of Object.entries(ROOMS[mode])) {
      it(`${mode} at ${screen}: every pile of every sort keeps full-size cards inside the room`, () => {
        for (const { cards, bins, min } of SORTS[mode]) {
          for (const state of splits(cards, bins + 1)) {
            const at = `${cards} cards, tray and bins ${state.join('/')}`;
            const a = area(mode, room, state, min);
            const p = sortPlan(a);
            expect(p, at).not.toBeNull();
            if (!p) continue;
            const L = sortLayout(a.compact);
            expect(p.card, at).toBeGreaterThanOrEqual(MIN_TARGET_PX[mode]);
            // Over a full bin's cards its head and frame are still a whole target to tap.
            expect(L.head + L.cardsPad, at).toBeGreaterThanOrEqual(MIN_TARGET_PX.k);
            // Each bin holds its cards in the rows it keeps room for, and is wide enough for its head.
            a.bins.forEach((n, i) => {
              const w = p.binWidths[i] as number;
              expect(w, `${at}: bin ${i}`).toBeGreaterThanOrEqual(min);
              if (n > 0)
                expect(
                  Math.ceil(n / perRow(w, p.card)),
                  `${at}: bin ${i} rows`,
                ).toBeLessThanOrEqual(p.binRows);
            });
            const width = Math.min(a.width, SORT_MAX_WIDTH) - L.padX;
            const height = a.height - L.padY;
            const binsW = p.binWidths.reduce((s, w) => s + w, 0) + (bins - 1) * L.binsGap;
            const binH = L.head + L.cardsPad + tall(p.binRows, p.card) + L.binBottom;
            const trayH = 2 * L.cardsPad + tall(p.trayRows, p.card);
            const checkW = mode === 'k' ? 120 : 210;
            const checkH = p.smallCheck ? MIN_TARGET_PX[mode] + 6 : checkTall(mode === 'k');
            const trayW = p.trayWidth ?? width - L.topGap - checkW;
            if (a.tray > 0)
              expect(
                Math.ceil(a.tray / perRow(trayW, p.card)),
                `${at}: tray rows`,
              ).toBeLessThanOrEqual(p.trayRows);
            if (p.arrange === 'columns') {
              expect(trayW + L.binsGap + binsW, `${at}: width`).toBeLessThanOrEqual(width);
              expect(trayW, at).toBeGreaterThanOrEqual(checkW);
              expect(
                Math.max(trayH + L.topGap + checkH, binH),
                `${at}: height`,
              ).toBeLessThanOrEqual(height);
            } else {
              expect(binsW, `${at}: width`).toBeLessThanOrEqual(width);
              expect(trayH + L.gapY + binH, `${at}: height`).toBeLessThanOrEqual(height);
            }
          }
        }
      });
    }
  }

  it('in portrait the cards keep one size and the tray and bins their height, whatever the pile', () => {
    for (const mode of ['k', 'g1-up'] as const) {
      const room = ROOMS[mode]['800x1280'];
      for (const { cards, bins, min } of SORTS[mode]) {
        const drawn = new Set(
          splits(cards, bins + 1).map((state) => {
            const p = sortPlan(area(mode, room, state, min));
            return JSON.stringify([p?.arrange, p?.card, p?.trayRows, p?.binRows]);
          }),
        );
        expect([...drawn], `${mode} ${cards} cards, ${bins} bins`).toHaveLength(1);
      }
    }
  });

  it("the issue's sorts at 800 x 1280, seven things and six events: 120 px cards in rows", () => {
    const room = ROOMS.k['800x1280'];
    for (const state of [
      [7, 0, 0, 0],
      [6, 0, 0],
    ]) {
      expect(sortPlan(area('k', room, state, 96))).toMatchObject({ arrange: 'rows', card: 120 });
    }
  });

  it('bins share the row equally until one needs more for its cards', () => {
    const room = ROOMS.k['1280x800'];
    const widths = (state: number[]) => sortPlan(area('k', room, state, 96))?.binWidths ?? [];
    expect(new Set(widths([6, 0, 0])).size).toBe(1);
    expect(new Set(widths([5, 1, 0])).size).toBe(1);
    const [full = 0, empty = 0] = widths([0, 6, 0]);
    expect(full).toBeGreaterThan(empty);
  });

  it('seven things at 960 x 600 stand the tray beside the bins, in every state', () => {
    for (const state of splits(7, 4)) {
      expect(sortPlan(area('k', ROOMS.k['960x600'], state, 96))?.arrange).toBe('columns');
    }
  });

  it('Check keeps its own size beside every pile in the pier, and is drawn at 80 px only in the least area', () => {
    for (const state of splits(9, 4)) {
      expect(sortPlan(area('k', ROOMS.k['960x600'], state, 96))?.smallCheck).toBe(false);
      expect(sortPlan(area('k', { width: 852, height: 319 }, state, 96))).toMatchObject({
        arrange: 'columns',
        smallCheck: true,
      });
    }
  });

  it('three cards in three bins stay inside a 500 x 1240 room, gaps and padding included', () => {
    const p = sortPlan(area('k', { width: 500, height: 1240 }, [0, 1, 1, 1], 96));
    const widths = p?.binWidths ?? [];
    expect(widths).toHaveLength(3);
    // The three bins, the two 20 px gaps between them and the root's 24 px of padding.
    expect(widths.reduce((s, w) => s + w, 0) + 40 + 24).toBeLessThanOrEqual(500);
    // Each bin still holds its card, a full target, with 16 px on both sides.
    expect(p?.card).toBeGreaterThanOrEqual(MIN_TARGET_PX.k);
    for (const w of widths) expect(w).toBeGreaterThanOrEqual((p?.card ?? 0) + 32);
  });

  it('in any room, however narrow, a plan stays inside it with no tray or bin under one card wide', () => {
    const wrong = new Set<string>();
    let planned = 0;
    for (const mode of ['k', 'g1-up'] as const) {
      for (const [cards, bins] of [
        [3, 2],
        [3, 3],
        [7, 3],
      ] as const) {
        for (let width = 200; width <= 1240; width += 20) {
          for (const height of [320, 700, 1300]) {
            for (const state of splits(cards, bins + 1)) {
              const a = area(mode, { width, height }, state, 96);
              const p = sortPlan(a);
              if (!p) continue;
              planned += 1;
              const L = sortLayout(a.compact);
              const room = Math.min(width, SORT_MAX_WIDTH) - L.padX;
              const trayW = p.trayWidth ?? room - L.topGap - (mode === 'k' ? 120 : 210);
              const binsW = p.binWidths.reduce((s, w) => s + w, 0) + (bins - 1) * L.binsGap;
              const across = p.arrange === 'columns' ? trayW + L.binsGap + binsW : binsW;
              const at = `${mode}, ${cards} cards, ${bins} bins at ${width} x ${height}, ${p.arrange}`;
              if (across > room) wrong.add(`${at}: wider than the room`);
              if (p.height > height) wrong.add(`${at}: taller than the room`);
              if (trayW < p.card + 32) wrong.add(`${at}: the tray is under one card wide`);
              if (a.bins.some((n, i) => n > 0 && (p.binWidths[i] as number) < p.card + 32)) {
                wrong.add(`${at}: a bin is under one card wide`);
              }
            }
          }
        }
      }
    }
    expect(planned).toBeGreaterThan(10_000);
    expect([...wrong]).toEqual([]);
  });

  it('gives no plan where no arrangement holds every pile at full size', () => {
    expect(sortPlan(area('k', { width: 400, height: 240 }, [9, 0, 0, 0], 96))).toBeNull();
  });
});

describe('splits', () => {
  it('lists every way to put the cards in the places, each once', () => {
    expect(splits(2, 2)).toEqual([
      [0, 2],
      [1, 1],
      [2, 0],
    ]);
    expect(splits(9, 4)).toHaveLength(220);
    expect(splits(9, 4).every((s) => s.reduce((a, b) => a + b, 0) === 9)).toBe(true);
  });
});

describe("a card's word", () => {
  /** "Breakfast", the longest word a card has: nine letters, each set on whole pixels. */
  const breakfast = WORD_SIZES.map((px) => 9 * Math.ceil((px / 24) * 12.8));

  it('keeps its own size where the longest word of the set fits', () => {
    expect(wordSize(120, [80])).toBe(24);
    expect(wordSize(80, []), 'not measured yet').toBe(24);
  });

  it("stays inside the card's border at every card size, as large as that allows", () => {
    for (let card = MIN_TARGET_PX.k; card <= 140; card += 4) {
      const i = WORD_SIZES.indexOf(wordSize(card, breakfast));
      expect(breakfast[i], `${card} px card`).toBeLessThanOrEqual(card - 12);
      if (i > 0) expect(breakfast[i - 1], `${card} px card`).toBeGreaterThan(card - 12);
    }
  });

  it('takes the smallest size for a word too long for its card at any', () => {
    expect(
      wordSize(
        80,
        WORD_SIZES.map(() => 200),
      ),
    ).toBe(WORD_SIZES.at(-1));
  });
});

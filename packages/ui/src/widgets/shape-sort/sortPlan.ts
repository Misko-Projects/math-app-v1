/**
 * The sort layout's geometry (#332), framework-free: where the tray, the bins and Check go, and how
 * large the cards are, so that every card is a full touch target with 12 px round it (06 §4) however
 * a child piles them. `sortPlan` answers for one state of an item, but it chooses the arrangement by
 * all of them: a layout that holds the first screen and not nine things in one bin is no layout.
 */

/** The widget's widest (shape-sort.css `.ni-ssort { max-width }`). */
export const SORT_MAX_WIDTH = 1180;
/** The narrowest a bin is drawn: its picture and name, or one small card. */
export const COMPACT_BIN_MIN_W = 112;
/** The gap between two cards, in the tray and in a bin (06 §4). */
export const CARD_GAP = 12;
/** The largest a sort card is drawn (outer px). */
const CARD_MAX = 120;
const CARD_STEP = 4;

/**
 * The sort layout's measures (px), mirrored by shape-sort.css: root padding, gaps (the Check
 * column 20/24 px from the tray, room for its 8 px focus ring), the cards' padding, the bin's
 * header above its frame (picture and name; with the padding under it 80 px, so a bin full of cards
 * keeps a whole target to tap), and under a bin's cards: 12 px of free space above its lip, the
 * lip (6/10), the border (4) and a card's 6 px base.
 */
export function sortLayout(compact: boolean) {
  return compact
    ? {
        padX: 8,
        padY: 7,
        gapY: 12,
        topGap: 20,
        binsGap: 12,
        cardsPad: 16,
        head: 64,
        lip: 6,
        binBottom: 28,
      }
    : {
        padX: 24,
        padY: 16,
        gapY: 16,
        topGap: 24,
        binsGap: 20,
        cardsPad: 16,
        head: 64,
        lip: 10,
        binBottom: 32,
      };
}

/** A bin head's height (px) for names of `lines` lines at 32 px (compact line height 1, else 1.1). */
export const binHeadHeight = (L: { head: number }, lines: number, compact: boolean): number =>
  L.head + Math.max(0, lines - 1) * (compact ? 32 : 35);

/** The width kept for Check: the icon alone in kindergarten, icon and word in grade 1+. */
export const checkWidth = (kMode: boolean): number => (kMode ? 120 : 210);
/** The room kept under Check (primitives.css `--ledge`). */
const CHECK_LEDGE = 6;
/** Check's height with the room under it, at its own size (theme.css `--target-big`). */
export const checkTall = (kMode: boolean): number => (kMode ? 96 : 76) + CHECK_LEDGE;

/** The sizes a card's word may take, px, the largest that fits first. */
export const WORD_SIZES: readonly number[] = Array.from({ length: 13 }, (_, i) => 24 - i);
/** On each side of a card's word: the card's 3 px border and 3 px free. */
const WORD_EDGE = 6;

/**
 * The size of the words on cards `card` px wide, px: one size for the set, the largest that keeps
 * its longest word inside its card. `widths`: that word's width as drawn at each of `WORD_SIZES`
 * (glyphs are set on whole pixels, so a width does not shrink in step with its size).
 */
export const wordSize = (card: number, widths: readonly number[]): number => {
  const fits = WORD_SIZES.find((_, i) => (widths[i] ?? 0) <= card - 2 * WORD_EDGE);
  return fits ?? (WORD_SIZES.at(-1) as number);
};

export interface SortPlanArea {
  /** The widget area (px). */
  width: number;
  height: number;
  compact: boolean;
  kMode: boolean;
  /** The age mode's touch target (px). */
  minT: number;
  /** The cards in the tray, and in each bin. */
  tray: number;
  bins: readonly number[];
  /** The narrowest each bin may be drawn (px): its picture, or its name. */
  binMins?: readonly number[];
  /** Lines a bin's name may take. Default 1. */
  headLines?: number;
}

export interface SortPlan {
  /**
   * `rows`: the tray, with Check beside it, above the bins. `columns`: the tray above Check, beside
   * the bins, where a wide, short room cannot hold every pile in rows.
   */
  arrange: 'rows' | 'columns';
  /** Every card's outer size (px), in the tray and in the bins. */
  card: number;
  /** The rows of cards the tray and the bins keep room for. */
  trayRows: number;
  binRows: number;
  /** The tray's width (px), in `columns` only: in `rows` it takes what Check leaves. */
  trayWidth?: number;
  /** In `columns` only: Check is drawn at the touch target, not its own larger size, to fit. */
  smallCheck?: boolean;
  binWidths: number[];
  /** The layout's height (px), root padding included. */
  height: number;
}

/** Every way to put `cards` cards in `places` places. */
export function splits(cards: number, places: number): number[][] {
  if (places <= 1) return [[cards]];
  return Array.from({ length: cards + 1 }, (_, first) =>
    splits(cards - first, places - 1).map((rest) => [first, ...rest]),
  ).flat();
}

/** `rows` rows of `c` px cards, top to bottom. */
const rowsTall = (rows: number, c: number) => rows * c + (rows - 1) * CARD_GAP;
/** A box holding `cols` cards of `c` px side by side, `pad` px inside its edges. */
export const boxWide = (cols: number, c: number, pad: number) =>
  2 * pad + cols * c + (cols - 1) * CARD_GAP;
/** The cards of `c` px a box `w` px wide holds side by side: none where it is under one card wide. */
const perRow = (w: number, c: number, pad: number) =>
  Math.max(0, Math.floor((w - 2 * pad + CARD_GAP) / (c + CARD_GAP)));
/**
 * The rows `n` cards take, `per` to a row: an empty box keeps room for one, and no number of rows
 * holds a card in a box narrower than it.
 */
const rowsOf = (n: number, per: number) =>
  per < 1 ? Number.POSITIVE_INFINITY : Math.max(1, Math.ceil(n / per));
const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);

/**
 * The cards side by side in a box `w` px wide holding `n`: as many rows as they need and no more,
 * the rows even (six are 3 + 3, not 4 + 2).
 */
export function columnsIn(n: number, w: number, c: number, pad: number): number {
  return Math.ceil(n / rowsOf(n, perRow(w, c, pad)));
}

/** Shares `total` px equally, but gives a bin that needs more what it needs first. */
function share(total: number, needs: readonly number[]): number[] {
  const open = new Set(needs.keys());
  let left = total;
  for (;;) {
    const each = left / open.size;
    const over = [...open].filter((i) => (needs[i] as number) > each);
    if (over.length === 0 || over.length === open.size) {
      return needs.map((need, i) => (open.has(i) ? Math.max(need, Math.floor(each)) : need));
    }
    for (const i of over) {
      open.delete(i);
      left -= needs[i] as number;
    }
  }
}

export function sortPlan(area: SortPlanArea): SortPlan | null {
  const { compact, height, minT } = area;
  const width = Math.min(area.width, SORT_MAX_WIDTH);
  const L = sortLayout(compact);
  const pad = L.cardsPad;
  const head = binHeadHeight(L, area.headLines ?? 1, compact);
  const nBins = area.bins.length;
  const cards = area.tray + sum(area.bins);
  const mins = area.bins.map((_, i) => area.binMins?.[i] ?? COMPACT_BIN_MIN_W);
  const checkW = checkWidth(area.kMode);
  const binsRoom = width - L.padX - (nBins - 1) * L.binsGap;
  const sizes: number[] = [];
  for (let c = CARD_MAX; c >= minT; c -= CARD_STEP) sizes.push(c);

  /** What each bin needs for its cards in `rows` rows, never under its head's width. */
  const needs = (bins: readonly number[], c: number, rows: number) =>
    bins.map((n, i) =>
      Math.max(mins[i] as number, n > 0 ? boxWide(Math.ceil(n / rows), c, pad) : 0),
    );
  const trayTall = (rows: number, c: number) => 2 * pad + rowsTall(rows, c);
  const binTall = (rows: number, c: number) => head + pad + rowsTall(rows, c) + L.binBottom;

  // ---------- rows: the tray and Check above the bins ----------
  const trayW = width - L.padX - L.topGap - checkW;
  const trayRowsAt = (n: number, c: number) => rowsOf(n, perRow(trayW, c, pad));
  const stackTall = (trayRows: number, binRows: number, c: number) =>
    L.padY + trayTall(trayRows, c) + L.gapY + binTall(binRows, c);
  const rowsPlan = (c: number, trayRows: number, binRows: number): SortPlan => ({
    arrange: 'rows',
    card: c,
    trayRows,
    binRows,
    binWidths: share(binsRoom, needs(area.bins, c, binRows)),
    height: stackTall(trayRows, binRows, c),
  });
  const piles = splits(cards, nBins);

  if (height > width) {
    // A tall room holds still: the tray keeps the rows all its cards need and the bins the rows the
    // worst pile needs, so no card changes size and nothing below the tray moves as it empties. Bins
    // of one width where the height allows the rows that takes, else as few rows as hold every pile.
    const equal = Math.floor(binsRoom / nBins);
    for (const c of sizes) {
      const trayRows = trayRowsAt(cards, c);
      const fits = (binRows: number) => stackTall(trayRows, binRows, c) <= height;
      const even = rowsOf(cards, perRow(equal, c, pad));
      if (mins.every((m) => m <= equal) && fits(even)) return rowsPlan(c, trayRows, even);
      for (let binRows = 1; binRows <= cards && fits(binRows); binRows += 1) {
        if (piles.every((p) => sum(needs(p, c, binRows)) <= binsRoom))
          return rowsPlan(c, trayRows, binRows);
      }
    }
    return null;
  }

  /** The largest card, in the fewest rows, this pile fits the room at. */
  const fitRows = (tray: number, bins: readonly number[], from: readonly number[]) => {
    for (const c of from) {
      const trayRows = trayRowsAt(tray, c);
      for (let binRows = 1; binRows <= Math.max(1, cards); binRows += 1) {
        if (stackTall(trayRows, binRows, c) > height) break;
        if (sum(needs(bins, c, binRows)) <= binsRoom) return { c, trayRows, binRows };
      }
    }
    return null;
  };
  const states = splits(cards, nBins + 1);
  if (states.every(([tray = 0, ...bins]) => fitRows(tray, bins, [minT]) !== null)) {
    const fit = fitRows(area.tray, area.bins, sizes);
    if (fit) return rowsPlan(fit.c, fit.trayRows, fit.binRows);
  }

  // ---------- columns: the tray above Check, beside the bins ----------
  const tallRoom = height - L.padY;
  const columnsRoom = width - L.padX - nBins * L.binsGap;
  const trayNeed = (n: number, c: number, rows: number) =>
    Math.max(checkW, boxWide(Math.max(1, Math.ceil(n / rows)), c, pad));
  const columns = (c: number, smallCheck: boolean): SortPlan | null => {
    const checkH = smallCheck ? minT + CHECK_LEDGE : checkTall(area.kMode);
    const rowsIn = (tall: number) =>
      Math.min(cards, Math.floor((tall + CARD_GAP) / (c + CARD_GAP)));
    const trayRows = rowsIn(tallRoom - L.topGap - checkH - 2 * pad);
    const binRows = rowsIn(tallRoom - head - pad - L.binBottom);
    if (trayRows < 1 || binRows < 1) return null;
    const holds = states.every(
      ([tray = 0, ...bins]) =>
        trayNeed(tray, c, trayRows) + sum(needs(bins, c, binRows)) <= columnsRoom,
    );
    if (!holds) return null;
    // The tray keeps the width of all its cards until the bins need it.
    const own = needs(area.bins, c, binRows);
    const trayWidth = Math.min(trayNeed(cards, c, trayRows), columnsRoom - sum(own));
    return {
      arrange: 'columns',
      card: c,
      trayRows,
      binRows,
      trayWidth,
      smallCheck,
      binWidths: share(columnsRoom - trayWidth, own),
      height: L.padY + Math.max(trayTall(trayRows, c) + L.topGap + checkH, binTall(binRows, c)),
    };
  };
  // Check keeps its own size unless no card size fits under it.
  for (const smallCheck of [false, true]) {
    for (const c of sizes) {
      const plan = columns(c, smallCheck);
      if (plan) return plan;
    }
  }
  return null;
}

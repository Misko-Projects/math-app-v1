/**
 * Pure layout for the coin-count widget's purse, in portrait (06 §1; #265) and in landscape (#342).
 * The purse takes the room the answer row, the pad and Check leave; this works out how large its
 * pieces can be drawn there and where its rows break. Every coin is drawn at one scale (kit
 * `CoinArt`: `quarterPx` is the quarter's diameter and each coin's diameter follows from its
 * radius), so the sizes a child compares stay true; a bill keeps one height for the scale
 * (`billHeightFor`).
 *
 * Each piece is a button at least the tap target across, `PIECE_GAP` from the next both ways. The
 * rows are as few as a wrapping row would make and as even as they can be (`balancedRows`), so a
 * full purse does not leave its last coin on a row of its own. `portraitQuarterPx` picks the
 * largest quarter whose rows fit the purse's inner box; `rowedQuarterPx` first settles how many
 * rows. `nextPursePlan` keeps both for the item, and keeps the rows while a demo counts.
 */

import type { CoinKind } from '@number-island/shared';
import { coinRadius } from '../kit/CoinArt';

/** A piece in the purse: a coin, or a dollar bill. */
export type PursePiece = CoinKind | 'bill';

/** Space between pieces, both ways (coin-count.css `.ni-ccount__purse` gap). */
export const PIECE_GAP = 20;
/** The purse's border (3 px) and padding (12 px top and bottom, 18 px each side). */
export const PURSE_FRAME = { w: 2 * (3 + 18), h: 2 * (3 + 12) } as const;
/** The largest quarter drawn (main's roomy cap: a lone coin does not fill the board). */
export const QUARTER_MAX_PX = 150;
/**
 * A bill's height for the quarter's size: main draws a 74 px bill beside a 60 px quarter and a
 * 96 px bill beside a 78 px quarter (1.23 times the quarter); a planned purse keeps that ratio.
 */
export const BILL_PER_QUARTER = 74 / 60;
export const billHeightFor = (quarterPx: number): number =>
  Math.round(quarterPx * BILL_PER_QUARTER);

/** One piece's box in the purse, px: its drawing, and never under the tap target. */
export function pieceBox(
  piece: PursePiece,
  quarterPx: number,
  targetPx: number,
): { w: number; h: number } {
  if (piece === 'bill') {
    const h = billHeightFor(quarterPx);
    return { w: Math.max(targetPx, (h * 235) / 104), h: Math.max(targetPx, h) };
  }
  // CoinArt's box: the disc plus 2 units round it, and 5 units more below for the lift.
  const unit = quarterPx / (2 * coinRadius('quarter'));
  const r = coinRadius(piece);
  return {
    w: Math.max(targetPx, 2 * (r + 2) * unit),
    h: Math.max(targetPx, (2 * r + 9) * unit),
  };
}

/** The rows a wrapping flex row makes of these boxes in `innerW` px: each row's indexes. */
export function wrapRows(widths: readonly number[], innerW: number, gap = PIECE_GAP): number[][] {
  const rows: number[][] = [];
  let row: number[] = [];
  let used = 0;
  widths.forEach((w, i) => {
    const next = row.length === 0 ? w : used + gap + w;
    if (row.length > 0 && next > innerW) {
      rows.push(row);
      row = [i];
      used = w;
    } else {
      row.push(i);
      used = next;
    }
  });
  if (row.length > 0) rows.push(row);
  return rows;
}

/**
 * The same pieces in the same order, in as few rows as `wrapRows` makes and as even as they can be:
 * of every way to break them into that many rows, the least sum of squared row widths. Wrapping
 * alone fills each row and leaves what is over, which can be one coin on a last row. Of equally
 * even rows the longer ones come first (five coins: three over two).
 */
export function balancedRows(
  widths: readonly number[],
  innerW: number,
  gap = PIECE_GAP,
): number[][] {
  const n = widths.length;
  const wrapped = wrapRows(widths, innerW, gap);
  const count = wrapped.length;
  if (count < 2) return wrapped;
  // sum[i]: the first i pieces and a gap after each, so a row from i to end is a difference.
  const sum = [0];
  for (const w of widths) sum.push((sum.at(-1) ?? 0) + w + gap);
  // least[r][i]: the pieces from i on in r rows, what they cost at least and where row one ends.
  type Split = { cost: number; end: number };
  const none: Split = { cost: Number.POSITIVE_INFINITY, end: n };
  const least: Split[][] = [
    Array.from({ length: n + 1 }, (_, i) => (i === n ? { cost: 0, end: n } : none)),
  ];
  for (let r = 1; r <= count; r += 1) {
    least.push(
      Array.from({ length: n + 1 }, (_, i) => {
        let best = none;
        for (let end = n; end > i; end -= 1) {
          const w = (sum[end] ?? 0) - (sum[i] ?? 0) - gap;
          // A piece wider than the purse has a row to itself, as in a wrap.
          if (w > innerW && end - i > 1) continue;
          const cost = w * w + (least[r - 1]?.[end]?.cost ?? Number.POSITIVE_INFINITY);
          // Half a square px: rounding never decides between two equal splits.
          if (cost < best.cost - 0.5) best = { cost, end };
        }
        return best;
      }),
    );
  }
  const rows: number[][] = [];
  let from = 0;
  for (let r = count; r > 0; r -= 1) {
    const end = least[r]?.[from]?.end ?? n;
    rows.push(Array.from({ length: end - from }, (_, k) => from + k));
    from = end;
  }
  return rows;
}

/** What these rows of pieces take, px: the widest row, and every row as tall as its tallest. */
function rowsSize(
  boxes: readonly { w: number; h: number }[],
  rows: readonly (readonly number[])[],
): { w: number; h: number } {
  const w = Math.max(
    0,
    ...rows.map((r) => r.reduce((s, i) => s + (boxes[i]?.w ?? 0), 0) + PIECE_GAP * (r.length - 1)),
  );
  const h =
    rows.reduce((s, r) => s + Math.max(...r.map((i) => boxes[i]?.h ?? 0)), 0) +
    PIECE_GAP * Math.max(0, rows.length - 1);
  return { w, h };
}

/** The purse's content as laid out: its rows, and the width and height they take, px. */
export function purseContent(
  pieces: readonly PursePiece[],
  quarterPx: number,
  targetPx: number,
  innerW: number,
): { rows: number[][]; w: number; h: number } {
  const boxes = pieces.map((p) => pieceBox(p, quarterPx, targetPx));
  const rows = balancedRows(
    boxes.map((b) => b.w),
    innerW,
  );
  return { rows, ...rowsSize(boxes, rows) };
}

/**
 * The width a purse `purseW` px wide lays its rows out in: inside its frame, and a pixel short of
 * the edge, so the browser's own rounding never wraps a row the model kept.
 */
const innerWidth = (purseW: number) => purseW - PURSE_FRAME.w - 1;

/** The rows a purse `purseW` px wide (its frame included) draws its pieces in: their indexes. */
export const purseRows = (
  pieces: readonly PursePiece[],
  quarterPx: number,
  targetPx: number,
  purseW: number,
): number[][] => purseContent(pieces, quarterPx, targetPx, innerWidth(purseW)).rows;

/** How many rows those are: as many as a wrap makes (`wrapRows`), only counted. */
function rowCount(
  pieces: readonly PursePiece[],
  quarterPx: number,
  targetPx: number,
  purseW: number,
): number {
  const innerW = innerWidth(purseW);
  let rows = 0;
  let used = 0;
  for (const piece of pieces) {
    const { w } = pieceBox(piece, quarterPx, targetPx);
    const next = used + PIECE_GAP + w;
    if (rows === 0 || next > innerW) {
      rows += 1;
      used = w;
    } else {
      used = next;
    }
  }
  return rows;
}

/** Whether the pieces fit a purse of `purseW` × `purseH` px (its frame included). */
export function purseFits(
  pieces: readonly PursePiece[],
  quarterPx: number,
  targetPx: number,
  purseW: number,
  purseH: number,
): boolean {
  const innerW = innerWidth(purseW);
  const innerH = purseH - PURSE_FRAME.h;
  // Too tall even if every row were as low as the lowest piece: no need to see where rows break.
  const lowest = Math.min(...pieces.map((p) => pieceBox(p, quarterPx, targetPx).h));
  const rows = rowCount(pieces, quarterPx, targetPx, purseW);
  if (rows * (lowest + PIECE_GAP) - PIECE_GAP > innerH) return false;
  const c = purseContent(pieces, quarterPx, targetPx, innerW);
  return c.w <= innerW && c.h <= innerH;
}

/** A purse's box, px, and what bounds the size of its pieces. */
export interface PurseBox {
  purseW: number;
  purseH: number;
  targetPx: number;
  /** main's quarter for a purse of this many pieces: the least, wherever it fits the purse. */
  minPx: number;
}

/**
 * The quarter's size in a portrait purse of `purseW` × `purseH` px: the largest whole px from
 * `QUARTER_MAX_PX` down to `minPx` at which every piece fits; `minPx` (main's size for the purse)
 * when nothing larger does, whether or not it fits itself: `nextPursePlan` sees to that.
 */
export function portraitQuarterPx(
  pieces: readonly PursePiece[],
  { purseW, purseH, targetPx, minPx }: PurseBox,
): number {
  for (let q = QUARTER_MAX_PX; q > minPx; q -= 1) {
    if (purseFits(pieces, q, targetPx, purseW, purseH)) return q;
  }
  return minPx;
}

/**
 * In landscape, whose purse is wide and low, fewer rows are kept while they draw the coins at
 * least this share of their largest size: a few coins stand in one row, a single line to count
 * along, and a full purse takes the rows that let its coins fill the room.
 */
export const FEWER_ROWS_SHARE = 3 / 4;

/**
 * The quarter's size once the number of rows is settled (#342). First how many rows: the fewest
 * that draw the coins at least `share` as large as any number of rows would, in a purse `rowsH` px
 * tall (what a demo's running total leaves, so a count can keep them). Then the largest quarter
 * whose pieces fit the purse in no more rows than that. `minPx` when nothing larger fits.
 */
export function rowedQuarterPx(
  pieces: readonly PursePiece[],
  box: PurseBox & { rowsH: number },
  share = FEWER_ROWS_SHARE,
): number {
  const { purseW, purseH, targetPx, minPx, rowsH } = box;
  const rowsAt = (q: number) => rowCount(pieces, q, targetPx, purseW);
  const largest = portraitQuarterPx(pieces, { ...box, purseH: rowsH });
  let most = rowsAt(largest);
  for (let q = largest - 1; q > minPx && q >= largest * share; q -= 1) {
    const rows = rowsAt(q);
    if (rows < most && purseFits(pieces, q, targetPx, purseW, rowsH)) most = rows;
  }
  for (let q = QUARTER_MAX_PX; q > minPx; q -= 1) {
    if (rowsAt(q) <= most && purseFits(pieces, q, targetPx, purseW, purseH)) return q;
  }
  return minPx;
}

/** The smallest quarter main draws (`minPx` of its fullest purses): no plan goes under it. */
export const QUARTER_LEAST_PX = 60;

/**
 * `fromPx`, or the largest quarter under it that fits. main's size can overflow a low purse: its
 * bill is taller beside the same coins than main drew it, and even rows can each hold a tall piece
 * where a wrap put them together. Null when not even `QUARTER_LEAST_PX` fits.
 */
function shrunkQuarterPx(fromPx: number, fits: (quarterPx: number) => boolean): number | null {
  for (let q = fromPx; q >= QUARTER_LEAST_PX; q -= 1) if (fits(q)) return q;
  return null;
}

/**
 * The height a plan keeps in hand: the purse is planned this much shorter than it is, so a hint's
 * longer bubble (one more line in the header, 24 px at 800 × 1280) does not resize the coins.
 */
export const PLAN_RESERVE_PX = 48;
/**
 * The same where the bubble never grows a line: in landscape the longest hint fits the one line the
 * prompt has, and kindergarten's bubble is a speaker with no words. The header is then at most 6 px
 * taller (kindergarten's, with its Next button).
 */
export const PLAN_RESERVE_STEADY_PX = 12;
/**
 * The band the purse opens above its coins for a demo's running total: 60 px of padding in place
 * of 12 (coin-count.css `[data-running]`). No hint comes while a demo counts, so a plan made for
 * what the band leaves keeps nothing more in hand.
 */
export const RUNNING_BAND_PX = 48;
/**
 * What a counting purse gets back beside the pad: 12 px of the gap below it (coin-count.css
 * `[data-running]`), so the coins keep that much more of their size, and no control moves.
 */
export const RUNNING_GIVE_PX = 12;
/**
 * What a kept plan's rows may lack for a count in portrait, so that kindergarten's header, 6 px
 * taller with its Next button, does not resize the coins. The purse is as tall as its grid row there
 * whatever stands in it: no control moves, and half of this above the coins and half below them stay
 * clear of the total (2.8 px over the coins) and inside the purse's padding.
 */
export const PORTRAIT_GIVE_PX = 5;

/** A purse's plan: the quarter and the rows chosen for one item at one purse size. */
export interface PursePlan<K> {
  key: K;
  /** The pieces in the order the rows were broken for (a demo sorts the coins). */
  order: string;
  landscape: boolean;
  w: number;
  h: number;
  q: number;
  /** The pieces' indexes, row by row. */
  rows: number[][];
}

/**
 * The plan to show now. `now` is null while the purse is not measured, and then no plan is kept. A
 * turn plans afresh too, so a plan from before it cannot spend the reserve. Otherwise the kept plan
 * stands while it is for the same item and width, the purse has grown by no more than the reserve,
 * and its pieces still fit, now and in a count; if not, the quarter is chosen again for the purse
 * less the reserve: never under `minPx` where that fits the purse, and where it does not, the
 * largest that does.
 *
 * While a demo counts, every piece stays in the row it stands in, so the child can follow the
 * count: only the size may change, to the largest these same rows fit under the running total. So
 * a plan takes rows that fit there at some size, if a smaller quarter has such rows: a bill and four
 * quarters stand in one row at 65 px, not in two at 66 px that a count would push out of the purse.
 * A kept plan is held to the same in the room there is now, before any count starts: once one has,
 * its rows are settled.
 */
export function nextPursePlan<K>(
  kept: PursePlan<K> | null,
  now: {
    key: K;
    pieces: readonly PursePiece[];
    /** The purse's room, px, whether or not a running total takes some of it. */
    w: number;
    h: number;
    targetPx: number;
    minPx: number;
    landscape?: boolean;
    reservePx?: number;
    /** A demo's running total shows. */
    counting?: boolean;
  } | null,
): PursePlan<K> | null {
  if (now === null) return null;
  const { key, pieces, w, targetPx, minPx, landscape = false, counting = false } = now;
  const rowsH = now.h - RUNNING_BAND_PX;
  const countH = rowsH + (landscape ? RUNNING_GIVE_PX : 0);
  const h = counting ? countH : now.h;
  const reservePx = counting ? 0 : (now.reservePx ?? PLAN_RESERVE_PX);
  const order = pieces.join();
  const sizeAt = (q: number, rows: readonly (readonly number[])[]) =>
    rowsSize(
      pieces.map((p) => pieceBox(p, q, targetPx)),
      rows,
    );
  // A count draws the coins as small as `QUARTER_LEAST_PX`, so that is where its rows must fit.
  const counts = (rows: readonly (readonly number[])[], givePx = 0) =>
    sizeAt(QUARTER_LEAST_PX, rows).h <= countH - PURSE_FRAME.h + givePx;
  let standing: PursePlan<K> | null = null;
  if (kept !== null && kept.key === key && kept.landscape === landscape && kept.w === w) {
    if (counting && kept.order === order) {
      // Rows of targets can be taller than the room by themselves: smaller coins then save nothing.
      const most = Math.max(h - PURSE_FRAME.h, sizeAt(QUARTER_LEAST_PX, kept.rows).h);
      const q = shrunkQuarterPx(kept.q, (px) => {
        const size = sizeAt(px, kept.rows);
        return size.w <= innerWidth(w) && size.h <= most;
      });
      return q === null || q === kept.q ? kept : { ...kept, h, q };
    }
    if (h - kept.h <= reservePx && purseFits(pieces, kept.q, targetPx, w, h)) {
      standing =
        kept.order === order
          ? kept
          : { ...kept, order, rows: purseRows(pieces, kept.q, targetPx, w) };
      if (counts(standing.rows, landscape ? 0 : PORTRAIT_GIVE_PX)) return standing;
    }
  }
  const box = { purseW: w, purseH: h - reservePx, rowsH, targetPx, minPx };
  const chosen = rowedQuarterPx(pieces, box, landscape ? FEWER_ROWS_SHARE : 1);
  const rowsAt = (px: number) => purseRows(pieces, px, targetPx, w);
  const fits = (px: number) => purseFits(pieces, px, targetPx, w, h);
  const both = shrunkQuarterPx(chosen, (px) => fits(px) && counts(rowsAt(px)));
  // No rows fit a count either way: the coins stay as they are.
  if (both === null && standing !== null) return standing;
  const q = both ?? shrunkQuarterPx(chosen, fits) ?? chosen;
  return { key, order, landscape, w, h, q, rows: rowsAt(q) };
}

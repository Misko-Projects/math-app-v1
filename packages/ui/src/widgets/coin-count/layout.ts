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
 * largest quarter whose rows fit the purse's inner box; `landscapeQuarterPx` keeps to fewer rows
 * where that costs little size.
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
  const w = Math.max(
    0,
    ...rows.map((r) => r.reduce((s, i) => s + (boxes[i]?.w ?? 0), 0) + PIECE_GAP * (r.length - 1)),
  );
  const h =
    rows.reduce((s, r) => s + Math.max(...r.map((i) => boxes[i]?.h ?? 0)), 0) +
    PIECE_GAP * Math.max(0, rows.length - 1);
  return { rows, w, h };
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
  /** The least a quarter is drawn: main's size for a purse of this many pieces. */
  minPx: number;
}

/**
 * The quarter's size in a portrait purse of `purseW` × `purseH` px: the largest whole px from
 * `QUARTER_MAX_PX` down to `minPx` at which every piece fits; `minPx` (main's size for the purse)
 * when none does, so a purse is never drawn smaller than main draws it.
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

/** Fewer rows are kept while they draw the coins at least this share of their largest size. */
export const FEWER_ROWS_SHARE = 3 / 4;

/**
 * The quarter's size in a landscape purse (#342), which is wide and low. First how many rows: the
 * fewest that draw the coins at least `FEWER_ROWS_SHARE` as large as any number of rows would, in
 * a purse `rowsH` px tall (what a demo's running total leaves, so a count never moves the coins to
 * other rows). So a few coins stand in one row, a single line to count along, and a full purse
 * takes the rows that let its coins fill the room. Then the largest quarter whose pieces fit the
 * purse in no more rows than that. `minPx` when nothing larger fits, as in portrait.
 */
export function landscapeQuarterPx(
  pieces: readonly PursePiece[],
  box: PurseBox & { rowsH: number },
): number {
  const { purseW, purseH, targetPx, minPx, rowsH } = box;
  const rowsAt = (q: number) => rowCount(pieces, q, targetPx, purseW);
  const largest = portraitQuarterPx(pieces, { ...box, purseH: rowsH });
  let most = rowsAt(largest);
  for (let q = largest - 1; q > minPx && q >= largest * FEWER_ROWS_SHARE; q -= 1) {
    const rows = rowsAt(q);
    if (rows < most && purseFits(pieces, q, targetPx, purseW, rowsH)) most = rows;
  }
  for (let q = QUARTER_MAX_PX; q > minPx; q -= 1) {
    if (rowsAt(q) <= most && purseFits(pieces, q, targetPx, purseW, purseH)) return q;
  }
  return minPx;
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

/** A purse's plan: the quarter chosen for one item at one purse size. */
export interface PursePlan<K> {
  key: K;
  landscape: boolean;
  w: number;
  h: number;
  q: number;
}

/**
 * The plan to show now. `now` is null while the purse is not measured, and then no plan is kept. A
 * turn plans afresh too, so a plan from before it cannot spend the reserve. Otherwise the kept plan
 * stands while it is for the same item and width, the purse has grown by no more than the reserve,
 * and its rows still fit; if not, the quarter is chosen again for the purse less the reserve.
 */
export function nextPursePlan<K>(
  kept: PursePlan<K> | null,
  now: {
    key: K;
    pieces: readonly PursePiece[];
    w: number;
    h: number;
    targetPx: number;
    minPx: number;
    landscape?: boolean;
    reservePx?: number;
    /** Landscape: the height the rows are chosen for (`landscapeQuarterPx`). */
    rowsH?: number;
  } | null,
): PursePlan<K> | null {
  if (now === null) return null;
  const { landscape = false, reservePx = PLAN_RESERVE_PX } = now;
  if (
    kept !== null &&
    kept.key === now.key &&
    kept.landscape === landscape &&
    kept.w === now.w &&
    now.h - kept.h <= reservePx &&
    purseFits(now.pieces, kept.q, now.targetPx, now.w, now.h)
  ) {
    return kept;
  }
  const box = {
    purseW: now.w,
    purseH: now.h - reservePx,
    targetPx: now.targetPx,
    minPx: now.minPx,
  };
  const q = landscape
    ? landscapeQuarterPx(now.pieces, { ...box, rowsH: now.rowsH ?? now.h - RUNNING_BAND_PX })
    : portraitQuarterPx(now.pieces, box);
  return { key: now.key, landscape, w: now.w, h: now.h, q };
}

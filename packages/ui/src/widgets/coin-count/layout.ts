/**
 * Pure layout for the coin-count widget in a tall area (portrait, 06 §1; #265). The purse takes
 * the widget's whole width and the height the answer row and Check leave; this works out how
 * large its pieces can be drawn there. Every coin is drawn at one scale (kit `CoinArt`: `quarterPx`
 * is the quarter's diameter and each coin's diameter follows from its radius), so the sizes a
 * child compares stay true; a bill keeps main's height for the scale (`billHeightFor`).
 *
 * The purse lays its pieces out as a wrapping flex row (coin-count.css): each piece is a button at
 * least the tap target across, `PIECE_GAP` apart, rows broken greedily as flex does. `purseHeight`
 * models that; `portraitQuarterPx` picks the largest quarter whose rows fit the purse's inner box.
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
 * 96 px bill beside a 78 px quarter (1.23 times the quarter); portrait keeps that ratio.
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

/** The purse's content as laid out: its rows, and the width and height they take, px. */
export function purseContent(
  pieces: readonly PursePiece[],
  quarterPx: number,
  targetPx: number,
  innerW: number,
): { rows: number[][]; w: number; h: number } {
  const boxes = pieces.map((p) => pieceBox(p, quarterPx, targetPx));
  const rows = wrapRows(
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

/** Whether the pieces fit a purse of `purseW` × `purseH` px (its frame included). */
export function purseFits(
  pieces: readonly PursePiece[],
  quarterPx: number,
  targetPx: number,
  purseW: number,
  purseH: number,
): boolean {
  const innerW = purseW - PURSE_FRAME.w;
  const innerH = purseH - PURSE_FRAME.h;
  // A pixel short of the edge: the browser's own rounding never wraps a row the model kept.
  const c = purseContent(pieces, quarterPx, targetPx, innerW - 1);
  return c.w <= innerW - 1 && c.h <= innerH;
}

/**
 * The quarter's size in a portrait purse of `purseW` × `purseH` px: the largest whole px from
 * `QUARTER_MAX_PX` down to `minPx` at which every piece fits; `minPx` (main's size for the purse)
 * when none does, so a purse is never drawn smaller than main draws it.
 */
export function portraitQuarterPx(
  pieces: readonly PursePiece[],
  {
    purseW,
    purseH,
    targetPx,
    minPx,
  }: { purseW: number; purseH: number; targetPx: number; minPx: number },
): number {
  for (let q = QUARTER_MAX_PX; q > minPx; q -= 1) {
    if (purseFits(pieces, q, targetPx, purseW, purseH)) return q;
  }
  return minPx;
}

/**
 * The height a portrait plan keeps in hand: the purse is planned this much shorter than it is, so
 * a hint's longer bubble (one more line in the header, 24 px at 800 × 1280) does not resize the coins.
 */
export const PORTRAIT_RESERVE_PX = 48;

/** A portrait plan: the quarter chosen for one item at one purse size. */
export interface PortraitPlan<K> {
  key: K;
  w: number;
  h: number;
  q: number;
}

/**
 * The plan to show now. `now` is null while the widget is not in portrait (or its purse is not
 * measured yet), and then no plan is kept: a turn back to portrait always plans afresh, so a plan
 * from before the turn cannot spend the reserve. In portrait the kept plan stands while it is for
 * the same item and width, the purse has grown by no more than the reserve, and its rows still fit;
 * otherwise the largest quarter that fits the purse less the reserve is chosen.
 */
export function nextPortraitPlan<K>(
  kept: PortraitPlan<K> | null,
  now: {
    key: K;
    pieces: readonly PursePiece[];
    w: number;
    h: number;
    targetPx: number;
    minPx: number;
  } | null,
): PortraitPlan<K> | null {
  if (now === null) return null;
  if (
    kept !== null &&
    kept.key === now.key &&
    kept.w === now.w &&
    now.h - kept.h <= PORTRAIT_RESERVE_PX &&
    purseFits(now.pieces, kept.q, now.targetPx, now.w, now.h)
  ) {
    return kept;
  }
  return {
    key: now.key,
    w: now.w,
    h: now.h,
    q: portraitQuarterPx(now.pieces, {
      purseW: now.w,
      purseH: now.h - PORTRAIT_RESERVE_PX,
      targetPx: now.targetPx,
      minPx: now.minPx,
    }),
  };
}

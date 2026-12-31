// Where the preview of a piece in hand stands (05 §6; #285), on its own: a new building's or a
// decoration's.
//
// - It stands on the offered plot nearest to where the piece stands now. A piece from the tray and
//   a new building stand nowhere: theirs is the offered plot nearest to the middle of the open
//   land, always the same point.
// - Then it stays. A sync or a resize moves it only when its plot is no longer offered, and a
//   refused plot sends it to the next nearest one.
// - The arrow keys move it to the nearest offered plot on that side.

import type { Plot } from '@number-island/shared';
import { plotBox } from '@number-island/ui';

type Size = readonly [number, number];
interface Point {
  x: number;
  y: number;
}

export const samePlot = (a: Plot | null, b: Plot | null) =>
  a === b || (a !== null && b !== null && a[0] === b[0] && a[1] === b[1]);

const middle = (plot: Plot, footprint: Size): Point => {
  const b = plotBox(plot, footprint);
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
};

/** The offered plot whose middle is nearest to `from`, the first of equals; none: null. */
function nearest(offered: readonly Plot[], footprint: Size, from: Point): Plot | null {
  let best: Plot | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const plot of offered) {
    const m = middle(plot, footprint);
    const far = Math.hypot(m.x - from.x, m.y - from.y);
    if (far < least) [best, least] = [plot, far];
  }
  return best;
}

/** Where the preview stands now; `was`: where it stood for the same piece, if it did. */
export function previewPlot(
  was: Plot | null,
  offered: readonly Plot[],
  footprint: Size,
  /** Where the piece stands, or null: it is new, or in the tray. */
  stands: Plot | null,
  land: { x: number; y: number; w: number; h: number },
  refused: Plot | null,
): Plot | null {
  const free = offered.filter((p) => !samePlot(p, refused));
  const kept = free.find((p) => samePlot(p, was));
  if (kept) return kept;
  const from = stands
    ? middle(stands, footprint)
    : { x: land.x + land.w / 2, y: land.y + land.h / 2 };
  // Refused, and the only one: it is offered until the island is read again.
  return nearest(free, footprint, from) ?? nearest(offered, footprint, from);
}

const WAYS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * The offered plot an arrow key goes to from `at`: the nearest on that side, one straight ahead
 * before one aside. Null for another key; `at` where nothing is on that side.
 */
export function stepPlot(
  key: string,
  at: Plot,
  offered: readonly Plot[],
  footprint: Size,
): Plot | null {
  const way = WAYS[key];
  if (!way) return null;
  const from = middle(at, footprint);
  let best = at;
  let least = Number.POSITIVE_INFINITY;
  for (const plot of offered) {
    const m = middle(plot, footprint);
    const [dx, dy] = [m.x - from.x, m.y - from.y];
    const ahead = dx * way[0] + dy * way[1];
    const aside = Math.abs(dx * way[1]) + Math.abs(dy * way[0]);
    if (ahead <= 0 || ahead + 2 * aside >= least) continue;
    [best, least] = [plot, ahead + 2 * aside];
  }
  return best;
}

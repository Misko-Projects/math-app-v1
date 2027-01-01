// The marks of a place on the island's map: the Move screen's (#358), and those of a new building or
// a decoration in hand (#285). A dashed plot where the thing stands, a pale ringed plot where it
// would go, and an arrow beside them from the one to the other.

import type { Plot } from '@number-island/shared';
import { type Box, ISLAND_LAYOUT, paint } from '@number-island/ui';
import type { CSSProperties } from 'react';

export type Rect = Pick<Box, 'x' | 'y' | 'w' | 'h'>;
export interface Point {
  x: number;
  y: number;
}
export interface Arrow {
  from: Point;
  bend: Point;
  to: Point;
}

/** How far a plot's outline sits inside its plots, in scene units. */
const INSET = 6;
/** How far the arrow keeps from a plot's edge, and how far it bows out beside plots that touch. */
export const CLEAR = 10;
export const BOW = 60;

/** Straight across the gap between two boxes, `down` their height (0 to 1); null without a gap. */
export function straight(a: Rect, z: Rect, down: number): Arrow | null {
  const east = z.x - (a.x + a.w);
  const west = a.x - (z.x + z.w);
  if (Math.max(east, west) < 4 * CLEAR) return null;
  const from = { x: east > west ? a.x + a.w + CLEAR : a.x - CLEAR, y: a.y + a.h * down };
  const to = { x: east > west ? z.x - CLEAR : z.x + z.w + CLEAR, y: z.y + z.h * down };
  return { from, to, bend: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 } };
}

/**
 * The arrow from one plot box to another, outside both: across the gap between their facing sides
 * when they stand apart, else beside them (below two in one row, at the right of two in a column).
 */
export function arrowPath(a: Rect, z: Rect): Arrow {
  const midY = (r: Rect) => r.y + r.h / 2;
  const midX = (r: Rect) => r.x + r.w / 2;
  const across = straight(a, z, 0.5);
  if (across) return across;
  if (Math.abs(midY(a) - midY(z)) < ISLAND_LAYOUT.cellH / 2) {
    const y = Math.max(a.y + a.h, z.y + z.h) + CLEAR;
    return {
      from: { x: midX(a), y },
      bend: { x: (midX(a) + midX(z)) / 2, y: y + BOW },
      to: { x: midX(z), y },
    };
  }
  const x = Math.max(a.x + a.w, z.x + z.w) + CLEAR;
  return {
    from: { x, y: midY(a) },
    bend: { x: x + BOW, y: (midY(a) + midY(z)) / 2 },
    to: { x, y: midY(z) },
  };
}

/**
 * The arrow from where a decoration stands to its preview (#285): it ends right beside the preview,
 * also when that stands aslant from the piece, and never above either box, where the pictures are.
 */
export function leadArrow(a: Rect, z: Rect): Arrow {
  const across = straight(a, z, 0.5);
  if (across) return across;
  const mid = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const abreast = a.x + a.w <= z.x || z.x + z.w <= a.x;
  if (abreast && (a.y + a.h <= z.y || z.y + z.h <= a.y)) {
    // Aslant: between the foot of the upper one and the near side of the lower one.
    const [up, low] = a.y < z.y ? [a, z] : [z, a];
    const foot = { x: mid(up).x, y: up.y + up.h + CLEAR };
    const side = { x: up.x < low.x ? low.x - CLEAR : low.x + low.w + CLEAR, y: mid(low).y };
    const [from, to] = up === a ? [foot, side] : [side, foot];
    return { from, to, bend: { x: foot.x, y: side.y } };
  }
  if (abreast || Math.abs(mid(a).y - mid(z).y) < ISLAND_LAYOUT.cellH / 2) {
    const from = { x: mid(a).x, y: a.y + a.h + CLEAR };
    const to = { x: mid(z).x, y: z.y + z.h + CLEAR };
    return { from, to, bend: { x: (from.x + to.x) / 2, y: Math.max(from.y, to.y) + BOW } };
  }
  /** At the right of `r`, outside the other one. */
  const right = (r: Rect, other: Rect) => {
    const { y } = mid(r);
    const x = r.x + r.w + CLEAR;
    const inside = x < other.x + other.w && y > other.y && y < other.y + other.h;
    return { x: inside ? other.x + other.w + CLEAR : x, y };
  };
  const [from, to] = [right(a, z), right(z, a)];
  return { from, to, bend: { x: Math.max(from.x, to.x) + BOW, y: (from.y + to.y) / 2 } };
}

/** What comes in at its turn, if it has one. */
export interface Turn {
  className?: string;
  style?: CSSProperties;
}

export function MoveArrow({
  arrow: { from: a, bend: c, to: z },
  turn,
}: {
  arrow: Arrow;
  turn: Turn;
}) {
  const angle = Math.atan2(z.y - c.y, z.x - c.x);
  const head = (by: number) =>
    `${z.x - Math.cos(angle + by) * 24} ${z.y - Math.sin(angle + by) * 24}`;
  const d = `M${a.x} ${a.y}Q${c.x} ${c.y} ${z.x} ${z.y}M${head(0.6)}L${z.x} ${z.y}L${head(-0.6)}`;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" data-move-arrow="" {...turn}>
      <path d={d} stroke={paint('cloud')} strokeWidth={17} />
      <path d={d} stroke={paint('sea-dark')} strokeWidth={9} />
    </g>
  );
}

const inset = ({ x, y, w, h }: Rect) => ({
  x: x + INSET,
  y: y + INSET,
  width: w - 2 * INSET,
  height: h - 2 * INSET,
  rx: 12,
});

/** The pale ground of a new place; its edge is a `PlotOutline`. */
export const PlotFill = ({ box, turn }: { box: Rect; turn: Turn }) => (
  <rect {...turn} {...inset(box)} fill={paint('cloud')} fillOpacity={0.75} data-move-fill="" />
);

export function PlotOutline({
  box,
  plot,
  to,
  turn,
}: {
  box: Rect;
  plot: Plot;
  to: boolean;
  turn?: Turn;
}) {
  return (
    <rect
      {...turn}
      {...inset(box)}
      fill={to ? 'none' : paint('cloud')}
      fillOpacity={to ? undefined : 0.35}
      stroke={paint('sea-dark')}
      strokeWidth={to ? 6 : 4}
      strokeDasharray={to ? undefined : '11 8'}
      strokeLinecap="round"
      data-move-plot={to ? 'to' : 'from'}
      data-plot={`${plot[0]},${plot[1]}`}
    />
  );
}

// How the island screen is laid out (06 §1: 960 × 600 to 1280 × 800 and portrait; #22 part 4).
//
// The controls stand around the map: a top row (Home, who is playing, the guide's line), the
// column on the right (the Storehouse, Build, the next stone and the friends asking) and a corner
// at the bottom left (Decorate, the family's avatars). The land is drawn in the room they leave: its
// box (the open plots, with head room for what stands on the back row) is scaled to fit that room
// whole and is centred in it, while the sea still fills the screen behind every control. So no
// request and no line of the guide lies over a building, a badge, a road stone or a plot.
//
// - `landBox`, `roomCrop`: the arithmetic, framework-free.
// - `useIslandRoom`: the room as it is on screen, measured from the elements that carry
//   `data-room` ("top", "left", "right", "bottom"); null before layout (and in jsdom).

import type { IslandDef } from '@number-island/shared';
import { ISLAND_LAYOUT, landPlots, plotBox } from '@number-island/ui';
import { type RefObject, useCallback, useLayoutEffect, useState } from 'react';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A rectangle in CSS px inside the screen. */
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Scene units kept clear above the back row: the tallest building rises this far over its plot. */
export const HEAD_ROOM = 2.1 * ISLAND_LAYOUT.cellH;
/** Scene units kept clear beside and below the land (a badge at a building's foot, the lip). */
export const SIDE_ROOM = 0.25 * ISLAND_LAYOUT.cellW;
export const FOOT_ROOM = ISLAND_LAYOUT.lip + 0.25 * ISLAND_LAYOUT.cellH;

/** The open land with what can stand on it, in scene units. */
export function landBox(island: Pick<IslandDef, 'rings'>, ringsUnlocked: number): Box {
  const boxes = landPlots(island, Math.max(1, ringsUnlocked)).map((p) => plotBox(p));
  const left = Math.min(...boxes.map((b) => b.x)) - SIDE_ROOM;
  const right = Math.max(...boxes.map((b) => b.x + b.w)) + SIDE_ROOM;
  const top = Math.min(...boxes.map((b) => b.y)) - HEAD_ROOM;
  const bottom = Math.max(...boxes.map((b) => b.y + b.h)) + FOOT_ROOM;
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/**
 * The part of the scene to show in a `size` screen so that `land` lies whole inside `room`,
 * centred, as large as it fits but never showing less than `minViewW` scene units across.
 */
export function roomCrop(
  land: Box,
  room: Rect,
  size: { w: number; h: number },
  minViewW: number,
): Box {
  const scale = Math.min(
    (room.right - room.left) / land.w,
    (room.bottom - room.top) / land.h,
    size.w / minViewW,
  );
  const w = size.w / scale;
  const h = size.h / scale;
  return {
    x: land.x + land.w / 2 - (room.left + room.right) / 2 / scale,
    y: land.y + land.h / 2 - (room.top + room.bottom) / 2 / scale,
    w,
    h,
  };
}

export interface IslandRoom {
  size: { w: number; h: number };
  room: Rect;
  /** The column's width as it is drawn, in px (decorate mode's tray pages to it). */
  column: number;
  /**
   * Px from the top under which the shore may show: below the top row and the column's header
   * (`data-shore-clear`), with the margin, so no caption ever lies over the cloud bank.
   */
  shore: number;
  /**
   * Px from the top over which the sea's wave bands may not start: under the lowest button or
   * caption of the bottom row and the column, with the margin, so no band runs through one.
   */
  foot: number;
}

/** Px kept between the land's box and the controls around it. */
const MARGIN = 8;
/** How far a button's ring and ledge reach past its box (the "more" button's, the widest). */
const RING = 6;

const sameRoom = (a: IslandRoom | null, b: IslandRoom) =>
  a !== null &&
  a.column === b.column &&
  a.shore === b.shore &&
  a.foot === b.foot &&
  a.size.w === b.size.w &&
  a.size.h === b.size.h &&
  a.room.left === b.room.left &&
  a.room.top === b.room.top &&
  a.room.right === b.room.right &&
  a.room.bottom === b.room.bottom;

/**
 * The room the controls leave for the land, measured inside `home` now and again whenever the
 * screen or one of the controls changes size, or `key` changes.
 */
export function useIslandRoom(
  home: RefObject<HTMLElement | null>,
  key: unknown,
): IslandRoom | null {
  const [measured, setMeasured] = useState<IslandRoom | null>(null);
  const measure = useCallback(() => {
    const el = home.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    const rects = (side: string) =>
      Array.from(el.querySelectorAll(`[data-room="${side}"]`))
        .map((n) => n.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0);
    const room: Rect = {
      left: Math.max(0, ...rects('left').map((r) => r.right - box.left)) + MARGIN,
      top: Math.max(0, ...rects('top').map((r) => r.bottom - box.top)) + MARGIN,
      right: Math.min(box.width, ...rects('right').map((r) => r.left - box.left)) - MARGIN,
      bottom: Math.min(box.height, ...rects('bottom').map((r) => r.top - box.top)) - MARGIN,
    };
    const next: IslandRoom = {
      size: { w: box.width, h: box.height },
      room,
      column: Math.max(0, ...rects('right').map((r) => r.width)),
      shore:
        Math.max(
          0,
          ...rects('top').map((r) => r.bottom - box.top),
          ...Array.from(el.querySelectorAll('[data-shore-clear]'))
            .map((n) => n.getBoundingClientRect())
            .filter((r) => r.height > 0)
            .map((r) => r.bottom - box.top),
        ) + MARGIN,
      foot:
        Math.max(
          0,
          ...Array.from(
            el.querySelectorAll(
              ':is([data-room="bottom"], [data-room="right"]) :is(button, .ni-caption)',
            ),
          )
            .filter((n) => getComputedStyle(n).visibility !== 'hidden')
            .map((n) => n.getBoundingClientRect().bottom - box.top),
        ) +
        RING +
        MARGIN,
    };
    setMeasured((prev) => (sameRoom(prev, next) ? prev : next));
  }, [home]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` is what else moves the controls
  useLayoutEffect(() => {
    measure();
    const el = home.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const n of el.querySelectorAll('[data-room]')) observer.observe(n);
    return () => observer.disconnect();
  }, [measure, key]);
  return measured;
}

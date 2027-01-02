// Side panels for the rooms the usual one (layout.ts sideNeed) leaves too little mat in: 960 × 600 in
// kindergarten, and portrait (#331). DOM-free, unit-tested.
import type { PieceKind } from '@number-island/engine';
import { TARGET_GAP_PX } from '../../tokens/tokens';
import type { WidgetRoom } from '../kit/room';
import {
  type MatLayout,
  modelSizes,
  type PlanInput,
  planMat,
  SIDE_PX,
  type SideSizes,
  type SideSpec,
} from './layout';

/**
 * How the panel's three parts lie:
 * - `stack`: the goal and chips over the tray, over "check";
 * - `cols`: the goal and chips over "check", the tray's one column of piles beside them;
 * - `rows`: the goal and chips two to a row, over the tray and "check" side by side;
 * - `below`: under the mat, which gets the whole width: the goal and chips in one row, then the
 *   tray and "check" side by side.
 * The first three draw the piles at the minimum target under a lower tray head, where a piece is put
 * back by a tap: 44 px, and up to the usual 60 px where the room leaves them.
 */
export type PanelShape = 'stack' | 'cols' | 'rows' | 'below';
const SHAPES: readonly PanelShape[] = ['stack', 'cols', 'rows', 'below'];

/** The tray's padding over, under and beside its piles (base-ten-build.css, `data-shape`). */
const TRAY_X = 10;
const TRAY = { low: { top: 44, bottom: 12 }, usual: { top: 60, bottom: 14 } } as const;
const PILE_GAP = { x: TARGET_GAP_PX, y: TARGET_GAP_PX };
/** Between the panel's parts (base-ten-build.css `.ni-btb__side`). */
const PART_GAP = 14;

/** The panel's box in `shape`, with the parts as the browser draws them (or the model's sizes). */
export function shapeSize(spec: SideSpec, shape: PanelShape): { w: number; h: number } {
  const s: SideSizes = spec.sizes ?? modelSizes(spec);
  const low = shape !== 'below';
  const min = spec.k ? SIDE_PX.k.min : SIDE_PX.g1.pile;
  // A pile with a stock tag keeps its size: the tag needs it.
  const plain = low && !spec.piles.some(Boolean);
  const pileW = plain ? Math.min(s.pileW, min) : s.pileW;
  const tileH = s.tileH.map((h) => (plain ? Math.min(h, min) : h));
  const pad = low ? TRAY.low : TRAY.usual;
  const n = tileH.length;
  const across = shape === 'rows' || shape === 'below';
  const tray = {
    w: 2 * TRAY_X + (across ? n * pileW + Math.max(0, n - 1) * PILE_GAP.x : n > 0 ? pileW : 0),
    h:
      pad.top +
      pad.bottom +
      (across
        ? Math.max(0, ...tileH)
        : tileH.reduce((a, h) => a + h, 0) + Math.max(0, n - 1) * PILE_GAP.y),
  };
  const cells = [
    ...(s.goal ? [{ w: s.goal.w, compactW: s.goal.compactW, h: s.goal.h }] : []),
    ...s.chips,
  ];
  const gaps = (k: number) => Math.max(0, k - 1) * TARGET_GAP_PX;
  const ask = { w: 0, h: 0 };
  if (shape === 'below') {
    ask.w = cells.reduce((a, c) => a + c.w, 0) + gaps(cells.length);
    ask.h = Math.max(0, ...cells.map((c) => c.h));
  } else if (shape === 'rows' && cells.length >= 2) {
    const side = (r: number) =>
      Math.max(0, ...cells.filter((_, i) => i % 2 === r).map((c) => c.compactW));
    ask.w = side(0) + TARGET_GAP_PX + side(1);
    for (let i = 0; i < cells.length; i += 2) {
      ask.h += (i > 0 ? TARGET_GAP_PX : 0) + Math.max(...cells.slice(i, i + 2).map((c) => c.h));
    }
  } else {
    ask.w = Math.max(0, ...cells.map((c) => c.w));
    ask.h = cells.reduce((a, c) => a + c.h, 0) + gaps(cells.length);
  }
  const over = (h: number) => (cells.length > 0 ? ask.h + PART_GAP + h : h);
  const check = { w: s.checkW, h: s.checkH };
  const size =
    shape === 'stack'
      ? { w: Math.max(ask.w, tray.w, check.w), h: over(tray.h + PART_GAP + check.h) }
      : shape === 'cols'
        ? { w: Math.max(ask.w, check.w) + PART_GAP + tray.w, h: Math.max(over(check.h), tray.h) }
        : {
            w: Math.max(ask.w, tray.w + PART_GAP + check.w),
            h: over(Math.max(tray.h, check.h)),
          };
  return { w: Math.ceil(size.w), h: Math.ceil(size.h) };
}

/** The widget's layout for one way to lay out the panel: what planMat and the move guard ask. */
export interface Arrangement {
  /** Null: the usual panel (layout.ts sidePlan). */
  shape: PanelShape | null;
  input: PlanInput;
  /** `below` only: the mat's own height (px), its frame and header included. */
  matHeight?: number;
  /** The other shapes: the tray head's height (px). */
  head?: number;
}

export interface ArrangeInput {
  /** The mat's geometry; its `height` follows from the room here. */
  mat: PlanInput['mat'];
  spec: SideSpec;
  /** The usual panel's narrowest width (px). */
  min: number;
  /** The widget's height (px) in the room it has now (the width is the mat's). */
  height: number;
  /** The smallest room the item has had in this orientation (useSmallestRoom), both as above. */
  smallest: { width: number; height: number };
  /** The most the mat grows to (px). */
  matMax: number;
  /** What the mat's frame, header and padding take of its height (px). */
  chrome: number;
}

/** The usual panel (layout.ts sidePlan) as it lies `side` px tall, beside a mat in `room`. */
function usualPanel(
  i: ArrangeInput,
  side: number,
  room: { width: number; height: number },
  bare = false,
): Arrangement {
  const height = Math.min(i.matMax, room.height) - i.chrome;
  return {
    shape: null,
    input: {
      mat: { ...i.mat, width: room.width, height, ...(bare ? { bare } : {}) },
      side: { spec: { ...i.spec, height: Math.min(i.matMax, side) }, min: i.min },
    },
  };
}

/** The panel's shapes that fit the room. */
function shapedPanels(i: ArrangeInput): Arrangement[] {
  return SHAPES.flatMap((shape): Arrangement[] => {
    const size = shapeSize(i.spec, shape);
    const below = shape === 'below';
    const matHeight = Math.min(i.matMax, below ? i.height - size.h - i.mat.gap : i.height);
    if (size.h > i.height || (below && size.w > i.mat.width)) return [];
    return [
      {
        shape,
        ...(below
          ? { matHeight }
          : { head: Math.min(TRAY.usual.top, Math.floor(TRAY.low.top + i.height - size.h)) }),
        input: {
          mat: {
            ...i.mat,
            bare: true,
            height: matHeight - i.chrome,
            ...(below ? { gap: 0 } : {}),
          },
          side: { fixed: below ? 0 : size.w },
        },
      },
    ];
  });
}

/**
 * The arrangement for an item whose mat starts at `counts` (and leads through `mat.path`): the
 * usual panel wherever it leaves the pieces their floor, else the shape that draws them largest.
 * It depends on the item and the room, never on what the child has put on the mat, so no part
 * changes places while the child builds. A room that grew keeps the usual panel of the smallest one
 * (useSmallestRoom), if the pieces had their floor beside it there too: a shape has none to keep.
 */
export function arrange(
  i: ArrangeInput,
  kinds: readonly PieceKind[],
  counts: Readonly<Record<PieceKind, number>>,
): Arrangement {
  const plan = (a: Arrangement): MatLayout => planMat(a.input, kinds, counts).layout;
  const { smallest } = i;
  const room = { width: i.mat.width, height: i.height };
  const kept = usualPanel(i, smallest.height, room);
  if (plan(kept).fits && plan(usualPanel(i, smallest.height, smallest)).fits) return kept;
  const usual = usualPanel(i, room.height, room);
  if (plan(usual).fits) return usual;
  const bare = usualPanel(i, room.height, room, true);
  if (plan(bare).fits) return bare;
  let best: { a: Arrangement; u: number } | null = null;
  for (const a of shapedPanels(i)) {
    const l = plan(a);
    if (l.fits && l.u > (best?.u ?? 0)) best = { a, u: l.u };
  }
  return best?.a ?? usual;
}

/** In kindergarten the play screen's header grows by this much (px) when an answer is right (06 §1). */
export const RIGHT_ANSWER_PX = 6;

/** A room measured while the window had this size, and how it was planned for. */
export interface Planned {
  /** The height to plan for. */
  height: number;
  /** The room's own height and the window's size then. */
  room: number;
  window: WidgetRoom;
  /** How much of the room kept free for a right answer's header that header has taken (px). */
  taken: number;
}

/**
 * The height to plan for in a room `room` px tall, after the one planned for `last`. The room a
 * right answer's taller header will take (`grows`, px) is left free, so no piece changes size when
 * it does. Once it has, the room is already without it and nothing more is left free: in a window
 * of the same size, a room that gets lower while the item is locked (the answer is judged, the
 * prompt plays) gave that much to the header, and one that gets higher got it back. A window resized
 * while the item is locked changes the room, not what the header has.
 */
export function plannedHeight(
  last: Planned | null,
  room: number,
  window: WidgetRoom,
  locked: boolean,
  grows: number,
): Planned {
  if (!Number.isFinite(room)) return { height: room, room, window, taken: 0 };
  const same =
    last !== null &&
    Number.isFinite(last.room) &&
    last.window.width === window.width &&
    last.window.height === window.height;
  let taken = last && (locked || same) ? last.taken : 0;
  if (same) {
    const moved = Math.min(grows, Math.max(0, taken + last.room - room));
    taken = locked ? moved : Math.min(taken, moved);
  }
  return { height: room - (grows - taken), room, window, taken };
}

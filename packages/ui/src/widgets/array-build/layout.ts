/**
 * Pure layout for the array-build widget (03 §5.5; 06 §1: container-relative). The array is a
 * grid of square cells of one pitch `p`; each cell holds one sprite in a box of `spriteBox(p)`,
 * drawn at the kit's ITEM_DRAW_SCALE, so neighbours never touch. A cell is never under MIN_PITCH:
 * the drawn sprite is then at least 22 px wide (kit MIN_ITEM_PX).
 *
 * The cells are a picture. What a child touches is the work pad's buttons and the board as one
 * surface (kit gridWork).
 */

import { type AgeMode, MIN_TARGET_PX } from '../../tokens/tokens';
import { overflow, type Size } from '../kit/arrange';
import { ITEM_DRAW_SCALE, MIN_ITEM_PX } from '../kit/fives';
import { padBox, panelBox, planWork, type WorkPlan } from '../kit/gridWork';
import { type EntryLayout, entryGroups, entrySize, padParts } from '../kit/NumberEntry';
import {
  ACT_GAP_X,
  ACT_GAP_Y,
  type AskPlan,
  actionsSize,
  buildRoom,
  planAsk,
  STEP_GAP,
  STEPPER_MAX,
  stepperSize,
} from '../kit/twoStep';

/** A sprite's box is this share of its cell. */
export const SPRITE_SHARE = 0.86;
export const spriteBox = (p: number): number => Math.floor(p * SPRITE_SHARE);
/** The smallest cell: its sprite box is the kit's smallest countable item (26 px). */
export const MIN_PITCH = Math.ceil(MIN_ITEM_PX / SPRITE_SHARE);
/** The largest cell: a tiny array does not turn into posters. */
export const MAX_PITCH: Readonly<Record<AgeMode, number>> = { k: 112, 'g1-up': 93 };
type Box4 = readonly [number, number, number, number];
/**
 * Where each drawing an array uses paints in its 64-unit square (left, top, right, bottom): the
 * kit's felt drawings, measured in the browser on their painted shapes and strokes (each stroke
 * in its own shape's units: the crab is drawn in a group scaled to 0.61), in the kit's detail
 * tiers (kit.css): `edged` for a sprite box under EDGE_UNTIL px (a 3-unit edge round the
 * silhouette), `full` from there up. The drawings are shared (kit sprites) and are not changed
 * here; some sit off their square's centre (the crab 7.5 units low, the shell 3 low, the fish 3
 * high, the leaf 2 left), and at the counters' pitch the crab's legs met the board's border under
 * the bottom row (#266 evidence).
 */
export const ART_BOX: Readonly<Record<string, { edged: Box4; full: Box4 }>> = {
  crab: { edged: [4.98, 14.79, 59.02, 64.36], full: [6.01, 15.71, 57.99, 63.33] },
  shell: { edged: [4.45, 7.89, 59.55, 61.5], full: [5.15, 8.59, 58.85, 60.8] },
  fish: { edged: [3.5, 5.12, 58.5, 52.5], full: [4.2, 5.82, 57.8, 51.8] },
  pebble: { edged: [8.5, 6.5, 55.5, 57.5], full: [10, 8, 54, 56] },
  leaf: { edged: [5.8, 6.5, 55.68, 58.2], full: [5.8, 8, 54.18, 58.2] },
};
/** The kit's felt drawings lose their edge from this sprite width up (kit.css, `min-width: 48px`). */
export const EDGE_UNTIL = 48;
/**
 * What a drawing leaves clear on each side of its cell, a share of the cell (#266): 1.2 px at the
 * floor's 31 px pitch, 3.7 px at a 93 px one; neighbours keep twice that between them, and the
 * outer rows and columns at least that from the rectangle's edge (the picture's border, 2 px more).
 */
export const ART_CLEAR = 0.04;

/**
 * How a drawing in a sprite box `size` px wide is placed in its cell so that what it paints is
 * centred there and leaves ART_CLEAR on every side: `k` scales it (1 where it already does; the
 * crab is drawn at 0.97 with its edge and unscaled without it, the shell and the fish at 0.96
 * with their edge and 0.98 without),
 * and `x`, `y` move it, as a share of its sprite box (its svg's `translate`, not scaled by the
 * kit's ITEM_DRAW_SCALE). A drawing not measured here stays as the kit draws it.
 */
export function artShift(sprite: string, size: number): { x: number; y: number; k: number } {
  const tiers = ART_BOX[sprite];
  if (!tiers) return { x: 0, y: 0, k: 1 };
  const [l, t, r, b] = size < EDGE_UNTIL ? tiers.edged : tiers.full;
  // The drawn size as a share of the cell: 64 units are the sprite box, drawn ITEM_DRAW_SCALE wide.
  const drawn = (units: number) => (units / 64) * ITEM_DRAW_SCALE * SPRITE_SHARE;
  const k = Math.min(1, (1 - 2 * ART_CLEAR) / drawn(Math.max(r - l, b - t)));
  const share = (centre: number) => ((32 - centre) / 64) * ITEM_DRAW_SCALE * k;
  return { x: share((l + r) / 2), y: share((t + b) / 2), k };
}

/** The board's border and padding, each side. */
export const FRAME = 4;
/** How far a split pulls the two parts of the array apart. */
export const SPLIT_SPACE = 18;

export type ArrayMode = 'build-dims' | 'build-total' | 'read' | 'split' | 'new-way';

export interface ArrayShape {
  mode: ArrayMode;
  maxRows: number;
  maxCols: number;
  rows?: number;
  cols?: number;
}

/** Whether the child builds the rectangle (the board shows every cell it may use). */
export const builds = (mode: ArrayMode): boolean =>
  mode === 'build-dims' || mode === 'build-total' || mode === 'new-way';

/** The cells the board draws: the whole board to build on, else the array as given. */
export function boardCells(c: ArrayShape): { rows: number; cols: number } {
  return builds(c.mode)
    ? { rows: c.maxRows, cols: c.maxCols }
    : { rows: c.rows ?? 1, cols: c.cols ?? 1 };
}

/** The work pad: four arrows to build (an inverted T), two to move the split line. */
export function padFor(mode: ArrayMode): { cols: number; rows: number } {
  if (builds(mode)) return { cols: 3, rows: 2 };
  return mode === 'split' ? { cols: 2, rows: 1 } : { cols: 0, rows: 0 };
}

const extraFor = (mode: ArrayMode): Size => ({
  w: 2 * FRAME + (mode === 'split' ? SPLIT_SPACE : 0),
  h: 2 * FRAME,
});

/** The step with the board and its pad (the build step; `room` is the kit's `buildRoom`). */
export function workPlan(c: ArrayShape, room: Size, ageMode: AgeMode): WorkPlan {
  const cells = boardCells(c);
  return planWork({
    room,
    ageMode,
    pad: padFor(c.mode),
    head: c.mode === 'new-way',
    cols: cells.cols,
    rows: cells.rows,
    extra: extraFor(c.mode),
    minCell: MIN_PITCH,
    maxCell: MAX_PITCH[ageMode],
  });
}

/** The ask step's picture of the array in `box`: no pad, nothing to touch. */
export function picturePlan(c: ArrayShape, box: Size, ageMode: AgeMode): WorkPlan {
  const cells = boardCells(c);
  return planWork({
    room: box,
    ageMode,
    pad: { cols: 0, rows: 0 },
    head: false,
    cols: cells.cols,
    rows: cells.rows,
    extra: extraFor(c.mode),
    minCell: MIN_PITCH,
    maxCell: MAX_PITCH[ageMode],
  });
}

/** How well the array reads in `box`: its cell's pitch, or 0 where it cannot be drawn legibly. */
const pictureScoreFor = (c: ArrayShape, ageMode: AgeMode) => (box: Size) => {
  const p = picturePlan(c, box, ageMode);
  return p.fits ? p.cell : 0;
};

/** The ask step's actions: Back and Check after a split, Check alone for a picture to read. */
const askActions = (mode: ArrayMode): 1 | 2 => (mode === 'read' ? 1 : 2);

/** Three digits and a caret at 48 px plus the slate's border and padding (array-build.css). */
export const SLATE_WIDTH = 120;
type ArrayAskPlan = AskPlan & { narrowSlate?: boolean };

/**
 * Keep the kit's entry where it leaves a readable picture. In short kindergarten rooms the 4 × 3
 * pad with Back and Check under the regular three-digit slate leaves only 245 px at 960 × 600.
 * Use the same controls with the smaller slate: 342 px remain, enough even for a 10 × 10 split.
 */
export function askPlanFor(
  c: ArrayShape,
  max: number,
  room: Size,
  button: Size,
  ageMode: AgeMode,
): ArrayAskPlan {
  const standard = planAsk({
    ageMode,
    max,
    button,
    actions: askActions(c.mode),
    room,
    // Only past the stepper's answers: up to STEPPER_MAX the one-more / one-less stepper already
    // leaves the array a larger picture than the short pad would.
    shortPad: max > STEPPER_MAX,
    pictureScore: pictureScoreFor(c, ageMode),
  });
  if (standard.picture || ageMode !== 'k' || max <= STEPPER_MAX) return standard;

  const pad = padParts(max, true, ageMode, '4x3');
  const acts = actionsSize(button, askActions(c.mode), 'column');
  const height = Math.max(pad.keys.h, MIN_TARGET_PX[ageMode] + ACT_GAP_Y + acts.h);
  const width = Math.max(SLATE_WIDTH, acts.w) + pad.gap + pad.keys.w;
  const picture = { w: room.w - width - STEP_GAP, h: room.h };
  if (height > room.h || !picturePlan(c, picture, ageMode).fits) return standard;
  return {
    arrangement: 'row',
    entry: shortPad('4x3', 'beside', true),
    stepper: false,
    act: 'aside',
    narrowSlate: true,
    picture,
    fits: true,
  };
}

// ---------- portrait: one column (06 §1; #266) ----------

/**
 * Whether the widget's room is a portrait one (taller than wide, as measured: a tablet held
 * upright). A host that grows with its content has no height to compare and stays landscape.
 */
export const isPortrait = (room: { width: number; height: number } | null): boolean =>
  room !== null && Number.isFinite(room.height) && room.height > room.width;

/**
 * The height a plan keeps in hand for the top bar, which grows above the widget while an item is
 * on screen; in portrait only. Kindergarten's bar grows by 6 px for acceptance's Next button.
 * Where the guide's bubble shows words (text labels) a hint's longer line adds a line to the bar:
 * 24 px for MUL.08.t2, 31.2 px at most (PUZ.08.t1), measured at 800 × 1280 on seeds 1 to 9.
 * Landscape keeps nothing in hand, as before #266: a reserve there makes every picture smaller and
 * moves it below the centre (kindergarten at 1280 × 800: a 6 × 6 picture to read 18 px smaller and
 * 13 px lower), and would cost grade 1+'s smallest area (906 × 373) its picture of the array.
 */
export const barReserve = (textLabels: boolean, portrait: boolean): number =>
  portrait ? (textLabels ? 36 : 8) : 0;

/**
 * The room a plan is made for (`reserve` less than the room's height), kept while the room keeps
 * its width and its height stays within `kept.h` and `kept.h + 2 × reserve`: a hint shrinks the
 * room by up to `reserve`, acceptance can shorten the bar below the prompt's, and the counters
 * keep their pitch through both. A new width, or a height outside that band, plans afresh; so does
 * `kept` null (no plan yet at this width). A room without a height (a host that grows with
 * its content) is planned as it is: no bar grows into it.
 */
export function keptPlanRoom(kept: Size | null, room: Size, reserve: number): Size {
  if (!Number.isFinite(room.h)) return room;
  if (kept && kept.w === room.w && room.h >= kept.h && room.h - kept.h <= 2 * reserve) {
    return kept;
  }
  return { w: room.w, h: room.h - reserve };
}

/** How many widths `rememberRoom` keeps a room for: the two orientations and a little more. */
const REMEMBERED_WIDTHS = 4;

/**
 * Remembers `room` as the kept room for its width, so a turn of the tablet and back plans for the
 * room it had before the turn (the bar can be a little taller for a moment while a turn settles,
 * and a plan made then would move the board). Only the latest few widths are kept.
 */
export function rememberRoom(rooms: Map<number, Size>, room: Size): void {
  rooms.delete(room.w);
  rooms.set(room.w, room);
  while (rooms.size > REMEMBERED_WIDTHS) {
    const oldest = rooms.keys().next().value;
    if (oldest === undefined) break;
    rooms.delete(oldest);
  }
}

/**
 * Whether an item's plans fit: the board at its floor for a step that builds (or places a split
 * line), and a legible picture beside its answer control for a step that asks.
 */
export function plansFit(mode: ArrayMode, p: { plan: WorkPlan; askPlan: AskPlan }): boolean {
  const asks = mode === 'read' || mode === 'split';
  return (
    (mode === 'read' || p.plan.fits) && (!asks || (p.askPlan.fits && p.askPlan.picture !== null))
  );
}

/**
 * The room to plan for: the kept room (`keptPlanRoom`), unless the reserve costs the item a layout
 * that the measured room holds (#266 review: in kindergarten at 960 × 610 the 8 px reserve ruled
 * out the pad that leaves a 9 × 9 split array its picture). Then the measured room, kept the same
 * way: a taller bar then re-plans, which beats an answer step without its array.
 */
export function chooseRoom(
  kept: Size | null,
  room: Size,
  reserve: number,
  fits: (r: Size) => boolean,
): Size {
  const r = keptPlanRoom(kept, room, reserve);
  if (r.h < room.h && !fits(r) && fits(room)) return { w: room.w, h: room.h };
  return r;
}

/**
 * The build step in portrait: the board across the room's width at the top, the work pad (and its
 * note) under it, and the step's action (Check, or Next before a split's answer) on its own row,
 * centred under the pad. The cells get what the width and the height left under the pad allow,
 * never less than MIN_PITCH nor more than MAX_PITCH. The pitch depends on the board's cells (the
 * whole board to build on, maxRows × maxCols, or the array as given), never on the rectangle
 * built, so building, a hint and acceptance draw every sprite at one size in one place. `width`
 * and `height` are the column's.
 */
export function portraitWorkPlan(
  c: ArrayShape,
  room: Size,
  button: Size,
  ageMode: AgeMode,
): WorkPlan {
  const pad = padFor(c.mode);
  const panel = panelBox(padBox(ageMode, pad.cols, pad.rows), c.mode === 'new-way');
  const extra = extraFor(c.mode);
  const under = STEP_GAP + panel.h + STEP_GAP + button.h;
  const cells = boardCells(c);
  const cols = Math.max(1, cells.cols);
  const rows = Math.max(1, cells.rows);
  const fit = Math.floor(
    Math.min((room.w - extra.w) / cols, (room.h - under - extra.h) / rows, MAX_PITCH[ageMode]),
  );
  const cell = Math.max(MIN_PITCH, fit);
  const floor = MIN_TARGET_PX[ageMode];
  const board = {
    w: Math.max(cols * cell + extra.w, floor),
    h: Math.max(rows * cell + extra.h, floor),
  };
  const width = Math.max(board.w, panel.w, button.w);
  const height = board.h + under;
  return {
    cell,
    panel,
    board,
    width,
    height,
    fits: fit >= MIN_PITCH && width <= room.w && height <= room.h,
  };
}

/**
 * The ask step's actions in portrait: one row under the answer control, Check in its middle
 * (centred under the answer), Back left of it, and the same room kept free right of it so Check
 * stays centred under the answer.
 */
export const portraitActionsWidth = (button: Size, actions: 1 | 2): number =>
  actions === 2 ? 3 * button.w + 2 * ACT_GAP_X : button.w;

/**
 * The kit's short pads (`planAsk` with `shortPad`): first with the age mode's big keys, then with
 * compact keys at its target. A plan takes compact keys only where they give the array a larger
 * picture: where the picture is already as large as it is drawn (MAX_PITCH), the big keys stay
 * (#266 evidence: kindergarten keys went from 92 to 80 px under a 5 × 5 picture at its largest).
 */
const shortPad = (
  padShape: 'rows' | '4x3',
  padLayout: 'above' | 'beside',
  compact: boolean,
): EntryLayout => ({
  kind: 'pad',
  columns: 0,
  compact,
  padLayout,
  padShape,
});
const SHORT_PADS: readonly EntryLayout[] = [false, true].flatMap((compact) => [
  shortPad('4x3', 'beside', compact),
  shortPad('4x3', 'above', compact),
  shortPad('rows', 'beside', compact),
]);

/** Whether key `a` sorts strictly before `b` (entry by entry). */
function sortsBefore(a: readonly number[], b: readonly number[]): boolean {
  for (let i = 0; i < a.length; i += 1) {
    const d = (a[i] as number) - (b[i] as number);
    if (d !== 0) return d < 0;
  }
  return false;
}

/**
 * The ask step in portrait: the array above, the answer control under it, and the actions on their
 * own row under the answer (`portraitActionsWidth`). Every answer control keeps its targets. A
 * legible picture wins over none; the one-more / one-less stepper is a last resort (portrait is not
 * the short room it is for); then the larger picture, the room's spare height going to the array
 * rather than to a taller answer control; then, as in the kit's `planAsk`, the numeral tray over
 * the compact tray over the pad. `act` is `row`, `arrangement` `stack`.
 */
export function portraitAskPlan(
  c: ArrayShape,
  max: number,
  room: Size,
  button: Size,
  ageMode: AgeMode,
): AskPlan {
  const actsW = portraitActionsWidth(button, askActions(c.mode));
  const score = pictureScoreFor(c, ageMode);
  const groups: (EntryLayout | null)[][] = [
    ...entryGroups(max),
    ...(max > STEPPER_MAX ? [[...SHORT_PADS]] : []),
    ...(max <= STEPPER_MAX ? [[null]] : []),
  ];
  let best: { plan: AskPlan; key: number[] } | null = null;
  let least: { plan: AskPlan; over: number } | null = null;
  for (const [g, group] of groups.entries()) {
    for (const entry of group) {
      const stepper = entry === null;
      const e = entry ? entrySize(max, entry, ageMode) : stepperSize(ageMode);
      const fixed: Size = { w: Math.max(e.w, actsW), h: e.h + STEP_GAP + button.h };
      const box: Size = { w: room.w, h: room.h - fixed.h - STEP_GAP };
      const over = overflow(fixed, room);
      const plan = (picture: Size | null): AskPlan => ({
        arrangement: 'stack',
        entry,
        stepper,
        act: 'row',
        picture,
        fits: over === 0,
      });
      if (over > 0) {
        if (!least || over < least.over) least = { plan: plan(null), over };
        continue;
      }
      const s = box.w > 0 && box.h > 0 ? score(box) : 0;
      const key = [s > 0 ? 0 : 1, stepper ? 1 : 0, -s, g];
      if (!best || sortsBefore(key, best.key)) best = { plan: plan(s > 0 ? box : null), key };
    }
  }
  if (best) return best.plan;
  if (least) return least.plan;
  throw new Error('no answer layout');
}

// ---------- the widget's plans ----------

/**
 * The widget's two plans for the room it plans for (`room`, already less any reserve): the build
 * step (the board and its pad; in landscape left of the action column, the kit's `buildRoom`) and
 * the ask step (the picture and its answer control). Portrait puts each in one column. The widget
 * and the tests that check its sizes against a measured room both plan through this.
 */
export function plansFor(
  c: ArrayShape,
  answerMax: number,
  room: Size,
  button: Size,
  ageMode: AgeMode,
  portrait: boolean,
  awaitingCheck = true,
): { plan: WorkPlan; askPlan: ArrayAskPlan } {
  // Next adds 6 px to the kindergarten header. If it would force a narrow slate, use that
  // arrangement from the first digit so the picture and keys never trade sides on acceptance.
  const ask = portrait ? portraitAskPlan : askPlanFor;
  let askPlan: ArrayAskPlan = ask(c, answerMax, room, button, ageMode);
  if (
    !portrait &&
    ageMode === 'k' &&
    awaitingCheck &&
    !builds(c.mode) &&
    askPlan.picture &&
    !askPlan.narrowSlate
  ) {
    const accepted = askPlanFor(c, answerMax, { ...room, h: room.h - 6 }, button, ageMode);
    if (accepted.narrowSlate) askPlan = accepted;
  }
  return {
    plan: portrait
      ? portraitWorkPlan(c, room, button, ageMode)
      : workPlan(c, buildRoom(room, button), ageMode),
    askPlan,
  };
}

/**
 * Left edge of column `c` when a split after column `split` opens a gap of SPLIT_SPACE. Columns
 * after the split move right; with no split the space waits at the right end.
 */
export function columnX(c: number, pitch: number, split: number | null): number {
  return c * pitch + (split !== null && c >= split ? SPLIT_SPACE : 0);
}

/** Where the split line stands when it sits after column `at` (the middle of the opened gap). */
export function splitX(at: number, pitch: number): number {
  return at * pitch + SPLIT_SPACE / 2;
}

export interface Dims {
  rows: number;
  cols: number;
}

/** Intermediate rectangles for the demo's drag: one step per cell of the longer move. */
export function cornerPath(from: Dims, to: Dims): Dims[] {
  const start = from.rows === 0 || from.cols === 0 ? { rows: 1, cols: 1 } : from;
  const steps = Math.max(1, Math.abs(to.rows - start.rows), Math.abs(to.cols - start.cols));
  const out: Dims[] = [];
  for (let i = 1; i <= steps; i += 1) {
    const f = i / steps;
    out.push({
      rows: Math.round(start.rows + (to.rows - start.rows) * f),
      cols: Math.round(start.cols + (to.cols - start.cols) * f),
    });
  }
  if (start !== from) out.unshift(start);
  return out;
}

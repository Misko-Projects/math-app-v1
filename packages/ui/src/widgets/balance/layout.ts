// The balance's picture, as pure arithmetic (06 §1: the widget plans from its measured room).
//
// Two pans side by side on a beam. A pan shows its side's terms: groups of sprites in fives,
// number tiles (a numeral, the box, a letter) and operation signs, in one row when that fits and
// stacked otherwise. In `make-equal` a pan also has a zone beside its terms, on the same tray, for
// the units the child adds (rows of five that fill from the tray up, next to the terms), with room
// for all the pan can still take, so adding one moves and resizes nothing; and under each pan sit its two buttons (take one off, add one). Both pans
// use one sprite size, one tile size and one box.
//
// Everything is in CSS px. `planScale` keeps the largest picture that fits the box it is given
// (`fits: false` at the smallest otherwise); `planBalance` is the whole widget's plan for a room.
//
// A riddle (PUZ.05, a `clue` set) stacks two balances in the picture's box: the clue, level and
// still (no room to tip), over the question. Only a riddle spaces its drawings RIDDLE_GAP_PX
// apart (things, signs and tiles); every other balance keeps its spacing.

import {
  BALANCE_PAN_MAX,
  type BalanceTerm,
  balanceEntryMax,
  sideValue,
} from '@number-island/engine';
import type { WidgetConfigOf } from '@number-island/shared';
import { type AgeMode, TARGET_GAP_PX, TARGET_PX } from '../../tokens/tokens';
import type { Size } from '../kit/arrange';
import { fivesGrid, ITEM_DRAW_SCALE, MIN_ITEM_PX } from '../kit/fives';
import { type AskPlan, planAsk } from '../kit/twoStep';

export { fivesCell, MIN_ITEM_PX } from '../kit/fives';

/** What a pan shows, in reading order. */
export type PanPart =
  /** A group of `n` sprites. */
  | { kind: 'objects'; n: number }
  /** A tile of `chars` characters at numeral size (a number, the box, a letter). */
  | { kind: 'tile'; chars: number }
  | { kind: 'op' }
  /** `make-equal`: room for `cap` units the child may add (beside the terms, on the tray). */
  | { kind: 'zone'; cap: number };

/** A tile at its smallest: 32 px numerals (05 §11) with room round them. */
export const TILE_H = 56;
export const NUMERAL_PX = 32;
export const tileWidth = (chars: number) => 32 + 22 * Math.max(1, chars);
/** An operation sign's box at its smallest. */
export const OP_PX = 32;
/** Tiles and signs grow with the room, up to this many times their smallest size. */
export const TILE_ZOOM_MAX = 1.75;
/** Between the parts of a pan. */
export const PART_GAP = 10;
/** The child's units stand in rows of five beside the pan's terms. */
export const ZONE_COLS = 5;
/** Between the two pans (wider where the stand shows between the two pairs of buttons). */
export const PAN_GAP = 24;
export const BUTTONS_PAN_GAP = 48;
/** A pan's tray under its contents, and the room inside the pan round them. */
export const TRAY_H = 14;
export const PAN_PAD = 8;
/** How far a pan moves down (the other up) when the beam tips. */
export const TILT_PX = 10;
/** The beam and the stand under the trays, when no buttons sit there. */
export const STAND_H = 48;
/** Under a button: its 6 px ledge, and the gap to the tray above it. */
const BUTTON_LEDGE = 6;
const BUTTON_GAP = 8;
/** The narrowest pan drawn. */
const PAN_MIN_W = 96;
/** The sizes tried, from the largest (1) to the smallest (0). */
const ZOOM_STEPS = 24;

/** A riddle: the least room between two drawings (things, signs, tiles) on a pan. */
export const RIDDLE_GAP_PX = 12;
/**
 * A riddle's gap between two cells of size `s`: a kit sprite is drawn ITEM_DRAW_SCALE times its
 * cell and takes at most 0.85 of that, so it reaches past its cell by up to 0.05 s a side.
 */
export const riddleGap = (s: number) =>
  RIDDLE_GAP_PX + Math.ceil(s * Math.max(0, ITEM_DRAW_SCALE * 0.85 - 1));
/** Between the clue balance and the question under it. */
export const RIDDLE_STACK_GAP = 16;
/** The clue's tag ("Clue"), on its stand under the left pan. */
export const CLUE_TAG_H = 32;

export interface ScaleInput {
  /** The box the picture may use. */
  w: number;
  h: number;
  left: readonly PanPart[];
  right: readonly PanPart[];
  ageMode: AgeMode;
  /** `make-equal`: two buttons under each pan. */
  buttons: boolean;
  /** The largest sprite cell (a few big things, or many small ones). */
  maxItem: number;
  /** A riddle's balance: its drawings RIDDLE_GAP_PX apart. */
  riddle?: boolean;
  /** The clue: drawn level and never tipped, so no room above or below for a tilt. */
  still?: boolean;
}

export interface ScaleLayout {
  fits: boolean;
  /** How large the picture is drawn: 0 (the smallest sprites and tiles) to 1 (the largest). */
  zoom: number;
  /** One sprite's cell. */
  s: number;
  /** Tiles and signs: this many times their smallest size. */
  tile: number;
  /** Sprites in a row of a group (5 or 10). */
  cols: number;
  /** Each pan's terms in one row, or stacked (a pan takes the row when it is narrow enough). */
  flow: Record<Side, 'row' | 'column'>;
  /** Each pan's zone: beside its terms on the tray, or stacked on top of them. */
  zone: Record<Side, ZoneAt>;
  /** One pan's box (its contents and the room round them); both pans are this size. */
  pan: Size;
  /** The room under the trays: the stand, or the buttons. */
  base: number;
  /** Between the two pans. */
  gap: number;
  /** The whole picture. */
  width: number;
  height: number;
  /** A riddle's balance only: the gap between two things, and between a pan's parts. */
  itemGap?: number;
  partGap?: number;
}

export type Side = 'left' | 'right';

/** Where a pan's zone stands: beside its terms on the tray, or stacked on top of them. */
export type ZoneAt = 'beside' | 'over';

interface Draw {
  s: number;
  tile: number;
  cols: number;
  flow: 'row' | 'column';
  zone: ZoneAt;
  /** A riddle: the gap between two things, and between two parts (else the kit's and PART_GAP). */
  itemGap?: number;
  partGap?: number;
}

/** A part's box as drawn (the widget draws tiles and signs with these). */
export const partSize = (p: PanPart, d: Draw): Size => {
  switch (p.kind) {
    case 'objects': {
      const g = fivesGrid(p.n, d.cols, d.s, d.itemGap);
      return { w: g.w, h: g.h };
    }
    case 'zone': {
      const g = fivesGrid(p.cap, d.zone === 'beside' ? ZONE_COLS : d.cols, d.s);
      return { w: g.w, h: g.h };
    }
    case 'tile':
      return { w: Math.round(tileWidth(p.chars) * d.tile), h: Math.round(TILE_H * d.tile) };
    case 'op':
      return { w: Math.round(OP_PX * d.tile), h: Math.round(OP_PX * d.tile) };
  }
};

const along = (sizes: readonly Size[], flow: 'row' | 'column', gap = PART_GAP): Size => {
  const real = sizes.filter((x) => x.w > 0 && x.h > 0);
  if (real.length === 0) return { w: 0, h: 0 };
  const gaps = (real.length - 1) * gap;
  return flow === 'row'
    ? { w: real.reduce((a, x) => a + x.w, gaps), h: Math.max(...real.map((x) => x.h)) }
    : { w: Math.max(...real.map((x) => x.w)), h: real.reduce((a, x) => a + x.h, gaps) };
};

/**
 * A pan's contents: its terms along the flow and the zone of the child's units, which fills from
 * the bottom up: beside the terms on the same tray (rows of five), or, where the pan is too
 * narrow for that, stacked directly on top of the terms.
 */
export function panContentSize(parts: readonly PanPart[], d: Draw): Size {
  const terms = along(
    parts.filter((p) => p.kind !== 'zone').map((p) => partSize(p, d)),
    d.flow,
    d.partGap,
  );
  const zones = parts.filter((p) => p.kind === 'zone').map((p) => partSize(p, d));
  return along([terms, ...zones], d.zone === 'beside' ? 'row' : 'column');
}

/** The room under the trays. */
export function baseHeight(ageMode: AgeMode, buttons: boolean): number {
  return buttons ? BUTTON_GAP + TARGET_PX[ageMode].icon + BUTTON_LEDGE : STAND_H;
}

function sized(input: ScaleInput, zoom: number, cols: number): ScaleLayout {
  const s = Math.round(MIN_ITEM_PX + (Math.max(MIN_ITEM_PX, input.maxItem) - MIN_ITEM_PX) * zoom);
  const spacing = input.riddle ? { itemGap: riddleGap(s), partGap: riddleGap(s) } : {};
  const draw = (flow: 'row' | 'column', zone: ZoneAt): Draw => ({
    s,
    tile: 1 + (TILE_ZOOM_MAX - 1) * zoom,
    cols,
    flow,
    zone,
    ...spacing,
  });
  const gap = input.buttons ? BUTTONS_PAN_GAP : PAN_GAP;
  // Each pan takes, of the ways that fit its half of the box, the shortest: its terms in one
  // line before a stack, the child's units beside them before on top of them.
  const half = (input.w - gap) / 2 - 2 * PAN_PAD;
  const WAYS = [
    draw('row', 'beside'),
    draw('column', 'beside'),
    draw('row', 'over'),
    draw('column', 'over'),
  ];
  const wayOf = (parts: readonly PanPart[]): { way: Draw; size: Size } => {
    const sizes = WAYS.map((way) => ({ way, size: panContentSize(parts, way) }));
    // A riddle's pan reads as a sentence ("2 crabs + 1 shell"): always one row, so a pan too
    // narrow for it draws the picture smaller instead.
    if (input.riddle) return sizes[0] as { way: Draw; size: Size };
    const fitting = sizes.filter((x) => x.size.w <= half);
    return fitting.length > 0
      ? fitting.reduce((a, b) => (b.size.h < a.size.h ? b : a))
      : (sizes[3] as { way: Draw; size: Size });
  };
  const left = wayOf(input.left);
  const right = wayOf(input.right);
  const flow = { left: left.way.flow, right: right.way.flow };
  const zone = { left: left.way.zone, right: right.way.zone };
  const d = left.way;
  const l = left.size;
  const r = right.size;
  const buttonsW = input.buttons ? 2 * TARGET_PX[input.ageMode].icon + TARGET_GAP_PX : 0;
  const pan: Size = {
    w: Math.max(l.w + 2 * PAN_PAD, r.w + 2 * PAN_PAD, buttonsW, PAN_MIN_W),
    h: Math.max(l.h, r.h, TILE_H) + PAN_PAD,
  };
  const base = baseHeight(input.ageMode, input.buttons);
  const width = 2 * pan.w + gap;
  const height = (input.still ? 0 : 2 * TILT_PX) + pan.h + TRAY_H + base;
  return {
    fits: width <= input.w && height <= input.h,
    zoom,
    s: d.s,
    tile: d.tile,
    cols,
    flow,
    zone,
    pan,
    base,
    gap,
    width,
    height,
    ...spacing,
  };
}

/** The picture for a box: the largest that fits, rows of ten before rows of five. */
export function planScale(input: ScaleInput): ScaleLayout {
  let best: ScaleLayout | null = null;
  for (const cols of [10, 5]) {
    // A larger picture never fits where a smaller one does not: the largest step by halving.
    let lo = sized(input, 0, cols);
    if (!lo.fits) continue;
    let low = 0;
    let high = ZOOM_STEPS;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      const l = sized(input, mid / ZOOM_STEPS, cols);
      if (l.fits) {
        low = mid;
        lo = l;
      } else {
        high = mid - 1;
      }
    }
    if (!best || lo.zoom > best.zoom) best = lo;
  }
  return best ?? sized(input, 0, 5);
}

/** A choice card (kit `PickCard`, balance.css): its box with the ledge under it. */
export function cardSize(ageMode: AgeMode): Size {
  const side = Math.ceil(TARGET_PX[ageMode].min * 1.15);
  return { w: Math.max(side, 104), h: Math.max(side, 88) + 6 };
}

/** `n` choice cards in a column or a row, the target gap apart. */
export function cardsSize(ageMode: AgeMode, n: number, dir: 'row' | 'column'): Size {
  const c = cardSize(ageMode);
  return dir === 'row'
    ? { w: n * c.w + (n - 1) * TARGET_GAP_PX, h: c.h }
    : { w: c.w, h: n * c.h + (n - 1) * TARGET_GAP_PX };
}

// ---------- the whole widget's plan ----------

type Config = WidgetConfigOf<'balance'>;

/** The largest sprite cell: a few things to weigh are drawn big, countable groups smaller. */
export const ITEM_MAX = 96;
export const BIG_ITEM_MAX = 220;
/** A pan with this many things at most is "a few". */
const FEW = 3;

const digits = (n: number) => String(Math.abs(Math.trunc(n))).length;

/** `make-equal`: how many units a pan can still take (it holds BALANCE_PAN_MAX in all). */
export function panRoom(config: Config, side: Side): number {
  const weighs = sideValue(config[side].terms, config.objectWeights ?? {}) ?? 0;
  return Math.max(0, BALANCE_PAN_MAX - weighs);
}

/** What a pan shows: `terms` (the item's, or the model state's), and the zone in `make-equal`. */
export function panParts(
  config: Config,
  side: Side,
  terms: readonly BalanceTerm[] = config[side].terms,
): PanPart[] {
  const boxChars = digits(balanceEntryMax(config));
  const parts: PanPart[] = terms.map((x): PanPart => {
    if ('object' in x) return { kind: 'objects', n: x.count };
    if ('op' in x) return { kind: 'op' };
    if ('n' in x) return { kind: 'tile', chars: digits(x.n) };
    // A box that asks how many of a thing (PUZ.05) has room for the thing's picture after it.
    if ('blank' in x) return { kind: 'tile', chars: x.of === undefined ? boxChars : boxChars + 1 };
    // A letter the child fills (ALG.08) keeps the room of the number that replaces it.
    return { kind: 'tile', chars: config.mode === 'fill-blank' ? boxChars : 1 };
  });
  if (config.mode === 'make-equal') parts.push({ kind: 'zone', cap: panRoom(config, side) });
  return parts;
}

/** How many choice cards a mode has (0: none). */
export const choiceCount = (mode: Config['mode']): number =>
  mode === 'judge' ? 2 : mode === 'which-heavier' ? 3 : 0;

export interface BalancePlan {
  /** The answer control, the actions and the picture's box (kit `planAsk`). */
  ask: AskPlan;
  /** The choice cards in a column beside the balance, or in a row under it. */
  cards: 'row' | 'column';
  scale: ScaleLayout;
  /** A riddle only: the clue balance, drawn over `scale` (RIDDLE_STACK_GAP between). */
  clue?: ScaleLayout;
  /** Whether everything fits the room. */
  fits: boolean;
}

/** A clue's parts: its told terms (objects and signs). */
export function clueParts(config: Config, side: Side): PanPart[] {
  return (config.clue?.[side].terms ?? []).map(
    (x): PanPart =>
      'object' in x
        ? { kind: 'objects', n: x.count }
        : 'op' in x
          ? { kind: 'op' }
          : { kind: 'tile', chars: 'n' in x ? digits(x.n) : 1 },
  );
}

const drawnCount = (parts: readonly PanPart[]) =>
  parts.reduce((n, p) => n + (p.kind === 'objects' ? p.n : p.kind === 'zone' ? p.cap : 0), 0);

/** The clue's height steps tried when a riddle shares its box between the two balances. */
const CLUE_SPLIT_STEP = 4;

/**
 * A riddle's two balances in one box: the clue (still) over the question, RIDDLE_STACK_GAP
 * apart. Of the splits where both fit, the one whose smaller sprite cell is largest (then the
 * larger question). `fits: false` at the smallest otherwise.
 */
export function planRiddle(input: {
  box: Size;
  left: readonly PanPart[];
  right: readonly PanPart[];
  clueLeft: readonly PanPart[];
  clueRight: readonly PanPart[];
  ageMode: AgeMode;
}): { question: ScaleLayout; clue: ScaleLayout; fits: boolean } {
  const { box, left, right, clueLeft, clueRight, ageMode } = input;
  const maxOf = (a: readonly PanPart[], b: readonly PanPart[]) =>
    Math.max(drawnCount(a), drawnCount(b)) <= FEW ? BIG_ITEM_MAX : ITEM_MAX;
  const clueAt = (h: number) =>
    planScale({
      w: box.w,
      h,
      left: clueLeft,
      right: clueRight,
      ageMode,
      buttons: false,
      maxItem: maxOf(clueLeft, clueRight),
      riddle: true,
      still: true,
    });
  const questionAt = (h: number) =>
    planScale({
      w: box.w,
      h,
      left,
      right,
      ageMode,
      buttons: false,
      maxItem: maxOf(left, right),
      riddle: true,
    });
  let best: { question: ScaleLayout; clue: ScaleLayout; score: number } | null = null;
  for (let h = 0; h <= box.h - RIDDLE_STACK_GAP; h += CLUE_SPLIT_STEP) {
    const clue = clueAt(h);
    if (!clue.fits) continue;
    const question = questionAt(box.h - RIDDLE_STACK_GAP - clue.height);
    if (!question.fits) break;
    const score = Math.min(clue.s, question.s) * 1000 + question.s;
    if (!best || score > best.score) best = { question, clue, score };
  }
  if (best) return { question: best.question, clue: best.clue, fits: true };
  return { question: questionAt(0), clue: clueAt(0), fits: false };
}

/**
 * The widget's plan for a room: the answer control and Check at full size, the balance in what is
 * left. Choice cards stand in a column beside the balance unless a row under it leaves the
 * picture more room. A room nothing fits still gets the balance, at its smallest (`fits: false`).
 */
export function planBalance(input: {
  config: Config;
  left: readonly PanPart[];
  right: readonly PanPart[];
  room: Size;
  /** One action button, as measured (kit `useActionSize`). */
  button: Size;
  ageMode: AgeMode;
}): BalancePlan {
  const { config, left, right, room, button, ageMode } = input;
  const maxItem = Math.max(drawnCount(left), drawnCount(right)) <= FEW ? BIG_ITEM_MAX : ITEM_MAX;
  const making = config.mode === 'make-equal';
  const scaleFor = (size: Size) =>
    planScale({ w: size.w, h: size.h, left, right, ageMode, buttons: making, maxItem });
  const clueLeft = clueParts(config, 'left');
  const clueRight = clueParts(config, 'right');
  const riddleFor = (box: Size) => planRiddle({ box, left, right, clueLeft, clueRight, ageMode });
  /** Above 0 only when the picture fits; larger is a larger picture. */
  const score = (size: Size | null) => {
    if (!size) return 0;
    if (config.clue) {
      const r = riddleFor(size);
      return r.fits ? 1 + Math.min(r.question.zoom, r.clue.zoom) : 0;
    }
    const l = scaleFor(size);
    return l.fits ? 1 + l.zoom : 0;
  };
  const planWith = (control: Size | undefined): AskPlan =>
    planAsk({
      ageMode,
      max: balanceEntryMax(config),
      control,
      button,
      actions: 1,
      room,
      pictureScore: score,
    });
  const n = choiceCount(config.mode);
  let ask: AskPlan;
  let cards: 'row' | 'column' = 'column';
  if (n > 0) {
    const column = planWith(cardsSize(ageMode, n, 'column'));
    const row = planWith(cardsSize(ageMode, n, 'row'));
    cards = score(row.picture) > score(column.picture) ? 'row' : 'column';
    ask = cards === 'row' ? row : column;
  } else {
    // `make-equal` has no answer control: the buttons are under the pans.
    ask = planWith(making ? { w: 0, h: 0 } : undefined);
  }
  if (config.clue) {
    const r = riddleFor(ask.picture ?? { w: 0, h: 0 });
    const fits = ask.fits && ask.picture !== null && r.fits;
    return { ask, cards, scale: r.question, clue: r.clue, fits };
  }
  const scale = scaleFor(ask.picture ?? { w: 0, h: 0 });
  return { ask, cards, scale, fits: ask.fits && ask.picture !== null && scale.fits };
}

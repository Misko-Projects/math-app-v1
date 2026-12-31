import { type AgeMode, MIN_TARGET_PX, TARGET_GAP_PX } from '../../tokens/tokens';
import {
  AREA_MODEL_NUMERAL_PX,
  BARE_CARD_X,
  cellToFit,
  fitLabelledLine,
  isLabelledLine,
  labelledLineWidth,
  layoutSplitAreaModel,
  NUMERAL_FLOOR_PX,
  type ObjectLayout,
  PAD_KEYS_CHOICES,
  type PadKeysChoice,
  padKeysSize,
  plainLineNumeralPx,
  type Size,
  splitNumeralPx,
  wrapPlates,
} from '../kit';
import type { ConfigFor } from '../types';

/**
 * number-pad's layout in the measured room (06 §1): the question (`ask`) and the controls (the
 * keys and Check). The controls never go under the bars (06 §4); what gives is, in order: Check
 * moves beside the keys, the keys get smaller, and the pad turns from 3 × 4 to 4 × 3 (kit
 * `PAD_KEYS_CHOICES`). The question gets the room that is left and is drawn to fit it, its
 * picture first.
 */

export interface PadControls extends PadKeysChoice {
  /** Check under the keys, or to their right. */
  check: 'under' | 'beside';
}

export interface PadPlan extends PadControls {
  /** The controls under the question (narrow, tall rooms) instead of beside it. */
  stacked: boolean;
  /** The box the question is drawn in. */
  ask: Size;
  controls: Size;
  /** False when even the smallest controls leave the question less than its minimum. */
  fits: boolean;
}

/** Between the question and the controls. */
export const ASK_GAP = 24;
/** Between the keys and Check. */
export const CHECK_GAP = 16;
/** The least the question is given: a one-blank expression at its 32 px floor (05 §11). */
export const MIN_ASK: Size = { w: 240, h: 150 };
/** A room narrower than this stacks the controls under the question (portrait areas). */
export const STACK_BELOW_W = 760;

export function padControlsSize(c: PadControls, button: Size, ageMode: AgeMode): Size {
  const keys = padKeysSize(c, ageMode);
  return c.check === 'under'
    ? { w: Math.max(keys.w, button.w), h: keys.h + CHECK_GAP + button.h }
    : { w: keys.w + CHECK_GAP + button.w, h: Math.max(keys.h, button.h) };
}

/** The controls to try, most roomy first: each key choice with Check under it, then beside it. */
export const PAD_CONTROLS: readonly PadControls[] = PAD_KEYS_CHOICES.flatMap((keys) =>
  (['under', 'beside'] as const).map((check) => ({ ...keys, check })),
);

/** A compact key's ledge (kit.css `.ni-pad__key` margin). */
const KEY_LEDGE = 4;

/** The one-row pad's keys (1–9, 0, ⌫, and a decimal key when a blank takes one). */
export function padRowSize(ageMode: AgeMode, allowDecimal: boolean): Size {
  const k = MIN_TARGET_PX[ageMode];
  const n = allowDecimal ? 12 : 11;
  return { w: n * k + (n - 1) * TARGET_GAP_PX, h: k + KEY_LEDGE };
}

/** The two-row pad's keys (kit `shape="rows"`): six columns, two rows. */
export function padRowsSize(ageMode: AgeMode): Size {
  const k = MIN_TARGET_PX[ageMode];
  return { w: 6 * k + 5 * TARGET_GAP_PX, h: 2 * (k + KEY_LEDGE) + TARGET_GAP_PX };
}

/**
 * The one-row pad layout (06 §1, the legibility bars): the keys in one row under the question and
 * Check beside the question, so the question gets the room's whole width. Wide rooms only; null
 * when it does not fit. Kindergarten keys (80 px) take two rows of six where one row is wider than
 * the room (960 × 600: 1000 px of keys in 858), with Check beside the keys: the question keeps the
 * whole width and its sentence its numerals, where the 4 × 3 pad and Check beside it left it
 * 366 px (a sentence of 787 px at 32 px, "9×6 = 5×6 + 4×6 = ☐ + ☐", stays on one row).
 */
export function planPadRow(
  room: Size,
  button: Size,
  ageMode: AgeMode,
  allowDecimal: boolean,
): { ask: Size; keys: Size; shape: 'row' | 'rows' } | null {
  if (room.w < STACK_BELOW_W) return null;
  const row = padRowSize(ageMode, allowDecimal);
  const two = ageMode === 'k' && row.w > room.w;
  const keys = two ? padRowsSize(ageMode) : row;
  const ask = two
    ? { w: room.w, h: room.h - Math.max(keys.h, button.h) - ASK_GAP }
    : { w: room.w - button.w - ASK_GAP, h: room.h - keys.h - ASK_GAP };
  const keysW = two ? keys.w + ASK_GAP + button.w : keys.w;
  if (keysW > room.w || ask.w < MIN_ASK.w || ask.h < MIN_ASK.h) return null;
  return { ask, keys, shape: two ? 'rows' : 'row' };
}

/** Where a sentence too wide for one row breaks (`planBreak`). */
export interface SentenceBreak {
  /** The token the second row starts with: always an "=". */
  at: number;
  /** The second row's indent, so its "=" sits under the first row's first "=" (0 without one). */
  indent: number;
  /** The wider row's width. */
  w: number;
}

/**
 * Two rows for a sentence that is too wide at its smallest numerals (the legibility bars): it
 * breaks only before an "=" (never inside a fraction or between a number and its unit, which are
 * one token each), the second row indented so it reads as the same equation. Picks the break with
 * the narrowest wider row; null when no break fits `maxW`.
 *
 * `widths`: each token's drawn width; `gap`: between tokens; `isEq`: the token is "=".
 */
export function planBreak(
  widths: readonly number[],
  isEq: readonly boolean[],
  gap: number,
  maxW: number,
): SentenceBreak | null {
  const span = (from: number, to: number) => {
    let w = 0;
    for (let i = from; i < to; i += 1) w += widths[i] ?? 0;
    return w + Math.max(0, to - from - 1) * gap;
  };
  let best: SentenceBreak | null = null;
  for (let at = 1; at < widths.length; at += 1) {
    if (!isEq[at]) continue;
    const firstEq = isEq.findIndex((eq, i) => eq && i < at);
    const indent = firstEq > 0 ? span(0, firstEq) + gap : 0;
    const w = Math.max(span(0, at), indent + span(at, widths.length));
    if (w <= maxW && (!best || w < best.w)) best = { at, indent, w };
  }
  return best;
}

/** `button`: the Check button as drawn (kit `useActionSize`). */
export function planPad(room: Size, button: Size, ageMode: AgeMode): PadPlan {
  const stacked = room.w < STACK_BELOW_W;
  let last: PadPlan | null = null;
  for (const c of PAD_CONTROLS) {
    const controls = padControlsSize(c, button, ageMode);
    const ask = stacked
      ? { w: room.w, h: room.h - controls.h - ASK_GAP }
      : { w: room.w - controls.w - ASK_GAP, h: room.h };
    const fits =
      controls.w <= room.w && controls.h <= room.h && ask.w >= MIN_ASK.w && ask.h >= MIN_ASK.h;
    last = { ...c, stacked, ask, controls, fits };
    if (fits) return last;
  }
  const plan = last as PadPlan;
  return {
    ...plan,
    ask: { w: Math.max(plan.ask.w, MIN_ASK.w), h: Math.max(plan.ask.h, MIN_ASK.h) },
  };
}

/** A picture drawn to its box in a close card: 6 px padding and 3 px border on each side. */
export const SNUG_CARD = 18;
/** The numerals a split rectangle is given room for beside the sentence: a little over the floor. */
const SPLIT_BESIDE_PX = NUMERAL_FLOOR_PX + 2;

type Stimulus = ConfigFor<'number-pad'>['stimulus'];

/**
 * The width a picture keeps beside the sentence so its own numerals read (#333, 05 §11): a line of
 * labelled marks at 32 px, a split rectangle a little over. The sentence steps down to leave it
 * where it can. 0 for every other picture.
 */
export function besidePictureW(spec: Stimulus): number {
  if (spec.kind === 'number-line' && isLabelledLine(spec)) {
    return labelledLineWidth(spec, NUMERAL_FLOOR_PX, 1) + SNUG_CARD;
  }
  if (spec.kind === 'area-model' && spec.split) {
    const natural = layoutSplitAreaModel(spec, 1, 1).w + BARE_CARD_X;
    return Math.ceil((natural * SPLIT_BESIDE_PX) / AREA_MODEL_NUMERAL_PX);
  }
  return 0;
}

/** Whether such a picture cannot hold its numerals at 32 px in `box`, however it is drawn. */
export function pictureTooSmallIn(spec: Stimulus, box: Size): boolean {
  if (spec.kind === 'number-line' && isLabelledLine(spec)) {
    const inside = { w: box.w - SNUG_CARD, h: box.h - SNUG_CARD };
    return (
      plainLineNumeralPx(spec, box) < NUMERAL_FLOOR_PX && fitLabelledLine(spec, inside) === null
    );
  }
  if (spec.kind === 'area-model' && spec.split) return splitNumeralPx(spec, box) < NUMERAL_FLOOR_PX;
  return false;
}

/**
 * How the question is laid out. `fit`: the question scaled as one block to the room, as it always
 * was. Where that draws the sentence, the answer box, a counted thing or a picture's numerals under
 * the bars, the widget steps on: `keep` (only the picture scales; the sentence steps to 32 px, then
 * breaks before an "="), `row` (the same with the keys in one row under the question, Check beside
 * it), `beside` (the one-row pad with the picture beside the sentence).
 */
export type AskMode = 'fit' | 'keep' | 'row' | 'beside';

/**
 * The layouts in the order the widget tries them. Each one tried is drawn, and the widget chooses
 * again whenever its room changes (feedback takes a few pixels of it), so a picture whose numerals
 * cannot read beside the keys starts under them instead: the keys never jump (#333). The layouts
 * passed over stay at the end, for a room where the others miss too.
 *
 * `padAsk`: the question's box beside the keys. `row`: null without a one-row pad; `strip`: the
 * picture's box beside kindergarten's two rows of keys, never tried for a picture it cannot hold.
 */
export function askModes(
  spec: Stimulus,
  padAsk: Size,
  row: { strip: Size | null } | null,
): readonly AskMode[] {
  const pad: AskMode[] = ['fit', 'keep'];
  if (!row) return pad;
  const under: AskMode[] =
    row.strip && pictureTooSmallIn(spec, row.strip) ? ['beside'] : ['row', 'beside'];
  return pictureTooSmallIn(spec, padAsk) ? [...under, ...pad] : [...pad, ...under];
}

/** Reflow whole plates in reading order. Keep a single row on ties. */
export function fitPlates(layout: ObjectLayout, room: Size): ObjectLayout {
  const cell = (candidate: ObjectLayout) => cellToFit(candidate, room.w, room.h);
  let best = layout;
  for (let n = layout.frames.length - 1; n >= 1; n -= 1) {
    const candidate = wrapPlates(layout, n);
    if (cell(candidate) > cell(best)) best = candidate;
  }
  return best;
}

import type { StimulusSpec } from '@number-island/shared';

/**
 * A number line laid out from the labels its marks print (#333). Its few steps leave each label
 * only as much room as the step is wide, so a line squeezed beside the answer keys is sized here,
 * label by label, instead of being drawn wide and scaled down as a whole.
 */

type LineSpec = Extract<StimulusSpec, { kind: 'number-line' }>;

/** The smallest numeral a child reads, in px on screen (05 §11). */
export const NUMERAL_FLOOR_PX = 32;
/** The largest: a picture's numerals (`PICTURE_NUMERAL_PX`, the answer pad's digit size). */
const NUMERAL_MAX_PX = 48;

/** Clear space the layout leaves between two labels of one row, in px (4 at least once drawn). */
const LABEL_AIR = 5;
/** Between an end label and the drawing's edge. */
const EDGE_AIR = 2;
/** The end caps' reach past the end ticks: a line's padding is never less. */
const CAP_REACH = 30;
/** A mark label's baseline over the line; clear of the mark's arrow where it has one. */
export const MARK_LABEL_RISE = 20;
export const ARROW_LABEL_RISE = 44;
/** Room below a line that prints nothing there. */
export const BARE_BELOW = 30;

/** Advance widths of the numerals' face (Baloo 2, weight 800), in em. */
const ADVANCE: Record<string, number> = {
  '0': 0.606,
  '1': 0.393,
  '2': 0.522,
  '3': 0.518,
  '4': 0.602,
  '5': 0.522,
  '6': 0.558,
  '7': 0.482,
  '8': 0.56,
  '9': 0.558,
  '?': 0.498,
  ',': 0.243,
};
/** The face's ascent, and the top of its numerals' ink, in em. */
const ASCENT = 1.078;
const NUMERAL_INK = 0.64;

/** Drawn width of a label at `px`. A character outside the table counts as a whole em. */
export function labelWidthPx(text: string, px: number): number {
  let em = 0;
  for (const ch of text) em += ADVANCE[ch] ?? 1;
  return em * px;
}

/** 1: every label over its mark. 2: the given numbers under theirs, each "?" over its own. */
export type LabelLevels = 1 | 2;

/** Whether a mark's label is drawn under the line. */
export const labelBelow = (label: string, levels: LabelLevels): boolean =>
  levels === 2 && label !== '?';

/** A label under the line: its baseline, in px below the line. */
export const belowBaseline = (px: number): number => 18 + px * 0.9;

/** The room labels under the line take. */
export const roomBelowLabels = (px: number): number => Math.ceil(belowBaseline(px)) + 4;

export interface LabelledLine {
  width: number;
  /** From the drawing's edge to the end tick. */
  pad: number;
  numeralPx: number;
  levels: LabelLevels;
  /** Above the line. */
  headroom: number;
  height: number;
}

interface Label {
  /** Where its mark stands: 0 at the first tick, 1 at the last. */
  f: number;
  text: string;
}

function labelsOf(spec: LineSpec): Label[] {
  const span = spec.max - spec.min || 1;
  return (spec.marks ?? [])
    .flatMap((m) => (m.label === undefined ? [] : [{ f: (m.at - spec.min) / span, text: m.label }]))
    .sort((a, b) => a.f - b.f);
}

/** A line whose only numerals are its marks' labels: no tick numerals and no jump arcs. */
export const isLabelledLine = (spec: LineSpec): boolean =>
  spec.labelsEvery === null &&
  (spec.jumps?.length ?? 0) === 0 &&
  (spec.marks ?? []).some((m) => m.label !== undefined);

/** The narrowest this line can be drawn with its labels at `px`, clear of each other and the edge. */
export function labelledLineWidth(spec: LineSpec, px: number, levels: LabelLevels): number {
  const labels = labelsOf(spec);
  let inner = 0;
  for (const below of [false, true]) {
    const row = labels.filter((l) => labelBelow(l.text, levels) === below);
    row.slice(1).forEach((b, i) => {
      const a = row[i] as Label;
      const need = (labelWidthPx(a.text, px) + labelWidthPx(b.text, px)) / 2 + LABEL_AIR;
      inner = Math.max(inner, need / (b.f - a.f));
    });
  }
  let pad = CAP_REACH;
  for (const l of labels) {
    pad = Math.max(pad, labelWidthPx(l.text, px) / 2 + EDGE_AIR - Math.min(l.f, 1 - l.f) * inner);
  }
  return Math.ceil(inner + 2 * pad);
}

/** The end padding that keeps every label inside a line `width` px wide. */
function padFor(labels: readonly Label[], px: number, width: number): number {
  let pad = CAP_REACH;
  for (const l of labels) {
    const f = Math.min(l.f, 1 - l.f);
    if (f >= 0.5) continue;
    pad = Math.max(pad, (labelWidthPx(l.text, px) / 2 + EDGE_AIR - f * width) / (1 - 2 * f));
  }
  return pad;
}

/** The end padding a line `width` px wide needs to keep each label over its mark and inside it. */
export const labelledPad = (spec: LineSpec, px: number, width: number): number =>
  padFor(labelsOf(spec), px, width);

/** Whether a line's labels, on one row over marks `inner` px end to end, stand `air` px apart. */
export const labelsClear = (spec: LineSpec, px: number, inner: number, air: number): boolean =>
  labelsOf(spec).every((b, i, row) => {
    const a = row[i - 1];
    if (!a) return true;
    return (b.f - a.f) * inner >= (labelWidthPx(a.text, px) + labelWidthPx(b.text, px)) / 2 + air;
  });

/**
 * One row of labels on a short card, with no more room above it than their ink takes; in px before
 * scaling, as `NumberLineView` draws.
 */
export interface LabelRow {
  /** Clear space between two of them. */
  air: number;
  /** 0: each over its mark. More: this much higher, moved apart, with a leader to its mark. */
  rise: number;
}

/** The room a label's ink takes above its baseline. A character outside the table: the face's ascent. */
export const inkRise = (text: string, px: number): number =>
  ([...text].every((ch) => ch in ADVANCE) ? NUMERAL_INK : ASCENT) * px + EDGE_AIR;

/** The width labels take side by side on one row, `air` apart. */
export const rowWidth = (texts: readonly string[], px: number, air: number): number =>
  texts.reduce((sum, text) => sum + labelWidthPx(text, px) + air, -air) + 2 * EDGE_AIR;

/**
 * The middles of one row of labels, given from left to right, moved as little as keeps them `air`
 * apart and inside `width`. Their order never changes, so straight leaders to `x` never cross.
 */
export function spreadRow(
  labels: readonly { x: number; w: number }[],
  air: number,
  width: number,
): number[] {
  const first = labels[0];
  const last = labels.at(-1);
  if (!first || !last) return [];
  // Each label's place if it stood `air` after the one before it, all measured from the first.
  const from: number[] = [];
  labels.forEach((l, i) => {
    const before = labels[i - 1];
    from.push(before ? (from[i - 1] as number) + (before.w + l.w) / 2 + air : 0);
  });
  // Labels that would touch move as one block, to the middle of where their marks want them.
  const blocks: { sum: number; n: number }[] = [];
  labels.forEach((l, i) => {
    let block = { sum: l.x - (from[i] as number), n: 1 };
    for (let b = blocks.at(-1); b && b.sum / b.n > block.sum / block.n; b = blocks.at(-1)) {
      block = { sum: b.sum + block.sum, n: b.n + block.n };
      blocks.pop();
    }
    blocks.push(block);
  });
  const lo = first.w / 2 + EDGE_AIR;
  const hi = width - last.w / 2 - EDGE_AIR - (from.at(-1) as number);
  return blocks
    .flatMap(({ sum, n }) => Array.from({ length: n }, () => sum / n))
    .map((start, i) => Math.max(lo, Math.min(hi, start)) + (from[i] as number));
}

/**
 * The line drawn to fill `box.w`, with the largest numerals (48 down to 32 px) that leave clear
 * space between its labels: on one row where that holds 32 px, else on two. Null where neither
 * does, and for a line with tick numerals or jump arcs, which `NumberLineView` sizes itself.
 */
export function fitLabelledLine(
  spec: LineSpec,
  box: { w: number; h: number },
): LabelledLine | null {
  if (!isLabelledLine(spec)) return null;
  const labels = labelsOf(spec);
  const rise = spec.marks?.some((m) => m.arrow) ? ARROW_LABEL_RISE : MARK_LABEL_RISE;
  const width = Math.floor(box.w);
  for (const levels of [1, 2] as const) {
    for (let px = NUMERAL_MAX_PX; px >= NUMERAL_FLOOR_PX; px -= 1) {
      const headroom = Math.ceil(rise + ASCENT * px + EDGE_AIR);
      const below = labels.some((l) => labelBelow(l.text, levels));
      const height = headroom + (below ? roomBelowLabels(px) : BARE_BELOW);
      if (height > box.h || labelledLineWidth(spec, px, levels) > width) continue;
      return { width, pad: padFor(labels, px, width), numeralPx: px, levels, headroom, height };
    }
  }
  return null;
}

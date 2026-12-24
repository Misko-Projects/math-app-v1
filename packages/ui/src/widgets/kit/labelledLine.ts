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
/** The face's ascent, in em. */
const ASCENT = 1.078;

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

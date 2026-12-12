import type { StimulusSpec } from '@number-island/shared';

/**
 * The place-value chart (03 §5.1 `pv-chart`, #17 slice 7a): a column for each place from the ones
 * up, headed by its place name, each row's digits in their places. With `op` it is the column
 * algorithm as written on paper: the second number with + or −, a rule, and an empty answer row
 * (the answer is never drawn). The picture holds no more than 6 places: a million is shown as a
 * numeral, never as a seventh column.
 */
export type PvChartSpec = Extract<StimulusSpec, { kind: 'pv-chart' }>;

/** Place names, ones first (narration `ui.widget.pvc.place.<name>`). */
export const PV_CHART_PLACE_NAMES = [
  'ones',
  'tens',
  'hundreds',
  'thousands',
  'ten-thousands',
  'hundred-thousands',
] as const;

/** Digit size (06 §2: numerals on a picture a child reads are at least 32 px). */
export const PV_CHART_DIGIT_MAX = 44;
export const PV_CHART_DIGIT_MIN = 32;
/** A header's text size, two lines at most ("hundred / thousands"), never under 12 px. */
export const PV_CHART_HEAD_PX = 13;
export const PV_CHART_HEAD_H = 2 * 16 + 10;
/** Column widths: the header's longest word ("thousands" at 13 px) fits the narrowest. */
export const PV_CHART_COL_MIN = 72;
export const PV_CHART_COL_MAX = 92;
/** The operator's column, left of the digits, and the rule under the second number. */
export const PV_CHART_OP_W = 48;
export const PV_CHART_RULE_H = 10;
/** The felt edge around the sheet (border-box). */
export const PV_CHART_EDGE = 3;

export interface PvChartLayout {
  col: number;
  opW: number;
  /** Height of one digit row and its digit size. */
  row: number;
  digit: number;
  rows: number;
  w: number;
  h: number;
}

/**
 * The layout in a `maxWidth` × `maxHeight` box: the widest columns up to PV_CHART_COL_MAX that fit,
 * and the tallest rows up to PV_CHART_DIGIT_MAX digits, never under the minimums (the caller
 * scales a picture that cannot fit; every shipped draw fits at 960 × 600, see pvChart.test.ts).
 */
export function layoutPvChart(
  spec: Pick<PvChartSpec, 'places' | 'rows' | 'op'>,
  maxWidth: number,
  maxHeight: number,
): PvChartLayout {
  const opW = spec.op ? PV_CHART_OP_W : 0;
  const col = Math.max(
    PV_CHART_COL_MIN,
    Math.min(PV_CHART_COL_MAX, Math.floor((maxWidth - 2 * PV_CHART_EDGE - opW) / spec.places)),
  );
  // Number rows, plus the empty answer row under the rule.
  const rows = spec.rows.length + (spec.op ? 1 : 0);
  const extra = PV_CHART_HEAD_H + (spec.op ? PV_CHART_RULE_H : 0) + 2 * PV_CHART_EDGE;
  const fit = Math.floor((maxHeight - extra) / rows / 1.3);
  const digit = Math.max(PV_CHART_DIGIT_MIN, Math.min(PV_CHART_DIGIT_MAX, fit));
  const row = Math.round(digit * 1.3);
  return {
    col,
    opW,
    row,
    digit,
    rows,
    w: opW + col * spec.places + 2 * PV_CHART_EDGE,
    h: extra + rows * row,
  };
}

/** A row's digit in place `p` (0 = ones), or null left of its leading digit. */
export function digitAt(n: number, p: number): number | null {
  const s = String(n);
  const i = s.length - 1 - p;
  return i < 0 ? null : Number(s[i]);
}

type T = (key: string, vars?: Record<string, string | number>) => string;

/**
 * The picture's accessible name. One number: each place with its digit, highest first
 * ("Place-value chart. Thousands: 4. Hundreds: 0. Tens: 0. Ones: 6."), the same digits a sighted
 * child reads in the columns, so the child still writes the number in standard form. The column
 * algorithm: the two numbers, the sign and the empty answer row. A marked place is named last.
 */
export function describePvChart(spec: PvChartSpec, t: T, num: (n: number) => string): string {
  const parts: string[] = [];
  if (spec.op) {
    const [a = 0, b = 0] = spec.rows;
    parts.push(
      t(spec.op === '+' ? 'ui.widget.pvc.add' : 'ui.widget.pvc.take', { a: num(a), b: num(b) }),
    );
  } else {
    parts.push(t('ui.widget.pvc.name'));
    const n = spec.rows[0] ?? 0;
    for (let p = spec.places - 1; p >= 0; p -= 1) {
      const d = digitAt(n, p);
      if (d === null) continue;
      parts.push(t('ui.widget.pvc.cell', { place: t(placeKey(p)), d }));
    }
  }
  if (spec.mark !== undefined)
    parts.push(t('ui.widget.pvc.marked', { place: t(placeKey(spec.mark)) }));
  return parts.join(' ');
}

export const placeKey = (p: number) => `ui.widget.pvc.place.${PV_CHART_PLACE_NAMES[p] ?? 'ones'}`;

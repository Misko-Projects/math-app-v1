import type { StimulusSpec } from '@number-island/shared';

/**
 * The place-value chart (03 §5.1 `pv-chart`, #17 slice 7a): a column for each place from the ones
 * up, headed by its place name, each row's digits in their places. With `op` it is the column
 * algorithm as written on paper: the second number with + or −, a rule, and an answer row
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
export const PV_CHART_DIGIT_MAX = 72;
export const PV_CHART_DIGIT_MIN = 32;
/**
 * Header text: a column's place name, or under a period band its "hundreds", "tens", "ones"
 * (one line, at least 14 px and 6 px clear of each divider: PV_CHART_HEAD_CLEAR, held by the pier
 * fit check), and the period band's "Thousands" / "Ones".
 */
export const PV_CHART_HEAD_PX = 14;
/** Wider columns take larger names, up to this (a chart drawn a little scaled stays over 14 px). */
export const PV_CHART_HEAD_PX_MAX = 16;
/** The band's words are this much larger than the names under it. */
export const PV_CHART_BAND_STEP = 2;
export const PV_CHART_HEAD_CLEAR = 6;
/** The widest name per px of font: "hundreds" under a band, "thousands" in a 4-place chart. */
const HEAD_EM = { periods: 4.3, places: 4.9 } as const;

/** The name size for a column: the largest, up to the maximum, that clears both dividers. */
export function pvChartHeadPx(col: number, periods: boolean): number {
  const room = col - 2 * PV_CHART_HEAD_CLEAR - 4;
  const px = Math.floor(room / (periods ? HEAD_EM.periods : HEAD_EM.places));
  return Math.max(PV_CHART_HEAD_PX, Math.min(PV_CHART_HEAD_PX_MAX, px));
}
/** One header line's height, and the band's. */
export const PV_CHART_NAME_H = 26;
/**
 * Kindergarten (no words, #36): each place's base-ten piece, 32 px, 4 px clear above and below.
 * The digit rows give up the extra 14 px, so the chart is never taller than with its names.
 */
export const PV_CHART_NAME_H_K = 40;
export const PV_CHART_PIECE_K = 32;
export const PV_CHART_BAND_H = 26;
/** Charts this wide or wider head their columns by period (a band over hundreds, tens, ones). */
export const PV_CHART_PERIOD_PLACES = 5;
/** Column widths: "hundreds" (under a band) or "thousands" (4 places) clear of both dividers. */
export const PV_CHART_COL_MIN = 72;
export const PV_CHART_COL_MAX = 104;
/** The operator's gutter, left of the digits, and the rule under the second number. */
export const PV_CHART_OP_W = 20;
export const PV_CHART_RULE_H = 10;
/** The felt edge around the sheet (border-box). */
export const PV_CHART_EDGE = 3;
/** The picture frame around the chart (pv-chart.css `.ni-stimulus[data-kind="pv-chart"]`). */
export const PV_CHART_FRAME = { w: 2 * (6 + 3), h: 2 * (8 + 3) } as const;

export interface PvChartLayout {
  col: number;
  opW: number;
  /** Height of one digit row and its digit size. */
  row: number;
  digit: number;
  rows: number;
  /** Header by period (a band over hundreds, tens, ones) or by place name. */
  periods: boolean;
  head: number;
  /** The names' size (pvChartHeadPx); the band is PV_CHART_BAND_STEP larger. */
  headPx: number;
  w: number;
  h: number;
}

/** The header's height: a band over a line of names, or one line of names. */
export const pvChartHeadH = (places: number, nameH = PV_CHART_NAME_H) =>
  places >= PV_CHART_PERIOD_PLACES ? PV_CHART_BAND_H + nameH : nameH;

/**
 * The layout in a `maxWidth` × `maxHeight` box (inside the picture frame): the widest columns up
 * to PV_CHART_COL_MAX that fit, and the tallest rows up to PV_CHART_DIGIT_MAX digits, never under
 * the minimums (the caller scales a picture that cannot fit; every shipped draw fits at
 * 960 × 600 unscaled, held by the pier fit check).
 */
export function layoutPvChart(
  spec: Pick<PvChartSpec, 'places' | 'rows' | 'op'>,
  maxWidth: number,
  maxHeight: number,
  nameH = PV_CHART_NAME_H,
): PvChartLayout {
  const opW = spec.op ? PV_CHART_OP_W : 0;
  const col = Math.max(
    PV_CHART_COL_MIN,
    Math.min(PV_CHART_COL_MAX, Math.floor((maxWidth - 2 * PV_CHART_EDGE - opW) / spec.places)),
  );
  // Number rows, plus the answer row under the rule.
  const rows = spec.rows.length + (spec.op ? 1 : 0);
  const head = pvChartHeadH(spec.places, nameH);
  const extra = head + (spec.op ? PV_CHART_RULE_H : 0) + 2 * PV_CHART_EDGE;
  const fit = Math.floor((maxHeight - extra) / rows / 1.25);
  const digit = Math.max(PV_CHART_DIGIT_MIN, Math.min(PV_CHART_DIGIT_MAX, fit));
  const row = Math.round(digit * 1.25);
  return {
    col,
    opW,
    row,
    digit,
    rows,
    periods: spec.places >= PV_CHART_PERIOD_PLACES,
    head,
    headPx: pvChartHeadPx(col, spec.places >= PV_CHART_PERIOD_PLACES),
    w: opW + col * spec.places + 2 * PV_CHART_EDGE,
    h: extra + rows * row,
  };
}

/** Whether the column of place `p` starts a period after thousands (the comma's place). */
export const startsOnesPeriod = (p: number, places: number) => p === 2 && places >= 4;

/**
 * Digits typed into the answer row, by place, right-aligned. The highest column (`places - 1`)
 * also holds every digit typed beyond the chart's columns, so the row always shows the whole
 * entry (the pad takes seven digits; a chart has at most six columns).
 */
export function answerDigitAt(typed: string, p: number, places = Number.POSITIVE_INFINITY): string {
  const i = typed.length - 1 - p;
  if (i < 0) return '';
  return p === places - 1 ? typed.slice(0, i + 1) : (typed[i] ?? '');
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
 * algorithm: the two numbers, the sign and the answer row. A marked place is named last.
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

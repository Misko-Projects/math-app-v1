import type { StimulusSpec } from '@number-island/shared';

/**
 * The bar model (03 §5.1 `bar-model`, #17 slice 4d): a tape diagram laid out in CSS px.
 *
 * - **Part–part–whole**: one bar of pieces with a brace under it, labelled with the whole.
 * - **Comparison** (`compare`): the bigger amount's bar over the smaller one's, which is closed by
 *   an "extra" piece (the difference, `parts[1]`), so the two bars end together.
 * - **Open tape** (`open`, #239: MUL.10.t4 "40 crabs, 10 in each"): one labelled part, then a
 *   dashed open end, the brace under both with the whole. Both pieces have fixed widths
 *   (OPEN_PART_W, OPEN_END_W) whatever the numbers, so the number of parts can be neither counted
 *   nor measured off the picture.
 * - **Two steps** (`lower`): the first step's bar over the second's. `null` is the first step's
 *   result: a blank sand piece (or a bar's whole) that both rows share, drawn at the same place and
 *   width in both, with a strip between them, so the child sees the first step feed the second.
 *
 * Bars are ordered, not to scale (design A): each amount's width comes from a bucket of its ratio
 * to the biggest amount (BUCKETS), the unknown's too, so a bigger amount reads bigger but no
 * length can be measured off another to the unit. The unknown is "?" and never a number.
 */

export type BarSpec = Extract<StimulusSpec, { kind: 'bar-model' }>;
type BarValue = BarSpec['parts'][number];

/**
 * A bar's numerals: the answer pad's digit size (48 px, #238), so the numbers a child reads are as
 * big as the ones they type (bar-model.css).
 */
export const BAR_NUMERAL_PX = 48;
/**
 * A two-step model's numerals (MDA.19, MDA.20): 40 px, the least #238 allows. Its two bars, two
 * braces and step badges beside a story do not fit at 960 × 600 with 48 px pieces (the story card
 * is pushed under its least width), so it keeps the sizes it had with 32 px numerals.
 */
export const TWO_STEP_NUMERAL_PX = 40;
/** The numeral size of a model: 48 px, a two-step one 40. */
export const barNumeralPx = (spec: Pick<BarSpec, 'lower'>): number =>
  spec.lower ? TWO_STEP_NUMERAL_PX : BAR_NUMERAL_PX;
/** A bar's height for its numerals: at least 56, and 6 px clear inside the 3 px border. */
export const barHeight = (px: number): number => Math.max(56, px + 12);
/** A bar's height at 48 px numerals. */
export const BAR_H = barHeight(BAR_NUMERAL_PX);
/** A brace: its bracket and its label (a numeral on a line of its own size). */
export const BRACE_H = 14;
export const BRACE_LABEL_H = BAR_NUMERAL_PX;
/** Between the two bars of a comparison. */
export const ROW_GAP = 12;
/** Between the two bars of a two-step model: the strip that joins the shared piece. */
export const LINK_GAP = 28;
/** The narrowest piece ("?" or a one-digit number at 48 px, inside its border). */
export const MIN_PIECE = BAR_NUMERAL_PX + 4;
/** A blank piece (a two-step model's first result) needs no room for a label. */
const BLANK_PIECE = 36;

/**
 * The least width of a piece with this label at `px` numerals: a digit 0.55 em (Baloo 2 800:
 * 26.4 px at 48), its 3 px border and 4 px of air each side; never under `px` + 4.
 */
export const pieceNeed = (label: string, px: number = BAR_NUMERAL_PX): number =>
  label === '' ? BLANK_PIECE : Math.ceil(Math.max(px + 4, 0.55 * px * label.length + 14));
/** The step number left of each bar of a two-step model. */
export const BADGE_W = 44;
/** A piece's weight by its ratio to the biggest amount of the model. */
const BUCKETS: readonly [number, number][] = [
  [0.67, 1],
  [0.34, 0.7],
  [0, 0.5],
];

export const pieceWeight = (v: number, max: number): number => {
  const r = max > 0 ? v / max : 1;
  return (BUCKETS.find(([at]) => r >= at) as [number, number])[1];
};

export type PieceKind = 'known' | 'unknown' | 'first' | 'extra' | 'open';

/** An open tape's labelled part and its dashed open end: fixed px, never from the numbers. */
export const OPEN_PART_W = 140;
export const OPEN_END_W = 260;

export interface BarPiece {
  x: number;
  y: number;
  w: number;
  /** "45", "?", or "" for the first step's result. */
  label: string;
  kind: PieceKind;
  /** Colour slot of a known piece (0–2), by its place in its bar. */
  tone: number;
}

export interface BarBrace {
  x: number;
  /** The bracket's top. */
  y: number;
  w: number;
  label: string;
  /** Above its bar (the label over the bracket) or below it. */
  side: 'above' | 'below';
}

export interface BarLayout {
  w: number;
  h: number;
  pieces: BarPiece[];
  braces: BarBrace[];
  /** Two steps: the strip joining the shared piece, and each bar's step number. */
  link: { x: number; y: number; w: number; h: number } | null;
  badges: { y: number; label: string }[];
  /** The least width the model is drawn at (its narrowest piece MIN_PIECE). */
  minWidth: number;
  /** Its numerals' size (`barNumeralPx`) and its bars' height (`barHeight`), for the view. */
  numeralPx: number;
  barH: number;
}

const labelOf = (v: BarValue): string => (v === null ? '' : v === '?' ? '?' : String(v));
const kindOf = (v: BarValue): PieceKind => (v === null ? 'first' : v === '?' ? 'unknown' : 'known');

/**
 * The amounts a bar stands for, its unknowns solved from what it tells (only to size the pieces;
 * never drawn). `first` is the first step's result, for a second bar's `null`. Unknowns that
 * cannot be told apart (put-together/both's two parts) share what is left equally.
 */
export function solveRow(
  parts: readonly BarValue[],
  whole: BarValue,
  first?: number,
): { parts: number[]; whole: number } {
  const val = (v: BarValue) => (typeof v === 'number' ? v : v === null ? first : undefined);
  const known = parts.map(val);
  const w = val(whole);
  const missing = known.filter((v) => v === undefined).length;
  const sumKnown = known.reduce<number>((a, v) => a + (v ?? 0), 0);
  if (w !== undefined) {
    const each = missing > 0 ? Math.max(0, w - sumKnown) / missing : 0;
    return { parts: known.map((v) => v ?? each), whole: w };
  }
  const filled = known.map((v) => v ?? (missing > 0 && sumKnown > 0 ? sumKnown / parts.length : 1));
  return { parts: filled, whole: filled.reduce((a, v) => a + v, 0) };
}

/** Widths in units for the amounts of one bar, by bucket against `max`. */
const unitWidths = (values: readonly number[], max: number) =>
  values.map((v) => pieceWeight(v, max));

interface RowUnits {
  values: BarValue[];
  xs: number[];
  ws: number[];
  whole: BarValue;
}

function rowUnits(
  values: readonly BarValue[],
  amounts: readonly number[],
  max: number,
  whole: BarValue,
): RowUnits {
  const ws = unitWidths(amounts, max);
  const xs: number[] = [];
  let x = 0;
  for (const w of ws) {
    xs.push(x);
    x += w;
  }
  return { values: [...values], xs, ws, whole };
}

const rowEnd = (r: RowUnits) => (r.xs.at(-1) ?? 0) + (r.ws.at(-1) ?? 0);

/**
 * The model laid out to fit `maxWidth` (never narrower than its `minWidth`). `steps: false` drops
 * a two-step model's step numbers and their column: on the number pad (#239, MDA.20.t4) the
 * prompt never says "1" or "2", so the picture shows no numeral the prompt does not.
 */
export function layoutBarModel(spec: BarSpec, maxWidth: number, steps = true): BarLayout {
  const l = spec.open
    ? layoutOpen(spec)
    : spec.compare
      ? layoutCompare(spec, maxWidth)
      : spec.lower
        ? layoutTwoStep(spec, spec.lower, maxWidth, steps ? BADGE_W : 0)
        : layoutWhole(spec, maxWidth);
  // ALG.08: the unknown is named by its letter (one character, as wide as "?").
  const letter = spec.letter;
  if (!letter) return l;
  const named = (label: string) => (label === '?' ? letter : label);
  return {
    ...l,
    pieces: l.pieces.map((p) => ({ ...p, label: named(p.label) })),
    braces: l.braces.map((b) => ({ ...b, label: named(b.label) })),
  };
}

/**
 * The px per unit that fits `maxWidth`, never less than every piece's label needs (pieceNeed of
 * each width in units with its label).
 */
function fitScale(
  units: number,
  pieces: readonly { w: number; label: string }[],
  maxWidth: number,
  px: number = BAR_NUMERAL_PX,
) {
  const k0 = Math.max(...pieces.map((p) => pieceNeed(p.label, px) / p.w));
  const minWidth = Math.ceil(k0 * units);
  const w = Math.max(minWidth, Math.floor(maxWidth));
  return { k: w / units, w, minWidth };
}

/**
 * More equal unknown parts than this (MUL.10.t5 shares among up to ten) are drawn blank, with one
 * "?" over the first: ten "?" pieces need 520 px, more than the pad's picture has at 960 × 600.
 */
export const BAR_ASKED_PARTS_MAX = 6;

function layoutWhole(spec: BarSpec, maxWidth: number): BarLayout {
  if (spec.parts.length > BAR_ASKED_PARTS_MAX && spec.parts.every((p) => p === '?')) {
    return layoutEqualAsked(spec, maxWidth);
  }
  const solved = solveRow(spec.parts, spec.whole);
  const max = Math.max(...solved.parts);
  const row = rowUnits(spec.parts, solved.parts, max, spec.whole);
  const units = rowEnd(row);
  const { k, w, minWidth } = fitScale(
    units,
    row.values.map((v, i) => ({ w: row.ws[i] as number, label: labelOf(v) })),
    maxWidth,
  );
  const pieces = row.values.map((v, i) => ({
    x: (row.xs[i] as number) * k,
    y: 0,
    w: (row.ws[i] as number) * k,
    label: labelOf(v),
    kind: kindOf(v),
    tone: i % 3,
  }));
  return {
    w,
    h: BAR_H + BRACE_H + BRACE_LABEL_H,
    pieces,
    braces: [{ x: 0, y: BAR_H + 4, w, label: labelOf(spec.whole), side: 'below' }],
    link: null,
    badges: [],
    minWidth,
    numeralPx: BAR_NUMERAL_PX,
    barH: BAR_H,
  };
}

/**
 * Many equal unknown parts (#239): the pieces equal and blank, a brace over the first with "?",
 * the brace with the whole under them all.
 */
function layoutEqualAsked(spec: BarSpec, maxWidth: number): BarLayout {
  const n = spec.parts.length;
  const { k, w, minWidth } = fitScale(
    n,
    spec.parts.map(() => ({ w: 1, label: '' })),
    maxWidth,
  );
  const top = BRACE_LABEL_H + BRACE_H;
  return {
    w,
    h: top + BAR_H + BRACE_H + BRACE_LABEL_H,
    pieces: spec.parts.map((_, i) => ({
      x: i * k,
      y: top,
      w: k,
      label: '',
      kind: 'unknown' as const,
      tone: 0,
    })),
    braces: [
      { x: 0, y: BRACE_LABEL_H, w: k, label: '?', side: 'above' },
      { x: 0, y: top + BAR_H + 4, w, label: labelOf(spec.whole), side: 'below' },
    ],
    link: null,
    badges: [],
    minWidth,
    numeralPx: BAR_NUMERAL_PX,
    barH: BAR_H,
  };
}

/**
 * An open tape (#239): the part of `parts[0]` at OPEN_PART_W, then the open end at OPEN_END_W, the
 * brace with the whole under both. The same size for every number, so it fits by scaling whole.
 */
function layoutOpen(spec: BarSpec): BarLayout {
  const w = OPEN_PART_W + OPEN_END_W;
  return {
    w,
    h: BAR_H + BRACE_H + BRACE_LABEL_H,
    pieces: [
      { x: 0, y: 0, w: OPEN_PART_W, label: labelOf(spec.parts[0] ?? '?'), kind: 'known', tone: 0 },
      { x: OPEN_PART_W, y: 0, w: OPEN_END_W, label: '', kind: 'open', tone: 0 },
    ],
    braces: [{ x: 0, y: BAR_H + 4, w, label: labelOf(spec.whole), side: 'below' }],
    link: null,
    badges: [],
    minWidth: w,
    numeralPx: BAR_NUMERAL_PX,
    barH: BAR_H,
  };
}

function layoutCompare(spec: BarSpec, maxWidth: number): BarLayout {
  const c = spec.compare as NonNullable<BarSpec['compare']>;
  const extra = spec.parts[1] ?? '?';
  const known = (v: BarValue) => (typeof v === 'number' ? v : undefined);
  let big = known(c.bigger);
  let small = known(c.smaller);
  let gap = known(extra);
  if (big === undefined) big = (small ?? 0) + (gap ?? 0);
  if (small === undefined) small = big - (gap ?? 0);
  if (gap === undefined) gap = big - small;
  // The smaller bar and the extra piece share the lower row by their own buckets (the bigger of
  // the two wider, equal within 1.5x), so the row never draws a smaller amount wider (review #134).
  const ws = pieceWeight(small, Math.max(small, gap));
  const wg = pieceWeight(gap, Math.max(small, gap));
  const share = ws / (ws + wg);
  const minWidth = Math.ceil(
    Math.max(
      pieceNeed(labelOf(c.bigger)),
      pieceNeed(labelOf(c.smaller)) / share,
      pieceNeed(labelOf(extra)) / (1 - share),
    ),
  );
  const w = Math.max(minWidth, Math.floor(maxWidth));
  const smallW = Math.round(w * share);
  return {
    w,
    h: 2 * BAR_H + ROW_GAP,
    pieces: [
      { x: 0, y: 0, w, label: labelOf(c.bigger), kind: kindOf(c.bigger), tone: 0 },
      {
        x: 0,
        y: BAR_H + ROW_GAP,
        w: smallW,
        label: labelOf(c.smaller),
        kind: kindOf(c.smaller),
        tone: 1,
      },
      {
        x: smallW,
        y: BAR_H + ROW_GAP,
        w: w - smallW,
        label: labelOf(extra),
        kind: extra === '?' ? 'unknown' : 'extra',
        tone: 2,
      },
    ],
    braces: [],
    link: null,
    badges: [],
    minWidth,
    numeralPx: BAR_NUMERAL_PX,
    barH: BAR_H,
  };
}

/** The x-span (in units) of a row's first-step result: its `null` piece, or the whole bar. */
function linkSpan(r: RowUnits): [number, number] | null {
  const i = r.values.indexOf(null);
  if (i >= 0) return [r.xs[i] as number, (r.xs[i] as number) + (r.ws[i] as number)];
  if (r.whole === null) return [0, rowEnd(r)];
  return null;
}

function layoutTwoStep(
  spec: BarSpec,
  lower: NonNullable<BarSpec['lower']>,
  maxWidth: number,
  badgeW: number,
): BarLayout {
  const top = solveRow(spec.parts, spec.whole);
  const firstIdx = spec.parts.indexOf(null);
  const first = firstIdx >= 0 ? (top.parts[firstIdx] as number) : top.whole;
  const bottom = solveRow(lower.parts, lower.whole, first);
  const max = Math.max(...top.parts, ...bottom.parts);
  const r1 = rowUnits(spec.parts, top.parts, max, spec.whole);
  const r2 = rowUnits(lower.parts, bottom.parts, max, lower.whole);
  const s1 = linkSpan(r1) ?? [0, rowEnd(r1)];
  const s2 = linkSpan(r2) ?? [0, rowEnd(r2)];
  // The second bar is scaled and moved so its share of the first step's result sits exactly under
  // the first bar's.
  const scale = (s1[1] - s1[0]) / (s2[1] - s2[0]);
  const off = s1[0] - s2[0] * scale;
  const xs2 = r2.xs.map((x) => x * scale + off);
  const ws2 = r2.ws.map((w) => w * scale);
  const left = Math.min(0, ...xs2);
  const right = Math.max(rowEnd(r1), ...xs2.map((x, i) => x + (ws2[i] as number)));
  const units = right - left;
  // 40 px numerals, so the model fits beside a story at 960 × 600 (TWO_STEP_NUMERAL_PX).
  const px = TWO_STEP_NUMERAL_PX;
  const barH = barHeight(px);
  const braceLabelH = px;
  const fit = fitScale(
    units,
    [
      ...r1.values.map((v, i) => ({ w: r1.ws[i] as number, label: labelOf(v) })),
      ...r2.values.map((v, i) => ({ w: ws2[i] as number, label: labelOf(v) })),
    ],
    maxWidth - badgeW,
    px,
  );
  const k = fit.k;
  const toPx = (u: number) => badgeW + (u - left) * k;
  const topBrace = spec.whole !== null;
  const bottomBrace = lower.whole !== null;
  const y1 = topBrace ? braceLabelH + BRACE_H : 0;
  const y2 = y1 + barH + LINK_GAP;
  const pieces: BarPiece[] = [
    ...r1.values.map((v, i) => ({
      x: toPx(r1.xs[i] as number),
      y: y1,
      w: (r1.ws[i] as number) * k,
      label: labelOf(v),
      kind: kindOf(v),
      tone: i % 3,
    })),
    ...r2.values.map((v, i) => ({
      x: toPx(xs2[i] as number),
      y: y2,
      w: (ws2[i] as number) * k,
      label: labelOf(v),
      kind: kindOf(v),
      tone: (i + 1) % 3,
    })),
  ];
  const braces: BarBrace[] = [];
  if (topBrace)
    braces.push({
      x: toPx(0),
      y: braceLabelH,
      w: rowEnd(r1) * k,
      label: labelOf(spec.whole),
      side: 'above',
    });
  if (bottomBrace) {
    const x0 = Math.min(...xs2);
    braces.push({
      x: toPx(x0),
      y: y2 + barH + 4,
      w: (Math.max(...xs2.map((x, i) => x + (ws2[i] as number))) - x0) * k,
      label: labelOf(lower.whole),
      side: 'below',
    });
  }
  return {
    w: fit.w + badgeW,
    h: y2 + barH + (bottomBrace ? BRACE_H + braceLabelH : 0),
    pieces,
    braces,
    link: { x: toPx(s1[0]), y: y1 + barH, w: (s1[1] - s1[0]) * k, h: LINK_GAP },
    badges: badgeW
      ? [
          { y: y1, label: '1' },
          { y: y2, label: '2' },
        ]
      : [],
    minWidth: fit.minWidth + badgeW,
    numeralPx: px,
    barH,
  };
}

type T = (key: string, vars?: Record<string, string | number>) => string;

/**
 * The model's accessible name: its structure and the amounts the story tells, with "?" for the
 * unknown and never an operation word (#17 slice 4d). The first step's result is "the amount from
 * bar 1". `steps: false` (the number pad, #239) names a two-step model's bars "the top bar" and
 * "the bar under it", as drawn, never by a step number the prompt does not say, and a row of one
 * told amount repeated says how many ("4 parts of 5", MDA.20.t4's baskets).
 */
export function describeBarModel(spec: BarSpec, t: T, steps = true): string {
  const word = (v: BarValue) =>
    v === null
      ? t('ui.widget.bar.from-first')
      : v === '?' && spec.letter
        ? spec.letter
        : labelOf(v);
  const list = (vs: readonly BarValue[]) => vs.map(word).join(', ');
  // An open tape names the whole and one part, never how many parts (#239).
  if (spec.open) {
    return t('ui.widget.bar.open', { whole: word(spec.whole), each: word(spec.parts[0] ?? '?') });
  }
  if (spec.compare)
    return t('ui.widget.bar.compare', {
      bigger: word(spec.compare.bigger),
      smaller: word(spec.compare.smaller),
      extra: word(spec.parts[1] ?? '?'),
    });
  if (spec.lower) {
    const each = (parts: readonly BarValue[]) =>
      parts.length > 1 && typeof parts[0] === 'number' && parts.every((p) => p === parts[0])
        ? t('ui.widget.bar.same', { n: parts.length, each: parts[0] })
        : t('ui.widget.bar.parts', { parts: list(parts) });
    const row = (n: number, parts: readonly BarValue[], whole: BarValue) =>
      steps
        ? t('ui.widget.bar.row', { n, parts: list(parts), whole: word(whole) })
        : t(n === 1 ? 'ui.widget.bar.top' : 'ui.widget.bar.under', {
            parts: each(parts),
            whole: word(whole),
          });
    return [
      t('ui.widget.bar.two'),
      row(1, spec.parts, spec.whole),
      row(2, spec.lower.parts, spec.lower.whole),
    ].join(' ');
  }
  // Every part "?" (MUL.10.t5's d rows, a free split's two parts): how many, never "equal",
  // which a free split is not (#239 review).
  if (spec.parts.length > 1 && spec.parts.every((p) => p === '?') && !spec.letter)
    return t('ui.widget.bar.unknown-parts', { n: spec.parts.length, whole: word(spec.whole) });
  return t('ui.widget.bar.whole', { parts: list(spec.parts), whole: word(spec.whole) });
}

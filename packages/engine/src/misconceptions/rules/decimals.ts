// K02 (#17) slice 7c: tenths and hundredths (dec.place: DEC.01–DEC.03).
// - MC.decimal-longer-is-larger (decimalLongerIsLarger): of two decimals, the one with more digits
//   taken as the larger (0.25 > 0.5): a `<` or `>` that makes the longer numeral the larger in a
//   comparison where it is the smaller, or the longer (smaller) number typed as the greater.
// - MC.decimal-zero-on-end (decimalZeroOnEnd): a zero on the end taken to change the number
//   (0.50 > 0.5): `<` or `>` for two equal numbers (predicted: the longer one taken as the larger).
// - MC.decimal-place-shift (decimalPlaceShift): a decimal typed one place off: 0.3 typed as 3 or
//   0.03, 0.05 as 0.5, 0.47 as 4.7 ("four and seven").
// - MC.decimal-fraction-parts (decimalFractionParts): a fraction written as its two numbers with
//   a point between them: 3/10 typed as 3.10, 47/100 as 47.1 (the box holds three digits, so
//   "47.100" is cut to 47.1).

import type { GeneratedItem, ResponseValue } from '@number-island/shared';
import type { MisconceptionRule } from '../rules';

const EPS = 1e-9;
const close = (a: number, b: number) => Math.abs(a - b) < EPS;
const isDec = (item: GeneratedItem) => typeof item.params.hundredths === 'number';

/** A comparison item's sides (in hundredths) and how many places each is written with. */
function sides(item: GeneratedItem): { l: number; r: number; lp: number; rp: number } | null {
  const w = item.widget;
  if (!isDec(item) || w.format !== 'compare' || w.ask !== 'symbol') return null;
  const one = (s: typeof w.left) => {
    if (s.kind !== 'expression' || s.expr.tokens.length !== 1) return null;
    const tok = s.expr.tokens[0];
    if (tok?.t !== 'num') return null;
    const h = Math.round(tok.v * 100);
    return { h, places: tok.places ?? (h % 10 === 0 ? 1 : 2) };
  };
  const l = one(w.left);
  const r = one(w.right);
  return l && r ? { l: l.h, r: r.h, lp: l.places, rp: r.places } : null;
}

/** The relation that makes the longer side the larger: `>` when the left is written longer. */
const longerWins = (s: { lp: number; rp: number }) => (s.lp > s.rp ? '>' : '<');

/** The two numbers of a "type the greater" item (number-pad, dec.place `greater`). */
function greaterPair(item: GeneratedItem): { longer: number; shorter: number } | null {
  if (!isDec(item) || item.params.mode !== 'greater' || item.widget.format !== 'number-pad') {
    return null;
  }
  const a = Number(item.params.hundredths);
  const b = Number(item.params.other);
  const pa = a % 10 === 0 ? 1 : 2;
  const pb = b % 10 === 0 ? 1 : 2;
  if (pa === pb) return null;
  return pa > pb ? { longer: a, shorter: b } : { longer: b, shorter: a };
}

function longerSmallerApplies(item: GeneratedItem): boolean {
  const s = sides(item);
  if (s) return s.l !== s.r && s.lp !== s.rp && (s.lp > s.rp ? s.l < s.r : s.r < s.l);
  const g = greaterPair(item);
  return g !== null && g.longer < g.shorter;
}

function longerSmallerPredict(item: GeneratedItem): ResponseValue | null {
  if (!longerSmallerApplies(item)) return null;
  const s = sides(item);
  if (s) return { kind: 'choice', id: longerWins(s) };
  const g = greaterPair(item);
  return g ? { kind: 'number', value: g.longer / 100 } : null;
}

export const decimalLongerIsLarger: MisconceptionRule = {
  id: 'decimalLongerIsLarger',
  kind: 'answer',
  applies: longerSmallerApplies,
  predict: longerSmallerPredict,
  match(item, r) {
    const want = longerSmallerPredict(item);
    if (!want) return false;
    if (want.kind === 'choice') return r.kind === 'choice' && r.id === want.id;
    return want.kind === 'number' && r.kind === 'number' && close(r.value, want.value);
  },
};

function zeroOnEndPredict(item: GeneratedItem): ResponseValue | null {
  const s = sides(item);
  return s && s.l === s.r && s.lp !== s.rp ? { kind: 'choice', id: longerWins(s) } : null;
}

export const decimalZeroOnEnd: MisconceptionRule = {
  id: 'decimalZeroOnEnd',
  kind: 'answer',
  applies: (item) => zeroOnEndPredict(item) !== null,
  predict: zeroOnEndPredict,
  // Either unequal sign: its line says why the two are the same amount, which is true of both
  // (#17 slice 7c, orchestrator note 3). The prediction stays the longer taken as the larger.
  match(item, r) {
    return zeroOnEndPredict(item) !== null && r.kind === 'choice' && (r.id === '<' || r.id === '>');
  },
};

/** The decimal a dec.place item asks to be typed (a number answer with a point), or null. */
function typedDecimal(item: GeneratedItem): number | null {
  const a = item.answer;
  if (!isDec(item) || a.kind !== 'number' || item.params.mode === 'greater') return null;
  const f = item.widget.format;
  // The grid count and the hundredths line take their numbers in hundredths (47), not decimals.
  return f === 'number-pad' || f === 'fraction-line' ? a.value : null;
}

export const decimalPlaceShift: MisconceptionRule = {
  id: 'decimalPlaceShift',
  kind: 'answer',
  applies: (item) => typedDecimal(item) !== null,
  predict(item) {
    const v = typedDecimal(item);
    return v === null ? null : { kind: 'number', value: Number((v * 10).toFixed(3)) };
  },
  match(item, r: ResponseValue) {
    const v = typedDecimal(item);
    if (v === null || r.kind !== 'number' || close(r.value, v)) return false;
    return close(r.value, v * 10) || close(r.value, v / 10);
  },
};

/** The fraction an item shows as a/b next to the box (dec.place `write`, symbols). */
function shownFraction(item: GeneratedItem): { a: number; b: number } | null {
  const w = item.widget;
  if (!isDec(item) || w.format !== 'number-pad') return null;
  const tok = w.expression?.tokens[0];
  return tok?.t === 'frac' && typeof tok.a === 'number' && typeof tok.b === 'number'
    ? { a: tok.a, b: tok.b }
    : null;
}

/** "a.b" as typed into a three-digit box: 3/10 → 3.1, 47/100 → 47.1. */
function partsTyped(f: { a: number; b: number }): number {
  const digits = `${f.a}${f.b}`.slice(0, 3);
  const whole = String(f.a);
  return Number(`${whole}.${digits.slice(whole.length) || '0'}`);
}

export const decimalFractionParts: MisconceptionRule = {
  id: 'decimalFractionParts',
  kind: 'answer',
  applies: (item) => shownFraction(item) !== null,
  predict(item) {
    const f = shownFraction(item);
    return f ? { kind: 'number', value: partsTyped(f) } : null;
  },
  match(item, r) {
    const f = shownFraction(item);
    return f !== null && r.kind === 'number' && close(r.value, partsTyped(f));
  },
};

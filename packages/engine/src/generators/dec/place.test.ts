// dec.place (#17 slice 7c: DEC.01–DEC.03). Over every value a template can draw: the item builds,
// its worked solution replays to a correct response, the picture shows what the prompt asks about
// (one whole, the value never printed where it is asked), and the typed forms of a decimal check
// as the feedback says. Then the comparison pairs: every class keeps its promise, and their mix
// keeps the longer numeral from deciding a comparison.

import type {
  GeneratedItem,
  ItemFormat,
  ItemTemplate,
  ParamValues,
  Representation,
  Tier,
} from '@number-island/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { initContent, resetContent } from '../../content/binding';
import { lineLabels } from '../../formats/number-line-place';
import { checkResponse } from '../../items/check';
import { generateItemFromParams } from '../../items/generate';
import { itemSolution, replaySteps } from '../../items/solution';
import {
  decimalFractionParts,
  decimalLongerIsLarger,
  decimalPlaceShift,
  decimalZeroOnEnd,
} from '../../misconceptions/rules/decimals';
import { createRng } from '../../rng';
import { DEC_PAIRS, type DecPair, decPlace, decValue, pairOf } from './place';

let nextId = 0;
const tpl = (format: ItemFormat, tier: Tier, representation: Representation): ItemTemplate => {
  nextId += 1;
  return {
    id: `T.dec.place.${format}.${nextId}`,
    skillId: 'X.01',
    format,
    tier,
    representation,
    generator: 'dec.place',
    params: {},
    difficulty: { base: 0, features: {} },
    narration: { prompt: 'p.x', hints: ['h.one', 'h.two', 'h.three'] },
  } as ItemTemplate;
};

beforeEach(() => {
  resetContent();
  initContent({ templates: [], narration: {}, misconceptions: [] });
});

function solved(t: ItemTemplate, params: ParamValues): GeneratedItem {
  expect(decPlace.accepts?.(params, t), JSON.stringify(params)).toBe(true);
  const item = generateItemFromParams(t, params, { checkConstraints: false });
  const replayed = replaySteps(item, itemSolution(item, t));
  expect(replayed && checkResponse(item, replayed).correct, JSON.stringify(params)).toBe(true);
  return item;
}

const tenths = [10, 20, 30, 40, 50, 60, 70, 80, 90];
const hundredths = Array.from({ length: 99 }, (_, i) => i + 1).filter((h) => h % 10 !== 0);
const all = Array.from({ length: 99 }, (_, i) => i + 1);

describe('DEC.01: tenths', () => {
  it('reads every tenth on a 0–1 line labelled only at the wholes, typed as a decimal', () => {
    const t = tpl('fraction-line', 'pictorial', 'fraction-line');
    for (const h of tenths) {
      const item = solved(t, { hundredths: h, places: 1, mode: 'read' });
      const w = item.widget;
      if (w.format !== 'fraction-line') throw new Error('format');
      expect(w).toMatchObject({ labels: 'wholes', decimalLabels: true, denominator: 10, max: 1 });
      expect(w.target).toEqual({ a: h / 10, b: 10 });
      expect(item.answer).toEqual({ kind: 'number', value: h / 100, tolerance: 0.001 });
      // 0.30 for 0.3 is the same number: right. 3 (0.3 read as 3) and 0.03 are wrong.
      expect(checkResponse(item, { kind: 'number', value: Number(`0.${h / 10}0`) }).correct).toBe(
        true,
      );
      expect(checkResponse(item, { kind: 'number', value: h / 10 }).correct).toBe(false);
      expect(checkResponse(item, { kind: 'number', value: h / 1000 }).correct).toBe(false);
      // "0.", "0.0" and "0" are sent as 0: wrong, and no misconception line claims them.
      expect(checkResponse(item, { kind: 'number', value: 0 }).correct).toBe(false);
    }
  });

  it('a typed 0 ("0.", "0.0", "0") matches no decimal rule', () => {
    for (const [fmt, tier, rep, params] of [
      ['fraction-line', 'pictorial', 'fraction-line', { hundredths: 30, places: 1, mode: 'read' }],
      ['number-pad', 'abstract', 'symbols', { hundredths: 47, places: 2, mode: 'write' }],
      ['number-pad', 'abstract', 'symbols', { hundredths: 47, places: 2, mode: 'parts' }],
    ] as const) {
      const t = solved(tpl(fmt, tier, rep), params);
      for (const rule of [decimalPlaceShift, decimalFractionParts, decimalLongerIsLarger])
        expect(rule.match(t, { kind: 'number', value: 0 })).toBe(false);
    }
  });

  it('builds every tenth on the flat-as-one-whole mat with flats and rods', () => {
    const t = tpl('base-ten-build', 'concrete', 'base-ten');
    for (const h of tenths) {
      const item = solved(t, { hundredths: h, places: 1, mode: 'build' });
      expect(item.widget).toMatchObject({
        wholeIs: 'flat',
        target: h,
        pieces: { hundreds: true, tens: true, ones: false },
      });
    }
  });

  it('writes a/10 as a decimal, and a bar in tenths as a decimal', () => {
    const sym = tpl('number-pad', 'abstract', 'symbols');
    const strip = tpl('number-pad', 'pictorial', 'fraction-strip');
    for (const h of tenths) {
      const a = solved(sym, { hundredths: h, places: 1, mode: 'write' });
      if (a.widget.format !== 'number-pad') throw new Error('format');
      expect(a.widget.expression?.tokens[0]).toEqual({ t: 'frac', a: h / 10, b: 10 });
      expect(a.widget.blanks).toEqual([{ id: 'x', maxDigits: 3, allowDecimal: true }]);
      const b = solved(strip, { hundredths: h, places: 1, mode: 'shaded' });
      if (b.widget.format !== 'number-pad') throw new Error('format');
      expect(b.widget.stimulus).toMatchObject({ kind: 'fraction', parts: 10, shaded: h / 10 });
      // The strip item's own picture is the bar: its hint draws no second bar.
      expect(b.hints.some((s) => s.overlay !== undefined)).toBe(false);
    }
  });

  it('refuses a hundredth where tenths are asked', () => {
    const t = tpl('fraction-line', 'pictorial', 'fraction-line');
    expect(decPlace.accepts?.({ hundredths: 47, places: 1, mode: 'read' }, t)).toBe(false);
    expect(decPlace.accepts?.({ hundredths: 30, places: 2, mode: 'read' }, t)).toBe(false);
  });
});

describe('DEC.02: hundredths and tenths together', () => {
  it('shows every count on the 10 × 10 grid that is one whole, filled row by row', () => {
    const t = tpl('area-tiles', 'pictorial', 'area-grid');
    for (const h of all) {
      const item = solved(t, { hundredths: h, places: h % 10 === 0 ? 1 : 2, mode: 'read' });
      const w = item.widget;
      if (w.format !== 'area-tiles') throw new Error('format');
      expect(w).toMatchObject({ mode: 'count', decimalGrid: true, region: { w: 10, h: 10 } });
      expect([...w.region.mask].filter((c) => c === '1')).toHaveLength(h);
      expect(w.region.mask.indexOf('0')).toBe(h);
      expect(item.answer).toEqual({ kind: 'number', value: h });
    }
  });

  it('builds every hundredth with rods and units', () => {
    const t = tpl('base-ten-build', 'concrete', 'base-ten');
    for (const h of hundredths) {
      const item = solved(t, { hundredths: h, places: 2, mode: 'build' });
      // No flat in the tray: no value reaches a whole, and three proportional columns would draw
      // the pieces under their floor at 960 × 600. The first line names only what is on the mat.
      expect(item.widget).toMatchObject({
        wholeIs: 'flat',
        pieces: { hundreds: false, tens: true, ones: true },
      });
      expect(itemSolution(item, t)[0]?.say).toBe('gen.dec.place.build2');
    }
    const tenth = solved(t, { hundredths: 30, places: 1, mode: 'build' });
    expect(itemSolution(tenth, t)[0]?.say).toBe('gen.dec.place.build1');
  });

  it('writes a/100 and "t tenths and o hundredths" as a decimal', () => {
    const sym = tpl('number-pad', 'abstract', 'symbols');
    for (const h of hundredths) {
      const a = solved(sym, { hundredths: h, places: 2, mode: 'write' });
      expect(a.answer).toEqual({ kind: 'number', value: decValue(h), tolerance: 0.001 });
      if (h >= 10) {
        const b = solved(sym, { hundredths: h, places: 2, mode: 'parts' });
        expect(b.answer).toMatchObject({ value: decValue(h) });
      } else {
        expect(decPlace.accepts?.({ hundredths: h, places: 2, mode: 'parts' }, sym)).toBe(false);
      }
    }
    // 0.05 and 0.5 are different numbers; 0.47 and 4.7 too.
    const five = solved(sym, { hundredths: 5, places: 2, mode: 'write' });
    expect(checkResponse(five, { kind: 'number', value: 0.5 }).correct).toBe(false);
    expect(checkResponse(five, { kind: 'number', value: 0.05 }).correct).toBe(true);
  });
});

describe('DEC.03: compare to hundredths', () => {
  it('reads every hundredth off a line from one tenth to the next, never at a label', () => {
    const t = tpl('number-line-place', 'pictorial', 'number-line');
    for (const h of hundredths) {
      if (h % 5 === 0) {
        expect(decPlace.accepts?.({ hundredths: h, places: 2, mode: 'read' }, t)).toBe(false);
        continue;
      }
      const item = solved(t, { hundredths: h, places: 2, mode: 'read' });
      const w = item.widget;
      if (w.format !== 'number-line-place') throw new Error('format');
      expect(w.valueScale).toBe(100);
      expect(w.max - w.min).toBe(10);
      expect(w.min % 10).toBe(0);
      expect(lineLabels(w)).not.toContain(h);
    }
  });

  const spec = (pair: DecPair, mode: 'compare' | 'greater') => ({
    hundredths: { kind: 'int' as const, min: 1, max: 99 },
    other: { kind: 'int' as const, min: 1, max: 99 },
    places: { kind: 'const' as const, value: 2 },
    mode: { kind: 'const' as const, value: mode },
    pair: { kind: 'const' as const, value: pair },
    swap: { kind: 'bool' as const, p: 0.5 },
  });

  it('keeps each pair class true on 400 draws, and solves every one', () => {
    const cmp = tpl('compare', 'abstract', 'symbols');
    const pad = tpl('number-pad', 'abstract', 'symbols');
    for (const pair of DEC_PAIRS) {
      for (let seed = 1; seed <= 400; seed++) {
        const p = decPlace.sample(spec(pair, 'compare'), createRng(seed));
        const { left, right, leftPlaces, rightPlaces } = pairOf(p);
        const [tenth, other] = p.swap ? [right, left] : [left, right];
        const otherPlaces = p.swap ? leftPlaces : rightPlaces;
        if (pair !== 'same-length') expect(tenth % 10, pair).toBe(0);
        switch (pair) {
          case 'longer-smaller':
            expect(otherPlaces).toBe(2);
            expect(other).toBeLessThan(tenth);
            // Read as whole numbers (5 and 25) the longer looks larger.
            expect(other % 10).not.toBe(0);
            expect(other).toBeGreaterThan(tenth / 10);
            break;
          case 'longer-larger':
          case 'longer-up':
            expect(otherPlaces).toBe(2);
            expect(other).toBeGreaterThan(tenth);
            if (pair === 'longer-larger') expect(Math.floor(other / 10)).toBe(tenth / 10);
            else expect(Math.floor(other / 10)).toBeGreaterThan(tenth / 10);
            break;
          case 'same-length':
            expect(leftPlaces).toBe(2);
            expect(rightPlaces).toBe(2);
            expect(left).not.toBe(right);
            break;
          case 'equal':
            expect(left).toBe(right);
            expect(new Set([leftPlaces, rightPlaces])).toEqual(new Set([1, 2]));
            break;
        }
        solved(cmp, p);
        if (pair !== 'equal' && pair !== 'same-length') solved(pad, { ...p, mode: 'greater' });
      }
    }
  });

  it('writes the equal pair as 0.5 and 0.50 and answers "="', () => {
    const cmp = tpl('compare', 'abstract', 'symbols');
    const item = solved(cmp, {
      hundredths: 50,
      other: 50,
      pair: 'equal',
      swap: false,
      places: 2,
      mode: 'compare',
    });
    if (item.widget.format !== 'compare') throw new Error('format');
    expect(item.widget.left).toEqual({
      kind: 'expression',
      expr: { tokens: [{ t: 'num', v: 0.5, places: 1 }] },
    });
    expect(item.widget.right).toEqual({
      kind: 'expression',
      expr: { tokens: [{ t: 'num', v: 0.5, places: 2 }] },
    });
    expect(item.answer).toEqual({ kind: 'choice', id: '=' });
  });

  it('the shipped mix: the longer numeral is the larger about as often as the smaller', () => {
    // DEC.03.t1's weights (templates/DEC.yaml): longer-smaller 7, longer-larger 4, longer-up 3,
    // same-length 2, equal 3 (of 19: equal is 1 in 6.3).
    const weights: Record<DecPair, number> = {
      'longer-smaller': 7,
      'longer-larger': 4,
      'longer-up': 3,
      'same-length': 2,
      equal: 3,
    };
    const total = Object.values(weights).reduce((s, w) => s + w, 0);
    const longerLarger = (weights['longer-larger'] + weights['longer-up']) / total;
    const longerSmaller = weights['longer-smaller'] / total;
    expect(Math.abs(longerLarger - longerSmaller)).toBeLessThan(0.01);
    // Reading the digits as whole numbers (5 against 25) is wrong in every longer-smaller pair.
    expect(longerSmaller).toBeGreaterThan(0.3);
    expect(weights.equal / total).toBeGreaterThan(1 / 7);
  });
});

describe('decimal misconceptions', () => {
  const cmp = tpl('compare', 'abstract', 'symbols');
  const pad = tpl('number-pad', 'abstract', 'symbols');
  const line = tpl('fraction-line', 'pictorial', 'fraction-line');
  const pair = (h: number, o: number, p: DecPair, swap = false, mode = 'compare') => ({
    hundredths: h,
    other: o,
    pair: p,
    swap,
    places: 2,
    mode,
  });

  it('longer is larger: 0.25 taken as more than 0.5, on either side and when typed', () => {
    const a = solved(cmp, pair(50, 25, 'longer-smaller'));
    expect(decimalLongerIsLarger.match(a, { kind: 'choice', id: '<' })).toBe(true);
    expect(decimalLongerIsLarger.match(a, { kind: 'choice', id: '>' })).toBe(false);
    const b = solved(cmp, pair(50, 25, 'longer-smaller', true));
    expect(decimalLongerIsLarger.match(b, { kind: 'choice', id: '>' })).toBe(true);
    const g = solved(pad, pair(20, 19, 'longer-smaller', false, 'greater'));
    expect(decimalLongerIsLarger.match(g, { kind: 'number', value: 0.19 })).toBe(true);
    expect(decimalLongerIsLarger.match(g, { kind: 'number', value: 0.2 })).toBe(false);
    // Where the longer is the larger, picking it is right: the rule does not apply.
    const c = solved(cmp, pair(70, 72, 'longer-larger'));
    expect(decimalLongerIsLarger.applies?.(c)).toBe(false);
    expect(decimalLongerIsLarger.match(c, { kind: 'choice', id: '<' })).toBe(false);
  });

  it('zero on the end: 0.50 taken as more than 0.5', () => {
    const e = solved(cmp, pair(50, 50, 'equal'));
    expect(decimalZeroOnEnd.match(e, { kind: 'choice', id: '<' })).toBe(true);
    // The other unequal sign gets the same line: it is just as true ("the same amount").
    expect(decimalZeroOnEnd.match(e, { kind: 'choice', id: '>' })).toBe(true);
    expect(decimalZeroOnEnd.match(e, { kind: 'choice', id: '=' })).toBe(false);
    expect(decimalLongerIsLarger.applies?.(e)).toBe(false);
  });

  it('place shift: 0.3 as 3 or 0.03, 0.05 as 0.5, 0.47 as 4.7', () => {
    const t = solved(line, { hundredths: 30, places: 1, mode: 'read' });
    expect(decimalPlaceShift.match(t, { kind: 'number', value: 3 })).toBe(true);
    expect(decimalPlaceShift.match(t, { kind: 'number', value: 0.03 })).toBe(true);
    expect(decimalPlaceShift.match(t, { kind: 'number', value: 0.3 })).toBe(false);
    expect(decimalPlaceShift.match(t, { kind: 'number', value: 0.4 })).toBe(false);
    const five = solved(pad, { hundredths: 5, places: 2, mode: 'write' });
    expect(decimalPlaceShift.match(five, { kind: 'number', value: 0.5 })).toBe(true);
    const parts = solved(pad, { hundredths: 47, places: 2, mode: 'parts' });
    expect(decimalPlaceShift.match(parts, { kind: 'number', value: 4.7 })).toBe(true);
    // The grid count is typed in hundredths: no decimal to shift.
    const grid = solved(tpl('area-tiles', 'pictorial', 'area-grid'), {
      hundredths: 47,
      places: 2,
      mode: 'read',
    });
    expect(decimalPlaceShift.applies?.(grid)).toBe(false);
  });

  it('fraction parts: 3/10 typed as 3.10, 47/100 as 47.1 (three digits)', () => {
    const t = solved(pad, { hundredths: 30, places: 1, mode: 'write' });
    expect(decimalFractionParts.match(t, { kind: 'number', value: 3.1 })).toBe(true);
    expect(decimalFractionParts.match(t, { kind: 'number', value: 0.3 })).toBe(false);
    const h = solved(pad, { hundredths: 47, places: 2, mode: 'write' });
    expect(decimalFractionParts.match(h, { kind: 'number', value: 47.1 })).toBe(true);
    // No fraction on screen (the parts said, the bar): the rule does not apply.
    expect(
      decimalFractionParts.applies?.(solved(pad, { hundredths: 47, places: 2, mode: 'parts' })),
    ).toBe(false);
  });
});

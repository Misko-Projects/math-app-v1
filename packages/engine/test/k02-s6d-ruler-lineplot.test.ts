// K02 slice 6d (#17): MEA.21 (rulers to the half and quarter inch) and DAT.08 (line plots in
// halves and quarters). Every shipped template over 300 seeds: the drawing is inside the bounds
// measured at 960 × 600, the answer checks, no line says or writes the answer before the last
// worked step, and every length is said in words ("2 and three fourths"), never "2 3/4".

import type { GeneratedItem, ItemTemplate } from '@number-island/shared';
import { widgetConfigSchema } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { render } from '../src/content/render';
import {
  INCH_PART_WHOLE_MAX,
  isInchParts,
  measureLength,
  TOLD_RULER_MAX,
} from '../src/formats/measure-length';
import { FLAT_END_SPRITES } from '../src/generators/mea/length';
import { checkResponse } from '../src/items/check';
import { generateItem, generateItemFromParams } from '../src/items/generate';
import { itemExampleCorrect, itemSolution } from '../src/items/solution';
import {
  rulerCountTicks,
  rulerStartAtOne,
  rulerWholeOnly,
} from '../src/misconceptions/rules/rulerReading';
import { loadFixture } from './fixture';

const fixture = loadFixture();
const SEEDS = 300;
const tpl = (id: string): ItemTemplate => {
  const t = fixture.templates.find((x) => x.id === id);
  if (!t) throw new Error(`no template ${id}`);
  return t;
};
const items = (t: ItemTemplate): GeneratedItem[] =>
  Array.from({ length: SEEDS }, (_, k) => generateItem(t, k + 1));

/** Every line a child hears before the last worked step, rendered. */
const stepsBeforeLast = (item: GeneratedItem, t: ItemTemplate): string[] =>
  itemSolution(item, t)
    .slice(0, -1)
    .map((s) => render(s.say, s.vars ?? {}));

describe('MEA.21 rulers to the half and quarter inch (K02 s6d)', () => {
  const reads = ['MEA.21.t1', 'MEA.21.t2'];

  it.each(reads)('%s: from 0, 1 inch or more, inside the measured ruler', (id) => {
    const t = tpl(id);
    const seen = { whole: 0, part: 0 };
    for (const item of items(t)) {
      const w = item.widget;
      if (w.format !== 'measure-length') throw new Error(id);
      expect(widgetConfigSchema.safeParse(w).success).toBe(true);
      expect(measureLength.configSchema.safeParse(w).success).toBe(true);
      expect(isInchParts(w)).toBe(true);
      // Only objects whose ends are flat edges on their marks (PR #160 evidence review).
      expect(FLAT_END_SPRITES).toContain(w.object.sprite);
      expect(w.startOffset).toBe(0);
      const v = w.object.length / 16;
      const most = INCH_PART_WHOLE_MAX[w.precision as 0.5 | 0.25];
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(most);
      // The object ends on a mark of the ruler's precision.
      expect(Number.isInteger(v / w.precision)).toBe(true);
      // The ruler runs one inch past: to 9 in for halves, 7 in for quarters (marks 22+ px apart).
      expect(Math.ceil(v) + 1).toBeLessThanOrEqual(w.precision === 0.25 ? 7 : 9);
      expect(item.answer).toEqual({ kind: 'number', value: v });
      expect(checkResponse(item, itemExampleCorrect(item, t)).correct).toBe(true);
      // A wrong part is wrong; the same length is right however it is reached.
      expect(checkResponse(item, { kind: 'number', value: v + w.precision }).correct).toBe(false);
      if (Number.isInteger(v)) seen.whole += 1;
      else seen.part += 1;
      // No step before the last says a length (0, where every ruler starts, is never asked).
      for (const line of stepsBeforeLast(item, t)) expect(line, id).not.toMatch(/[1-9]/);
    }
    // Whole lengths are drawn at both precisions, so the empty chip is a real answer.
    expect(seen.whole).toBeGreaterThan(10);
    expect(seen.part).toBeGreaterThan(seen.whole);
  });

  it('MEA.21.t3: a told length (never whole) marked on an empty ruler from 0', () => {
    const t = tpl('MEA.21.t3');
    for (const item of items(t)) {
      const w = item.widget;
      if (w.format !== 'measure-length') throw new Error('t3');
      expect(measureLength.configSchema.safeParse(w).success).toBe(true);
      expect(w.objectHidden).toBe(true);
      expect(w.input).toBe('tap-tick');
      const v = w.object.length / 16;
      expect(Number.isInteger(v)).toBe(false);
      expect(v).toBeLessThan(TOLD_RULER_MAX[0.25]);
      expect(item.answer).toMatchObject({ kind: 'placement', value: v, tolerance: 0 });
      expect(checkResponse(item, { kind: 'placement', value: v }).correct).toBe(true);
      expect(checkResponse(item, { kind: 'placement', value: v + 0.25 }).correct).toBe(false);
      // The prompt says the length in words: "Mark 2 and three fourths inches on the ruler."
      expect(item.prompt.text).toMatch(
        /^Mark \d and (one half|one fourth|three fourths) inches on the ruler\.$/,
      );
      expect(item.prompt.text).not.toMatch(/\//);
      const [whole] = item.prompt.text.match(/\d/) ?? [];
      expect(Number(whole)).toBe(Math.floor(v));
    }
  });

  it('MEA.21.t4: a part of an inch on a one-inch ruler (fraction-line)', () => {
    const t = tpl('MEA.21.t4');
    for (const item of items(t)) {
      expect(item.widget.format).toBe('fraction-line');
      expect(checkResponse(item, itemExampleCorrect(item, t)).correct).toBe(true);
      expect(item.prompt.text).not.toMatch(/\//);
    }
  });

  it('MEA.21 hints hold no digit', () => {
    for (const id of ['MEA.21.t1', 'MEA.21.t2', 'MEA.21.t3', 'MEA.21.t4']) {
      for (const h of tpl(id).narration.hints) expect(render(h), `${id} ${h}`).not.toMatch(/\d/);
    }
  });

  it('the ruler misconceptions predict a reading the keys can build, never the answer', () => {
    for (const id of reads) {
      for (const item of items(tpl(id))) {
        if (item.answer.kind !== 'number') throw new Error(id);
        const v = item.answer.value;
        const preds = [rulerCountTicks, rulerWholeOnly, rulerStartAtOne]
          .map((r) => r.predict?.(item) ?? null)
          .filter((p): p is { kind: 'number'; value: number } => p?.kind === 'number');
        for (const p of preds) {
          expect(p.value).not.toBe(v);
          expect(p.value).toBeGreaterThanOrEqual(1);
          expect(Number.isInteger(p.value * 4)).toBe(true);
        }
        // Distinct buggy readings: each wrong answer names one misconception.
        expect(new Set(preds.map((p) => p.value)).size).toBe(preds.length);
        expect(rulerWholeOnly.predict?.(item)).toEqual(
          Number.isInteger(v) ? null : { kind: 'number', value: Math.floor(v) },
        );
        expect(rulerStartAtOne.predict?.(item)).toEqual(
          v >= 2 ? { kind: 'number', value: v - 1 } : null,
        );
      }
    }
  });
});

describe('DAT.08 line plots in halves and quarters (K02 s6d)', () => {
  it.each([
    ['DAT.08.t1', 'at-least'],
    ['DAT.08.t3', 'less-than'],
  ])('%s: a count over part of the scale (%s) needs more than one stack', (id, q) => {
    const t = tpl(id);
    for (const item of items(t)) {
      const w = item.widget;
      if (w.format !== 'bar-graph-read') throw new Error(id);
      expect(widgetConfigSchema.safeParse(w).success).toBe(true);
      const { chart, question } = w;
      const step = chart.lineScale?.step ?? 1;
      expect([0.5, 0.25]).toContain(step);
      expect(chart.categories).toHaveLength(5);
      for (const c of chart.categories) expect(c.value).toBeLessThanOrEqual(4);
      expect(question.type).toBe('total');
      expect(question.categories.length).toBeGreaterThanOrEqual(2);
      expect(question.categories.length).toBeLessThan(5);
      const ids = chart.categories.map((c) => c.id);
      const asked = question.categories.map((c) => ids.indexOf(c));
      // A run of marks from the first (shorter than) or to the last (or longer).
      if (q === 'at-least') expect(asked.at(-1)).toBe(4);
      else expect(asked[0]).toBe(0);
      // At least two of the asked stacks hold Xs: one stack never answers (PR #160 review R1).
      expect(
        asked.filter((i) => (chart.categories[i]?.value ?? 0) > 0).length,
      ).toBeGreaterThanOrEqual(2);
      const sum = asked.reduce((n, i) => n + (chart.categories[i]?.value ?? 0), 0);
      expect(item.answer).toEqual({ kind: 'number', value: sum });
      expect(sum).toBeGreaterThanOrEqual(1);
      expect(checkResponse(item, itemExampleCorrect(item, t)).correct).toBe(true);
      // The prompt says the length in words, never with a slash.
      expect(item.prompt.text).not.toMatch(/\//);
      const at = Number(
        chart.categories[q === 'at-least' ? (asked[0] as number) : asked.length]?.id,
      );
      if (q === 'at-least') {
        expect(Number.isInteger(at)).toBe(false);
        expect(item.prompt.text).toMatch(/are \d and (one|three) (half|fourths?) inches long/);
      } else {
        expect(Number.isInteger(at)).toBe(true);
        expect(item.prompt.text).toContain(`shorter than ${at} inches`);
      }
      // Steps before the last name the marks to count (in words), never a count.
      for (const line of stepsBeforeLast(item, t)) {
        expect(line).toMatch(
          /^Count the Xs above \d+( and (one half|one fourth|three fourths))?\.$/,
        );
      }
    }
  });

  it('DAT.08.t2: a build in halves, one X per plank', () => {
    const t = tpl('DAT.08.t2');
    for (const item of items(t)) {
      const w = item.widget;
      if (w.format !== 'bar-graph-build' || w.data.kind !== 'measurements') throw new Error('t2');
      expect(w.chart.lineScale?.step).toBe(0.5);
      expect(w.chart.categories).toHaveLength(3);
      for (const v of w.data.values) expect(Number.isInteger(v * 2)).toBe(true);
      // At most 9 cards: three rows fit 960 x 600 (PR #160 review R1).
      expect(w.data.values.length).toBeLessThanOrEqual(9);
      expect(checkResponse(item, itemExampleCorrect(item, t)).correct).toBe(true);
    }
  });

  it('DAT.08 hints hold no digit', () => {
    for (const id of ['DAT.08.t1', 'DAT.08.t2', 'DAT.08.t3']) {
      for (const h of tpl(id).narration.hints) expect(render(h), `${id} ${h}`).not.toMatch(/\d/);
    }
  });
});

describe('PR #160 review round 1', () => {
  it('a part-scale count whose Xs sit in one stack is refused (the reviewer draw)', () => {
    const base = { min: 2, positions: 5, precision: 2, x1: 1, x2: 0, x3: 0, x4: 0, x5: 4 };
    const t1 = tpl('DAT.08.t1');
    const t3 = tpl('DAT.08.t3');
    expect(() => generateItemFromParams(t1, { ...base, question: 'at-least', at: 4 })).toThrow();
    expect(() => generateItemFromParams(t3, { ...base, question: 'less-than', at: 3 })).toThrow();
    // With a second stack in range both are asked.
    const ok = { ...base, x4: 2, x2: 1 };
    expect(generateItemFromParams(t1, { ...ok, question: 'at-least', at: 4 }).answer).toEqual({
      kind: 'number',
      value: 6,
    });
    expect(generateItemFromParams(t3, { ...ok, question: 'less-than', at: 3 }).answer).toEqual({
      kind: 'number',
      value: 2,
    });
  });
});

describe('PR #160 evidence review', () => {
  it('halves and quarters draw only flat-ended objects: a plank or a log', () => {
    expect([...FLAT_END_SPRITES]).toEqual(['plank', 'log']);
  });
});

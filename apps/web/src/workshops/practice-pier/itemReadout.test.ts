// @vitest-environment node
import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import {
  answerText,
  difficultyBreakdown,
  hintLines,
  inspectFromQuery,
  inspectItem,
  targetRange,
} from './itemReadout';

const graph = fixtureContent().graph;

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the fixture content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

describe('the Content Browser read-out (03 §10.1 step 9)', () => {
  const templates = Object.values(graph.templates);

  it('a seed and a target give the same item every time, and the target moves it', () => {
    for (const t of templates) {
      const { min, max } = targetRange(graph, t.id);
      const a = inspectItem(engine, t, 7, min);
      expect(inspectItem(engine, t, 7, min), t.id).toEqual(a);
      const hard = inspectItem(engine, t, 7, max);
      // Aiming higher never gives an easier item.
      expect(hard.difficulty, t.id).toBeGreaterThanOrEqual(a.difficulty - 1e-9);
    }
  });

  it('every shipped template reads out: narration text, rendered hints, answer, breakdown', () => {
    for (const t of templates) {
      const range = targetRange(graph, t.id);
      expect(range.min, t.id).toBeLessThanOrEqual(range.median);
      expect(range.median, t.id).toBeLessThanOrEqual(range.max);
      const item = inspectItem(engine, t, 3, range.median);
      expect(item.prompt.text.trim(), t.id).not.toBe('');
      expect(answerText(item), t.id).not.toBe('');
      const hints = hintLines(engine, item);
      expect(hints.length, t.id).toBe(item.hints.length);
      for (const h of hints) {
        expect(h.text.trim(), `${t.id} hint ${h.level}`).not.toBe('');
        // Every variable is filled in: no {placeholder} left in a line a child hears.
        expect(h.text, `${t.id} hint ${h.level}`).not.toMatch(/\{\w+\}/);
      }
      const d = difficultyBreakdown(engine, t, item);
      expect(d.base, t.id).toBe(t.difficulty.base);
      expect(d.total, t.id).toBe(item.difficulty);
      for (const term of d.terms) expect(term.value, `${t.id} ${term.feature}`).not.toBe(0);
    }
  });

  it('a template without stats aims across −2…2 around 0', () => {
    expect(targetRange(graph, 'NO.SUCH.t1')).toEqual({ min: -2, max: 2, median: 0 });
  });

  it('?inspect opens a template at a seed and target; bad values fall back', () => {
    const q = (s: string) => inspectFromQuery(new URLSearchParams(s));
    expect(q('browse')).toBeNull();
    expect(q('browse&inspect=ADD.08.t1&seed=12&target=-0.5&readout=0')).toEqual({
      templateId: 'ADD.08.t1',
      seed: 12,
      target: -0.5,
      readout: false,
    });
    expect(q('inspect=ADD.08.t1&seed=0&target=x')).toEqual({
      templateId: 'ADD.08.t1',
      seed: 1,
      target: null,
    });
  });

  it('answers read as content:sample prints them', () => {
    const item = (answer: unknown) => ({ answer }) as Parameters<typeof answerText>[0];
    expect(answerText(item({ kind: 'number', value: 7 }))).toBe('number 7');
    expect(answerText(item({ kind: 'number', value: 7, tolerance: 0.5 }))).toBe('number 7 ± 0.5');
    expect(answerText(item({ kind: 'numbers', values: [1, 2], ordered: true }))).toBe(
      'numbers [1,2] (ordered)',
    );
    expect(answerText(item({ kind: 'choice', id: 'opt-3' }))).toBe('choice opt-3');
    expect(answerText(item({ kind: 'placement', value: 0.5, tolerance: 0.1 }))).toBe(
      'placement 0.5 ± 0.1',
    );
    expect(answerText(item({ kind: 'state', checker: 'set.count', target: { n: 4 } }))).toBe(
      'state set.count {"n":4}',
    );
  });
});

// @vitest-environment node
import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { RESIDENT_PLACEHOLDER, requestingResident, withResident } from '@/runner/resident';
import {
  answerText,
  difficultyBreakdown,
  feedbackText,
  hintLines,
  inspectEngine,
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

  it('stories name the resident who asked, as the runner does: no @resident anywhere', () => {
    const residents = fixtureContent().gameData.residents;
    const who = requestingResident(residents, 'guide');
    const about = inspectEngine(engine, residents);
    const carrying: string[] = [];
    for (const t of templates) {
      const target = targetRange(graph, t.id).median;
      for (const seed of [1, 2, 3]) {
        const raw = inspectItem(engine, t, seed, target);
        if (!JSON.stringify(raw).includes(RESIDENT_PLACEHOLDER)) continue;
        carrying.push(`${t.id}:${seed}`);
        const item = inspectItem(about, t, seed, target);
        // The widget's config, the prompt and every hint: the same function the runner uses.
        expect(item, `${t.id}:${seed}`).toEqual(withResident(raw, who));
        expect(JSON.stringify(item), `${t.id}:${seed}`).not.toContain('@');
        if (raw.prompt.text.includes(RESIDENT_PLACEHOLDER)) {
          expect(item.prompt.text, t.id).toContain(who.name);
        }
        for (const h of hintLines(about, item)) {
          expect(h.text, `${t.id} hint ${h.level}`).not.toContain('@');
        }
      }
    }
    // The story templates (story.addsub) do carry the placeholder: the check is not empty.
    expect(carrying.length).toBeGreaterThan(0);
  });

  it('no raw token ("@" or "{") in any template the browser opens: prompt, hints, feedback', () => {
    const about = inspectEngine(engine, fixtureContent().gameData.residents);
    const raw = /[@{}]/;
    const found: string[] = [];
    for (const t of templates) {
      const range = targetRange(graph, t.id);
      for (const seed of [1, 2, 3])
        for (const target of [range.min, range.median, range.max]) {
          const item = inspectItem(about, t, seed, target);
          const where = `${t.id}:${seed}@${target}`;
          if (raw.test(item.prompt.text)) found.push(`${where} prompt: ${item.prompt.text}`);
          for (const h of hintLines(about, item)) {
            if (raw.test(h.text)) found.push(`${where} hint ${h.level}: ${h.text}`);
          }
          // The verdict's feedback for a right and a wrong answer, as the view shows it.
          if (item.answer.kind === 'number') {
            for (const value of [item.answer.value, item.answer.value + 1]) {
              const fb = feedbackText(
                about,
                about.checkResponse(item, { kind: 'number', value }).feedback,
              );
              if (raw.test(fb)) found.push(`${where} feedback: ${fb}`);
            }
          }
        }
    }
    expect(found).toEqual([]);
    // Every template × 3 seeds × 3 targets, each item generated and checked twice: CPU work that
    // grows with the content. It took 2–5 s on CI's verify job and timed out once at the 5 s
    // default (#215); fewer items would check less, so the limit is raised instead (#35).
  }, 20_000);

  it('a feedback key reads as its line with the key after it; a missing line stays the key', () => {
    const r = { ...engine, render: (k: string) => (k === 'fb.x' ? 'Try again.' : k) };
    expect(feedbackText(r, 'fb.x')).toBe('Try again. (fb.x)');
    expect(feedbackText(r, 'fb.none')).toBe('fb.none');
    expect(feedbackText(r, '')).toBe('');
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
    expect(q('browse&inspect=ADD.08.t1&seed=3&target=2&readout=child')).toEqual({
      templateId: 'ADD.08.t1',
      seed: 3,
      target: 2,
      readout: false,
      child: true,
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

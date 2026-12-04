// @vitest-environment node
// The dig tells the truth (05 §4 W4): over every shipped number-line-place template, for a right
// answer, near misses and far misses, the dig is found exactly when the engine's checker accepts
// the answer, and its tolerance is the one in the item's answer (the checker's), not a copied
// number. Warmth only cools as the answer moves away. Compare and order answers open or shut a
// chest and show no warmth.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import type { GeneratedItem, ItemTemplate, ResponseValue } from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { beachView, digOf, rays, WARMTH } from './closeness';
import { treasureBeach } from './index';

const SEEDS = 12;
let templates: ItemTemplate[];

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the content does not compile');
  templates = compiled.templates;
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

const of = (format: string) => templates.filter((t) => t.format === format);
const items = (t: ItemTemplate) =>
  Array.from({ length: SEEDS }, (_, i) => engine.generateItem(t, i + 1));
const correct = (item: GeneratedItem, r: ResponseValue) => engine.checkResponse(item, r).correct;

/** The answers to try on a number line: the right one, then steps away on both sides. */
function tries(item: GeneratedItem): ResponseValue[] {
  const w = item.widget;
  if (w.format !== 'number-line-place') return [];
  if (w.mode === 'closer')
    return [
      { kind: 'choice', id: 'b0' },
      { kind: 'choice', id: 'b1' },
    ];
  const step = w.ticksEvery ?? (w.max - w.min) / 20;
  const offsets = [0, 0.25, 0.5, 1, 1.5, 2, 3, 4, 5, 8, 12].flatMap((k) => [k, -k]);
  const kind = w.mode === 'read' ? 'number' : 'placement';
  return offsets
    .map((k) => w.target + k * step * (kind === 'number' ? 1 : 0.5))
    .map((v) => (kind === 'number' ? Math.round(v) : v))
    .filter((v) => v >= w.min && v <= w.max)
    .map((value) => ({ kind, value }) as ResponseValue);
}

describe('the dig (number-line-place)', () => {
  it('is found exactly when the checker accepts, over every shipped template', () => {
    const lines = of('number-line-place');
    expect(lines.length).toBeGreaterThan(10);
    let tried = 0;
    const seen = new Set<string>();
    for (const t of lines)
      for (const item of items(t))
        for (const r of tries(item)) {
          const dig = digOf(item.widget, r);
          expect(dig, `${t.id}: ${JSON.stringify(r)}`).not.toBeNull();
          if (!dig) continue;
          tried += 1;
          seen.add(dig.warmth);
          const ok = correct(item, r);
          expect(dig.warmth === 'found', `${t.id} s${item.seed}: ${JSON.stringify(r)}`).toBe(ok);
          // The tolerance is the checker's own: the one in the item's answer.
          const a = item.answer;
          const want =
            a.kind === 'placement' ? a.tolerance : a.kind === 'number' ? (a.tolerance ?? 0) : 0;
          expect(dig.tolerance, `${t.id}: tolerance`).toBe(want);
          // The scene agrees with the checker's verdict both ways.
          const view = beachView({ widget: item.widget, response: r }, ok);
          expect(view?.kind).toBe('dig');
          if (view?.kind === 'dig') expect(view.dig.warmth === 'found').toBe(ok);
        }
    expect(tried).toBeGreaterThan(1000);
    expect([...seen].sort()).toEqual([...WARMTH].sort());
  });

  it('cools as the answer moves away, never warms', () => {
    for (const t of of('number-line-place'))
      for (const item of items(t)) {
        const w = item.widget;
        if (w.format !== 'number-line-place' || w.mode === 'closer') continue;
        const byDistance = tries(item)
          .map((r) => digOf(w, r))
          .filter((d) => d !== null)
          .sort((a, b) => a.distance - b.distance);
        const rank = byDistance.map((d) => WARMTH.length - 1 - WARMTH.indexOf(d.warmth));
        expect(rank, t.id).toEqual([...rank].sort((a, b) => a - b));
      }
  });

  it('places: one step past the tolerance is hot, two steps warm, far is cool (CMP.04.t1, 0–20)', () => {
    const t = templates.find((x) => x.id === 'CMP.04.t1') as ItemTemplate;
    const item = engine.generateItem(t, 3);
    const w = item.widget;
    if (w.format !== 'number-line-place') throw new Error('not a line');
    const at = (v: number) => digOf(w, { kind: 'placement', value: v })?.warmth;
    const away = w.target > 10 ? -1 : 1;
    expect(at(w.target)).toBe('found');
    expect(at(w.target + away)).toBe('hot');
    expect(at(w.target + 2 * away)).toBe('warm');
    expect(at(w.target + 6 * away)).toBe('cool');
  });

  it('rounding: the right benchmark is found; a wrong one is warm only near the middle', () => {
    for (const id of ['PV.08.t2', 'PV.18.t2', 'CMP.12.t1', 'CMP.12.t2']) {
      const t = templates.find((x) => x.id === id) as ItemTemplate;
      for (const item of items(t)) {
        const w = item.widget;
        if (w.format !== 'number-line-place' || !w.benchmarks) throw new Error(id);
        const [b0, b1] = w.benchmarks;
        const right = item.answer.kind === 'choice' ? item.answer.id : '';
        const wrong = right === 'b0' ? 'b1' : 'b0';
        expect(digOf(w, { kind: 'choice', id: right })?.warmth).toBe('found');
        const near = Math.abs(w.target - (b0 + b1) / 2) <= Math.abs(b1 - b0) / 10;
        expect(digOf(w, { kind: 'choice', id: wrong })?.warmth, id).toBe(near ? 'warm' : 'cool');
      }
    }
  });

  it('rays: three for hot, two for warm, one for cool, none when found', () => {
    expect(['hot', 'warm', 'cool', 'found'].map((w) => rays(w as never))).toEqual([3, 2, 1, 0]);
  });
});

describe('the chest (compare, order)', () => {
  it('opens for a right answer, stays shut for a wrong one, and shows no warmth', () => {
    for (const format of ['compare', 'order'])
      for (const t of of(format).slice(0, 8)) {
        const item = engine.generateItem(t, 1);
        const r: ResponseValue = { kind: 'choice', id: 'x' };
        expect(digOf(item.widget, r)).toBeNull();
        expect(beachView({ widget: item.widget, response: r }, true)).toEqual({
          kind: 'chest',
          open: true,
        });
        expect(beachView({ widget: item.widget, response: r }, false)).toEqual({
          kind: 'chest',
          open: false,
        });
      }
  });

  it('nothing answered shows nothing', () => {
    expect(beachView(null, null)).toBeNull();
  });

  it('the beach hosts the three formats', () => {
    expect([...treasureBeach.formats].sort()).toEqual(['compare', 'number-line-place', 'order']);
  });
});

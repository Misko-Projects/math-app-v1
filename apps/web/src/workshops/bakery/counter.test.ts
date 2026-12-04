// @vitest-environment node
// The Bakery shows only what is true (#30 W7): over every template it hosts × seeds, the counter
// line's wholes, parts and fraction are the item's own (as the checker accepted it), the long
// loaf's end sits exactly on a tick, and the seagull holds exactly what cannot be shared.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import type { GeneratedItem, ItemTemplate, WidgetConfig } from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { bakery } from '.';
import { lineGeometry, viewFor } from './BakeryScene';
import { bakeryView, LINE_INTERVALS_MAX } from './counter';

let templates: ItemTemplate[] = [];
const SEEDS = Array.from({ length: 24 }, (_, i) => i + 1);
/** Counter widths drawn at 800 × 1280, 960 × 600 and 1280 × 800 (and the narrowest it may get). */
const WIDTHS = [300, 403, 465, 480];

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
  const strands = bakery.routeStrands ?? [];
  templates = compiled.templates.filter(
    (t) => bakery.formats.includes(t.format) && strands.includes(t.skillId.split('.')[0] as never),
  );
});

function eachItem(f: (item: GeneratedItem) => void) {
  for (const t of templates) for (const seed of SEEDS) f(engine.generateItem(t, seed));
}

const RIGHT = { kind: 'right' as const, say: 'fb.correct.1' as never };
const AGAIN = { kind: 'again' as const, say: 'fb.retry' as never };

describe('the Bakery shows a true line, a true leftover, or the product alone (#30 W7)', () => {
  it('hosts the four formats of FRA and MUL templates', () => {
    const formats = new Set(templates.map((t) => t.format));
    expect([...formats].sort()).toEqual([
      'equal-share',
      'fraction-cut',
      'fraction-line',
      'fraction-pick',
    ]);
    expect(templates.length).toBeGreaterThan(40);
  });

  it('every accepted answer shows what the item says; nothing before it; flat bread for a wrong one', () => {
    const seen = { line: 0, mark: 0, gull: 0, leftover: 0, loaf: 0 };
    eachItem((item) => {
      const response = engine.itemExampleCorrect(item);
      // The checker accepted exactly this answer.
      expect(engine.checkResponse(item, response).correct, item.templateId).toBe(true);
      const given = { widget: item.widget, response };
      expect(viewFor({ cue: null, given: null })).toBeNull();
      expect(viewFor({ cue: null, given })).toBeNull();
      expect(viewFor({ cue: AGAIN, given })).toEqual({ kind: 'flat' });
      expect(viewFor({ cue: null, given, missed: true })).toEqual({ kind: 'flat' });
      const view = viewFor({ cue: RIGHT, given });
      const w: WidgetConfig = item.widget;
      const id = `${item.templateId} seed ${item.seed}`;
      if (view?.kind === 'line') {
        seen.line += 1;
        expect(view.max * view.parts, id).toBeLessThanOrEqual(LINE_INTERVALS_MAX);
        if (w.format === 'fraction-line') {
          // The counter uses the room line's own denominator and maximum.
          expect([view.max, view.parts], id).toEqual([w.max, w.denominator]);
          expect(view.mark, id).toEqual(w.mode === 'partition' ? null : w.target);
        } else if (w.format === 'fraction-cut') {
          expect(view.parts, id).toBe(w.parts);
          expect(view.mark, id).toEqual(w.shade ? { a: w.shade, b: w.parts } : null);
        } else if (w.format === 'fraction-pick') {
          if (w.mode === 'name') {
            expect(response.kind).toBe('numbers');
            const [a, b] = (response as { values: number[] }).values as [number, number];
            const ans = item.answer as { values: number[] };
            expect(view.mark, id).toEqual({ a, b });
            // The same value as the item's own answer.
            expect(a / b, id).toBeCloseTo((ans.values[0] ?? 0) / (ans.values[1] ?? 1), 9);
          } else {
            expect(w.mode, id).toBe('pick-picture');
            const chosen = w.options?.find((o) => o.id === (response as { id: string }).id);
            expect(chosen?.stimulus, id).toMatchObject({
              kind: 'fraction',
              equalParts: true,
              parts: view.parts,
            });
            expect(view.mark, id).toBeNull();
          }
        } else {
          throw new Error(`${id}: a line for ${w.format}`);
        }
        if (view.mark) {
          seen.mark += 1;
          const { a, b } = view.mark;
          // The loaf's end is a tick: a/b is a whole number of the line's parts.
          expect((a * view.parts) % b, id).toBe(0);
          expect(a / b, id).toBeLessThanOrEqual(view.max);
          const k = (a * view.parts) / b;
          for (const width of WIDTHS) {
            const g = lineGeometry(width, view.max, true);
            expect(g.at(a / b), id).toBeCloseTo(g.at(k / view.parts), 9);
            // Ticks at least 22 px apart, even at the narrowest counter.
            expect(g.unit / view.parts, `${id} at ${width}`).toBeGreaterThanOrEqual(22);
          }
        }
      } else if (view?.kind === 'gull') {
        seen.gull += 1;
        expect(w.format, id).toBe('equal-share');
        if (w.format !== 'equal-share') return;
        const among = w.ask === 'even-odd' ? 2 : w.recipients;
        expect(view.leftover, id).toBe(w.items % among);
        expect(view.sprite, id).toBe(w.sprite);
        // What the checker saw: the state's leftover (pile and gull) is the true remainder.
        if (response.kind === 'state' && typeof response.value.leftover === 'number') {
          expect(response.value.leftover, id).toBe(view.leftover);
        }
        if (!w.allowLeftover) expect(view.leftover, id).toBe(0);
        if (view.leftover > 0) seen.leftover += 1;
      } else {
        expect(view, id).toEqual({ kind: 'loaf' });
        seen.loaf += 1;
        // Only a choice with no measure in it: fair-or-not, or an unequal picture.
        const fairOrNot =
          (w.format === 'equal-share' && w.ask === 'fair-or-not') ||
          (w.format === 'fraction-pick' && (w.mode === 'fair-or-not' || w.mode === 'pick-picture'));
        expect(fairOrNot, id).toBe(true);
      }
    });
    // Every kind of picture is reached by shipped content.
    for (const [k, n] of Object.entries(seen)) expect(n, k).toBeGreaterThan(0);
  });

  it('draws nothing it cannot draw truly', () => {
    const line = (max: 1 | 2 | 3, denominator: number, a: number, b: number) =>
      ({
        format: 'fraction-line',
        max,
        denominator,
        ticksShown: true,
        labels: 'ends',
        mode: 'place',
        target: { a, b },
        skin: 'line',
        decimalLabels: false,
      }) as WidgetConfig;
    const p = { kind: 'placement', value: 0 } as const;
    // More than eight intervals would crowd the band: the product alone.
    expect(bakeryView({ widget: line(2, 6, 1, 2), response: p }, true)).toEqual({ kind: 'loaf' });
    // A fraction past the line's end.
    expect(bakeryView({ widget: line(1, 4, 5, 4), response: p }, true)).toEqual({ kind: 'loaf' });
    expect(bakeryView({ widget: line(2, 4, 5, 4), response: p }, true)).toEqual({
      kind: 'line',
      max: 2,
      parts: 4,
      mark: { a: 5, b: 4 },
    });
    const pick = { format: 'fraction-pick', mode: 'name' } as WidgetConfig;
    expect(
      bakeryView({ widget: pick, response: { kind: 'numbers', values: [1, 0] } }, true),
    ).toEqual({ kind: 'loaf' });
  });
});

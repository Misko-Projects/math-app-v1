// @vitest-environment node
// The factory tells the truth (05 §4 W5): over every shipped template it hosts, the fuses and
// trades shown after a right answer are the ones the item's own numbers make (the generator's
// carries and borrows, or the pieces it regroups), an addition never trades and a subtraction
// never fuses, an order that does not regroup shows none, and a wrong answer (the checker's own
// verdict) shows only the lump.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import type { GeneratedItem, ItemTemplate, ResponseValue } from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { factoryView } from './fuse';
import { brickFactory } from './index';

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

const hosted = () =>
  templates.filter(
    (t) =>
      (brickFactory.formats as readonly string[]).includes(t.format) &&
      (brickFactory.strands as readonly string[]).includes(t.skillId.split('.')[0] as string),
  );
const items = (t: ItemTemplate) =>
  Array.from({ length: SEEDS }, (_, i) => engine.generateItem(t, i + 1));
const params = (item: GeneratedItem) =>
  (item as unknown as { params: Record<string, number | string> }).params;
const right = (item: GeneratedItem): ResponseValue => engine.itemExampleCorrect(item);
const correct = (item: GeneratedItem, r: ResponseValue) => engine.checkResponse(item, r).correct;

/** A wrong answer of the item's kind: the right number off by one, or an emptied mat. */
function wrong(item: GeneratedItem): ResponseValue | null {
  const r = right(item);
  if (r.kind === 'number') return { kind: 'number', value: r.value + 1 };
  if (r.kind === 'state') return { kind: 'state', value: { hundreds: 0, tens: 0, ones: 0 } };
  if (r.kind === 'choice') return { kind: 'choice', id: `${r.id}-not` };
  return null;
}

/** Columns that carry (+) or borrow (−) in the item's own numbers, places 0 and 1. */
function columns(a: number, b: number, op: string, more: number[]): number[] {
  const d = (n: number, p: number) => Math.floor(n / 10 ** p) % 10;
  const out: number[] = [];
  if (op === '+') {
    let carry = 0;
    for (const p of [0, 1]) {
      carry = Math.floor(([a, b, ...more].reduce((s, x) => s + d(x, p), 0) + carry) / 10);
      if (carry) out.push(p);
    }
    return out;
  }
  let borrow = 0;
  for (const p of [0, 1]) {
    borrow = d(a, p) - borrow < d(b, p) ? 1 : 0;
    if (borrow) out.push(p);
  }
  // A borrow across a zero in the tens also breaks a hundred.
  if (d(a, 0) < d(b, 0) && d(a, 1) === 0 && !out.includes(1)) out.push(1);
  return out.sort();
}

describe('the fuse and the trade', () => {
  it('match the item’s own numbers after a right answer, over every add/subtract template', () => {
    const orders = hosted().filter((t) => t.generator === 'mda.addsub');
    expect(orders.length).toBeGreaterThan(30);
    let regrouping = 0;
    let none = 0;
    const kinds = new Set<string>();
    for (const t of orders)
      for (const item of items(t)) {
        const p = params(item);
        const r = right(item);
        expect(correct(item, r), `${t.id} right`).toBe(true);
        const view = factoryView({ widget: item.widget }, true);
        expect(view?.kind).toBe('made');
        const steps = view?.kind === 'made' ? view.steps : [];
        const op = String(p.op);
        const more = [Number(p.c ?? 0), Number(p.d ?? 0)].slice(0, Number(p.addends ?? 2) - 2);
        const want = columns(Number(p.a), Number(p.b), op, more);
        // Read from the widget, so an item whose widget does not show its operands (a build onto
        // pieces, the result unknown) may show fewer; it never shows one the numbers lack.
        const shown = steps.map((s) => s.place).sort();
        const readable =
          item.widget.format !== 'number-pad' || item.widget.expression !== undefined;
        if (readable && p.unknown === 'result')
          expect(shown, `${t.id} ${p.a}${op}${p.b}`).toEqual(want);
        for (const s of steps) {
          expect(want, `${t.id} ${p.a}${op}${p.b}`).toContain(s.place);
          expect(s.kind, t.id).toBe(op === '+' ? 'fuse' : 'trade');
          kinds.add(`${op}${s.kind}`);
        }
        if (steps.length > 0) regrouping += 1;
        else none += 1;
      }
    expect([...kinds].sort()).toEqual(['+fuse', '-trade']);
    expect(regrouping).toBeGreaterThan(100);
    expect(none).toBeGreaterThan(50);
  });

  it('show the pieces a regrouping item fuses or breaks, and nothing for other place-value items', () => {
    let regroups = 0;
    for (const t of hosted().filter((x) => x.skillId.startsWith('PV.')))
      for (const item of items(t)) {
        const view = factoryView({ widget: item.widget }, true);
        const steps = view?.kind === 'made' ? view.steps : [];
        if (t.generator !== 'pv.regroup') {
          expect(steps, t.id).toEqual([]);
          continue;
        }
        const p = params(item);
        // Every step is a real rearrangement of the same number: fuses toward canonical, trades away.
        for (const s of steps)
          expect(s.kind, `${t.id} ${p.from}->${p.to}`).toBe(
            p.to === 'canonical' ? 'fuse' : 'trade',
          );
        if (steps.length > 0) regroups += 1;
      }
    expect(regroups).toBeGreaterThan(50);
  });

  it('show only the lump after an answer the checker refuses', () => {
    for (const t of hosted())
      for (const item of items(t).slice(0, 3)) {
        const w = wrong(item);
        if (!w || correct(item, w)) continue;
        expect(factoryView({ widget: item.widget }, false)).toEqual({ kind: 'lump' });
      }
    expect(factoryView(null, true)).toBeNull();
  });

  it('order the steps as the column algorithm works them', () => {
    expect(engine.fusesOf([176, 86])).toEqual([
      { kind: 'fuse', place: 0 },
      { kind: 'fuse', place: 1 },
    ]);
    expect(engine.tradesOf(701, 516)).toEqual([
      { kind: 'trade', place: 1 },
      { kind: 'trade', place: 0 },
    ]);
    expect(engine.tradesOf(452, 171)).toEqual([{ kind: 'trade', place: 1 }]);
    expect(engine.tradesOf(93, 18)).toEqual([{ kind: 'trade', place: 0 }]);
    expect(engine.fusesOf([34, 25])).toEqual([]);
    expect(engine.tradesOf(59, 33)).toEqual([]);
  });
});

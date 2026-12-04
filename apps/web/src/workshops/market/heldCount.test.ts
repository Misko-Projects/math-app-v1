// @vitest-environment node
// The Market shows only what is true (#31 W8): over every template it hosts × seeds, the held
// count is the item's price, the child's own coins smallest first with each count they reach, and
// ends exactly on what was paid; the till's pieces and total are the item's (the child's coins for
// a pay item, the purse for a count item) and are written in the item's own unit; everything else
// right is the product alone, and nothing shows before an answer is accepted.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import type { GeneratedItem, ItemTemplate, ResponseValue } from '@number-island/shared';
import { moneyText } from '@number-island/ui/scene-art';
import { beforeAll, describe, expect, it } from 'vitest';
import { market } from '.';
import {
  amountText,
  COUNT_STEPS_MAX,
  centsOf,
  marketView,
  PIECE_CENTS,
  SMALL_FIRST,
  TILL_UNITS_MAX,
  trayPieces,
} from './heldCount';
import { COUNT_TIMING, countEndsMs, countLayout, moneyDescription, viewFor } from './MarketScene';

let templates: ItemTemplate[] = [];
let narration: Record<string, { text: string }> = {};
const SEEDS = Array.from({ length: 24 }, (_, i) => i + 1);
/** The held count's room at 960 × 600: the table is 388 px, the count starts 4 px in. */
const COUNT_ROOM_PX = 384;

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
  narration = compiled.narration as unknown as Record<string, { text: string }>;
  const strands = market.routeStrands ?? [];
  templates = compiled.templates.filter(
    (t) => market.formats.includes(t.format) && strands.includes(t.skillId.split('.')[0] as never),
  );
});

function eachItem(f: (item: GeneratedItem) => void) {
  for (const t of templates) for (const seed of SEEDS) f(engine.generateItem(t, seed));
}

const RIGHT = { kind: 'right' as const, say: 'fb.correct.1' as never };
const AGAIN = { kind: 'again' as const, say: 'fb.retry' as never };
const tray = (coins: Record<string, number>): ResponseValue => ({
  kind: 'state',
  value: { coins },
});

describe('the Market shows a true count, a true till, or the product alone (#31 W8)', () => {
  it('hosts the four formats of MON, ADD and MDA templates', () => {
    const formats = new Set(templates.map((t) => t.format));
    expect([...formats].sort()).toEqual(['coin-count', 'coin-pay', 'make-change', 'story-problem']);
    expect(templates.map((t) => t.id)).toEqual(expect.arrayContaining(['MON.07.t1', 'MON.07.t2']));
  });

  it('every accepted answer shows what the item and the answer say; nothing before; the bag when wrong', () => {
    const seen = { count: 0, till: 0, coin: 0 };
    eachItem((item) => {
      const response = engine.itemExampleCorrect(item);
      expect(engine.checkResponse(item, response).correct, item.templateId).toBe(true);
      const given = { widget: item.widget, response };
      expect(viewFor({ cue: null, given: null })).toBeNull();
      expect(viewFor({ cue: null, given })).toBeNull();
      expect(viewFor({ cue: AGAIN, given })).toEqual({ kind: 'bag' });
      expect(viewFor({ cue: null, given, missed: true })).toEqual({ kind: 'bag' });
      const view = viewFor({ cue: RIGHT, given });
      // Nothing for a screen reader before an answer is accepted, or for a wrong one.
      expect(moneyDescription(viewFor({ cue: null, given }))).toBeUndefined();
      expect(moneyDescription(viewFor({ cue: AGAIN, given }))).toBeUndefined();
      if (view?.kind === 'count')
        expect(moneyDescription(view)).toBe(
          countLayout(view)
            .signs.map((s) => s.text)
            .join(', '),
        );
      if (view?.kind === 'till')
        expect(moneyDescription(view)).toBe(amountText(view.total, view.unit));
      const w = item.widget;
      if (w.format === 'make-change') {
        expect(view?.kind, item.templateId).toBe('count');
        if (view?.kind !== 'count') return;
        seen.count += 1;
        expect(view.price).toBe(w.price);
        expect(view.paid).toBe(w.paid);
        // The child's own coins, every one, smallest first; each step adds its coin's worth.
        expect(view.steps.map((s) => s.piece)).toEqual(trayPieces(response));
        const order = view.steps.map((s) => SMALL_FIRST.indexOf(s.piece));
        expect(order).toEqual([...order].sort((a, b) => a - b));
        let at = w.price;
        for (const s of view.steps) {
          at += PIECE_CENTS[s.piece];
          expect(s.total).toBe(at);
        }
        expect(view.steps.at(-1)?.total).toBe(w.paid);
        expect(view.steps.length).toBeLessThanOrEqual(COUNT_STEPS_MAX);
        // It fits the table at 960 × 600, and is told in under 1.5 s.
        expect(countLayout(view).width).toBeLessThanOrEqual(COUNT_ROOM_PX);
        expect(countEndsMs(view.steps.length)).toBeLessThan(1500);
        // Written as the room writes its "Buy it for" and "They gave" cards.
        const L = countLayout(view);
        expect(L.signs[0]?.text).toBe(moneyText(w.price));
        expect(L.signs.at(-1)?.text).toBe(moneyText(w.paid));
      } else if (w.format === 'coin-pay') {
        expect(view?.kind === 'till' || view?.kind === 'coin', item.templateId).toBe(true);
        if (view?.kind !== 'till') return;
        seen.till += 1;
        expect(view.total).toBe(w.target);
        expect(centsOf(view.pieces)).toBe(w.target);
        expect([...view.pieces].sort()).toEqual([...(trayPieces(response) ?? [])].sort());
        expect(amountText(view.total, view.unit)).toBe(moneyText(w.target));
      } else if (w.format === 'coin-count') {
        if (w.compareWith) {
          expect(view).toEqual({ kind: 'coin' });
          return;
        }
        expect(view?.kind === 'till' || view?.kind === 'coin', item.templateId).toBe(true);
        if (view?.kind !== 'till') return;
        seen.till += 1;
        const purse = [...w.coins, ...w.bills.map(() => 'dollar' as const)];
        expect([...view.pieces].sort()).toEqual([...purse].sort());
        expect(view.total).toBe(centsOf(purse));
        // The total in the unit the child answered in: 113¢ for a ¢ box, $1.13 on the $ pad.
        const text = amountText(view.total, view.unit);
        if (w.answerUnit === 'cents') expect(text).toBe(`${view.total}¢`);
        else expect(text).toMatch(/^\$\d+\.\d\d$/);
      } else {
        expect(view).toEqual({ kind: 'coin' });
        seen.coin += 1;
      }
      if (view?.kind === 'till') {
        // Biggest first, at most ten coins' room.
        const order = view.pieces.map((p) => SMALL_FIRST.indexOf(p));
        expect(order).toEqual([...order].sort((a, b) => b - a));
        expect(view.pieces.reduce((a, p) => a + (p === 'dollar' ? 2 : 1), 0)).toBeLessThanOrEqual(
          TILL_UNITS_MAX,
        );
      }
    });
    expect(seen.count).toBeGreaterThan(20);
    expect(seen.till).toBeGreaterThan(40);
    expect(seen.coin).toBeGreaterThan(40);
  });

  it('any right change the child gives is held as given, smallest first; a count that is not true shows the product alone', () => {
    const mc = (price: number, paid: number) =>
      ({ format: 'make-change', price, paid, purse: 'unlimited', countUpLine: true }) as never;
    const v = marketView(
      { widget: mc(63, 100), response: tray({ quarter: 1, penny: 2, dime: 1 }) },
      true,
    );
    expect(v).toEqual({
      kind: 'count',
      price: 63,
      paid: 100,
      steps: [
        { piece: 'penny', total: 64 },
        { piece: 'penny', total: 65 },
        { piece: 'dime', total: 75 },
        { piece: 'quarter', total: 100 },
      ],
    });
    // Short of what was paid, past it, more than the tray holds, or not a tray: the product alone.
    expect(marketView({ widget: mc(63, 100), response: tray({ dime: 1 }) }, true)).toEqual({
      kind: 'coin',
    });
    expect(marketView({ widget: mc(63, 100), response: tray({ quarter: 2 }) }, true)).toEqual({
      kind: 'coin',
    });
    expect(marketView({ widget: mc(1, 7), response: tray({ penny: 6 }) }, true)).toEqual({
      kind: 'coin',
    });
    expect(marketView({ widget: mc(1, 7), response: { kind: 'number', value: 6 } }, true)).toEqual({
      kind: 'coin',
    });
  });

  it('writes amounts as the widgets do, or in the unit the child answered in', () => {
    for (let c = 1; c <= 2000; c += 1) expect(amountText(c, 'money')).toBe(moneyText(c));
    expect(amountText(113, 'cents')).toBe('113¢');
    expect(amountText(40, 'dollars')).toBe('$0.40');
    expect(amountText(113, 'dollars')).toBe('$1.13');
  });

  it('the told count of five coins is still before 1.5 s', () => {
    expect(countEndsMs(COUNT_STEPS_MAX)).toBeLessThan(1500);
    expect(COUNT_TIMING.SIGN_AFTER).toBeGreaterThan(0);
  });

  it('what the Market says aloud names no number and no answer', () => {
    for (const k of ['market', 'coin', 'count', 'till', 'bag']) {
      const text = narration[`ui.market.${k}`]?.text;
      expect(text, k).toBeTruthy();
      expect(text).not.toMatch(/\d|\{/);
    }
  });
});

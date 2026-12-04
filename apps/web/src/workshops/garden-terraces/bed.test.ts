// @vitest-environment node
// What the garden shows is true (#30 W6, "the fence split shows the distributive strategy"): over
// every template the garden hosts and many seeds, a right answer shows a true bed (its rows by
// columns are the item's own numbers), a true split (where the item's strategy or the child's own
// line splits it), true crates, or nothing; a wrong answer shows the dug bed; nothing shows before
// the checker accepts.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import type {
  GeneratedItem,
  ItemTemplate,
  ResponseValue,
  WidgetConfig,
} from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { gardenTerraces } from '.';
import { gardenView, sentenceSplit } from './bed';
import { viewFor } from './GardenScene';

let templates: ItemTemplate[] = [];
const SEEDS = Array.from({ length: 16 }, (_, i) => i + 1);

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
  const strands = gardenTerraces.routeStrands ?? [];
  templates = compiled.templates.filter(
    (t) =>
      gardenTerraces.formats.includes(t.format) &&
      strands.includes(t.skillId.split('.')[0] as never),
  );
});

const num = (v: unknown) => (typeof v === 'number' ? v : Number.NaN);

/** The products an item's own numbers make: its result, a × b, groups × size, w × h. */
function products(item: GeneratedItem): Set<number> {
  const p = item.params as Record<string, unknown>;
  return new Set(
    [
      num(p.result),
      num(p.a) * num(p.b),
      num(p.groups) * num(p.perGroup),
      num(p.w) * num(p.h),
    ].filter(Number.isFinite),
  );
}

/** The split a strategy item makes, from its parameters alone (the generator's own rule). */
function strategySplit(item: GeneratedItem): { f: 'a' | 'b' | 'either'; at: number } | null {
  const p = item.params as Record<string, unknown>;
  const a = num(p.a);
  const b = num(p.b);
  const strategy = p.strategy;
  const fam = typeof p.family === 'string' ? Number(p.family.replace(/^x/, '')) : Number.NaN;
  let side: 'a' | 'b';
  if (strategy === 'break-apart') {
    side = a >= 6 && a <= 9 ? 'a' : 'b';
  } else if (strategy === 'double' || strategy === 'add-group') {
    side = a === fam ? 'a' : 'b';
  } else return null;
  const f = side === 'a' ? a : b;
  const at =
    strategy === 'break-apart'
      ? 5
      : strategy === 'double'
        ? f / 2
        : f === 3
          ? 2
          : f === 6
            ? 5
            : null;
  if (at === null) return null; // × 9 is 10 × o − o: a difference, no split
  return { f: a === b ? 'either' : side, at };
}

const right = (item: GeneratedItem) => ({
  widget: item.widget,
  response: engine.itemExampleCorrect(item),
});

describe('the garden shows a true bed, a true split, true crates, or nothing (#30 W6)', () => {
  it('over every hosted template and 16 seeds', () => {
    expect(templates.length).toBeGreaterThan(60);
    const kinds: Record<string, Set<string>> = {};
    let splits = 0;
    for (const t of templates) {
      for (const seed of SEEDS) {
        const item = engine.generateItem(t, seed);
        const given = right(item);
        const w = item.widget as WidgetConfig & Record<string, unknown>;
        const s = w.stimulus as Record<string, unknown> | undefined;
        const view = gardenView(given, true);
        const where = `${t.id} seed ${seed}`;
        const kind = view?.kind ?? 'null';
        kinds[kind] ??= new Set();
        kinds[kind].add(t.id);
        // Wrong: the dug bed, whatever the answer.
        expect(gardenView(given, false), where).toEqual({ kind: 'dug' });
        // Before the checker accepts: nothing.
        expect(viewFor({ cue: null, given }), where).toBeNull();
        if (view?.kind === 'bed') {
          expect(products(item).has(view.rows * view.cols), `${where}: the bed's plants`).toBe(
            true,
          );
          // Its rows and columns are the ones the child was shown or built.
          if (w.format === 'array-build') {
            const v = (given.response as { value: Record<string, number> }).value;
            const shown =
              w.mode === 'read' || w.mode === 'split' ? [w.rows, w.cols] : [v.rows, v.cols];
            expect([view.rows, view.cols], where).toEqual(shown);
          } else if (w.format === 'area-tiles') {
            const r = w.region as { w: number; h: number };
            expect([view.rows, view.cols], where).toEqual([r.h, r.w]);
          } else if (s?.kind === 'array') {
            expect([view.rows, view.cols], where).toEqual([s.rows, s.cols]);
          } else if (s?.kind === 'area-model') {
            expect([view.rows, view.cols], where).toEqual([s.h, s.w]);
          } else {
            // No picture: only a strategy sentence draws a bed, a rows of b.
            expect(view.split, `${where}: a bed without a picture needs a split`).not.toBeNull();
            const p = item.params as Record<string, number>;
            expect([view.rows, view.cols], where).toEqual([p.a, p.b]);
          }
        }
        // The split: the child's own line, or the item's own strategy, never another.
        const expected = strategySplit(item);
        if (view?.kind === 'bed' && view.split) {
          splits += 1;
          if (w.format === 'array-build') {
            const v = (given.response as { value: Record<string, number> }).value;
            expect(view.split, where).toEqual({ along: 'cols', at: v.split });
          } else {
            expect(expected, `${where}: a split with no strategy`).not.toBeNull();
            const along =
              expected?.f === 'a' ? 'rows' : expected?.f === 'b' ? 'cols' : view.split.along;
            expect(view.split, where).toEqual({ along, at: expected?.at });
          }
          const [whole, other] =
            view.split.along === 'cols' ? [view.cols, view.rows] : [view.rows, view.cols];
          expect(view.split.at * other + (whole - view.split.at) * other).toBe(
            view.rows * view.cols,
          );
        }
        // Every strategy item with a bed shows its split.
        if (view?.kind === 'bed' && expected && w.format !== 'array-build') {
          expect(view.split, `${where}: the strategy's split is missing`).not.toBeNull();
        }
        if (view?.kind === 'baskets') {
          const groups = w.format === 'equal-groups' ? w.groups : s?.groups;
          const per = w.format === 'equal-groups' ? w.perGroup : s?.perGroup;
          expect([view.groups, view.per], where).toEqual([groups, per]);
          expect(products(item).has(view.groups * view.per), where).toBe(true);
        }
        // Nothing invented: a number line, a bar model, a gauge, objects, a ten frame, base-ten
        // blocks, or a plain sentence shows only the carrot.
        const pictured =
          w.format !== 'number-pad' || ['array', 'groups', 'area-model'].includes(String(s?.kind));
        if (!pictured && !expected) expect(view, where).toEqual({ kind: 'grown' });
      }
    }
    console.info(
      `garden truth: ${templates.length} templates; ${Object.entries(kinds)
        .map(([k, ids]) => `${k}: ${[...ids].sort().join(' ')}`)
        .join(' | ')}; ${splits} split items`,
    );
    // The two strategies the W6 criterion is about reach the bed with their fence.
    for (const id of ['MUL.07.t1', 'MUL.07.t2', 'MUL.07.t3', 'MUL.14.t1', 'MUL.14.t2']) {
      expect(kinds.bed?.has(id), id).toBe(true);
    }
  });

  // Review R1 of PR #179: four crates of five (MUL.04.t1) fell back to the carrot alone.
  it('shows the crates for every shipped equal-groups size that fits the band; only the largest fall back', () => {
    const right = { kind: 'right', say: 'fb.correct.1' } as const;
    const fallbacks = new Set<string>();
    let crates = 0;
    for (const t of templates) {
      for (const seed of SEEDS) {
        const item = engine.generateItem(t, seed);
        const given = { widget: item.widget, response: engine.itemExampleCorrect(item) };
        const raw = gardenView(given, true);
        if (raw?.kind !== 'baskets') continue;
        const shown = viewFor({ cue: right, given });
        if (shown?.kind === 'baskets') crates += 1;
        else fallbacks.add(`${raw.groups}x${raw.per}`);
      }
    }
    expect(crates).toBeGreaterThan(100);
    // 36 plants of 22 px in two rows need 414 px; the band's room at 960 × 600 is 407.
    for (const f of fallbacks) {
      const [g, p] = f.split('x').map(Number) as [number, number];
      expect(g * p, `${f} falls back`).toBeGreaterThanOrEqual(30);
    }
    const crate = (groups: number, perGroup: number) =>
      viewFor({
        cue: right,
        given: {
          widget: {
            format: 'equal-groups',
            groups,
            perGroup,
            unknown: 'total',
            mode: 'build',
            container: 'basket',
            sprite: 'crab',
            maxGroups: groups,
          } as unknown as WidgetConfig,
          response: { kind: 'number', value: groups * perGroup },
        },
      });
    expect(crate(4, 5)).toEqual({ kind: 'baskets', groups: 4, per: 5 });
    expect(crate(6, 4)).toEqual({ kind: 'baskets', groups: 6, per: 4 });
    expect(crate(5, 5)).toEqual({ kind: 'baskets', groups: 5, per: 5 });
    expect(crate(4, 6)).toEqual({ kind: 'baskets', groups: 4, per: 6 });
  });

  it("the child's own line is the fence, wherever it is placed", () => {
    const t = templates.find((x) => x.id === 'MUL.07.t2') as ItemTemplate;
    const item = engine.generateItem(t, 3);
    const w = item.widget as WidgetConfig & { rows: number; cols: number };
    for (let at = 1; at < w.cols; at += 1) {
      const response = {
        kind: 'state',
        value: { rows: w.rows, cols: w.cols, split: at, value: w.rows * w.cols },
      } as ResponseValue;
      expect(gardenView({ widget: item.widget, response }, true)).toEqual({
        kind: 'bed',
        rows: w.rows,
        cols: w.cols,
        split: { along: 'cols', at },
      });
    }
  });

  it('reads a sentence split only from two added products of a × b', () => {
    const n = (v: number) => ({ t: 'num', v });
    const op = (v: string) => ({ t: 'op', v });
    const eq = { t: 'rel', v: '=' };
    const head = [n(7), op('×'), n(8), eq];
    // 7 × 8 = 7 × 5 + 7 × 3: the columns, after 5.
    expect(
      sentenceSplit([...head, n(7), op('×'), n(5), op('+'), n(7), op('×'), n(3), eq], 7, 8),
    ).toEqual({
      along: 'cols',
      at: 5,
    });
    // 7 × 8 = 5 × 8 + 2 × 8: the rows, after 5.
    expect(
      sentenceSplit([...head, n(5), op('×'), n(8), op('+'), n(2), op('×'), n(8), eq], 7, 8),
    ).toEqual({
      along: 'rows',
      at: 5,
    });
    // 7 × 8 = 7 × 7 + 7: a lone 7 is 7 × 1.
    expect(sentenceSplit([...head, n(7), op('×'), n(7), op('+'), n(7)], 7, 8)).toEqual({
      along: 'cols',
      at: 7,
    });
    // Not a split: a difference, parts that do not make the whole, a third factor.
    expect(sentenceSplit([...head, n(7), op('×'), n(9), op('−'), n(7)], 7, 8)).toBeNull();
    expect(
      sentenceSplit([...head, n(7), op('×'), n(5), op('+'), n(7), op('×'), n(2)], 7, 8),
    ).toBeNull();
    expect(sentenceSplit([...head, n(7), op('×'), n(2), op('×'), n(4)], 7, 8)).toBeNull();
  });
});

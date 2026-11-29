/// <reference types="node" />
// K02 slice 6c (#17): mass and liquid volume over the shipped templates' whole draws (seeds
// 1–300): every read sits on a mark of a gauge the kit draws, every unit-sort card goes to the bin
// its thing belongs in (no jug, nothing near the line), and every story is one step in one unit.

import { describe, expect, it } from 'vitest';
import { UNIT_SORTS } from '../src/generators/mea/massvolume';
import { checkResponse } from '../src/items/check';
import { generateItem } from '../src/items/generate';
import { itemExampleCorrect } from '../src/items/solution';
import { compileFixture } from './fixture';

const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);

describe('MEA.17–MEA.19 draws (K02 s6c)', () => {
  const { templates } = compileFixture();
  const tpl = (id: string) => {
    const t = templates.find((x) => x.id === id);
    if (!t) throw new Error(id);
    return t;
  };

  it.each(['MEA.17.t1', 'MEA.17.t2', 'MEA.18.t1'])(
    '%s: the reading is on a mark, above 0 and below the top',
    (id) => {
      const t = tpl(id);
      for (const seed of SEEDS) {
        const item = generateItem(t, seed);
        const g =
          item.widget.format === 'number-pad' || item.widget.format === 'numeral-pick'
            ? item.widget.stimulus
            : null;
        if (g?.kind !== 'gauge') throw new Error(`${id} s${seed}: no gauge`);
        expect(g.value % g.ticksEvery, `${id} s${seed}`).toBe(0);
        expect(g.value).toBeGreaterThan(g.min);
        expect(g.value).toBeLessThan(g.max);
        expect(g.labelsEvery).toBe(2 * g.ticksEvery);
        expect((g.max - g.min) / g.ticksEvery).toBe(8);
        if (item.widget.format === 'number-pad') expect(item.widget.unit).toBe(g.unit);
        expect(checkResponse(item, itemExampleCorrect(item, t)).correct).toBe(true);
      }
    },
  );

  it.each([
    ['MEA.17.t3', 'scale'],
    ['MEA.18.t2', 'beaker'],
  ] as const)('%s: every card is sorted by what it is, never a jug', (id, instrument) => {
    const t = tpl(id);
    const sort = UNIT_SORTS[instrument];
    for (const seed of SEEDS) {
      const item = generateItem(t, seed);
      if (item.widget.format !== 'shape-sort') throw new Error(id);
      for (const c of item.widget.cards) {
        const card = c.card as { kind?: string; sprite?: string; props?: Record<string, unknown> };
        expect(card.kind).toBe('object');
        const sprite = card.sprite ?? '';
        expect(sprite).not.toBe('jug');
        const first = (sort.first.sprites as readonly string[]).includes(sprite);
        const second = (sort.second.sprites as readonly string[]).includes(sprite);
        expect(first !== second, `${id} s${seed} ${sprite}`).toBe(true);
        expect(card.props?.unit).toBe(
          first ? sort.first.value : sort.second.value,
        );
      }
      expect(checkResponse(item, itemExampleCorrect(item, t)).correct).toBe(true);
    }
  });

  it.each(['MEA.19.t1', 'MEA.19.t2', 'MEA.19.t3'])(
    '%s: one step, one unit, the answer told nowhere',
    (id) => {
      const t = tpl(id);
      for (const seed of SEEDS) {
        const item = generateItem(t, seed);
        const p = item.params;
        expect(
          (p.context === 'weigh-station' && p.unit === 'kg') ||
            (p.context === 'weigh-station-tanks' && p.unit === 'L'),
          `${id} s${seed}`,
        ).toBe(true);
        if (item.answer.kind !== 'number') throw new Error(id);
        expect(item.answer.value).toBeGreaterThan(0);
        expect([p.a, p.b]).not.toContain(item.answer.value);
        expect(checkResponse(item, itemExampleCorrect(item, t)).correct).toBe(true);
      }
    },
  );
});

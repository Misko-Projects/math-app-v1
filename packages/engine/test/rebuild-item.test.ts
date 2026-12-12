// #35 (bug bash 1, A4): an attempt stores (templateId, seed, params); the parent's evidence rows
// rebuild the item from them. `rebuildItem` must give back the item the child was shown, for
// every shipped template, whether the item was drawn plainly or toward a difficulty (the planner's
// call), and `generateItem` itself must not move (stored attempts and live play keep their items).

import type { GeneratedItem, ItemTemplate } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { generateItem, generateItemFromParams, rebuildItem } from '../src/items/generate';
import { loadFixture } from './fixture';

const { templates } = loadFixture();
const SEEDS = [1, 7, 42, 1_000_003];
const TARGETS = [-1.5, 0, 1.5];
const shown = (item: GeneratedItem) => JSON.stringify(item);
const strands = [...new Set(templates.map((t) => t.skillId.split('.')[0] as string))].sort();

function draws(t: ItemTemplate): GeneratedItem[] {
  const out: GeneratedItem[] = [];
  for (const seed of SEEDS) {
    for (const target of [undefined, ...TARGETS]) {
      try {
        out.push(
          target === undefined
            ? generateItem(t, seed)
            : generateItem(t, seed, { difficulty: target }),
        );
      } catch {
        // A template whose constraints reject every draw for this seed generates nothing to rebuild.
      }
    }
  }
  return out;
}

describe('rebuildItem: the item an attempt was shown (#35 A4)', () => {
  // One strand a test: the whole sweep is too long for one test's limit.
  it.each(strands)('every %s template rebuilds the item it generated', (strand) => {
    const missed: string[] = [];
    let rebuilt = 0;
    for (const t of templates.filter((x) => x.skillId.startsWith(`${strand}.`))) {
      for (const item of draws(t)) {
        const again = rebuildItem(t, item.seed, item.params);
        if (!again || shown(again) !== shown(item)) missed.push(`${t.id}@${item.seed}`);
        else rebuilt += 1;
      }
    }
    expect(missed).toEqual([]);
    expect(rebuilt).toBeGreaterThan(0);
  });

  it('a shape sort rebuilds the cards the child sorted, where the fixed-params path does not', () => {
    const t = templates.find((x) => x.id === 'GEO.01.t2') as ItemTemplate;
    const differs = SEEDS.some((seed) => {
      const item = generateItem(t, seed, { difficulty: 0 });
      const fixed = generateItemFromParams(t, item.params, { seed });
      return JSON.stringify(fixed.widget) !== JSON.stringify(item.widget);
    });
    // The reason rebuildItem exists: the old rebuild drew other cards for the same attempt.
    expect(differs).toBe(true);
    for (const seed of SEEDS) {
      const item = generateItem(t, seed, { difficulty: 0 });
      expect(rebuildItem(t, seed, item.params)?.widget).toEqual(item.widget);
    }
  });

  it('gives null for params no candidate draws (an authored example), and never throws', () => {
    const t = templates.find((x) => x.id === 'GEO.01.t2') as ItemTemplate;
    const item = generateItem(t, 3);
    expect(rebuildItem(t, 3, { ...item.params, zzNotAParam: 1 })).toBeNull();
  });
});

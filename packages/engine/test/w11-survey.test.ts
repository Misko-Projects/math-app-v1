// #32 W11: a survey of residents. data.chart `kinds: pebblings` draws its categories from the
// Pebblings' species (PEBBLING_KINDS), a fixed list the engine keeps; the game data holds the
// residents. The two pools never mix in one item, and the item's numbers are its own.

import { describe, expect, it } from 'vitest';
import { PEBBLING_KINDS, SORT_KINDS } from '../src/generators/data/sort';
import { generateItem } from '../src/items/generate';
import { fixtureGameData, fixtureTemplate } from './fixture';

const SURVEYS = ['DAT.04.t2', 'DAT.09.t1'];
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

describe('a survey of residents (#32 W11)', () => {
  it('every Pebbling the survey counts is a species of the game data residents', () => {
    const species = new Set(fixtureGameData().residents.map((r) => r.species));
    for (const id of PEBBLING_KINDS) {
      expect(id.startsWith('pebbling-'), id).toBe(true);
      expect(species.has(id.slice('pebbling-'.length)), id).toBe(true);
    }
    // The object pool has its own crab: the survey's ids never meet it.
    for (const id of PEBBLING_KINDS) expect(SORT_KINDS as readonly string[]).not.toContain(id);
  });

  it.each(SURVEYS)(
    '%s draws objects or Pebblings, one pool an item, and says which it counts',
    (templateId) => {
      const t = fixtureTemplate(templateId);
      const seen = new Set<string>();
      for (const seed of SEEDS) {
        const item = generateItem(t, seed);
        if (item.widget.format !== 'bar-graph-build') throw new Error('not a build');
        const ids = item.widget.chart.categories.map((c) => c.id);
        const pebblings = item.params.kinds === 'pebblings';
        seen.add(String(item.params.kinds));
        const pool: readonly string[] = pebblings ? PEBBLING_KINDS : SORT_KINDS;
        for (const id of ids) expect(pool, `${templateId} seed ${seed}`).toContain(id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const c of item.widget.chart.categories) expect(c.label).toBe(`noun.${c.id}.many`);
        // The counts are the item's own: the data shows them and the answer asks for them.
        expect(item.widget.data.values).toEqual(
          item.answer.kind === 'state' ? item.answer.target.values : null,
        );
        expect(
          item.prompt.text.startsWith(
            pebblings ? 'Count each kind of Pebbling.' : 'Count each kind.',
          ),
        ).toBe(true);
      }
      expect([...seen].sort()).toEqual(['objects', 'pebblings']);
    },
  );
});

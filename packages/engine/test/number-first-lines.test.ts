/// <reference types="node" />
// Refs #36: worked-solution lines say a count number first, the count and its unit one clip
// ("3 tens.", word.tens-3), never label first ("The tens: 3."). Every template whose generator
// speaks one of these lines is generated over many seeds, and each line it says is checked: the
// words, the singular, and the clip behind each count.

import type { ItemTemplate, LessonStep } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { render } from '../src/content/render';
import { generateItem } from '../src/items/generate';
import { itemSolution } from '../src/items/solution';
import { loadFixture } from './fixture';

const fixture = loadFixture();

/** Each re-worded line and the shape every one of its renderings must have. */
const LINES: Record<string, RegExp> = {
  'gen.pv.number.ones': /^\d+ ones?\.$/,
  'gen.pv.number.tens': /^\d+ tens?\.$/,
  'gen.pv.number.hundreds': /^\d+ hundreds?\.$/,
  'gen.pv.tenmore.add-tens': /^Put in \d+ tens? more\.$/,
  'gen.pv.tenmore.take-tens': /^Take away \d+ tens?\.$/,
  'gen.pv.tenmore.add-hundreds': /^Put in \d+ hundreds? more\.$/,
  'gen.pv.tenmore.take-hundreds': /^Take away \d+ hundreds?\.$/,
  'gen.pv.tenmore.add-ones': /^Put in \d+ ones? more\.$/,
  'gen.pv.tenmore.take-ones': /^Take away \d+ ones?\.$/,
  'gen.pv.regroup.now': /^Now there are \d+ tens? and \d+ ones?\.$/,
  'gen.pv.regroup.now-hundreds': /^Now there are \d+ hundreds?, \d+ tens? and \d+ ones?\.$/,
  'gen.frac.shares.count-part': /^Count the squares in one part\. There are \d+\.$/,
  'gen.dec.place.rods': /^Put in \d+ rods?, one for each tenth\.$/,
  'gen.dec.place.cubes': /^Put in \d+ small cubes?, one for each hundredth\.$/,
};
/** add-ones and take-ones are re-worded too, but no shipped template says them. */
const UNSPOKEN = new Set(['gen.pv.tenmore.add-ones', 'gen.pv.tenmore.take-ones']);

const GENERATORS = new Set(['pv.number', 'pv.tenmore', 'pv.regroup', 'frac.shares', 'dec.place']);
const SEEDS = 150;

/** Every solution step the templates of these generators say, with the template that said it. */
function spoken(): { t: ItemTemplate; step: LessonStep }[] {
  const out: { t: ItemTemplate; step: LessonStep }[] = [];
  for (const t of fixture.templates) {
    if (!GENERATORS.has(t.generator)) continue;
    for (let s = 0; s < SEEDS; s += 1) {
      const item = generateItem(t, s * 7919 + 11);
      for (const step of itemSolution(item, t)) out.push({ t, step });
    }
  }
  return out;
}

const singularRight = (text: string): boolean =>
  !/\b1 (ones|tens|hundreds|rods|small cubes)\b/.test(text) &&
  !/\b(?:0|[2-9]|\d\d+) (one|ten|hundred|rod|small cube)\b/.test(text);

describe('solution lines say counts number first (Refs #36)', () => {
  const steps = spoken();

  it('no re-worded line is label first', () => {
    for (const key of Object.keys(LINES)) {
      expect(fixture.narration[key]?.text ?? '', key).not.toMatch(/^[A-Z][^{]*: \{/);
    }
  });

  it('every rendering reads number first, singular right, each count and unit one clip', () => {
    const seen = new Set<string>();
    for (const { t, step } of steps) {
      const shape = LINES[step.say];
      if (!shape) continue;
      seen.add(step.say);
      const text = render(step.say, step.vars ?? {});
      expect(text, `${t.id} ${step.say}`).toMatch(shape);
      expect(singularRight(text), `${t.id}: ${text}`).toBe(true);
      // Every count said with its unit is a word clip whose words are the ones shown.
      for (const v of Object.values(step.vars ?? {})) {
        if (typeof v !== 'string') continue;
        const words = fixture.narration[`word.${v}`]?.text;
        expect(words, `${t.id} word.${v}`).toBeDefined();
        expect(text, `${t.id} word.${v}`).toContain(words as string);
      }
    }
    for (const key of Object.keys(LINES)) {
      if (!UNSPOKEN.has(key)) expect(seen.has(key), key).toBe(true);
    }
  });
});

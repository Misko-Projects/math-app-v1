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
};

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
  !/\b(?:[02-9]|\d\d+) (one|ten|hundred|rod|small cube)\b(?! (?:more|for))/.test(text);

describe('solution lines say counts number first (Refs #36)', () => {
  const steps = spoken();

  it('no re-worded line is label first', () => {
    for (const key of Object.keys(LINES)) {
      const text = fixture.narration[key]?.text ?? '';
      expect(text, key).not.toMatch(/^[A-Z][^{]*: \{/);
      expect(text, key).toMatch(/\{count\|word\}/);
    }
  });

  it('every rendering reads number first, singular right, each count one clip', () => {
    const seen = new Set<string>();
    for (const { t, step } of steps) {
      const shape = LINES[step.say];
      if (!shape) continue;
      seen.add(step.say);
      const text = render(step.say, step.vars ?? {});
      expect(text, `${t.id} ${step.say}`).toMatch(shape);
      expect(singularRight(text), `${t.id}: ${text}`).toBe(true);
      const id = String(step.vars?.count);
      expect(fixture.narration[`word.${id}`]?.text, `${t.id} word.${id}`).toBe(
        text.replace(/^(Put in|Take away) /, '').replace(/( more)?\.$/, ''),
      );
    }
    // The lines shipped content speaks (add-ones and take-ones are not spoken by any template).
    for (const key of [
      'gen.pv.number.ones',
      'gen.pv.number.tens',
      'gen.pv.number.hundreds',
      'gen.pv.tenmore.add-tens',
      'gen.pv.tenmore.take-tens',
      'gen.pv.tenmore.add-hundreds',
      'gen.pv.tenmore.take-hundreds',
    ]) {
      expect(seen.has(key), key).toBe(true);
    }
  });
});

/// <reference types="node" />
// Refs #36: a prompt that speaks the numbers a child needs also shows them, so a kindergarten-mode
// child (no text, the prompt is a speaker icon) is not left with only their memory. Each template
// is checked over every value it can produce: the picture shows what is said, and never the
// answer.

import type { GeneratedItem, ItemTemplate, StimulusSpec } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { generateItemFromParams } from '../src/items/generate';
import { loadFixture } from './fixture';

const fixture = loadFixture();
const byId = (id: string): ItemTemplate => {
  const t = fixture.templates.find((x) => x.id === id);
  if (!t) throw new Error(`no template ${id}`);
  return t;
};
const range = (lo: number, hi: number): number[] =>
  Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const stimulusOf = (item: GeneratedItem): StimulusSpec | undefined =>
  (item.widget as { stimulus?: StimulusSpec }).stimulus;

describe('CPS.04.t5 "Ten and {o} more" draws the ten and the ones (Refs #36)', () => {
  it('every teen: a number bond of 10 and the ones, the whole empty', () => {
    const t = byId('CPS.04.t5');
    for (const n of range(11, 19)) {
      const item = generateItemFromParams(t, { n }, { seed: 1 });
      expect(item.prompt.text).toBe(`Ten and ${n - 10} more. What number is that?`);
      expect(stimulusOf(item), `n=${n}`).toEqual({
        kind: 'number-bond',
        whole: '?',
        parts: [10, n - 10],
      });
      expect(item.answer).toEqual({ kind: 'number', value: n });
      // The ten-frame stays the level-3 hint.
      expect(item.hints.find((h) => h.level === 3)?.overlay?.kind).toBe('ten-frame');
    }
  });

  it('no other pv.number template draws a ten-and-more bond', () => {
    const drawn = fixture.templates
      .filter((t) => t.generator === 'pv.number')
      .filter((t) => {
        for (const seed of range(1, 20)) {
          try {
            const item = generateItemFromParams(t, {}, { seed });
            if (stimulusOf(item)?.kind === 'number-bond') return true;
          } catch {
            return false;
          }
        }
        return false;
      })
      .map((t) => t.id);
    expect(drawn).toEqual(['CPS.04.t5']);
  });
});

const words = (count: number, place: 'hundreds' | 'tens' | 'ones'): string =>
  `${count} ${count === 1 ? place.slice(0, -1) : place}`;

describe('PV.12 says "1 ten", never "1 tens" (Refs #36)', () => {
  it('PV.12.t1: every n says the pieces it offers, singular right, one clip each', () => {
    const t = byId('PV.12.t1');
    for (const n of range(21, 99).filter((x) => x % 10 !== 0)) {
      const item = generateItemFromParams(t, { n }, { seed: 1 });
      const tens = Math.floor(n / 10) - 1;
      const ones = (n % 10) + 10;
      expect(item.prompt.text, `n=${n}`).toBe(
        `Show ${n} a new way. Use ${words(tens, 'tens')} and ${words(ones, 'ones')}.`,
      );
      expect(item.prompt.vars).toMatchObject({
        piecesTensPart: `tens-${tens}`,
        piecesOnesPart: `ones-${ones}`,
      });
    }
  });

  it('PV.12.t2: every n says the regrouped pieces, singular right, one clip each', () => {
    const t = byId('PV.12.t2');
    for (const n of range(21, 99).filter((x) => x % 10 !== 0)) {
      const item = generateItemFromParams(t, { n }, { seed: 1 });
      const tens = Math.floor(n / 10) - 1;
      const ones = (n % 10) + 10;
      expect(item.prompt.text, `n=${n}`).toBe(
        `Here are ${words(tens, 'tens')} and ${words(ones, 'ones')}. Make a ten from ten ones.`,
      );
      for (const v of Object.values(item.prompt.vars)) {
        if (typeof v === 'string') expect(fixture.narration[`word.${v}`]).toBeDefined();
      }
    }
  });

  it('no prompt or hint of these templates can still say "1 tens" or "1 ones"', () => {
    for (const id of ['PV.12.t1', 'PV.12.t2', 'PV.12.t3', 'PV.12.t4', 'PV.12.t5']) {
      const t = byId(id);
      for (const n of range(21, 99)) {
        let item: GeneratedItem;
        try {
          item = generateItemFromParams(t, { n }, { seed: 1 });
        } catch {
          continue;
        }
        expect(item.prompt.text, `${id} n=${n}`).not.toMatch(/\b1 (tens|ones|hundreds)\b/);
      }
    }
  });
});

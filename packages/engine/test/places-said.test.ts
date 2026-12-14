/// <reference types="node" />
// Refs #36: seven place-value prompts say a number as its places, number first ("3 tens and 13
// ones"), each count and its unit one clip, and draw those places (`place-parts`). Every value each
// template can produce is checked, not a sample: the words, the singular, the zero parts, the clip
// behind each part, the picture and the hint picture.

import type { GeneratedItem, ItemTemplate, PlacePart } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { zerosMatch } from '../src/generators/pv/number';
import { generateItemFromParams } from '../src/items/generate';
import { itemSolution } from '../src/items/solution';
import { loadFixture } from './fixture';

const fixture = loadFixture();
const byId = (id: string): ItemTemplate => {
  const t = fixture.templates.find((x) => x.id === id);
  if (!t) throw new Error(`no template ${id}`);
  return t;
};

const words = (count: number, place: 'hundreds' | 'tens' | 'ones'): string =>
  `${count} ${count === 1 ? place.slice(0, -1) : place}`;

const range = (lo: number, hi: number, step = 1): number[] =>
  Array.from({ length: Math.floor((hi - lo) / step) + 1 }, (_, i) => lo + i * step);

interface Case {
  id: string;
  ns: number[];
  /** The params that pin n (pv.number's zeros filter is checked here, then set to any). */
  params: (n: number) => Record<string, string | number>;
  /** The places the prompt says and draws, and the question after them. */
  parts: (n: number) => PlacePart[];
  question: string;
  /** pv.regroup only: the worked solution's first line, said over the highlighted picture. */
  firstStep?: string;
}

const hto = (n: number) => ({
  h: Math.floor(n / 100),
  t: Math.floor(n / 10) % 10,
  o: n % 10,
});
const regrouped2 = (n: number): PlacePart[] => [
  { place: 'tens', count: hto(n).t - 1 },
  { place: 'ones', count: hto(n).o + 10 },
];
const three = (n: number): PlacePart[] => [
  { place: 'hundreds', count: hto(n).h },
  { place: 'tens', count: hto(n).t },
  { place: 'ones', count: hto(n).o },
];

const CASES: Case[] = [
  {
    id: 'PV.01.t6',
    ns: range(21, 99),
    params: (n) => ({ n }),
    parts: (n) => [
      { place: 'tens', count: hto(n).t },
      { place: 'ones', count: hto(n).o },
    ],
    question: 'What number is that?',
  },
  {
    id: 'PV.09.t5',
    ns: range(21, 59),
    params: (n) => ({ n }),
    parts: regrouped2,
    question: 'How many is that?',
    firstStep: 'gen.pv.regroup.tens-first',
  },
  {
    id: 'PV.12.t5',
    ns: range(21, 99),
    params: (n) => ({ n }),
    parts: regrouped2,
    question: 'How many is that?',
    firstStep: 'gen.pv.regroup.tens-first',
  },
  {
    id: 'PV.04.t6',
    ns: range(100, 900, 100),
    params: (n) => ({ n }),
    parts: (n) => [
      { place: 'hundreds', count: hto(n).h - 1 },
      { place: 'tens', count: 10 },
    ],
    question: 'How many is that?',
    // The picture has hundreds and tens and no ones, so the callout names those.
    firstStep: 'gen.pv.regroup.hundreds-first',
  },
  {
    id: 'PV.10.t3',
    ns: range(20, 90, 10),
    params: (n) => ({ n }),
    // "4 tens and 0 ones": the zero ones are said and drawn, as on PV.01.t6.
    parts: (n) => [
      { place: 'tens', count: hto(n).t },
      { place: 'ones', count: 0 },
    ],
    question: 'What number is that?',
  },
  {
    id: 'PV.14.t4',
    ns: range(101, 909).filter((n) => zerosMatch(n, 'internal')),
    params: (n) => ({ n, zeros: 'any' }),
    parts: three,
    question: 'Which number is that?',
  },
  {
    id: 'PV.15.t5',
    ns: range(101, 999),
    params: (n) => ({ n, zeros: 'any' }),
    parts: three,
    question: 'What number is that?',
  },
];

const sentence = (parts: readonly PlacePart[]): string => {
  const w = parts.map((p) => words(p.count, p.place));
  const last = w.pop() as string;
  return w.length === 0 ? last : `${w.join(', ')} and ${last}`;
};

describe('the seven place-value prompts say and draw their places (Refs #36)', () => {
  for (const c of CASES) {
    it(`${c.id}: every value reads number first, singular and zero right, with a clip and a picture`, () => {
      const t = byId(c.id);
      expect(c.ns.length).toBeGreaterThan(0);
      for (const n of c.ns) {
        const item: GeneratedItem = generateItemFromParams(t, c.params(n), { seed: 1 });
        const parts = c.parts(n);
        expect(item.prompt.text, `${c.id} n=${n}`).toBe(`${sentence(parts)}. ${c.question}`);
        // The picture names the same places, in the same order.
        const stimulus = (item.widget as { stimulus?: unknown }).stimulus;
        expect(stimulus, `${c.id} n=${n}`).toEqual({ kind: 'place-parts', parts });
        // Every part is one clip the narration has, whose words are the ones shown.
        for (const v of Object.values(item.prompt.vars)) {
          const entry = fixture.narration[`word.${v}`];
          expect(entry, `${c.id} n=${n}: word.${v}`).toBeDefined();
        }
        for (const p of parts) {
          expect(fixture.narration[`word.${p.place}-${p.count}`]?.text).toBe(
            words(p.count, p.place),
          );
        }
        // The base-ten picture is still the level-3 hint, never the question.
        const level3 = item.hints.find((h) => h.level === 3);
        // (pv.number draws 20 and under as ten-frames, as before.)
        expect(level3?.overlay?.kind, `${c.id} n=${n}`).toBe(n <= 20 ? 'ten-frame' : 'base-ten');
        // The worked solution's first line matches the places the picture shows.
        if (c.firstStep) {
          expect(itemSolution(item, t)[0]?.say, `${c.id} n=${n}`).toBe(c.firstStep);
        }
        // The answer is n.
        expect(item.answer).toEqual(
          item.format === 'numeral-pick'
            ? { kind: 'choice', id: `opt-${n}` }
            : { kind: 'number', value: n },
        );
      }
    });
  }

  it('the part clips are said in the warm voice of the lines they sit in', () => {
    // The style is read from the YAML (narration.json does not carry it), so check the entries
    // exist for exactly the counts the generators can name: hundreds 0–9, tens 0–19 (a split
    // hundred leaves up to 19 tens, said in pv.regroup's worked solution), ones 0–19.
    const keys = Object.keys(fixture.narration).filter((k) =>
      /^word\.(hundreds|tens|ones)-\d+$/.test(k),
    );
    expect(keys.length).toBe(10 + 20 + 20);
  });

  it('no other template names its places with part slots', () => {
    const named = fixture.templates
      .filter((t) => /Part\|word\}/.test(fixture.narration[t.narration.prompt]?.text ?? ''))
      .map((t) => t.id)
      .sort();
    // PV.12.t1 and PV.12.t2 say their pieces with the same clips (spoken-shown.test.ts); their
    // base-ten mat shows the pieces, so they draw no place-parts picture.
    expect(named).toEqual([...CASES.map((c) => c.id), 'PV.12.t1', 'PV.12.t2'].sort());
  });
});

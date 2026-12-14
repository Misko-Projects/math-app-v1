/// <reference types="node" />
// Refs #36: a prompt that speaks the numbers a child needs also shows them, so a kindergarten-mode
// child (no text, the prompt is a speaker icon) is not left with only their memory. Each template
// is checked over every value it can produce: the picture shows what is said, and never the
// answer.

import type { GeneratedItem, ItemTemplate, StimulusSpec } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { k02Build } from '../src/generators/puzzle/k02';
import { generateItem, generateItemFromParams } from '../src/items/generate';
import { createRng } from '../src/rng';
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

type Vars = Record<string, string | number>;
const num = (vars: Vars, k: string): number => Number(vars[k]);
const bond = (...parts: number[]): StimulusSpec => ({ kind: 'number-bond', whole: '?', parts });

/**
 * The sweep's templates (Refs #36): each says numbers and drew nothing. The picture each now draws,
 * built from the item's own prompt vars, so the picture and the words always agree.
 */
const PICTURES: Record<string, (v: Vars) => StimulusSpec> = {
  'SUB.03.t4': (v) => bond(5, num(v, 'more')),
  'ADD.20.t4': (v) => bond(num(v, 'a'), num(v, 'b')),
  'ADD.23.t4': (v) => bond(num(v, 'a'), num(v, 'b')),
  'ADD.25.t3': (v) => bond(num(v, 'a'), num(v, 'b'), num(v, 'c')),
  'PV.24.t5': (v) => ({ kind: 'expression', expr: { tokens: [{ t: 'num', v: num(v, 'n') }] } }),
  'MEA.10.t3': (v) => ({
    kind: 'bar-model',
    parts: [num(v, 'short'), '?'],
    whole: num(v, 'long'),
    compare: { bigger: num(v, 'long'), smaller: num(v, 'short') },
  }),
  // Three marks on a line that ends at step 3, no ticks: the step is only what the words say.
  'ALG.10.t3': (v) => ({
    kind: 'number-line',
    min: num(v, 'a'),
    max: num(v, 'c'),
    ticksEvery: null,
    labelsEvery: null,
    marks: ['a', 'b', 'c'].map((k) => ({ at: num(v, k), label: String(v[k]) })),
  }),
  'PUZ.07.t3': (v) => ({
    kind: 'number-line',
    min: num(v, 'lo'),
    max: num(v, 'hi'),
    ticksEvery: 1,
    labelsEvery: null,
    marks: [
      { at: num(v, 'lo'), label: String(v.lo) },
      { at: num(v, 'hi'), label: String(v.hi) },
    ],
  }),
  'PUZ.09.t2': (v) => ({
    kind: 'expression',
    expr: { tokens: [{ t: 'money', cents: num(v, 'cents'), style: 'cents' }] },
  }),
  'PUZ.09.t3': (v) => ({
    kind: 'expression',
    expr: { tokens: [{ t: 'money', cents: num(v, 'cents'), style: 'cents' }] },
  }),
};

/**
 * The answer a picture must never show: the number a child types or picks (ADD.23.t4's two boxes,
 * "5 + _ = _": the total, the last box; the first is the number the prompt says).
 */
const answerOf = (item: GeneratedItem): number => {
  const a = item.answer;
  if (a.kind === 'number') return a.value;
  if (a.kind === 'numbers') return a.values[a.values.length - 1] as number;
  if (a.kind === 'choice') return Number(a.id.replace(/^opt-/, ''));
  throw new Error(`${item.templateId}: unexpected answer ${a.kind}`);
};

/** The prompt with its number words as numerals ("Five and 2 more" says 5) and no 1,000 commas. */
const saidNumbers = (text: string): string =>
  text
    .replace(/,(?=\d{3})/g, '')
    .replace(/\bFive\b/g, '5')
    .replace(/\bTen\b/g, '10');

/** Every number a picture writes, '?' and the unknowns left out. */
function written(s: StimulusSpec): number[] {
  switch (s.kind) {
    case 'number-bond':
      return [s.whole, ...s.parts].filter((x): x is number => typeof x === 'number');
    case 'bar-model':
      return [s.whole, ...s.parts].filter((x): x is number => typeof x === 'number');
    case 'expression':
      return s.expr.tokens.flatMap((k) =>
        k.t === 'num' ? [k.v] : k.t === 'money' ? [k.cents] : [],
      );
    case 'number-line':
      return (s.marks ?? []).map((m) => m.at);
    default:
      return [];
  }
}

describe('the sweep: a prompt that says numbers draws them, never the answer (Refs #36)', () => {
  for (const [id, picture] of Object.entries(PICTURES)) {
    it(`${id}: the picture shows what is said, in both modes, and never the answer`, () => {
      const t = byId(id);
      for (let seed = 1; seed <= 300; seed += 1) {
        const item = generateItem(t, seed);
        const s = stimulusOf(item);
        expect(s, `${id} seed ${seed}: ${item.prompt.text}`).toEqual(picture(item.prompt.vars));
        // Every number the picture writes is one the prompt says.
        const said = saidNumbers(item.prompt.text);
        for (const x of written(s as StimulusSpec)) {
          expect(said, `${id}: ${x} drawn, not said`).toMatch(new RegExp(`(?<!\\d)${x}(?!\\d)`));
        }
        // The answer is never drawn, except where the prompt says it too (MEA.10: a rope 37
        // long, 37 longer than the other, drawn as the short bar and still asked as "?").
        const answer = answerOf(item);
        if (!new RegExp(`(?<!\\d)${answer}(?!\\d)`).test(item.prompt.text)) {
          expect(written(s as StimulusSpec), `${id} seed ${seed}`).not.toContain(answer);
        }
      }
    });
  }
});

describe('PUZ.07.t3 draws its number line only when the prompt says both ends (review round 1)', () => {
  it('the same near clue without the ends said draws nothing', () => {
    const t = byId('PUZ.07.t3');
    for (let seed = 1; seed <= 50; seed += 1) {
      const item = generateItem(t, seed);
      expect(stimulusOf(item)?.kind, `seed ${seed}`).toBe('number-line');
      const said = k02Build(item.params, t.format, createRng(seed), true);
      expect(said.widget.stimulus).toEqual(stimulusOf(item));
      const unsaid = k02Build(item.params, t.format, createRng(seed), false);
      expect(unsaid.widget.stimulus, `seed ${seed}`).toEqual({ kind: 'none' });
      expect(unsaid.answer).toEqual(item.answer);
    }
  });
});

describe('left as they were (Refs #36 follow-ups)', () => {
  // GEO.04.t4 "{rows} rows of {cols} squares" needs a unitless plain area model, which no kit
  // picture is (the one-part split model draws its height as a fixed band, so "2 rows of 3" came
  // out tall and narrow), and a grid of the squares lets the child count the answer.
  it('GEO.04.t4 draws nothing', () => {
    const t = byId('GEO.04.t4');
    for (let seed = 1; seed <= 100; seed += 1) {
      expect(stimulusOf(generateItem(t, seed))?.kind, `seed ${seed}`).toBe('none');
    }
  });

  it('ALG.10.t3: the line ends at step 3, before the asked step', () => {
    const t = byId('ALG.10.t3');
    for (let seed = 1; seed <= 300; seed += 1) {
      const item = generateItem(t, seed);
      const s = stimulusOf(item) as Extract<StimulusSpec, { kind: 'number-line' }>;
      expect(s.ticksEvery).toBeNull();
      expect(s.max).toBeLessThan(answerOf(item));
    }
  });
});

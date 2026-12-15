/// <reference types="node" />
// Refs #36: a prompt that speaks the numbers a child needs also shows them, so a kindergarten-mode
// child (no text, the prompt is a speaker icon) is not left with only their memory. Each template
// is checked over every value it can produce: the picture shows what is said, and never the
// answer.

import {
  type ExpressionSpec,
  type GeneratedItem,
  generatedItemSchema,
  type ItemTemplate,
  type StimulusSpec,
} from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { initContent } from '../src/content/binding';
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
/** "8:40" and "9:00" (a time the prompt says) as the expression's two time tokens. */
const times = (v: Vars): StimulusSpec => {
  const tok = (x: string | number | undefined) => {
    const [h, m] = String(x).split(':').map(Number);
    return { t: 'time' as const, h: h as number, m: m as number };
  };
  return { kind: 'expression', expr: { tokens: [tok(v.start), tok(v.end)] } };
};
const inOut = (v: Vars): StimulusSpec => ({
  kind: 'in-out',
  rows: [
    { in: num(v, 'i1'), out: num(v, 'o1') },
    { in: num(v, 'i2'), out: num(v, 'o2') },
  ],
});

/**
 * The sweep's templates (Refs #36): each says numbers and drew nothing. The picture each now draws,
 * built from the item's own prompt vars, so the picture and the words always agree.
 */
/** PV.24.t5, a36, a37: n written, its digit d marked (each asks a digit n has once). */
const lookAt = (v: Vars): StimulusSpec => {
  const n = num(v, 'n');
  const mark = String(n)
    .split('')
    .reverse()
    .indexOf(String(num(v, 'd')));
  return { kind: 'expression', expr: { tokens: [{ t: 'num', v: n, mark }] } };
};

const PICTURES: Record<string, (v: Vars) => StimulusSpec> = {
  'SUB.03.t4': (v) => bond(5, num(v, 'more')),
  'ADD.20.t4': (v) => bond(num(v, 'a'), num(v, 'b')),
  'ADD.23.t4': (v) => bond(num(v, 'a'), num(v, 'b')),
  'ADD.25.t3': (v) => bond(num(v, 'a'), num(v, 'b'), num(v, 'c')),
  'PV.24.t5': (v) => lookAt(v),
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
  // #234: the kinds no picture could draw before. The machine's two pairs as an in/out table
  // (never its rule); the digit cards; the rectangle with its rows and columns, no unit and no
  // grid; the count's rule beside its boxes.
  'ALG.09.t3': (v) => inOut(v),
  'ALG.09.t4': (v) => inOut(v),
  'PUZ.06.t3': (v) => ({ kind: 'digit-cards', digits: [num(v, 'x'), num(v, 'y'), num(v, 'z')] }),
  'GEO.04.t4': (v) => ({
    kind: 'area-model',
    w: num(v, 'cols'),
    h: num(v, 'rows'),
    unknown: 'area',
    unit: 'none',
  }),
  'CNT.12.t3': (v) => ({ kind: 'skip-rule', by: num(v, 'step') }),
  // #239: the 21 grade 3–4 templates (a17–a37), each with the picture of what its prompt says.
  // a17: the picture graph, rows in the order said, its key and no totals.
  'DAT.07.t4': (v) => {
    const scale = num(v, 'scale') as 2 | 5;
    const row = (cat: string, units: number) => ({
      id: cat,
      label: `noun.${cat}.many`,
      value: units * scale,
    });
    return {
      kind: 'chart',
      chart: {
        kind: 'picture',
        orientation: 'horizontal',
        categories: [row(String(v.catA), num(v, 'unitsA')), row(String(v.catB), num(v, 'unitsB'))],
        scale,
        axisMax: scale * Math.max(5, num(v, 'unitsA'), num(v, 'unitsB')),
      },
    };
  },
  // a18: the two-step bar, a parts of b, then c given away and "?".
  'MDA.20.t4': (v) => ({
    kind: 'bar-model',
    parts: Array.from({ length: num(v, 'a') }, () => num(v, 'b')),
    whole: null,
    lower: { parts: [num(v, 'c'), '?'], whole: null },
  }),
  // a19, a22, a27: a rectangle not to scale, no grid, squares inside "?" (a to-scale 2 by 10 or
  // 3 m by 10 m is too tall for the pad).
  'MEA.05.t4': (v) => ({
    kind: 'rectangles',
    rects: [{ w: num(v, 'w'), h: num(v, 'h') }],
    area: '?',
  }),
  'MEA.12.t3': (v) => ({
    kind: 'rectangles',
    rects: [{ w: num(v, 'w'), h: num(v, 'h') }],
    area: '?',
  }),
  'MEA.20.t2': (v) => ({
    kind: 'rectangles',
    rects: [{ w: num(v, 'w'), h: num(v, 'h') }],
    area: '?',
  }),
  // a20, a21, a23, a24, a25: rectangles, not to scale, sides labelled.
  'MEA.06.t3': (v) => ({
    kind: 'rectangles',
    rects: [{ w: num(v, 'w'), h: num(v, 'h') }],
    around: '?',
  }),
  'MEA.11.t2': (v) => ({
    kind: 'rectangles',
    rects: [{ w: num(v, 'w'), h: '?' }],
    around: num(v, 'perimeter'),
  }),
  'MEA.13.t3': (v) => ({
    kind: 'rectangles',
    rects: [
      { w: num(v, 'lw'), h: num(v, 'lh') },
      { w: num(v, 'rw'), h: num(v, 'rh') },
    ],
  }),
  // a21: both rectangles, the squares inside told on both, "?" around the second.
  'MEA.14.t3': (v) => ({
    kind: 'rectangles',
    rects: [
      { w: num(v, 'w'), h: num(v, 'h') },
      { w: num(v, 'w2'), h: num(v, 'h2') },
    ],
    around: '?',
    area: num(v, 'area'),
  }),
  // a22: both rectangles, the distance around told on both, "?" inside the second.
  'MEA.14.t4': (v) => ({
    kind: 'rectangles',
    rects: [
      { w: num(v, 'w'), h: num(v, 'h') },
      { w: num(v, 'w2'), h: num(v, 'h2') },
    ],
    around: num(v, 'perimeter'),
    area: '?',
  }),
  // a26: the sack's bar, the part taken out, the rest "?".
  'MEA.19.t3': (v) => ({ kind: 'bar-model', parts: [num(v, 'b'), '?'], whole: num(v, 'a') }),
  // a28: the quotition tape (no part count); a29: d parts, each "?".
  'MUL.10.t4': (v) => ({ kind: 'bar-model', parts: [num(v, 'q')], whole: num(v, 'r'), open: true }),
  'MUL.10.t5': (v) => ({
    kind: 'bar-model',
    parts: Array.from({ length: num(v, 'd') }, () => '?' as const),
    whole: num(v, 'r'),
  }),
  // a30: the clue balance and the question pan.
  'PUZ.05.t2': (v) => ({
    kind: 'balance',
    heavy: String(v.heavy),
    light: String(v.unit),
    per: num(v, 'k'),
    pan: { heavy: num(v, 'm'), light: num(v, 'n') },
  }),
  // a31, a32: the two times.
  'TIM.06.t3': (v) => times(v),
  'TIM.07.t4': (v) => times(v),
  // a33: the rods and small cubes said, the flat as the whole; no digits.
  'DEC.02.t4': (v) => ({
    kind: 'base-ten',
    hundreds: 0,
    tens: num(v, 't'),
    ones: num(v, 'o'),
    wholeIs: 'flat',
  }),
  // a34: both decimals as the prompt writes them.
  'DEC.03.t3': (v) => ({
    kind: 'expression',
    expr: {
      tokens: [
        { t: 'num', v: num(v, 'a') / 100, places: 1 },
        { t: 'num', v: num(v, 'b') / 100, places: 2 },
      ],
    },
  }),
  // a36, a37: the number looked at.
  'PV.20.t4': (v) => lookAt(v),
  'PV.23.t3': (v) => lookAt(v),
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
      return [s.whole, ...s.parts, ...(s.lower ? [s.lower.whole, ...s.lower.parts] : [])].filter(
        (x): x is number => typeof x === 'number',
      );
    case 'expression':
      return s.expr.tokens.flatMap((k) =>
        k.t === 'num' ? [k.v] : k.t === 'money' ? [k.cents] : [],
      );
    case 'number-line':
      return (s.marks ?? []).map((m) => m.at);
    case 'in-out':
      return s.rows.flatMap((r) => [r.in, r.out]).filter((x): x is number => x !== '?');
    case 'digit-cards':
      return s.digits;
    case 'area-model':
      return [s.unknown === 'w' ? null : s.w, s.unknown === 'h' ? null : s.h].filter(
        (x): x is number => x !== null,
      );
    case 'skip-rule':
      return [Math.abs(s.by)];
    case 'rectangles':
      return [...s.rects.flatMap((r) => [r.w, r.h]), s.around].filter(
        (x): x is number => typeof x === 'number',
      );
    // A picture graph writes its key's number, never a row's total.
    case 'chart':
      return s.chart.kind === 'picture' ? [s.chart.scale] : [];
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

  // #238: the guard through item generation. A prompt that does not say both ends draws no line
  // (an end the child was not told would be a number from nowhere); the item stays valid, and its
  // answer is still the mystery number between the two ends.
  it('generated with a prompt that lacks {lo}, {hi} or both: valid, and no end drawn', () => {
    const t = byId('PUZ.07.t3');
    const key = t.narration.prompt;
    const prompts = {
      'no {lo}': 'Mystery number: it is less than {hi}, and it is {par|word}. What is it?',
      'no {hi}': 'Mystery number: it is more than {lo}, and it is {par|word}. What is it?',
      'neither end': 'Mystery number: it is {par|word}. What is it?',
    };
    try {
      for (const [name, text] of Object.entries(prompts)) {
        const entry = { ...fixture.narration[key], text } as (typeof fixture.narration)[string];
        initContent({ ...fixture, narration: { ...fixture.narration, [key]: entry } });
        for (let seed = 1; seed <= 100; seed += 1) {
          const item = generateItem(t, seed);
          const at = `${name} seed ${seed}: ${item.prompt.text}`;
          expect(() => generatedItemSchema.parse(item), at).not.toThrow();
          expect(item.prompt.text, at).not.toMatch(/\{|\}/);
          expect(stimulusOf(item), at).toEqual({ kind: 'none' });
          // The ends the full prompt would say: the answer is still strictly between them, of
          // the parity said.
          const ends = k02Build(item.params, t.format, createRng(seed), true).vars;
          const n = answerOf(item);
          expect(item.answer, at).toEqual({ kind: 'number', value: n });
          expect(n, at).toBeGreaterThan(Number(ends.lo));
          expect(n, at).toBeLessThan(Number(ends.hi));
          expect(n % 2 === 1 ? 'odd' : 'even', at).toBe(ends.par);
        }
      }
    } finally {
      loadFixture();
    }
    // The real prompt says both ends again, and draws them.
    expect(stimulusOf(generateItem(t, 1))?.kind).toBe('number-line');
  });
});

describe('the five pictures #234 added, over every value, never give the answer away', () => {
  it('ALG.09.t3/t4: every n and many arrangements, two pairs, the rule nowhere in the table', () => {
    for (const id of ['ALG.09.t3', 'ALG.09.t4']) {
      const t = byId(id);
      let seen = 0;
      for (const n of range(2, 9)) {
        for (let arrange = 0; arrange < 2000; arrange += 13) {
          const item = generateItemFromParams(t, { n, arrange }, { seed: 1 });
          seen += 1;
          const s = stimulusOf(item) as Extract<StimulusSpec, { kind: 'in-out' }>;
          expect(s).toEqual(inOut(item.prompt.vars));
          // Only the pairs: no rule, no "+n" cell, nothing asked in the table.
          expect(Object.keys(s).sort()).toEqual(['kind', 'rows']);
          for (const r of s.rows) {
            expect(Math.abs((r.out as number) - (r.in as number)), `${id} n=${n}`).toBe(n);
          }
          expect(item.answer).toEqual({ kind: 'number', value: n });
        }
      }
      expect(seen).toBeGreaterThan(1000);
    }
  });

  it('PUZ.06.t3: every three cards, drawn in the order said, never already the biggest', () => {
    const t = byId('PUZ.06.t3');
    let seen = 0;
    for (const d1 of range(1, 9)) {
      for (const d2 of range(1, 9)) {
        for (const d3 of range(1, 9)) {
          if (new Set([d1, d2, d3]).size < 3) continue;
          const item = generateItemFromParams(t, { d1, d2, d3 }, { seed: 1 });
          seen += 1;
          const s = stimulusOf(item) as Extract<StimulusSpec, { kind: 'digit-cards' }>;
          expect(s.kind).toBe('digit-cards');
          expect([...s.digits].sort()).toEqual([d1, d2, d3].sort());
          const [x, y, z] = s.digits;
          expect(item.prompt.text).toContain(`The cards are ${x}, ${y} and ${z}.`);
          // Side by side, the cards never spell the answer.
          expect(Number(s.digits.join('')), `${d1}${d2}${d3}`).not.toBe(answerOf(item));
        }
      }
    }
    expect(seen).toBe(504);
  });

  it('GEO.04.t4: every rows × cols, a plain rectangle, no unit, no grid, the area "?"', () => {
    const t = byId('GEO.04.t4');
    for (const rows of range(2, 5)) {
      for (const cols of range(2, 5)) {
        const item = generateItemFromParams(t, { rows, cols }, { seed: 1 });
        expect(item.prompt.text).toBe(
          `A rectangle has ${rows} rows of ${cols} squares. How many squares in all?`,
        );
        // No `split`: the plain model draws no part, tick or grid to count.
        expect(stimulusOf(item)).toEqual({
          kind: 'area-model',
          w: cols,
          h: rows,
          unknown: 'area',
          unit: 'none',
        });
        expect(item.answer).toEqual({ kind: 'number', value: rows * cols });
      }
    }
  });

  it('CNT.12.t3: every start, step and length, the rule shown and the start still written', () => {
    const t = byId('CNT.12.t3');
    let seen = 0;
    for (const step of [10, 100]) {
      for (let start = 1; start <= 980; start += 1) {
        for (const length of [1, 2]) {
          let item: GeneratedItem;
          try {
            item = generateItemFromParams(t, { start, step, length }, { seed: 1 });
          } catch {
            continue; // past 1,000: the template never draws it
          }
          seen += 1;
          expect(item.prompt.text).toBe(
            `Count on by ${step} each time. What number goes in each box?`,
          );
          expect(stimulusOf(item)).toEqual({ kind: 'skip-rule', by: step });
          const tokens = (item.widget as { expression?: { tokens: unknown[] } }).expression?.tokens;
          expect(tokens?.[0]).toEqual({ t: 'num', v: start });
          const asked =
            item.answer.kind === 'numbers'
              ? item.answer.values
              : item.answer.kind === 'number'
                ? [item.answer.value]
                : [];
          expect(asked.length).toBe(length);
          expect(asked).not.toContain(step);
        }
      }
    }
    expect(seen).toBeGreaterThan(2500);
  });

  it('no other template draws an in/out table, digit cards, a skip rule or a unitless rectangle', () => {
    const drawn = new Set<string>();
    for (const t of fixture.templates) {
      for (const seed of range(1, 12)) {
        let s: StimulusSpec | undefined;
        try {
          s = stimulusOf(generateItem(t, seed));
        } catch {
          continue;
        }
        const plainNoUnit = s?.kind === 'area-model' && s.unit === 'none' && !s.split;
        if (s && (['in-out', 'digit-cards', 'skip-rule'].includes(s.kind) || plainNoUnit)) {
          drawn.add(t.id);
        }
      }
    }
    expect([...drawn].sort()).toEqual([
      'ALG.09.t3',
      'ALG.09.t4',
      'CNT.12.t3',
      'GEO.04.t4',
      'PUZ.06.t3',
    ]);
  });
});

describe('left as they were (Refs #36 follow-ups)', () => {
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

/** Every item a template makes from each param set (those its generator rejects are skipped). */
function sweep(id: string, sets: Record<string, number>[]): GeneratedItem[] {
  const t = byId(id);
  const out: GeneratedItem[] = [];
  for (const params of sets) {
    let item: GeneratedItem;
    try {
      item = generateItemFromParams(t, params, { seed: 1 });
    } catch {
      continue;
    }
    expect(() => generatedItemSchema.parse(item), `${id} ${JSON.stringify(params)}`).not.toThrow();
    out.push(item);
  }
  return out;
}
const grid = (axes: Record<string, number[]>): Record<string, number>[] =>
  Object.entries(axes).reduce<Record<string, number>[]>(
    (sets, [k, vs]) => sets.flatMap((s) => vs.map((v) => ({ ...s, [k]: v }))),
    [{}],
  );

describe('#239: the grade 3–4 pictures over every value they can take', () => {
  it('MEA.06/11/14 rectangles: every side, valid, labelled as said, never the answer', () => {
    const cases: [string, Record<string, number[]>][] = [
      ['MEA.06.t3', { w: range(2, 12), h: range(2, 12) }],
      ['MEA.11.t2', { w: range(2, 10), h: range(2, 10) }],
      ['MEA.14.t3', { w: range(2, 6), h: range(2, 6), w2: range(1, 12) }],
      ['MEA.14.t4', { w: range(2, 6), h: range(2, 6), w2: range(1, 10) }],
    ];
    for (const [id, axes] of cases) {
      const items = sweep(id, grid(axes));
      expect(items.length, id).toBeGreaterThan(20);
      for (const item of items) {
        const s = stimulusOf(item) as Extract<StimulusSpec, { kind: 'rectangles' }>;
        expect(s, `${id} ${item.prompt.text}`).toEqual(PICTURES[id]?.(item.prompt.vars));
        const answer = answerOf(item);
        // Never the sum around, the area or the asked side, unless the prompt says it too (a
        // 1 by 7 has 7 squares inside).
        if (!new RegExp(`(?<!\\d)${answer}(?!\\d)`).test(item.prompt.text)) {
          expect(written(s), `${id} ${item.prompt.text}`).not.toContain(answer);
        }
      }
    }
  });

  it('MEA.13.t3: every L, its two rectangles side by side, every side said, nothing asked', () => {
    const items = sweep(
      'MEA.13.t3',
      grid({ w: range(3, 10), h: range(3, 10), nw: range(1, 6), nh: range(1, 6) }),
    );
    expect(items.length).toBeGreaterThan(500);
    for (const item of items) {
      const s = stimulusOf(item) as Extract<StimulusSpec, { kind: 'rectangles' }>;
      expect(s).toEqual(PICTURES['MEA.13.t3']?.(item.prompt.vars));
      expect(s.around).toBeUndefined();
      expect(s.area).toBeUndefined();
      expect(written(s)).not.toContain(answerOf(item));
    }
  });

  it('MEA.05.t4, MEA.12.t3, MEA.20.t2: every rectangle, no grid, the area "?"', () => {
    for (const [id, ws, hs] of [
      ['MEA.05.t4', range(2, 6), range(2, 4)],
      ['MEA.12.t3', range(2, 10), range(2, 10)],
      ['MEA.20.t2', range(3, 10), range(2, 10)],
    ] as const) {
      const items = sweep(id, grid({ w: [...ws], h: [...hs] }));
      expect(items.length, id).toBe(ws.length * hs.length);
      for (const item of items) {
        const s = stimulusOf(item);
        expect(s).toEqual(PICTURES[id]?.(item.prompt.vars));
        expect(s).not.toHaveProperty('split');
        expect(written(s as StimulusSpec)).not.toContain(answerOf(item));
      }
    }
  });

  it('PUZ.05.t2: every riddle, the clue and the question pan, never the answer', () => {
    const items = sweep('PUZ.05.t2', grid({ k: range(2, 4), m: range(1, 2), n: range(1, 2) }));
    expect(items.length).toBe(9); // m + n ≤ 3
    for (const item of items) {
      const s = stimulusOf(item) as Extract<StimulusSpec, { kind: 'balance' }>;
      expect(s).toEqual(PICTURES['PUZ.05.t2']?.(item.prompt.vars));
      // The things on the question pan are never the answer, nor is the clue's number.
      expect(s.pan.heavy + s.pan.light).not.toBe(answerOf(item));
      expect(s.per).not.toBe(answerOf(item));
    }
  });

  it('MUL.10.t4/t5: every fact, the tape never draws the number of parts asked', () => {
    for (const id of ['MUL.10.t4', 'MUL.10.t5']) {
      const items = sweep(id, grid({ a: range(2, 10), b: range(2, 10) }));
      expect(items.length, id).toBe(81);
      for (const item of items) {
        const s = stimulusOf(item) as Extract<StimulusSpec, { kind: 'bar-model' }>;
        expect(s).toEqual(PICTURES[id]?.(item.prompt.vars));
        // No sentence, so no sign: choosing × or ÷ stays the child's.
        expect((item.widget as { expression?: unknown }).expression).toBeUndefined();
        if (id === 'MUL.10.t4') {
          // One part, however many the answer is: the count is nowhere in the spec.
          expect(s.parts).toHaveLength(1);
        } else {
          expect(s.parts.every((x) => x === '?')).toBe(true);
        }
      }
    }
  });

  it('DEC.02.t4: every tenths and hundredths, as pieces, never the decimal written', () => {
    const items = sweep('DEC.02.t4', grid({ hundredths: range(11, 99) }));
    // 11 to 99 with some hundredths: a whole tenth (20) is not a 'parts' item.
    expect(items.length).toBe(81);
    for (const item of items) {
      const s = stimulusOf(item);
      expect(s).toEqual(PICTURES['DEC.02.t4']?.(item.prompt.vars));
      expect(written(s as StimulusSpec)).toEqual([]);
    }
  });

  it('TIM.06.t3, TIM.07.t4: every start and length, the two times, never the minutes', () => {
    for (const [id, ms, mins] of [
      ['TIM.06.t3', range(0, 10).map((x) => x * 5), range(1, 11).map((x) => x * 5)],
      ['TIM.07.t4', range(1, 11).map((x) => x * 5), range(2, 18).map((x) => x * 5)],
    ] as const) {
      const items = sweep(id, grid({ h: range(1, 12), m: [...ms], minutes: [...mins] }));
      expect(items.length, id).toBeGreaterThan(200);
      for (const item of items) {
        const s = stimulusOf(item) as Extract<StimulusSpec, { kind: 'expression' }>;
        expect(s).toEqual(PICTURES[id]?.(item.prompt.vars));
        expect(s.expr.tokens.every((tk) => tk.t === 'time')).toBe(true);
      }
    }
  });

  it('MUL.20.t3 (a35): the widest product is already written in the sentence', () => {
    const t = byId('MUL.20.t3');
    for (let seed = 1; seed <= 300; seed += 1) {
      const item = generateItem(t, seed);
      const tokens = (item.widget as { expression?: ExpressionSpec }).expression?.tokens;
      expect(tokens?.slice(0, 3)).toEqual([
        { t: 'num', v: num(item.prompt.vars, 'b') },
        { t: 'op', v: '×' },
        { t: 'num', v: num(item.prompt.vars, 'a') },
      ]);
      expect(tokens?.some((tk) => tk.t === 'num' && tk.v === answerOf(item))).toBe(false);
    }
  });

  it('GEO.04.t4 with a side of 1 draws no unitless rectangle (the contract takes 2 to 10)', () => {
    const item = generateItemFromParams(byId('GEO.04.t4'), { rows: 1, cols: 5 }, { seed: 1 });
    expect(() => generatedItemSchema.parse(item)).not.toThrow();
    expect(stimulusOf(item)).toEqual({ kind: 'none' });
    expect(item.answer).toEqual({ kind: 'number', value: 5 });
  });

  it('no other template draws rectangles, a balance, an open tape or a picture-graph chart', () => {
    const drawn = new Set<string>();
    for (const t of fixture.templates) {
      for (const seed of range(1, 12)) {
        let s: StimulusSpec | undefined;
        try {
          s = stimulusOf(generateItem(t, seed));
        } catch {
          continue;
        }
        if (
          s &&
          (s.kind === 'rectangles' ||
            s.kind === 'balance' ||
            (s.kind === 'bar-model' && s.open) ||
            (s.kind === 'chart' && s.chart.kind === 'picture'))
        ) {
          drawn.add(t.id);
        }
      }
    }
    expect([...drawn].sort()).toEqual([
      'DAT.07.t4',
      'MEA.05.t4',
      'MEA.06.t3',
      'MEA.11.t2',
      'MEA.12.t3',
      'MEA.13.t3',
      'MEA.14.t3',
      'MEA.14.t4',
      'MEA.20.t2',
      'MUL.10.t4',
      'PUZ.05.t2',
    ]);
  });
});

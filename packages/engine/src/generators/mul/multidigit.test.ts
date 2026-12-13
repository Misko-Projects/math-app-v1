// mul.multidigit (#17 slice 7b: MUL.19, MUL.20). Over every a and b a template can draw: the item
// builds, its worked solution replays to a correct response, the sentence is true, the picture is
// the split rectangle (to scale only within TO_SCALE), and the hint picture never writes an asked
// value. Then the misconception rules on the classic slips.

import type {
  ExpressionToken,
  GeneratedItem,
  ItemFormat,
  ItemTemplate,
  ParamValues,
  Representation,
  Tier,
} from '@number-island/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { initContent, resetContent } from '../../content/binding';
import { checkResponse } from '../../items/check';
import { generateItemFromParams } from '../../items/generate';
import { itemSolution, replaySteps } from '../../items/solution';
import { askedNumbers } from '../../misconceptions/rules/asked';
import { onePartMultiplied, zeroPlaceSkipped } from '../../misconceptions/rules/multidigit';
import { partialProductDropped, tensDropped } from '../../misconceptions/rules/multiplication';
import { mulMultidigit, placeParts, toScale } from './multidigit';

let nextId = 0;
const tpl = (format: ItemFormat, tier: Tier, representation: Representation): ItemTemplate => {
  nextId += 1;
  return {
    id: `T.mul.multidigit.${format}.${nextId}`,
    skillId: 'X.01',
    format,
    tier,
    representation,
    generator: 'mul.multidigit',
    params: {},
    groupThousands: true,
    difficulty: { base: 0, features: {} },
    narration: { prompt: 'p.x', hints: ['h.one', 'h.two', 'h.three'] },
  } as ItemTemplate;
};

beforeEach(() => {
  resetContent();
  initContent({ templates: [], narration: {}, misconceptions: [] });
});

function solved(t: ItemTemplate, params: ParamValues): GeneratedItem {
  const item = generateItemFromParams(t, params, { checkConstraints: false });
  const replayed = replaySteps(item, itemSolution(item, t));
  expect(replayed && checkResponse(item, replayed).correct, JSON.stringify(params)).toBe(true);
  return item;
}

/** Sides of a sentence of + and × with the asked values filled in. */
function sides(tokens: ExpressionToken[], values: number[]): number[] {
  let k = 0;
  const out: number[] = [];
  let terms: number[] = [];
  let prod = 1;
  const close = () => {
    terms.push(prod);
    out.push(terms.reduce((s, v) => s + v, 0));
    terms = [];
    prod = 1;
  };
  for (const tk of tokens) {
    if (tk.t === 'rel') close();
    else if (tk.t === 'num') prod *= tk.v;
    else if (tk.t === 'blank') prod *= values[k++] as number;
    else if (tk.t === 'op' && tk.v === '+') {
      terms.push(prod);
      prod = 1;
    }
  }
  close();
  return out;
}

/** Every a that is not a single place (a multiple of ten, 100, 1,000, or a one-digit number). */
const multiples = (lo: number, hi: number, step = 1) =>
  Array.from({ length: Math.floor((hi - lo) / step) + 1 }, (_, k) => lo + k * step).filter(
    (a) => placeParts(a).length >= 2,
  );

describe('mul.multidigit', () => {
  it('splits a into its non-zero places, largest first', () => {
    expect(placeParts(37)).toEqual([30, 7]);
    expect(placeParts(2036)).toEqual([2000, 30, 6]);
    expect(placeParts(9999)).toEqual([9000, 900, 90, 9]);
  });

  it('draws to scale only when every part is at least a sixth of a', () => {
    const drawn = multiples(11, 99).filter(toScale);
    expect(drawn).toEqual([
      12, 13, 14, 15, 16, 17, 18, 19, 24, 25, 26, 27, 28, 29, 36, 37, 38, 39, 48, 49,
    ]);
  });

  const pads: [Tier, Representation, boolean][] = [
    ['pictorial', 'area-model', false],
    ['pictorial', 'base-ten', false],
    ['abstract', 'symbols', false],
    ['abstract', 'symbols', true],
  ];
  it.each(pads)(
    'number-pad %s %s steps %s: every accepted draw solves and is true',
    (tier, rep, steps) => {
      const t = tpl('number-pad', tier, rep);
      let built = 0;
      // Every two-digit a; every 7th from 100 (a zero inside, every length and leading digit).
      for (const a of [...multiples(11, 99), ...multiples(100, 9999, 7)]) {
        for (const b of [2, 3, 7, 9]) {
          const p: ParamValues = { a, b, method: 'area', steps, blank: 0 };
          if (!mulMultidigit.accepts?.(p, t)) continue;
          const item = solved(t, p);
          built += 1;
          if (item.widget.format !== 'number-pad') throw new Error('number-pad');
          const asked = askedNumbers(item) ?? [];
          expect(asked.at(-1)).toBe(a * b);
          for (const v of sides(item.widget.expression?.tokens ?? [], asked)) expect(v).toBe(a * b);
          // A fixed box: never sized from the answer.
          for (const bl of item.widget.blanks) expect(bl.maxDigits).toBe(a < 100 ? 3 : 5);
          const pic = item.widget.stimulus;
          if (rep === 'area-model') {
            expect(pic.kind).toBe('area-model');
            if (pic.kind === 'area-model') {
              expect(pic.split?.scale).toBe(a < 100 ? 'true' : 'schematic');
              expect(pic.split?.written).toBeUndefined();
            }
          }
          // The hint picture writes at most one product, never an asked value.
          const overlay = item.hints.find((h) => h.overlay)?.overlay;
          if (overlay?.kind === 'area-model') {
            const written = (overlay.split?.written ?? []).map(
              (i) => (overlay.split?.parts[i] as number) * b,
            );
            expect(written.length).toBeLessThanOrEqual(1);
            for (const w of written) expect(asked).not.toContain(w);
          }
        }
      }
      expect(built).toBeGreaterThan(rep === 'area-model' ? 100 : 60);
    },
  );

  it('expanded-form fill: one partial product blank, the sentence true, the hint never writes it', () => {
    const t = tpl('expanded-form', 'pictorial', 'expanded');
    let built = 0;
    for (const a of multiples(100, 9999, 7)) {
      for (const b of [2, 9]) {
        for (const blank of [0, 1, 2, 3]) {
          const p: ParamValues = { a, b, method: 'partial', steps: false, blank };
          if (!mulMultidigit.accepts?.(p, t)) continue;
          const item = solved(t, p);
          built += 1;
          if (item.widget.format !== 'expanded-form') throw new Error('expanded-form');
          const asked = askedNumbers(item) ?? [];
          expect(asked).toEqual([(placeParts(a)[blank] as number) * b]);
          const s = sides(item.widget.expression?.tokens ?? [], asked);
          expect(s[0]).toBe(s[1]);
          const overlay = item.hints.find((h) => h.overlay)?.overlay;
          if (overlay?.kind !== 'area-model') throw new Error('overlay');
          expect(overlay.split?.written).toHaveLength(1);
          expect(overlay.split?.written).not.toContain(blank);
          // The part the card asks for is marked "?" (evidence R1).
          expect(overlay.split?.asked).toBe(blank);
          // The worked-step hint never types the blank.
          const worked = item.hints.find((h) => h.level === 4);
          expect(JSON.stringify(worked?.actions ?? [])).not.toContain(String(asked[0]));
        }
      }
    }
    expect(built).toBeGreaterThan(1000);
  });

  it('expanded-form fill on two digits: a hint picture only within TO_SCALE (review #224)', () => {
    const t = tpl('expanded-form', 'pictorial', 'expanded');
    let drawn = 0;
    for (const a of multiples(11, 99)) {
      for (const blank of [0, 1]) {
        const p: ParamValues = { a, b: 9, method: 'partial', steps: false, blank };
        if (!mulMultidigit.accepts?.(p, t)) continue;
        const item = solved(t, p);
        const overlay = item.hints.find((h) => h.overlay)?.overlay;
        if (toScale(a)) {
          drawn += 1;
          expect(overlay?.kind, `${a}`).toBe('area-model');
          if (overlay?.kind === 'area-model') expect(overlay.split?.scale).toBe('true');
        } else {
          // 91 × 9: the ones part would be under 11 px wide.
          expect(overlay, `${a}`).toBeUndefined();
        }
      }
    }
    expect(drawn).toBeGreaterThan(0);
    const thin = solved(t, { a: 91, b: 9, method: 'partial', steps: false, blank: 0 });
    expect(thin.hints.some((h) => h.overlay)).toBe(false);
  });

  it('refuses a single place, a multiple of ten under 100, and a three-part steps sentence', () => {
    const pad = tpl('number-pad', 'abstract', 'symbols');
    expect(mulMultidigit.accepts?.({ a: 30, b: 4, method: 'area' }, pad)).toBe(false);
    expect(mulMultidigit.accepts?.({ a: 2000, b: 4, method: 'area' }, pad)).toBe(false);
    expect(mulMultidigit.accepts?.({ a: 236, b: 4, method: 'area', steps: true }, pad)).toBe(false);
    const pic = tpl('number-pad', 'pictorial', 'area-model');
    expect(mulMultidigit.accepts?.({ a: 91, b: 4, method: 'area' }, pic)).toBe(false);
  });
});

describe('slice 7b multiplication misconception rules', () => {
  const pad = () => tpl('number-pad', 'abstract', 'symbols');
  const item = (t: ItemTemplate, p: ParamValues) =>
    generateItemFromParams(
      t,
      { method: 'area', steps: false, blank: 0, ...p },
      { checkConstraints: false },
    );
  const num = (value: number) => ({ kind: 'number' as const, value });

  it('tens-dropped: a steps partial 4 × 30 → 12; never a whole product; never past two parts', () => {
    // "Put the zero back on" does not fit a whole product: 40 for 4 × 37 (review #224).
    const i = item(pad(), { a: 37, b: 4 });
    expect(tensDropped.match(i, num(40))).toBe(false);
    expect(tensDropped.applies?.(i)).toBe(false);
    const s = item(pad(), { a: 37, b: 4, steps: true });
    expect(tensDropped.match(s, { kind: 'numbers', values: [12, 28, 148] })).toBe(true);
    const f = item(tpl('expanded-form', 'pictorial', 'expanded'), {
      a: 2316,
      b: 4,
      method: 'partial',
      blank: 1,
    });
    // The line names tens: a four-part a is not read (review #224).
    expect(tensDropped.match(f, num(12))).toBe(false);
    expect(tensDropped.applies?.(f)).toBe(false);
    expect(tensDropped.match(item(pad(), { a: 2316, b: 4 }), num(48))).toBe(false);
  });

  it('partial-product-dropped: one partial left out of a two-part total; never past two parts', () => {
    const i = item(pad(), { a: 37, b: 4 });
    expect(partialProductDropped.match(i, num(120))).toBe(true);
    expect(partialProductDropped.match(i, num(148))).toBe(false);
    // "Add the other part too" fits two parts only (review #224).
    const big = item(pad(), { a: 2316, b: 4 });
    expect(partialProductDropped.match(big, num(9264 - 1200))).toBe(false);
    expect(partialProductDropped.applies?.(big)).toBe(false);
  });

  it('one-part-multiplied: 4 × 37 → 127 or 58', () => {
    const i = item(pad(), { a: 37, b: 4 });
    expect(onePartMultiplied.match(i, num(127))).toBe(true);
    expect(onePartMultiplied.match(i, num(58))).toBe(true);
    expect(onePartMultiplied.predict?.(i)).not.toBeNull();
  });

  it('one-part-multiplied on four parts: only one part multiplied, the rest copied', () => {
    const i = item(pad(), { a: 2316, b: 4 });
    // 8,000 + 316; 2,000 + 1,200 + 16; 2,300 + 40 + 6; 2,310 + 24.
    for (const r of [8316, 3216, 2346, 2334]) expect(onePartMultiplied.match(i, num(r))).toBe(true);
    // The old inverted reading (9,264 − 1,200 + 300) is not this slip.
    expect(onePartMultiplied.match(i, num(8364))).toBe(false);
  });

  it('zero-place-skipped: 4 × 2,036 → 944; not on a number without a zero inside', () => {
    expect(zeroPlaceSkipped.match(item(pad(), { a: 2036, b: 4 }), num(944))).toBe(true);
    expect(zeroPlaceSkipped.applies?.(item(pad(), { a: 2316, b: 4 }))).toBe(false);
  });
});

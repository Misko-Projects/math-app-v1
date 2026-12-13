// K02 (#17) slice 7b: mul.multidigit items (MUL.19, MUL.20), b × a worked by place. Each rule
// names the wrong numbers it reads for every asked value: the product (number-pad), the partial
// products and the total (`steps`), or one partial product (expanded-form fill). A wrong number
// equal to the right one is dropped, so an item that cannot tell is not matched.
// - MC.tens-dropped (with tensDropped): a typed tens partial without its zero: 4 × 30 → 12
//   (MUL.19 steps). Not on a whole product: its line says "Put the zero back on", which on 27
//   for 3 × 36 would read as 270 (review #224).
// - MC.partial-product-dropped (with partialProductDropped): one partial left out of the total.
//   These two reuse the MUL.11 and MUL.07 lines ("Those are tens…", "Add the other part too"),
//   which fit a two-part a (MUL.19) only, so they match no item whose a has three or more parts.
// - MC.one-part-multiplied (onePartMultiplied): only one part multiplied, the others copied:
//   4 × 37 → 120 + 7 = 127 or 30 + 28 = 58; 4 × 2,316 → 8,000 + 316 = 8,316.
// - MC.zero-place-skipped (zeroPlaceSkipped): a zero inside a dropped: 4 × 2,036 → 4 × 236 = 944.

import type { GeneratedItem, ResponseValue } from '@number-island/shared';
import type { MisconceptionRule } from '../rules';
import { askedNumbers, responseWith, rewritesAsked } from './asked';

interface Multi {
  a: number;
  b: number;
  parts: number[];
  partials: number[];
  v: number;
  asked: number[];
}

/** The non-zero place parts of a, largest first (as mul.multidigit splits it). */
const placeParts = (a: number): number[] =>
  [...String(a)].map((d, i, all) => Number(d) * 10 ** (all.length - 1 - i)).filter((p) => p > 0);

/** A mul.multidigit item (it has `method`), with what it asks. */
export function multiItem(item: GeneratedItem): Multi | null {
  const ps = item.params;
  if (typeof ps.method !== 'string' || typeof ps.a !== 'number' || typeof ps.b !== 'number') {
    return null;
  }
  const asked = askedNumbers(item);
  if (!asked) return null;
  const parts = placeParts(ps.a);
  return {
    a: ps.a,
    b: ps.b,
    parts,
    partials: parts.map((p) => p * (ps.b as number)),
    v: ps.a * ps.b,
    asked,
  };
}

/** The leading digit of a place part (300 → 3). */
const digitOf = (p: number): number => Number(String(p)[0]);

type Slips = (m: Multi, asked: number) => number[];

/** Slips read only where a splits into two parts (tens and ones, MUL.19). */
const twoParts =
  (slips: Slips): Slips =>
  (m, x) =>
    m.parts.length === 2 ? slips(m, x) : [];

/** A rule from the wrong numbers each asked value can be given as. */
function multiRule(id: string, slips: Slips): MisconceptionRule {
  const wrongFor = (m: Multi, x: number) => slips(m, x).filter((w) => w !== x && w >= 0);
  return {
    id,
    kind: 'answer',
    applies: (item) => {
      const m = multiItem(item);
      return m !== null && m.asked.some((x) => wrongFor(m, x).length > 0);
    },
    predict(item): ResponseValue | null {
      const m = multiItem(item);
      if (!m) return null;
      const i = m.asked.findIndex((x) => wrongFor(m, x).length > 0);
      if (i < 0) return null;
      const values = [...m.asked];
      values[i] = wrongFor(m, m.asked[i] as number)[0] as number;
      return responseWith(item, values);
    },
    match(item, r) {
      const m = multiItem(item);
      return m !== null && rewritesAsked(item, r, (x, given) => wrongFor(m, x).includes(given));
    },
  };
}

/**
 * A typed tens partial without its zero (4 × 30 typed as 12): only a partial product the item
 * asks for on its own, of a part of ten or more, in a two-part split. Never the product or total.
 */
export const multiTensDropped = multiRule(
  'tensDropped',
  twoParts((m, x) => {
    if (x === m.v) return [];
    const i = m.partials.indexOf(x);
    return i >= 0 && (m.parts[i] as number) >= 10 ? [digitOf(m.parts[i] as number) * m.b] : [];
  }),
);

/** The total with one partial product left out. */
export const multiPartialDropped = multiRule(
  'partialProductDropped',
  twoParts((m, x) => (x === m.v ? m.partials.map((p) => m.v - p) : [])),
);

/** a with one part swapped for its product, the other parts copied as they are. */
export const onePartMultiplied = multiRule('onePartMultiplied', (m, x) =>
  x === m.v ? m.parts.map((p, i) => m.a - p + (m.partials[i] as number)) : [],
);

export const zeroPlaceSkipped = multiRule('zeroPlaceSkipped', (m, x) => {
  const s = String(m.a);
  const inner = s.slice(1, -1);
  if (x !== m.v || !inner.includes('0')) return [];
  const squeezed = Number(s[0] + inner.replace(/0/g, '') + s.slice(-1));
  return [squeezed * m.b];
});

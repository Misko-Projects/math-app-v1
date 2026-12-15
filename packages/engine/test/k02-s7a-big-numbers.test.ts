/// <reference types="node" />
// #17 slice 7a: the grade 4 stretch rows for big numbers (PV.20–PV.23, MDA.23).
//
// 1. The slice adds new config values only (`groupThousands`, `pair`, `tenAsk`, the
//    pv-chart representation), never a new default: every template written before it draws, on
//    seeds 1–9, exactly the items and worked solutions it drew on main (43e2cbc7), hashed with this
//    same function.
// 2. The new templates hold their bounds over the whole range: a rounding never reaches 1,000,000,
//    the pick's wrong sums are three named column slips on that very sum, the compared pairs are what their kind says, and the numbers are grouped.

import { createHash } from 'node:crypto';
import type { GeneratedItem, ItemTemplate } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { pvRound } from '../src/generators/pv/round';
import { roundTo } from '../src/generators/pv/round-model';
import { generateItem, generateItemFromParams, rebuildItem } from '../src/items/generate';
import { itemSolution } from '../src/items/solution';
import { compileFixture } from './fixture';

const SLICE_7A = /^(PV\.2[0-3]|MDA\.23)\./;
/** Slices 7b (MUL.19, MUL.20, CMP.14) and 7c (DEC) came later: not part of this fingerprint. */
const LATER = /^(MUL\.(19|20)|CMP\.14|DEC\.\d+)\./;

/** Recorded on main 43e2cbc7 with this same function (897 templates). */
const FINGERPRINT_ON_MAIN = 'bff5db3a0fcbbe60fbea3977588c81ffac4981c7849c19995514821df5258ee6';

const byId = (id: string): ItemTemplate => {
  const t = compileFixture().templates.find((x) => x.id === id);
  if (!t) throw new Error(`no template ${id}`);
  return t;
};
const slice = () => compileFixture().templates.filter((t) => SLICE_7A.test(t.id));
const draws = (t: ItemTemplate, n: number): GeneratedItem[] =>
  Array.from({ length: n }, (_, i) => generateItem(t, i + 1));
const num = (item: GeneratedItem, k: string) => Number(item.params[k]);
const digitsOf = (n: number) => String(n).split('').map(Number);

/**
 * The params this slice added, at their defaults, are the only new keys of an older template's item
 * (as slice 6c's `scale` and `half`): the item without them is the item drawn on main.
 */
const NEW_DEFAULTS: Readonly<Record<string, Record<string, string | number>>> = {
  'compare.numbers': { pair: 'any' },
  'pv.number': { tenAsk: 'product' },
  // Slice 7b (CMP.14): which is colder.
  'numberline.place': { warmer: 0 },
};
function asOnMain(item: GeneratedItem, t: ItemTemplate): GeneratedItem {
  const params = { ...item.params };
  for (const [k, v] of Object.entries(NEW_DEFAULTS[t.generator] ?? {})) {
    if (!(k in params)) continue;
    expect(params[k], k).toBe(v);
    delete params[k];
  }
  // K27 (#240) adds the spoken-number card (`widget.said`): the item without it is the item on main.
  const { said: _said, ...widget } = item.widget;
  return { ...item, params, widget: widget as GeneratedItem['widget'] };
}

describe('templates written before slice 7a are unchanged', () => {
  it('every one draws the same items and solutions on seeds 1–9 as on main', () => {
    const shipped = compileFixture()
      .templates.filter((t) => !SLICE_7A.test(t.id) && !LATER.test(t.id))
      .sort((a, b) => a.id.localeCompare(b.id));
    expect(shipped.length).toBe(897);
    const hash = createHash('sha256');
    for (const t of shipped) {
      for (let seed = 1; seed <= 9; seed += 1) {
        let item: GeneratedItem;
        try {
          item = generateItem(t, seed);
        } catch (e) {
          hash.update(`${t.id} ${seed} throws ${(e as Error).message}`);
          continue;
        }
        hash.update(JSON.stringify([t.id, seed, asOnMain(item, t), itemSolution(item, t)]));
      }
    }
    const digest = hash.digest('hex');
    if (process.env.PRINT_FINGERPRINT) console.info(`fingerprint ${digest}`);
    expect(digest).toBe(FINGERPRINT_ON_MAIN);
  });
});

describe('the slice 7a templates', () => {
  it('are 18, every one groups thousands, and every item says so', () => {
    const ts = slice();
    expect(ts.map((t) => t.id).sort()).toHaveLength(18);
    for (const t of ts) {
      expect(t.groupThousands, t.id).toBe(true);
      for (const item of draws(t, 40)) expect(item.widget.groupThousands, t.id).toBe(true);
    }
  });

  it('label every option of 1,000 or more with its commas', () => {
    for (const t of slice().filter((x) => x.format === 'numeral-pick')) {
      for (const item of draws(t, 200)) {
        if (item.widget.format !== 'numeral-pick') throw new Error(t.id);
        for (const o of item.widget.options) {
          expect(o.label, t.id).toMatch(/^\d{1,3}(,\d{3})*$/);
        }
      }
    }
  });
});

describe('digit-value items name one digit', () => {
  it.each(['PV.23.t3', 'PV.20.t4'])('%s: the asked digit appears once in n', (id) => {
    for (const item of draws(byId(id), 300)) {
      const n = num(item, 'n');
      const place = num(item, 'place');
      const d = Math.floor(n / 10 ** place) % 10;
      expect(
        digitsOf(n).filter((x) => x === d),
        `${n} place ${place}`,
      ).toHaveLength(1);
    }
  });
});

describe('PV.21: ten times', () => {
  it('a product stays under 1,000,000, and t3 also asks the factor', () => {
    let factor = 0;
    for (const id of ['PV.21.t2', 'PV.21.t3']) {
      for (const item of draws(byId(id), 300)) {
        const n = num(item, 'n');
        const asked = item.params.tenAsk === 'factor';
        if (asked) factor += 1;
        expect(item.answer).toEqual({ kind: 'number', value: asked ? n : 10 * n });
        expect(10 * n).toBeLessThanOrEqual(999_999);
        if (id === 'PV.21.t2') expect(asked).toBe(false);
      }
    }
    expect(factor).toBeGreaterThan(50);
  });
});

describe('PV.22: rounding never reaches 1,000,000', () => {
  it('over every n of 10,000 to 999,999 and every place, an accepted draw rounds below 1,000,000 at a place n has', () => {
    const t = byId('PV.22.t4');
    let accepted = 0;
    for (const place of [1000, 10_000, 100_000]) {
      for (let n = 10_000; n <= 999_999; n += 1) {
        if (!pvRound.accepts?.({ n, place }, t)) continue;
        accepted += 1;
        expect(roundTo(n, place)).toBeLessThanOrEqual(999_999);
        expect(n).toBeGreaterThanOrEqual(place);
      }
    }
    expect(accepted).toBeGreaterThan(2_000_000);
  }, 120_000);

  it('the chart marks a column it has, on every draw', () => {
    for (const item of draws(byId('PV.22.t1'), 300)) {
      if (item.widget.format !== 'number-pad') throw new Error('PV.22.t1');
      const s = item.widget.stimulus;
      if (s.kind !== 'pv-chart') throw new Error('no chart');
      expect(s.mark).toBe(Math.log10(num(item, 'place')));
      expect(s.mark as number).toBeLessThan(s.places);
    }
  });

  // CONTENT_PROPERTY_N=500 found these: n of 900,001–949,999 to the nearest 100,000 drew a line
  // from 850,000 to 1,050,000, past the end of a number line. The line is 880,000 … 1,000,000, with
  // numerals at the two benchmarks (the widget would otherwise thin them to 1,000,000 alone).
  it('t2 draws its line inside 1,000,000, both benchmarks labelled, on the seeds the 500-seed check found', () => {
    const t = byId('PV.22.t2');
    for (const seed of [102, 121, 135, 170, 262]) {
      const item = generateItem(t, seed);
      if (item.widget.format !== 'number-line-place') throw new Error('PV.22.t2');
      const w = item.widget;
      const place = num(item, 'place');
      const b0 = Math.floor(num(item, 'n') / place) * place;
      expect(place, `seed ${seed}`).toBe(100_000);
      expect(b0, `seed ${seed}`).toBe(900_000);
      expect(w.min).toBe(880_000);
      expect(w.max).toBe(1_000_000);
      expect(w.target).toBe(900_000);
      expect(w.labelsEvery).toBe(100_000);
      expect(w.ticksEvery).toBe(10_000);
    }
  });

  it('t2 keeps both benchmarks, labelled, and a round end on every draw', () => {
    for (const item of draws(byId('PV.22.t2'), 500)) {
      if (item.widget.format !== 'number-line-place') throw new Error('PV.22.t2');
      const w = item.widget;
      const place = num(item, 'place');
      const b0 = Math.floor(num(item, 'n') / place) * place;
      expect(w.max).toBeLessThanOrEqual(1_000_000);
      expect(w.min).toBeLessThan(b0);
      expect(w.max).toBeGreaterThanOrEqual(b0 + place);
      expect(w.max % (place / 2)).toBe(0);
      // Both benchmarks fall on a numeral.
      for (const b of [b0, b0 + place]) expect(b % (w.labelsEvery ?? 1)).toBe(0);
      // Only a line that would pass 1,000,000 changes its numerals.
      expect(w.labelsEvery).toBe(w.max === b0 + place ? place : place / 2);
    }
  });

  it('t3 compares a near pair or a digit-count trap', () => {
    const kinds = new Set<string>();
    for (const item of draws(byId('PV.22.t3'), 300)) {
      const [a, b] = [num(item, 'a'), num(item, 'b')];
      const [da, db] = [digitsOf(a), digitsOf(b)];
      kinds.add(String(item.params.pair));
      if (item.params.pair === 'near') {
        expect(da.length).toBe(db.length);
        expect(da[0]).toBe(db[0]);
        expect(a).not.toBe(b);
      } else {
        expect(item.params.pair).toBe('trap');
        expect(db.length).toBe(da.length - 1);
        expect(db[0] as number).toBeGreaterThan(da[0] as number);
      }
    }
    expect([...kinds].sort()).toEqual(['near', 'trap']);
  });
});

/** The three column slips of a + b (columnBugs.ts), written out again here. */
function slips(a: number, b: number): number[] {
  const da = digitsOf(a).reverse();
  const db = digitsOf(b).reverse();
  const w = Math.max(da.length, db.length);
  const col = (k: number) => (da[k] ?? 0) + (db[k] ?? 0);
  const forgot = Number(
    Array.from({ length: w }, (_, k) => col(k) % 10)
      .reverse()
      .join(''),
  );
  let carry = 0;
  const twice: number[] = [];
  for (let k = 0; k < w; k += 1) {
    const s = col(k) + carry;
    twice.push(s % 10);
    carry = s >= 10 ? 2 : 0;
  }
  const twiceN = Number(twice.reverse().join('')) + carry * 10 ** w;
  const concat = Number(
    Array.from({ length: w }, (_, k) => col(k))
      .reverse()
      .join(''),
  );
  return [forgot, twiceN, concat];
}

describe('MDA.23', () => {
  it('t4: the sum and three different column slips on that very sum, all ending in its ones digit', () => {
    for (const item of draws(byId('MDA.23.t4'), 400)) {
      if (item.widget.format !== 'numeral-pick') throw new Error('MDA.23.t4');
      const [a, b] = [num(item, 'a'), num(item, 'b')];
      const sum = a + b;
      expect(sum).toBeLessThan(100_000);
      const values = item.widget.options.map((o) => Number(o.id.replace('opt-', '')));
      expect(new Set(values).size, `${a} + ${b}`).toBe(4);
      expect(item.answer).toEqual({ kind: 'choice', id: `opt-${sum}` });
      expect(values.filter((v) => v !== sum).sort()).toEqual(slips(a, b).sort());
      for (const v of values) expect(v % 10, `${a} + ${b}: ${v}`).toBe(sum % 10);
    }
  });

  it('four digits first; six-digit numbers only on t2, the top of the range', () => {
    const median = (id: string) => {
      const ds = draws(byId(id), 200)
        .map((i) => i.difficulty)
        .sort((x, y) => x - y);
      return ds[100] as number;
    };
    for (const item of draws(byId('MDA.23.t1'), 200)) {
      expect(Math.max(num(item, 'a'), num(item, 'b'))).toBeLessThan(10_000);
      expect(num(item, 'a')).toBeGreaterThanOrEqual(1000);
    }
    for (const id of ['MDA.23.t3', 'MDA.23.t4']) {
      for (const item of draws(byId(id), 200)) {
        const answer = item.answer.kind === 'number' ? item.answer.value : 0;
        expect(Math.max(num(item, 'a'), num(item, 'b'), answer), id).toBeLessThan(100_000);
      }
    }
    expect(median('MDA.23.t1')).toBeLessThan(median('MDA.23.t3'));
    expect(median('MDA.23.t3')).toBeLessThan(median('MDA.23.t2'));
    expect(median('MDA.23.t4')).toBeLessThan(median('MDA.23.t2'));
  });

  it('t1 and t2 write both numbers in the chart, as wide as the widest number', () => {
    for (const id of ['MDA.23.t1', 'MDA.23.t2']) {
      for (const item of draws(byId(id), 200)) {
        if (item.widget.format !== 'number-pad') throw new Error(id);
        const s = item.widget.stimulus;
        if (s.kind !== 'pv-chart') throw new Error('no chart');
        const [a, b] = [num(item, 'a'), num(item, 'b')];
        const result = item.answer.kind === 'number' ? item.answer.value : 0;
        expect(s.rows).toEqual([a, b]);
        expect(s.places).toBe(String(Math.max(a, b, result)).length);
        expect(s.places).toBeLessThanOrEqual(6);
      }
    }
  });
});

// Review round 1 of #223.
describe('a hint picture never shows the answer itself', () => {
  it('no chart of the answer when it is n, heard (PV.20.t3) or put together from every part (PV.23.t1)', () => {
    for (const id of ['PV.20.t3', 'PV.23.t1']) {
      for (const item of draws(byId(id), 30)) {
        const answer = item.answer.kind === 'number' ? item.answer.value : null;
        for (const h of item.hints) {
          const o = h.overlay;
          if (o?.kind === 'pv-chart')
            expect(o.rows, `${id} seed ${item.seed}`).not.toContain(answer);
        }
      }
    }
  });
  it('a digit-value item still gets its chart: the digit in its column, not its value', () => {
    const item = generateItem(byId('PV.23.t3'), 1);
    expect(item.hints.some((h) => h.overlay?.kind === 'pv-chart')).toBe(true);
  });
});

describe('rebuilding a recorded attempt', () => {
  it('keeps a fixed b when a near pair is rebuilt from its params', () => {
    const t = byId('PV.22.t3');
    for (let seed = 1; seed <= 9; seed++) {
      const item = generateItemFromParams(t, { a: 482596, b: 482196, pair: 'near' }, { seed });
      expect(item.params.a).toBe(482596);
      expect(item.params.b).toBe(482196);
    }
  });
  it('an attempt stored before tenAsk and pair existed rebuilds to the same item', () => {
    const old = compileFixture().templates.filter(
      (t) =>
        !SLICE_7A.test(t.id) && (t.generator === 'pv.number' || t.generator === 'compare.numbers'),
    );
    expect(old.length).toBeGreaterThan(20);
    for (const t of old) {
      const item = generateItem(t, 3);
      const legacy = { ...item.params };
      delete legacy.tenAsk;
      delete legacy.pair;
      expect(rebuildItem(t, 3, legacy), t.id).toEqual(item);
    }
  });
  it('a record missing a longstanding param (n) does not match', () => {
    const t = byId('PV.13.t4');
    const item = generateItem(t, 3);
    const broken = { ...item.params };
    delete broken.n;
    expect(rebuildItem(t, 3, broken)).toBeNull();
  });
  it('a record missing a longstanding constant param the template pins (mode) does not match', () => {
    const t = byId('PV.13.t4');
    const item = generateItem(t, 3);
    expect(item.params.mode).toBeDefined();
    const broken = { ...item.params };
    delete broken.mode;
    expect(rebuildItem(t, 3, broken)).toBeNull();
  });
});

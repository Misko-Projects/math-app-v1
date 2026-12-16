/// <reference types="node" />
// #17 slice 7b: the stretch rows MUL.19, MUL.20 (many digits times one digit) and CMP.14 (numbers
// below zero).
//
// 1. The slice adds new config values only (`warmer`, `cross: zero`, the split area model), never
//    a new default: every template written before it draws, on seeds 1–9, exactly the items and
//    worked solutions it drew on main (249edd62), hashed with this same function.
// 2. The new templates hold their bounds over every seed: no hint names an asked value, numbers
//    below zero stay on their line, and the products are what their row says.

import { createHash } from 'node:crypto';
import type { GeneratedItem, ItemTemplate } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { render } from '../src/content/render';
import { placeParts } from '../src/generators/mul/multidigit';
import { generateItem, rebuildItem } from '../src/items/generate';
import { itemSolution } from '../src/items/solution';
import { askedNumbers } from '../src/misconceptions/rules/asked';
import { compileFixture } from './fixture';

const SLICE_7B = /^(MUL\.(19|20)|CMP\.14)\./;
/** Slice 7c's templates (DEC) came later: not part of this fingerprint. */
const LATER = /^DEC\.\d+\./;

/** Recorded on main 249edd62 with this same function (915 templates). */
const FINGERPRINT_ON_MAIN = 'dd0e9f74498ed05619b29c41899b843cf5d82bcb7924943be1ca64be787c7d41';

/** The params this slice added, at their defaults: the item without them is the item on main. */
const NEW_DEFAULTS: Readonly<Record<string, Record<string, string | number>>> = {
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

describe('templates written before slice 7b are unchanged', () => {
  it('every one draws the same items and solutions on seeds 1–9 as on main', () => {
    const shipped = compileFixture()
      .templates.filter((t) => !SLICE_7B.test(t.id) && !LATER.test(t.id))
      .sort((a, b) => a.id.localeCompare(b.id));
    expect(shipped.length).toBe(915);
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

const slice = () => compileFixture().templates.filter((t) => SLICE_7B.test(t.id));
const SEEDS = 300;
const num = (item: GeneratedItem, k: string) => Number(item.params[k]);

describe('attempts stored before slice 7b replay', () => {
  it('a number-line record without warmer rebuilds to the same item', () => {
    const old = compileFixture().templates.filter(
      (t) => !SLICE_7B.test(t.id) && t.generator === 'numberline.place',
    );
    expect(old.length).toBeGreaterThan(10);
    for (const t of old) {
      for (const seed of [1, 3, 7]) {
        const item = generateItem(t, seed);
        const legacy = { ...item.params };
        delete legacy.warmer;
        expect(rebuildItem(t, seed, legacy), `${t.id} ${seed}`).toEqual(item);
      }
    }
  });
  it('a which-is-colder record without warmer does not match', () => {
    const t = slice().find((x) => x.id === 'CMP.14.t3');
    if (!t) throw new Error('no CMP.14.t3');
    const broken = { ...generateItem(t, 3).params };
    delete broken.warmer;
    expect(rebuildItem(t, 3, broken)).toBeNull();
  });
});

describe('slice 7b templates hold their bounds', () => {
  it('authors MUL.19 (5), MUL.20 (3) and CMP.14 (5)', () => {
    const ids = slice().map((t) => t.id);
    expect(ids.filter((id) => id.startsWith('MUL.19.')).length).toBe(5);
    expect(ids.filter((id) => id.startsWith('MUL.20.')).length).toBe(3);
    expect(ids.filter((id) => id.startsWith('CMP.14.')).length).toBe(5);
  });

  it('the negative-mirror line holds for every case it is matched on (review #224)', () => {
    // Matched on a flag at 4 for −4, on a thermometer read, and on a hop from −3 to −2 for one
    // less: the child's number can sit on either side of zero, so the line names no side.
    const line = compileFixture().narration['fb.mc.negative-mirror']?.text ?? '';
    expect(line).not.toMatch(/above|left|right|\bup\b|\bdown\b/i);
    expect(line).toMatch(/below zero/i);
  });

  it('the authored hint lines hold no digit', () => {
    for (const t of slice()) {
      for (const h of t.narration.hints) expect(render(h), `${t.id} ${h}`).not.toMatch(/\d/);
    }
  });

  it('hints before show-me never carry an asked value, and a hint picture writes one other part', () => {
    for (const t of slice()) {
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        const item = generateItem(t, seed);
        // A placement asks for the target's place on the line.
        const w = item.widget;
        const asked =
          item.answer.kind === 'placement' && w.format === 'number-line-place'
            ? [w.target]
            : (askedNumbers(item) ?? []);
        expect(asked.length, `${t.id} ${seed}`).toBeGreaterThan(0);
        // The replay repeats the prompt, which names what a placement is given.
        for (const h of item.hints.filter((x) => x.level <= 3 && x.kind !== 'replay')) {
          // What the hint says (the line with its vars): no number in it is an asked value.
          const said = (render(h.say, h.vars ?? {}).match(/[−-]?\d[\d,]*/g) ?? []).map((x) =>
            Number(x.replace('−', '-').replaceAll(',', '')),
          );
          for (const v of said) expect(asked, `${t.id} ${seed} ${h.say}`).not.toContain(v);
          const o = h.overlay;
          if (o?.kind !== 'area-model' || !o.split) continue;
          const written = o.split.written ?? [];
          expect(written.length, `${t.id} ${seed}`).toBeLessThanOrEqual(1);
          for (const i of written) {
            expect(asked, `${t.id} ${seed}`).not.toContain(o.h * (o.split.parts[i] ?? 0));
          }
        }
      }
    }
  });

  it('MUL.19 and MUL.20 ask b × a in their ranges, the split parts summing to a', () => {
    for (const t of slice().filter((x) => x.id.startsWith('MUL.'))) {
      const big = t.id.startsWith('MUL.20.');
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        const item = generateItem(t, seed);
        const a = num(item, 'a');
        const b = num(item, 'b');
        expect(a, `${t.id} ${seed}`).toBeGreaterThanOrEqual(big ? 100 : 11);
        expect(a, `${t.id} ${seed}`).toBeLessThanOrEqual(big ? 9999 : 99);
        expect(b).toBeGreaterThanOrEqual(2);
        expect(b).toBeLessThanOrEqual(9);
        // The pad asks the product (the steps pad types the parts first); expanded-form, one part.
        const asked = askedNumbers(item) ?? [];
        if (item.widget.format === 'number-pad') expect(asked.at(-1)).toBe(a * b);
        else expect(placeParts(a).map((p) => p * b)).toContain(asked[0]);
        const s = item.widget.format === 'number-pad' ? item.widget.stimulus : undefined;
        if (s?.kind === 'area-model' && s.split) {
          expect(s.split.parts.reduce((x, y) => x + y, 0)).toBe(a);
          expect(s.split.scale).toBe(big ? 'schematic' : 'true');
          expect(s.split.written ?? []).toEqual([]);
        }
      }
    }
  });

  it('CMP.14 stays on its line below zero', () => {
    for (const t of slice().filter((x) => x.id.startsWith('CMP.14.'))) {
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        const item = generateItem(t, seed);
        const w = item.widget;
        if (w.format === 'number-line-place') {
          expect(w.min).toBeLessThan(0);
          expect(w.target, `${t.id} ${seed}`).toBeLessThan(0);
          expect(w.target).toBeGreaterThanOrEqual(w.min);
          // A read target is never a labelled tick: the "?" would sit beside its printed answer
          // (review #224: −10 on the thermometer).
          if (w.mode === 'read') {
            const labels = Number(item.params.labelsEvery);
            expect((w.target - w.min) % labels, `${t.id} ${seed} ${w.target}`).not.toBe(0);
          }
          const warmer = num(item, 'warmer');
          // Both temperatures below zero: never −2 against 2 (review #224).
          if (warmer > 0) expect(w.target + warmer, `${t.id} ${seed}`).toBeLessThan(0);
        } else if (w.format === 'number-line-jump') {
          expect(w.min).toBe(-10);
          expect(w.max).toBe(10);
          const land = askedNumbers(item)?.[0] ?? Number.NaN;
          expect(Math.min(w.start, land), `${t.id} ${seed}`).toBeLessThanOrEqual(0);
          expect(Math.abs(land - w.start)).toBe(1);
        } else {
          throw new Error(`${t.id} draws ${w.format}`);
        }
      }
    }
  });
});

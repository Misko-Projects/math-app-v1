/// <reference types="node" />
// #17 slice 7c: the stretch rows DEC.01–DEC.03 (tenths and hundredths), the last content slice.
//
// 1. The slice adds a generator, new templates and one optional token field (`places` on a `num`
//    token, which no older template sets): every template written before it draws, on seeds 1–9,
//    exactly the items and worked solutions it drew on main (6b6c146b), hashed with this same
//    function (915 templates before slice 7b and 13 of slice 7b).
// 2. The new templates hold their bounds over every seed: every value under one whole, no hint
//    names an asked value, the read target never sits on a labelled tick, and the comparison hints
//    write both numbers in hundredths.

import { createHash } from 'node:crypto';
import type { GeneratedItem } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { render } from '../src/content/render';
import { lineLabels } from '../src/formats/number-line-place';
import { generateItem, itemKey } from '../src/items/generate';
import { itemSolution } from '../src/items/solution';
import { askedNumbers } from '../src/misconceptions/rules/asked';
import { compileFixture } from './fixture';

const SLICE_7C = /^DEC\.\d+\./;

/** Recorded on main 6b6c146b with this same function (928 templates). */
const FINGERPRINT_ON_MAIN = '119fd013578c72c6e412f393e81a10b50e1dd3ae92b605b0ca2b15f8e9c03b56';

describe('templates written before slice 7c are unchanged', () => {
  it('every one draws the same items and solutions on seeds 1–9 as on main', () => {
    const shipped = compileFixture()
      .templates.filter((t) => !SLICE_7C.test(t.id))
      .sort((a, b) => a.id.localeCompare(b.id));
    expect(shipped.length).toBe(928);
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
        // K27 (#240) adds the spoken-number card (`widget.said`): the item without it is the item on main.
        const { said: _said, ...widget } = item.widget;
        const onMain = { ...item, widget: widget as GeneratedItem['widget'] };
        hash.update(JSON.stringify([t.id, seed, onMain, itemSolution(item, t)]));
      }
    }
    const digest = hash.digest('hex');
    if (process.env.PRINT_FINGERPRINT) console.info(`fingerprint ${digest}`);
    expect(digest).toBe(FINGERPRINT_ON_MAIN);
  });
});

const slice = () => compileFixture().templates.filter((t) => SLICE_7C.test(t.id));
const SEEDS = 300;

describe('slice 7c templates hold their bounds', () => {
  it('authors DEC.01 (4), DEC.02 (4) and DEC.03 (3)', () => {
    const ids = slice().map((t) => t.id);
    expect(ids.filter((id) => id.startsWith('DEC.01.')).length).toBe(4);
    expect(ids.filter((id) => id.startsWith('DEC.02.')).length).toBe(4);
    expect(ids.filter((id) => id.startsWith('DEC.03.')).length).toBe(3);
  });

  it('the authored hint lines hold no digit but the numbers they are given', () => {
    for (const t of slice()) {
      for (const h of t.narration.hints) {
        // The hundredths of a comparison ({xh}, {a}) are given; 0 and 1 are the line's ends.
        const line = compileFixture().narration[h]?.text ?? '';
        const bare = line.replace(/\{[^}]+\}/g, '').replace(/\b[01]\b/g, '');
        expect(bare, `${t.id} ${h}`).not.toMatch(/\d/);
      }
    }
  });

  it('every value is under one whole; hints before show-me never carry an asked value', () => {
    for (const t of slice()) {
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        const item = generateItem(t, seed);
        const h = Number(item.params.hundredths);
        expect(h, `${t.id} ${seed}`).toBeGreaterThanOrEqual(1);
        expect(h, `${t.id} ${seed}`).toBeLessThanOrEqual(99);
        const asked = askedNumbers(item) ?? [];
        for (const hint of item.hints.filter((x) => x.level <= 3 && x.kind !== 'replay')) {
          const said = (
            render(hint.say, hint.vars ?? {}, compileFixture().narration).match(/\d+(?:\.\d+)?/g) ??
            []
          ).map(Number);
          for (const v of said) expect(asked, `${t.id} ${seed} ${hint.say}`).not.toContain(v);
        }
      }
    }
  });

  it('the hundredths line never puts its flag on a labelled tick', () => {
    const t = slice().find((x) => x.format === 'number-line-place');
    if (!t) throw new Error('no line template');
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const w = generateItem(t, seed).widget;
      if (w.format !== 'number-line-place') throw new Error('format');
      expect(lineLabels(w), `${seed}`).not.toContain(w.target);
    }
  });

  it('the comparison hints write both numbers in hundredths before comparing', () => {
    for (const t of slice().filter((x) => x.id === 'DEC.03.t2' || x.id === 'DEC.03.t3')) {
      for (let seed = 1; seed <= 40; seed += 1) {
        const item = generateItem(t, seed);
        const first = item.hints.find((x) => x.level === 2);
        expect(
          render(first?.say ?? '', first?.vars ?? {}, compileFixture().narration),
          `${t.id} ${seed}`,
        ).toMatch(/^Write both numbers in hundredths: \d+ hundredths and \d+ hundredths\.$/);
        const steps = itemSolution(item, t);
        expect(steps[0]?.say, `${t.id} ${seed}`).toBe('gen.dec.place.same-unit');
      }
    }
  });
});

/**
 * The grade-4 codes #17 names. V20 checks only the grade-4 codes a skill already names, so it
 * cannot see one that no skill names any more: this list holds each to an authored skill's `ccss`
 * (`supports` never counts, 03 §2.4). The compiler has no place for an explicit list of codes.
 */
const ISSUE_17_GRADE_4 = [
  '4.NBT.A.1',
  '4.NBT.A.2',
  '4.NBT.A.3',
  '4.NBT.B.4',
  '4.NBT.B.5',
  '4.NF.C.5',
  '4.NF.C.6',
  '4.NF.C.7',
] as const;

type Standards = { id: string; standards: { ccss: string[]; supports?: string[] } };
const unaddressed = (skills: readonly Standards[]) =>
  ISSUE_17_GRADE_4.filter((code) => !skills.some((s) => s.standards.ccss.includes(code)));

describe('the grade-4 codes of #17 are each addressed by an authored skill', () => {
  it('each of the eight is in the ccss of at least one skill', () => {
    expect(unaddressed(compileFixture().skills)).toEqual([]);
  });

  it('taking one out of every ccss (or moving it to supports) is caught', () => {
    const skills = compileFixture().skills;
    for (const code of ISSUE_17_GRADE_4) {
      const without = skills.map((s) => ({
        id: s.id,
        standards: {
          ccss: s.standards.ccss.filter((c) => c !== code),
          supports: [...(s.standards.supports ?? []), code],
        },
      }));
      expect(unaddressed(without)).toEqual([code]);
    }
  });
});

describe('an item that shows one number is known by that number (review R2)', () => {
  it('two single-value items that look the same share their itemKey', () => {
    for (const t of slice().filter((x) => x.id !== 'DEC.03.t2' && x.id !== 'DEC.03.t3')) {
      const keys = new Map<number, Set<string>>();
      for (let seed = 1; seed <= 120; seed += 1) {
        const item = generateItem(t, seed);
        const h = item.params.hundredths as number;
        expect(item.params.other, `${t.id} seed ${seed}`).toBe(h);
        const set = keys.get(h) ?? new Set<string>();
        set.add(itemKey(item));
        keys.set(h, set);
      }
      for (const [h, set] of keys) expect(set.size, `${t.id} at ${h}`).toBe(1);
    }
  });
});

describe('the point key is a slice 7c key alone', () => {
  // The pads put the point after 0 ("0 . ⌫"): no screen before slice 7c changes, because no
  // template before it shows a point key (mirrors when each widget draws one).
  it('no template before slice 7c shows a point key on seeds 1–9', () => {
    const places = (v: number) => (Number.isInteger(v) ? 0 : 1);
    const hasPoint = (w: Record<string, unknown>): boolean => {
      if (w.format === 'number-pad')
        return (w.blanks as { allowDecimal?: boolean }[]).some((b) => b.allowDecimal);
      if (w.format === 'fraction-line') return Boolean(w.decimalLabels) && w.mode === 'read';
      if (w.format === 'number-line-place' && w.mode !== 'place') {
        const scale = w.valueScale as number;
        const vals = [w.ticksEvery, w.labelsEvery, w.min, w.max, w.target].filter(
          (x): x is number => typeof x === 'number',
        );
        return scale !== 1 || vals.some((x) => places(x / scale) > 0);
      }
      return false;
    };
    const found: string[] = [];
    let drawn = 0;
    for (const t of compileFixture().templates.filter((x) => !SLICE_7C.test(x.id))) {
      for (let seed = 1; seed <= 9; seed += 1) {
        let item: GeneratedItem;
        try {
          item = generateItem(t, seed);
        } catch {
          continue;
        }
        drawn += 1;
        if (hasPoint(item.widget as unknown as Record<string, unknown>))
          found.push(`${t.id} seed ${seed}`);
      }
    }
    expect(drawn).toBeGreaterThan(8000);
    expect(found).toEqual([]);
    // The check sees the point key where slice 7c shows one.
    const dec = slice().filter((t) =>
      [1, 2, 3].some((s) =>
        hasPoint(generateItem(t, s).widget as unknown as Record<string, unknown>),
      ),
    );
    expect(dec.map((t) => t.id)).toEqual(expect.arrayContaining(['DEC.01.t2', 'DEC.03.t1']));
  });
});

describe('the bar named part by part is the decimal bar alone', () => {
  it('no template before slice 7c draws a bar in ten parts, on seeds 1–9 or in a hint', () => {
    const tenParts = (s: unknown): boolean => {
      const f = s as { kind?: string; shape?: string; parts?: number } | null | undefined;
      return f?.kind === 'fraction' && f.shape === 'bar' && f.parts === 10;
    };
    const found: string[] = [];
    for (const t of compileFixture().templates.filter((x) => !SLICE_7C.test(x.id))) {
      for (let seed = 1; seed <= 9; seed += 1) {
        let item: GeneratedItem;
        try {
          item = generateItem(t, seed);
        } catch {
          continue;
        }
        const w = item.widget as { stimulus?: unknown };
        if (tenParts(w.stimulus) || item.hints.some((h) => tenParts(h.overlay)))
          found.push(`${t.id} seed ${seed}`);
      }
    }
    expect(found).toEqual([]);
  });
});

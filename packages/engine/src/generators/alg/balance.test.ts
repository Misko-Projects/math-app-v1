// 03 §5.6 alg.balance (PUZ.05, K02 slice 6h): balance riddles over the whole range (k 2–4, m 1–2,
// n 1–2, m + n ≤ 3) on the balance and on number-pad: one whole answer that only it balances,
// never the count of things on the pan or the clue's number, worked solutions that replay to the
// answer, and the three misconception rules.

import {
  type ItemFormat,
  type ItemTemplate,
  type ParamSpec,
  widgetConfigSchema,
} from '@number-island/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { initContent, resetContent } from '../../content/binding';
import { balanceAnswerIssues, balanceEntryMax } from '../../formats/balance';
import { checkResponse } from '../../items/check';
import { generateItem } from '../../items/generate';
import { itemExampleCorrect, itemSolution, replaySteps } from '../../items/solution';
import {
  riddleClueNumber,
  riddleCountedThings,
  riddleLooseForgotten,
} from '../../misconceptions/rules/riddle';
import { riddleAnswer, riddleOf } from './balance';

const tpl = (
  id: string,
  format: ItemFormat,
  params: Record<string, ParamSpec | number>,
): ItemTemplate =>
  ({
    id,
    skillId: 'PUZ.05',
    format,
    tier: format === 'balance' ? 'pictorial' : 'abstract',
    generator: 'alg.balance',
    params: Object.fromEntries(
      Object.entries(params).map(([k, v]) => [
        k,
        typeof v === 'object' ? v : { kind: 'const', value: v },
      ]),
    ),
    difficulty: { base: 0, features: {} },
    narration: { prompt: 'p.x', hints: ['h.one', 'h.two', 'h.three'] },
  }) as ItemTemplate;

// The shipped templates' params (templates/PUZ.yaml).
const RANGE = {
  k: { kind: 'int', min: 2, max: 4 },
  m: { kind: 'int', min: 1, max: 2 },
  n: { kind: 'int', min: 1, max: 2 },
} as const satisfies Record<string, ParamSpec>;
const T1 = tpl('PUZ.05.t1', 'balance', RANGE);
const T2 = tpl('PUZ.05.t2', 'number-pad', RANGE);

/** Every riddle the range holds. */
const DRAWS: { k: number; m: number; n: number }[] = [];
for (let k = 2; k <= 4; k += 1) {
  for (let m = 1; m <= 2; m += 1) for (let n = 1; m + n <= 3; n += 1) DRAWS.push({ k, m, n });
}

beforeEach(() => {
  resetContent();
  initContent({ templates: [], narration: {}, misconceptions: [] });
});

describe('alg.balance riddles', () => {
  it('the range holds nine riddles, answers 3 to 9', () => {
    expect(DRAWS).toHaveLength(9);
    const answers = DRAWS.map((r) => riddleAnswer(r));
    expect(Math.min(...answers)).toBe(3);
    // 2 crabs of 4 shells and 1 shell: the most (m + n ≤ 3 leaves one loose shell with 2 crabs).
    expect(Math.max(...answers)).toBe(9);
    expect(riddleOf({ k: 2, m: 2, n: 2 })).toBeNull();
    expect(riddleOf({ k: 5, m: 1, n: 1 })).toBeNull();
    expect(riddleOf({ k: 1, m: 1, n: 1 })).toBeNull();
  });

  it.each(DRAWS)('k $k, $m crabs + $n shells: one answer, never a count or the clue', (r) => {
    for (const t of [T1, T2]) {
      const item = generateItem(tpl(t.id, t.format, r), 1);
      expect(widgetConfigSchema.safeParse(item.widget).success).toBe(true);
      const key = r.m * r.k + r.n;
      expect(item.answer).toEqual({ kind: 'number', value: key });
      // The things on the pan, the clue's number and the swapped crabs alone are never the key.
      expect(r.m + r.n).not.toBe(key);
      expect(r.k).not.toBe(key);
      expect(r.m * r.k).not.toBe(key);
      expect(checkResponse(item, itemExampleCorrect(item, t)).correct).toBe(true);
      for (const wrong of [r.m + r.n, r.k, r.m * r.k]) {
        expect(checkResponse(item, { kind: 'number', value: wrong }).correct).toBe(false);
      }
      // The worked solution says the clue, swaps the crabs and answers.
      const steps = itemSolution(item, t);
      expect(steps.map((s) => s.say)).toEqual([
        'gen.alg.balance.clue',
        'gen.alg.balance.swap',
        'gen.alg.balance.answer',
      ]);
      expect(replaySteps(item, steps)).toEqual({ kind: 'number', value: key });
      const w = item.widget;
      if (w.format === 'balance') {
        // Only the key balances, out of every number the box offers.
        expect(balanceEntryMax(w)).toBe(10);
        const balancing = Array.from({ length: 11 }, (_, v) => v).filter(
          (v) => balanceAnswerIssues(w, { kind: 'number', value: v }).length === 0,
        );
        expect(balancing).toEqual([key]);
        // The things drawn on the question's pans never number the key.
        const drawn = [...w.left.terms, ...w.right.terms].reduce(
          (a, x) => a + ('object' in x ? x.count : 0),
          0,
        );
        expect(drawn).toBe(r.m + r.n);
        expect(drawn).not.toBe(key);
        expect(w.clue?.right.terms).toEqual([{ object: 'shell', count: r.k }]);
      } else if (w.format === 'number-pad') {
        expect(w.blanks).toEqual([{ id: 'x', maxDigits: 2 }]);
        expect(w.stimulus).toEqual({ kind: 'none' });
      }
    }
  });

  it('the shipped ranges draw every riddle over the seeds', () => {
    for (const t of [T1, T2]) {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 300; seed += 1) {
        const p = generateItem(t, seed).params;
        seen.add(`${p.k}/${p.m}/${p.n}`);
        expect(riddleOf(p)).not.toBeNull();
      }
      expect(seen.size).toBe(9);
    }
  });
});

describe('alg.balance misconceptions', () => {
  it.each(DRAWS)('k $k, $m crabs + $n shells: each rule predicts its wrong answer', (r) => {
    const item = generateItem(tpl('PUZ.05.t1', 'balance', r), 1);
    const n = (value: number) => ({ kind: 'number' as const, value });
    expect(riddleCountedThings.match?.(item, n(r.m + r.n))).toBe(true);
    expect(riddleClueNumber.match?.(item, n(r.k))).toBe(true);
    expect(riddleLooseForgotten.match?.(item, n(r.m * r.k))).toBe(true);
    for (const rule of [riddleCountedThings, riddleClueNumber, riddleLooseForgotten]) {
      expect(rule.match?.(item, n(riddleAnswer(r)))).toBe(false);
    }
  });
});

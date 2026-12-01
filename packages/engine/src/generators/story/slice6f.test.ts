// #17 slice 6f: story.muldiv (MUL.23), the letter for the unknown (ALG.08) in equality.eq and
// mul.facts, and the two new answer rules, over the shipped templates' whole ranges.

import type { GeneratorId, ItemFormat, ItemTemplate, ParamValues } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { generateItemFromParams } from '../../items/generate';
import { multiplyInsteadOfDivide } from '../../misconceptions/rules/division';
import { groupsAddedAnswer } from '../../misconceptions/rules/groupsAdded';
import { letterPlace } from '../../misconceptions/rules/letterPosition';
import { equalityEq } from '../equality/eq';
import { EQ_LETTERS } from '../equality/letter';
import { mulFacts } from '../mul/facts';
import { MULDIV_SITUATIONS, mulDivPicture, mulDivStory, storyMuldiv } from './muldiv';

function tpl(
  generator: GeneratorId,
  format: ItemFormat,
  tier: ItemTemplate['tier'],
  representation: string,
): ItemTemplate {
  return {
    id: 'T.01.t1',
    skillId: 'T.01',
    format,
    tier,
    representation,
    generator,
    params: {},
    difficulty: { base: 0, features: {} },
    narration: { prompt: 'p.x', hints: ['h.x'] },
  } as ItemTemplate;
}

describe('story.muldiv (MUL.23)', () => {
  const draws: ParamValues[] = [];
  for (const situation of MULDIV_SITUATIONS)
    for (const unit of ['ft', 'm', 'cm'])
      for (let a = 2; a <= 10; a++)
        for (let b = 2; b <= 10; b++) {
          const p = { situation, unit, a, b };
          if (storyMuldiv.accepts?.(p, tpl('story.muldiv', 'number-pad', 'pictorial', 'story')))
            draws.push(p);
        }

  it('every draw asks a number the story does not tell, within 100', () => {
    expect(draws.length).toBeGreaterThan(100);
    for (const p of draws) {
      const s = mulDivStory(p);
      expect(s.told).not.toContain(s.result);
      expect(Math.max(...s.told, s.result)).toBeLessThanOrEqual(100);
      expect(s.a).not.toBe(s.b);
      expect(s.unit === 'cm').toBe(s.situation !== 'area/side');
    }
  });

  it('the area picture is to scale, the longer side across, the asked side "?"', () => {
    for (const p of draws.filter((x) => x.situation === 'area/side')) {
      const s = mulDivStory(p);
      const pic = mulDivPicture(s, 'area-model');
      if (pic.kind !== 'area-model') throw new Error('an area model');
      expect(pic.w).toBeGreaterThanOrEqual(pic.h);
      expect(pic.w * pic.h).toBe(s.product);
      expect(pic[pic.unknown as 'w' | 'h']).toBe(s.result);
      expect([pic.w, pic.h]).toContain(s.a);
    }
  });

  it('a measurement bar has at most 6 equal parts and never shows the answer', () => {
    for (const p of draws.filter((x) => x.situation !== 'area/side')) {
      const s = mulDivStory(p);
      const pic = mulDivPicture(s, 'bar-model');
      if (pic.kind !== 'bar-model') throw new Error('a bar model');
      expect(pic.parts.length).toBeLessThanOrEqual(6);
      expect([...pic.parts, pic.whole]).not.toContain(s.result);
      expect(pic.parts.length).not.toBe(s.result);
    }
  });

  it('the answer box takes any number to 999 whatever the answer (review R1)', () => {
    for (const rep of ['area-model', 'bar-model']) {
      const t = tpl('story.muldiv', 'number-pad', 'pictorial', rep);
      const situation = rep === 'area-model' ? 'area/side' : 'measure/size';
      const unit = rep === 'area-model' ? 'ft' : 'cm';
      const item = generateItemFromParams(t, { situation, unit, a: 6 - 1, b: 6 });
      if (item.widget.format !== 'number-pad') throw new Error('number-pad');
      expect(item.widget.blanks[0]?.maxDigits).toBe(3);
    }
    const story = generateItemFromParams(
      tpl('story.muldiv', 'story-problem', 'abstract', 'story'),
      {
        situation: 'area/side',
        unit: 'ft',
        a: 10,
        b: 6,
      },
    );
    if (story.widget.format !== 'story-problem') throw new Error('story-problem');
    expect(story.widget.blanks[0]?.maxDigits).toBe(3);
  });

  it('multiplying the two told numbers is MC.multiply-instead-of-divide on a dividing story', () => {
    const t = tpl('story.muldiv', 'number-pad', 'pictorial', 'area-model');
    const item = generateItemFromParams(t, { situation: 'area/side', unit: 'ft', a: 4, b: 6 });
    expect(multiplyInsteadOfDivide.match?.(item, { kind: 'number', value: 96 })).toBe(true);
    expect(multiplyInsteadOfDivide.match?.(item, { kind: 'number', value: 7 })).toBe(false);
  });
});

describe('a letter for the unknown (ALG.08)', () => {
  it('equality.eq: the letter replaces the box on the pan and in the sentence', () => {
    const p = { form: 'a+_=c', op: '+', a: 6, b: 9, maxN: 99, letter: 'n' };
    const bal = generateItemFromParams(tpl('equality.eq', 'balance', 'pictorial', 'balance'), p);
    if (bal.widget.format !== 'balance') throw new Error('balance');
    expect(bal.widget.left.terms).toContainEqual({ letter: 'n' });
    expect(JSON.stringify(bal.widget)).not.toContain('"blank"');
    const pad = generateItemFromParams(
      tpl('equality.eq', 'number-pad', 'pictorial', 'bar-model'),
      p,
    );
    if (pad.widget.format !== 'number-pad') throw new Error('number-pad');
    expect(pad.widget.expression?.tokens).toContainEqual({ t: 'var', name: 'n' });
    expect(pad.widget.stimulus).toMatchObject({ kind: 'bar-model', letter: 'n' });
    expect(pad.answer).toEqual({ kind: 'number', value: 9 });
  });

  it('never x, l, o or i; only one-step sums and differences on a balance or pad', () => {
    for (const l of ['x', 'l', 'o', 'i']) expect(EQ_LETTERS as readonly string[]).not.toContain(l);
    const bal = tpl('equality.eq', 'balance', 'pictorial', 'balance');
    expect(equalityEq.accepts?.({ form: 'a+b=c+_', a: 3, b: 4, c: 2, letter: 'n' }, bal)).toBe(
      false,
    );
    expect(equalityEq.accepts?.({ form: 'a+_=c', a: 3, b: 4, maxN: 99, letter: 'x' }, bal)).toBe(
      false,
    );
  });

  it('mul.facts: n × 4 = 28 and 4 × n = 28 hold the letter, the box under them', () => {
    const t = tpl('mul.facts', 'number-pad', 'abstract', 'symbols');
    for (const at of ['first', 'second']) {
      const item = generateItemFromParams(t, { a: 7, b: 4, unknown: 'factor', at, letter: 'k' });
      if (item.widget.format !== 'number-pad') throw new Error('number-pad');
      const toks = item.widget.expression?.tokens ?? [];
      expect(toks.filter((k) => k.t === 'blank')).toEqual([]);
      expect(toks).toContainEqual({ t: 'var', name: 'k' });
      expect(item.widget.blanks).toHaveLength(1);
      // 14 for n is typed whole (MC.letter-position), whatever the answer's length (review R1).
      expect(item.widget.blanks[0]?.maxDigits).toBe(3);
    }
    expect(mulFacts.accepts?.({ a: 7, b: 4, op: '÷', letter: 'k' }, t)).toBe(false);
  });

  it('MC.letter-position fires only on the letter place when it is not the answer', () => {
    const t = tpl('equality.eq', 'number-pad', 'abstract', 'symbols');
    const item = generateItemFromParams(t, {
      form: 'a+_=c',
      op: '+',
      a: 6,
      b: 9,
      maxN: 99,
      letter: 'n',
    });
    expect(letterPlace(item)).toBe(14);
    const fourteen = generateItemFromParams(t, {
      form: 'a+_=c',
      op: '+',
      a: 6,
      b: 14,
      maxN: 99,
      letter: 'n',
    });
    expect(letterPlace(fourteen)).toBeNull();
  });
});

describe('MC.groups-added (MDA.20)', () => {
  it('adds the groups and their size, or takes away the bags', () => {
    const t = tpl('story.twostep', 'story-problem', 'pictorial', 'story');
    const times = generateItemFromParams(t, {
      ops: '×-',
      context: 'beach-shells',
      a: 4,
      b: 6,
      c: 5,
      maxN: 99,
    });
    expect(groupsAddedAnswer(times)).toBe(5);
    const share = generateItemFromParams(
      tpl('story.twostep', 'story-problem', 'abstract', 'story'),
      { ops: '+÷', context: 'beach-shells', a: 47, b: 17, c: 4, maxN: 99 },
    );
    expect(groupsAddedAnswer(share)).toBe(60);
  });
});

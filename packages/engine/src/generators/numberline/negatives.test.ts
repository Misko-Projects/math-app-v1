// Numbers below zero (#17 slice 7b, CMP.14): numberline.place on a −10 … 10 line and an upright
// thermometer (place, read, which is colder) and count.sequence `cross: zero` hops, over every
// draw a template can make; then the three misconception rules.

import type {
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
import { negativeMirror, negativeOrder, zeroSkipped } from '../../misconceptions/rules/negatives';
import { countSequence } from '../count/sequence';
import { numberlinePlace } from './place';

let nextId = 0;
const tpl = (
  generator: string,
  format: ItemFormat,
  tier: Tier,
  representation: Representation,
): ItemTemplate => {
  nextId += 1;
  return {
    id: `T.neg.${format}.${nextId}`,
    skillId: 'X.01',
    format,
    tier,
    representation,
    generator,
    params: {},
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

const LINE = { min: -10, max: 10, ticksEvery: 1, labelsEvery: 5, benchmarks: 0, warmer: 0 };
const THERMO = { ...LINE, min: -20, max: 20, ticksEvery: 2, labelsEvery: 10, vertical: true };
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, k) => a + k);

describe('numberline.place below zero', () => {
  it('places every −9 … −1 on a −10 … 10 line, with the negative feature', () => {
    const t = tpl('numberline.place', 'number-line-place', 'pictorial', 'number-line');
    for (const target of range(-9, -1)) {
      const p = { ...LINE, target, mode: 'place', vertical: false };
      expect(numberlinePlace.accepts?.(p, t)).toBe(true);
      const item = solved(t, p);
      if (item.widget.format !== 'number-line-place') throw new Error('nlp');
      expect(item.widget.min).toBe(-10);
    }
  });

  it('reads every even −18 … −2 on the thermometer; the answer is negative', () => {
    const t = tpl('numberline.place', 'number-line-place', 'pictorial', 'thermometer');
    for (const target of range(-18, -2).filter((v) => v % 2 === 0)) {
      const item = solved(t, { ...THERMO, target, mode: 'read' });
      expect(item.answer).toEqual({ kind: 'number', value: target });
    }
  });

  it('which is colder: the flag is blank, the prompt tells both, the colder is the answer', () => {
    const t = tpl('numberline.place', 'number-line-place', 'pictorial', 'thermometer');
    let built = 0;
    for (const target of range(-9, 8)) {
      for (const warmer of range(1, 9)) {
        const p = { ...LINE, vertical: true, target, warmer, mode: 'place' };
        if (!numberlinePlace.accepts?.(p, t)) continue;
        const item = solved(t, p);
        built += 1;
        if (item.widget.format !== 'number-line-place') throw new Error('nlp');
        expect(item.widget.hideTarget).toBe(true);
        expect(
          [item.prompt.vars.x, item.prompt.vars.y].sort((u, v) => Number(u) - Number(v)),
        ).toEqual([target, target + warmer]);
      }
    }
    expect(built).toBeGreaterThan(50);
    const flat = { ...LINE, vertical: false, target: -7, warmer: 5, mode: 'place' };
    expect(numberlinePlace.accepts?.(flat, t)).toBe(false);
  });
});

describe('count.sequence cross zero', () => {
  const t = tpl('count.sequence', 'number-line-jump', 'pictorial', 'number-line');
  it('hops one up or down on −10 … 10 with a term below zero or a landing on zero', () => {
    const accepted: string[] = [];
    for (const start of range(-10, 10)) {
      for (const dir of [1, -1]) {
        const raw = { start, dir, step: 1, length: 1, tens: 0, hide: 'last', cross: 'zero' };
        const p = { ...raw, ...countSequence.derive(raw) };
        if (!countSequence.accepts?.(p, t)) continue;
        accepted.push(`${start}${dir > 0 ? '+' : '-'}`);
        const item = solved(t, p);
        if (item.widget.format !== 'number-line-jump') throw new Error('jump');
        expect([item.widget.min, item.widget.max, item.widget.goal]).toEqual([-10, 10, 'next']);
        expect(Math.min(start, start + dir) < 0 || start + dir === 0).toBe(true);
      }
    }
    expect(accepted).toContain('1-');
    expect(accepted).toContain('-3-');
    expect(accepted).not.toContain('0+');
    expect(accepted).not.toContain('-10-');
  });
  it('is refused off the jump line and below zero without cross zero', () => {
    const raw = { start: -2, dir: 1, step: 1, length: 1, tens: 0, hide: 'last', cross: 'any' };
    expect(countSequence.accepts?.({ ...raw, ...countSequence.derive(raw) }, t)).toBe(false);
    const pad = tpl('count.sequence', 'number-pad', 'abstract', 'symbols');
    const z = { ...raw, cross: 'zero' };
    expect(countSequence.accepts?.({ ...z, ...countSequence.derive(z) }, pad)).toBe(false);
  });
});

describe('slice 7b below-zero misconception rules', () => {
  const place = tpl('numberline.place', 'number-line-place', 'pictorial', 'number-line');
  const thermo = tpl('numberline.place', 'number-line-place', 'pictorial', 'thermometer');
  const jump = tpl('count.sequence', 'number-line-jump', 'pictorial', 'number-line');
  const build = (t: ItemTemplate, p: ParamValues) =>
    generateItemFromParams(t, p, { checkConstraints: false });
  const hop = (start: number, dir: number) => {
    const raw = { start, dir, step: 1, length: 1, tens: 0, hide: 'last', cross: 'zero' };
    return build(jump, { ...raw, ...countSequence.derive(raw) });
  };
  const landed = (value: number) => ({
    kind: 'state' as const,
    value: { jumps: [value > 0 ? 1 : -1], value },
  });

  it('negative-mirror: −4 planted at 4 or read as 4; one less than −3 → −2', () => {
    const p = build(place, { ...LINE, target: -4, mode: 'place', vertical: false });
    expect(negativeMirror.match(p, { kind: 'placement', value: 4 })).toBe(true);
    expect(negativeMirror.match(p, { kind: 'placement', value: -4 })).toBe(false);
    const r = build(thermo, { ...THERMO, target: -14, mode: 'read' });
    expect(negativeMirror.match(r, { kind: 'number', value: 14 })).toBe(true);
    const h = hop(-3, -1);
    expect(negativeMirror.match(h, { kind: 'state', value: { jumps: [-1], value: -2 } })).toBe(
      true,
    );
    expect(
      negativeMirror.applies?.(
        build(place, { ...LINE, min: 0, max: 20, target: 4, mode: 'place', vertical: false }),
      ),
    ).toBe(false);
  });

  it('negative-order: −2 picked as colder than −7', () => {
    const c = build(thermo, { ...LINE, vertical: true, target: -7, warmer: 5, mode: 'place' });
    expect(negativeOrder.match(c, { kind: 'placement', value: -2 })).toBe(true);
    expect(negativeOrder.match(c, { kind: 'placement', value: -7 })).toBe(false);
    expect(negativeOrder.predict?.(c)).toEqual({ kind: 'placement', value: -2 });
  });

  it('zero-skipped: one less than 1 → −1, one more than −1 → 1', () => {
    expect(zeroSkipped.match(hop(1, -1), landed(-1))).toBe(true);
    expect(zeroSkipped.match(hop(-1, 1), landed(1))).toBe(true);
    expect(zeroSkipped.applies?.(hop(-3, -1))).toBe(false);
  });
});

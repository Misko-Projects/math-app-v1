// 03 §5 (#333): a number line on an order card has at most one mark and no jumps. The format's
// schema says so to content validation; `generateItem` says so to everything that shows an item (a
// child's targeted question, a lesson's fixed params, an attempt rebuilt for a parent), so a card
// that has no room for its numbers is never drawn.

import type { ItemTemplate, StimulusSpec, WidgetConfigOf } from '@number-island/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatModel } from '../src/formats';
import { registry } from '../src/generators';
import { GenerationError, type GeneratorDef } from '../src/generators/types';
import { generateItem, generateItemFromParams, rebuildItem } from '../src/items/generate';
import { loadFixture } from './fixture';

type LineSpec = Extract<StimulusSpec, { kind: 'number-line' }>;

const LINES: Record<string, Partial<LineSpec>> = {
  none: {},
  empty: { marks: [], jumps: [] },
  bare: { marks: [{ at: 40, arrow: true }] },
  number: { marks: [{ at: 40, label: '40' }] },
  missing: { marks: [{ at: 40, label: '?' }] },
  'two marks': { marks: [{ at: 40, label: '40' }, { at: 70 }] },
  'a jump': { marks: [{ at: 40, label: '40' }], jumps: [{ from: 0, to: 40 }] },
};
const FITS = ['none', 'empty', 'bare', 'number', 'missing'];
const CROWDED = ['two marks', 'a jump'];

/** Two cards, the first with the line `params.line` names. */
const stub: GeneratorDef = {
  id: 'test.cards',
  formats: ['order'],
  params: { line: { type: 'string', default: { kind: 'const', value: 'none' }, doc: '' } },
  features: {},
  narration: [],
  sample: ({ line }, rng) => ({
    line:
      line?.kind === 'choice'
        ? rng.pick(line.values)
        : line?.kind === 'const'
          ? line.value
          : 'none',
  }),
  derive: () => ({}),
  build: ({ params }) => ({
    params,
    vars: {},
    widget: {
      format: 'order',
      items: [
        {
          id: 'a',
          value: 40,
          stimulus: {
            kind: 'number-line',
            min: 0,
            max: 100,
            ticksEvery: 10,
            labelsEvery: null,
            ...LINES[params.line as string],
          },
        },
        { id: 'b', value: 90 },
      ],
      direction: 'asc',
    },
    answer: { kind: 'numbers', values: [40, 90], ordered: true },
    hints: [],
    features: {},
  }),
  exampleCorrect: () => ({ kind: 'numbers', values: [40, 90] }),
  solution: () => [],
};

const template = (...lines: string[]): ItemTemplate => ({
  id: 'T.cards',
  skillId: 'X.01',
  format: 'order',
  tier: 'pictorial',
  generator: 'test.cards',
  params: { line: { kind: 'choice', values: lines } },
  difficulty: { base: 0, features: {} },
  narration: { prompt: 'p.x', hints: [] },
});
const lineOf = (item: { widget: unknown }) =>
  (item.widget as WidgetConfigOf<'order'>).items[0]?.stimulus as LineSpec;

describe('a number line an order card has no room for is never generated (#333)', () => {
  beforeEach(() => {
    const get = registry.get.bind(registry);
    vi.spyOn(registry, 'get').mockImplementation((id) => (id === stub.id ? stub : get(id)));
  });
  afterEach(() => vi.restoreAllMocks());

  /** Every way an item reaches the screen. */
  const ways: [string, (line: string) => unknown][] = [
    ['a plain draw', (l) => generateItem(template(l), 3)],
    ['a targeted question', (l) => generateItem(template(l), 3, { difficulty: 0.5 })],
    ['fixed params (a lesson)', (l) => generateItemFromParams(template('none'), { line: l })],
  ];

  it.each(ways)('%s with two marks or a jump is refused, and says why', (_, make) => {
    for (const line of CROWDED) {
      expect(() => make(line), line).toThrow(GenerationError);
      expect(() => make(line), line).toThrow(/at most one mark and no jumps/);
    }
  });

  it.each(ways)('%s with no mark, a bare mark, a number or a "?" is made as built', (_, make) => {
    for (const line of FITS) {
      const { marks, jumps } = lineOf(make(line) as { widget: unknown });
      expect({ marks, jumps }, line).toEqual({
        marks: undefined,
        jumps: undefined,
        ...LINES[line],
      });
    }
  });

  it('a targeted question passes over the draws a card has no room for', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const item = generateItem(template('two marks', 'a jump', 'number'), seed, { difficulty: 0 });
      expect(item.params.line).toBe('number');
      expect(rebuildItem(template('two marks', 'a jump', 'number'), seed, item.params)).toEqual(
        item,
      );
    }
  });

  it('an attempt is never rebuilt as a crowded card', () => {
    for (const line of CROWDED) expect(rebuildItem(template(line), 3, { line })).toBeNull();
    expect(rebuildItem(template('number'), 3, { line: 'number' })).not.toBeNull();
  });
});

describe('every shipped order template, at every difficulty a child can be given', () => {
  const { templates } = loadFixture();
  const schema = formatModel('order')?.configSchema;

  it("makes only questions the format's own rules accept", () => {
    const orders = templates.filter((t) => t.format === 'order');
    expect(orders.length).toBeGreaterThan(30);
    const refused: string[] = [];
    let lines = 0;
    for (const t of orders) {
      for (const difficulty of [undefined, -3, -1, 0, 1, 3]) {
        for (let seed = 1; seed <= 12; seed += 1) {
          const { widget } = generateItem(
            t,
            seed,
            difficulty === undefined ? undefined : { difficulty },
          );
          const parsed = schema?.safeParse(widget);
          if (!parsed?.success) refused.push(`${t.id}@${seed}/${difficulty}: ${parsed?.error}`);
          if (lineOf({ widget })?.kind === 'number-line') lines += 1;
        }
      }
    }
    expect(refused).toEqual([]);
    expect(lines).toBeGreaterThan(200);
  });
});

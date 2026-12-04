/// <reference types="node" />
// K02 slice 6c (#17): scaled graphs. `scale` (default 1) leaves every shipped scale-1 chart item
// exactly as it was: the items of every data.chart template written before this slice, on seeds
// 1–9, hash to the fingerprint recorded on main (dcb255b8) before the generator changed.

import { createHash } from 'node:crypto';
import type { ItemTemplate } from '@number-island/shared';
import { widgetConfigSchema } from '@number-island/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { initContent, resetContent } from '../src/content/binding';
import { formatModel } from '../src/formats';
import { SCALED_BAR_STEPS_MAX, SCALED_UNITS_MAX } from '../src/generators/data/chart';
import { checkResponse } from '../src/items/check';
import { generateItem } from '../src/items/generate';
import { itemExampleCorrect, itemSolution } from '../src/items/solution';
import { compileFixture } from './fixture';

const SURVEY_TEMPLATES = ['DAT.04.t2', 'DAT.09.t1'];
const SHIPPED_CHART_TEMPLATES = [
  'DAT.02.t1',
  'DAT.02.t2',
  'DAT.02.t3',
  'DAT.02.t4',
  'DAT.02.t5',
  'DAT.09.t1',
  'DAT.09.t2',
  'DAT.09.t3',
  'DAT.09.t4',
  'DAT.04.t1',
  'DAT.04.t2',
  'DAT.04.t3',
  'DAT.04.t4',
  'DAT.05.t1',
  'DAT.05.t2',
  'DAT.05.t3',
];

/** Recorded on main dcb255b8 with this same function. */
// #32 W11: the same draws as before, without DAT.04.t2 and DAT.09.t1 (main's digest with them, at
// kinds objects, was ab8836fc…; measured equal before their templates changed).
const FINGERPRINT_ON_MAIN = '4d163df46c478bb0d5a721ec7bf70bedccabd660da147ba95c0593b3f29fb93f';

describe('data.chart scale 1 is unchanged (K02 s6c)', () => {
  it('every shipped chart template draws the same items on seeds 1–9', () => {
    const { templates } = compileFixture();
    const hash = createHash('sha256');
    // #32 W11 gave DAT.04.t2 and DAT.09.t1 a `kinds` choice (objects or Pebblings): their draws
    // moved on every seed, and w11-survey.test.ts holds them. The rest are unchanged.
    for (const id of SHIPPED_CHART_TEMPLATES.filter((x) => !SURVEY_TEMPLATES.includes(x))) {
      const t = templates.find((x) => x.id === id);
      expect(t, id).toBeDefined();
      if (!t) continue;
      for (let seed = 1; seed <= 9; seed += 1) {
        const item = generateItem(t, seed);
        // the params added since (scale and half here, kinds in #32 W11), at their defaults, are
        // the only new keys
        const { scale, half, kinds, ...params } = item.params;
        expect([scale, half, kinds]).toEqual([1, 'none', 'objects']);
        hash.update(JSON.stringify([id, seed, item.widget, item.answer, params]));
      }
    }
    const digest = hash.digest('hex');
    expect(digest).toBe(FINGERPRINT_ON_MAIN);
  });
});

// ---------- the scaled draws (DAT.06, DAT.07) over their whole range ----------

type Short = number | string | { int: [number, number] } | { choice: (number | string)[] };
/** The template YAML shorthand, compiled as the content compiler does. */
const compiled = (params: Record<string, Short>): ItemTemplate['params'] =>
  Object.fromEntries(
    Object.entries(params).map(([k, v]) => [
      k,
      typeof v !== 'object'
        ? { kind: 'const', value: v }
        : 'int' in v
          ? { kind: 'int', min: v.int[0], max: v.int[1] }
          : { kind: 'choice', values: v.choice },
    ]),
  ) as ItemTemplate['params'];

const scaledTpl = (
  id: string,
  format: ItemTemplate['format'],
  params: Record<string, Short>,
  tier: ItemTemplate['tier'] = 'pictorial',
): ItemTemplate => ({
  id,
  skillId: 'X.01',
  format,
  tier,
  generator: 'data.chart',
  params: compiled(params),
  difficulty: { base: 0, features: {} },
  narration: { prompt: 'p.x', hints: ['h.one', 'h.two', 'h.three'] },
});

const three: Record<string, Short> = {
  categories: 3,
  a: { int: [1, 10] },
  b: { int: [1, 10] },
  c: { int: [1, 10] },
};
const three8: Record<string, Short> = {
  categories: 3,
  a: { int: [1, 8] },
  b: { int: [1, 8] },
  c: { int: [1, 8] },
};
const two: Record<string, Short> = { categories: 2, a: { int: [1, 10] }, b: { int: [1, 10] } };
const SCALED: ItemTemplate[] = [
  scaledTpl('S.read.pic2', 'bar-graph-read', {
    ...two,
    kind: 'picture',
    scale: 2,
    question: 'how-many',
    half: { choice: ['none', 'a', 'b'] },
  }),
  scaledTpl('S.read.pic5', 'bar-graph-read', {
    ...two,
    kind: 'picture',
    scale: 5,
    question: 'difference',
  }),
  scaledTpl('S.read.bar', 'bar-graph-read', {
    ...three8,
    kind: 'bar',
    scale: { choice: [2, 5] },
    question: { choice: ['how-many', 'difference'] },
  }),
  scaledTpl('S.read.combined', 'bar-graph-read', {
    ...three8,
    kind: 'bar',
    scale: { choice: [2, 5] },
    question: 'combined',
  }),
  scaledTpl('S.build.pic2', 'bar-graph-build', {
    ...two,
    a: { int: [1, 6] },
    b: { int: [1, 6] },
    kind: 'picture',
    scale: 2,
    mode: 'pictures',
    data: 'table',
    half: { choice: ['none', 'a', 'b'] },
  }),
  scaledTpl('S.build.bar', 'bar-graph-build', {
    ...three,
    a: { int: [1, 6] },
    b: { int: [1, 6] },
    c: { int: [1, 6] },
    kind: 'bar',
    scale: { choice: [2, 5] },
    mode: 'bars',
    data: 'table',
  }),
  scaledTpl(
    'S.pad.words',
    'number-pad',
    {
      kind: 'picture',
      scale: { choice: [2, 5] },
      question: 'difference',
      categories: 2,
      a: { int: [2, 10] },
      b: { int: [1, 9] },
    },
    'abstract',
  ),
];

/** The format's own domain issues (graph bounds, answers), as content-check reads them. */
function formatIssues(widget: unknown): string[] {
  const w = widget as { format: string };
  const model = formatModel(w.format as never) as unknown as {
    configSchema?: {
      safeParse(x: unknown): { success: boolean; error?: { issues: { message: string }[] } };
    };
  } | null;
  const r = model?.configSchema?.safeParse(widget);
  return r && !r.success ? (r.error?.issues ?? []).map((i) => i.message) : [];
}

describe('scaled data.chart draws (K02 s6c)', () => {
  beforeEach(() => {
    resetContent();
    initContent({ templates: [], narration: {}, misconceptions: [] });
  });

  it.each(SCALED.map((t) => [t.id, t] as const))('%s: 300 seeds are true pictures', (_, t) => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const item = generateItem(t, seed);
      const at = `${t.id} s${seed}`;
      expect(widgetConfigSchema.safeParse(item.widget).success, at).toBe(true);
      expect(formatIssues(item.widget), at).toEqual([]);
      expect(checkResponse(item, itemExampleCorrect(item, t)).correct, at).toBe(true);
      expect(itemSolution(item, t).length).toBeGreaterThan(1);
      const w = item.widget;
      if (w.format === 'number-pad') {
        expect(w.stimulus.kind).toBe('none');
        expect(item.answer.kind === 'number' && item.answer.value > 0).toBe(true);
        continue;
      }
      if (w.format !== 'bar-graph-read' && w.format !== 'bar-graph-build') throw new Error(at);
      const { chart } = w;
      const vs =
        w.format === 'bar-graph-build' ? w.data.values : chart.categories.map((c) => c.value);
      for (const v of vs) {
        const steps = v / chart.scale;
        // a whole picture or step, or a half picture on a picture graph at scale 2 only
        const half = chart.kind === 'picture' && chart.scale === 2 && steps % 1 === 0.5;
        expect(Number.isInteger(steps) || half, at).toBe(true);
        expect(Math.ceil(steps)).toBeLessThanOrEqual(
          chart.kind === 'bar' ? SCALED_BAR_STEPS_MAX : SCALED_UNITS_MAX,
        );
        expect(v).toBeGreaterThan(0);
      }
      expect(chart.axisMax / chart.scale).toBeLessThanOrEqual(SCALED_UNITS_MAX);
      expect(Number.isInteger(chart.axisMax / chart.scale)).toBe(true);
      if (w.format === 'bar-graph-read' && w.question.categories.length === 3) {
        const byId = (id: string) => chart.categories.find((c) => c.id === id)?.value ?? 0;
        const [a, b, c] = w.question.categories.map(byId) as [number, number, number];
        expect(new Set([a, b, c]).size, at).toBe(3);
        expect(item.answer).toEqual({ kind: 'number', value: a + b - c });
        expect(a + b - c).toBeGreaterThan(0);
      }
    }
  });

  it('a half picture is never drawn on a bar graph, at scale 5 or on number-pad', () => {
    for (const [kind, scale, format] of [
      ['bar', 2, 'bar-graph-read'],
      ['picture', 5, 'bar-graph-read'],
      ['picture', 2, 'number-pad'],
    ] as const) {
      const t = scaledTpl(`S.nohalf.${kind}.${scale}.${format}`, format, {
        kind,
        scale,
        half: 'a',
        question: format === 'number-pad' ? 'difference' : 'how-many',
        categories: 2,
        a: { int: [3, 9] },
        b: { int: [1, 2] },
      });
      expect(() => generateItem(t, 1), `${kind} ${scale} ${format}`).toThrow();
    }
  });
});

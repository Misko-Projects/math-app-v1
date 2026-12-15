// data.chart (03 §5.6): read and build picture graphs, bar graphs, tally charts and tables with up
// to three categories (DAT.02, DAT.09). Formats: bar-graph-read, bar-graph-build, number-pad,
// compare.
//
// The categories hold `a`, `b` and (with `categories: 3`) `c`; which island objects (or, with
// `kinds: pebblings`, which Pebblings: a survey of residents, #32 W11) they are and
// their order on the chart is layout. Category ids are the object (noun) ids, labels
// `noun.<id>.many`. K02 slice 6c (DAT.06, DAT.07): `scale` (default 1) is what one picture or one
// gridline step stands for, and `a`, `b`, `c` then count pictures or steps, not things: a
// category's value is (count + a half picture where `half` names it) × scale. Picture graphs take
// scale 2 or 5 (a half picture only at 2), bar graphs 2 or 5 too; at most `SCALED_UNITS_MAX`
// pictures or steps a category, so a value the scale does not divide is never drawn. `combined`
// asks (a + b) − c (the format's `difference` with three listed categories), every value distinct.
// number-pad at a scale: the prompt tells the key and each row's pictures, and the picture graph
// is drawn as a `chart` stimulus when the bound prompt says them (#239; rows in the order said).
// - bar-graph-read: `question` how-many (category a), total (every category), difference (a − b,
//   a > b), most or least (a category id; never a tie). `kind` picture, bar, tally or table.
// - number-pad (`kind: picture` only): the picture graph as a `scene` stimulus, one group of
//   pictures per category in chart order (StimulusView draws scenes, not `chart`); the child types
//   the total or the difference. StimulusView wraps the groups, so two short groups can share a
//   line: the hints name groups, not rows (PR #84 review round 2).
// - compare: two one-bar charts on one scale (category a and category b); `question` more or
//   fewer; equal counts answer `same`.
// - bar-graph-build: `data` objects (raw objects to tally first), tally or table shows the counts;
//   the child builds them in `mode` bars, pictures or tally. The chart's categories carry value 0
//   (the build starts empty; the counts are only in `data.values`). Answer chart.values
//   `{ values }` in chart category order; response `{ values }`.

import type { ChartSpec, LessonStep, ResponseValue, StimulusSpec } from '@number-island/shared';
import { BUILD_PICTURES_MAX } from '../../formats/bar-graph';
import {
  asNum,
  asStr,
  correctFromAnswer,
  finish,
  type PartialOutput,
  pickVars,
  promptSays,
  sampleAll,
} from '../common';
import type { BuildContext, GeneratorDef, GeneratorOutput } from '../types';
import { PEBBLING_KINDS, SORT_KINDS } from './sort';

/** The questions a template that names none draws from (unchanged since K01, so seeds hold). */
const DEFAULT_QUESTIONS = ['how-many', 'total', 'difference', 'most', 'least', 'more', 'fewer'];
const QUESTIONS = [...DEFAULT_QUESTIONS, 'combined'];
const SCALES = [1, 2, 5];
const HALVES = ['none', 'a', 'b', 'c'];
/** The most pictures (a half counts as one) or axis steps a scaled category draws (K02 s6c). */
export const SCALED_UNITS_MAX = 10;
/**
 * The most gridline steps a scaled bar reaches (K02 s6c): eight, so the axis tops out at eight
 * steps (labels every second line) and gridlines stay at least 22 px apart at 960 × 600; nine or
 * ten steps would round the axis up to ten, about 20 px apart.
 */
export const SCALED_BAR_STEPS_MAX = 8;
/**
 * A bar the child builds at a scale reaches at most six steps: the build board is shorter than the
 * read board (its supply and data take room), and eight steps draw gridlines 21.6 px apart there.
 */
export const SCALED_BUILD_BAR_STEPS_MAX = 6;
const KINDS = ['picture', 'bar', 'tally', 'table'];
const DATA = ['objects', 'tally', 'table'];
/** What the categories are: island objects, or Pebblings (a survey of residents, #32 W11). */
const POOLS = ['objects', 'pebblings'];
const MODES = ['bars', 'pictures', 'tally'];
/** The scene a number-pad picture graph is drawn in (its rows are the categories' pictures). */
const CHART_SCENE = 'beach-shells';

type Category = ChartSpec['categories'][number];

/** The counts as drawn: pictures or axis steps (scale 1: the values themselves). */
function units(p: Record<string, unknown>): number[] {
  const n = asNum(p.categories as number, 2);
  return [asNum(p.a as number), asNum(p.b as number), ...(n >= 3 ? [asNum(p.c as number)] : [])];
}

/** The category values: (units + a half picture where `half` names it) × scale. */
function values(p: Record<string, unknown>): number[] {
  const scale = asNum(p.scale as number, 1);
  const half = asStr(p.half as string, 'none');
  return units(p).map((u, i) => (u + (half === 'abc'[i] ? 0.5 : 0)) * scale);
}

const sum = (xs: number[]): number => xs.reduce((x, y) => x + y, 0);

function uniqueExtreme(vs: number[], q: string): boolean {
  const best = q === 'most' ? Math.max(...vs) : Math.min(...vs);
  return vs.filter((x) => x === best).length === 1;
}

/** The compared counts are one apart or equal (most / least: the extreme and the next). */
function closeness(vs: number[], q: string): number {
  if (q === 'most' || q === 'least') {
    const s = [...vs].sort((x, y) => (q === 'most' ? y - x : x - y));
    return Math.abs((s[0] as number) - (s[1] as number)) <= 1 ? 1 : 0;
  }
  return Math.abs((vs[0] as number) - (vs[1] as number)) <= 1 ? 1 : 0;
}

const say = (
  key: string,
  vars: Record<string, string | number>,
  action?: LessonStep['action'],
): LessonStep =>
  action ? { actor: 'demo', say: key, vars, action } : { actor: 'demo', say: key, vars };

/**
 * The scale a format and kind can draw (K02 s6c): scale 1 anywhere; picture and bar graphs at 2
 * or 5 on the bar-graph formats and the told number-pad; a half picture only
 * on a picture graph at scale 2, on a category that is drawn, with room for it.
 */
function scaledOk(p: Record<string, unknown>, format: string): boolean {
  const scale = asNum(p.scale as number, 1);
  const half = asStr(p.half as string, 'none');
  const kind = asStr(p.kind as string, 'picture');
  if (!SCALES.includes(scale)) return false;
  if (scale === 1) return half === 'none';
  if (!['bar-graph-read', 'bar-graph-build', 'number-pad'].includes(format)) return false;
  // pictures and bars both at 2 or 5: vertical bars count to at most 99 (GRAPH_VERTICAL_TOP_MAX)
  if ((kind !== 'picture' && kind !== 'bar') || (scale !== 2 && scale !== 5)) return false;
  if (format === 'number-pad' && (kind !== 'picture' || half !== 'none')) return false;
  const barMax = format === 'bar-graph-build' ? SCALED_BUILD_BAR_STEPS_MAX : SCALED_BAR_STEPS_MAX;
  if (kind === 'bar' && units(p).some((u) => u > barMax)) return false;
  if (half === 'none') return true;
  if (kind !== 'picture' || scale !== 2) return false;
  const i = 'abc'.indexOf(half);
  const us = units(p);
  // room for the half: a row the child builds holds BUILD_PICTURES_MAX pictures
  const most = format === 'bar-graph-build' ? BUILD_PICTURES_MAX : SCALED_UNITS_MAX;
  return i < us.length && (us[i] as number) < most;
}

const chartKind = (k: string): ChartSpec['kind'] =>
  k === 'bar' ? 'bar' : k === 'tally' ? 'tally' : k === 'table' ? 'table' : 'picture';

export const dataChart: GeneratorDef = {
  id: 'data.chart',
  formats: ['bar-graph-read', 'bar-graph-build', 'number-pad', 'compare'],
  params: {
    categories: {
      type: 'int',
      default: { kind: 'const', value: 2 },
      doc: 'how many categories (2 or 3)',
    },
    a: {
      type: 'int',
      default: { kind: 'int', min: 1, max: 8 },
      doc: 'count of category a (the one asked about)',
    },
    b: { type: 'int', default: { kind: 'int', min: 1, max: 8 }, doc: 'count of category b' },
    c: {
      type: 'int',
      default: { kind: 'int', min: 1, max: 8 },
      doc: 'count of category c; not drawn with two categories',
    },
    question: {
      type: 'string',
      values: QUESTIONS,
      // Templates always set it; the choice lets every format build from defaults.
      default: { kind: 'choice', values: [...DEFAULT_QUESTIONS] },
      doc: 'how-many (a), total, difference (a − b), most, least (bar-graph-read, number-pad); more, fewer (compare); combined ((a + b) − c, bar-graph-read, three distinct values)',
    },
    kind: {
      type: 'string',
      values: KINDS,
      // A picture graph, the one kind every format can show (the number pad draws it as a scene).
      default: { kind: 'const', value: 'picture' },
      doc: 'the chart: picture graph, bar graph, tally chart or table',
    },
    kinds: {
      type: 'string',
      values: POOLS,
      default: { kind: 'const', value: 'objects' },
      doc: 'the categories: island objects (fish, crab, shell, firefly) or Pebblings (a survey of residents: turtle, snail, seal, puffin, starfish); one pool an item, never mixed',
    },
    data: {
      type: 'string',
      values: DATA,
      default: { kind: 'const', value: 'objects' },
      doc: 'bar-graph-build: what shows the counts (raw objects, tally marks or a table)',
    },
    mode: {
      type: 'string',
      values: MODES,
      default: { kind: 'const', value: 'tally' },
      doc: 'bar-graph-build: what the child makes (bars, pictures or tally marks)',
    },
    scale: {
      type: 'int',
      default: { kind: 'const', value: 1 },
      doc: 'what one picture or one gridline step stands for: 1, 2 or 5 (picture or bar graphs); a, b, c then count pictures or steps',
    },
    half: {
      type: 'string',
      values: HALVES,
      default: { kind: 'const', value: 'none' },
      doc: 'picture graph at scale 2: the category (a, b or c) that ends in a half picture',
    },
  },
  features: {
    'categories.over2': { weight: 0.2, doc: 'bar graph format feature (03 §5.5): categories − 2' },
    'q.difference': { weight: 0.4, doc: 'bar-graph-read format feature: a how-many-more question' },
    'q.total': { weight: 0.2, doc: 'bar-graph-read format feature: a how-many-in-all question' },
    'data.raw': { weight: 0.4, doc: 'bar-graph-build format feature: objects to tally first' },
    'count.over5': { weight: 0.4, doc: 'max(0, the number answered − 5) / 5' },
    marks: { weight: 0.3, doc: 'bar-graph-build: marks to make beyond one per category, / 10' },
    closeness: {
      weight: 0.4,
      doc: 'most / least: the extreme is one away from the next; compare: the two are equal or one apart',
    },
  },
  narration: [
    'gen.data.chart.find',
    'gen.data.chart.count',
    'gen.data.chart.is',
    'gen.data.chart.all',
    'gen.data.chart.more',
    'gen.data.chart.compare',
    'gen.data.chart.pick',
    'gen.data.chart.mark',
    'gen.data.chart.done',
    'gen.data.chart.count-by',
    'gen.data.chart.read-scaled',
    'gen.data.chart.combined',
    'gen.data.chart.times-key',
    'gen.data.chart.mark-scaled',
  ],
  sample(spec, rng) {
    const p = sampleAll(spec, rng);
    if (asNum(p.categories, 2) < 3) delete p.c;
    return p;
  },
  derive: () => ({}),
  accepts(p, t) {
    const n = asNum(p.categories, 2);
    if (n < 2 || n > 3) return false;
    const us = units(p);
    if (us.some((x) => x < 1 || x > 10)) return false;
    if (!scaledOk(p, t.format)) return false;
    const vs = values(p);
    const q = asStr(p.question);
    if (q === 'combined') {
      const [a, b, c] = vs as [number, number, number];
      return t.format === 'bar-graph-read' && n === 3 && new Set(vs).size === 3 && a + b > c;
    }
    if (asNum(p.scale, 1) !== 1) {
      // a scaled count asks how many or how many more (DAT.06, DAT.07); totals stay scale 1
      if (t.format === 'bar-graph-read' && q === 'difference')
        return (vs[0] as number) > (vs[1] as number);
      if (t.format === 'bar-graph-read') return q === 'how-many';
      if (t.format === 'number-pad')
        return q === 'difference' && (vs[0] as number) > (vs[1] as number);
      if (t.format === 'bar-graph-build') return us.reduce((x, y) => x + y, 0) <= 20;
      return false;
    }
    switch (t.format) {
      case 'bar-graph-read':
        if (q === 'total') return sum(vs) <= 20;
        if (q === 'difference') return (vs[0] as number) > (vs[1] as number);
        if (q === 'most' || q === 'least') return uniqueExtreme(vs, q);
        return q === 'how-many';
      case 'number-pad':
        // The pad's picture is a scene of picture rows, so only a picture graph can be shown.
        if (asStr(p.kind) !== 'picture') return false;
        if (q === 'total') return sum(vs) <= 20;
        return q === 'difference' && (vs[0] as number) > (vs[1] as number);
      case 'compare':
        return n === 2 && (q === 'more' || q === 'fewer');
      case 'bar-graph-build':
        return sum(vs) <= 20;
      default:
        return false;
    }
  },
  build(ctx: BuildContext): GeneratorOutput {
    const { params, template: t, rng } = ctx;
    const vs = values(params);
    const n = vs.length;
    const q = asStr(params.question, 'how-many');
    const pebblings = asStr(params.kinds, 'objects') === 'pebblings';
    const pool = pebblings ? PEBBLING_KINDS : SORT_KINDS;
    const kinds = rng.fork('groups').shuffle(pool).slice(0, n);
    const catA = kinds[0] as string;
    const catB = kinds[1] as string;
    const cats: Category[] = kinds.map((k, i) => ({
      id: k,
      label: `noun.${k}.many`,
      value: vs[i] as number,
    }));
    const shown = rng.fork('layout').shuffle(cats);
    const kind = chartKind(asStr(params.kind, 'bar'));
    const scale = asNum(params.scale, 1) as ChartSpec['scale'];
    const axisMax = scale * Math.max(5, ...vs.map((v) => Math.ceil(v / scale)));
    const chart = (categories: Category[]): ChartSpec => ({
      kind,
      orientation: kind === 'bar' ? 'vertical' : 'horizontal',
      categories,
      scale,
      axisMax,
    });
    const catC = kinds[2] as string | undefined;
    const us = units(params);
    const vars = pickVars(t, {
      catA,
      catB,
      ...(catC ? { catC } : {}),
      scale,
      unitsA: us[0] as number,
      unitsB: us[1] as number,
      many: 2,
      // The prompt's opening says what is counted: `word.count-each-kind` or `word.count-pebblings`.
      count: pebblings ? 'count-pebblings' : 'count-each-kind',
      ask: q === 'least' ? 'fewest' : q === 'fewer' ? 'fewer' : q === 'more' ? 'more' : 'most',
    });
    const numberAnswer =
      q === 'total'
        ? sum(vs)
        : q === 'difference'
          ? (vs[0] as number) - (vs[1] as number)
          : q === 'combined'
            ? (vs[0] as number) + (vs[1] as number) - (vs[2] as number)
            : (vs[0] as number);
    // how far past five the answer goes, counted in what the chart draws (pictures or steps)
    const over5 = Math.max(0, numberAnswer / scale - 5) / 5;
    const math: Record<string, number> = { 'categories.over2': n - 2 };
    let p: PartialOutput;
    switch (t.format) {
      case 'bar-graph-read': {
        let answer: PartialOutput['answer'];
        if (q === 'most' || q === 'least') {
          const best = q === 'most' ? Math.max(...vs) : Math.min(...vs);
          math.closeness = closeness(vs, q);
          answer = { kind: 'choice', id: kinds[vs.indexOf(best)] as string };
        } else {
          math['q.total'] = q === 'total' ? 1 : 0;
          math['q.difference'] = q === 'difference' ? 1 : 0;
          math['count.over5'] = over5;
          answer = { kind: 'number', value: numberAnswer };
        }
        p = {
          params,
          vars,
          math,
          widget: {
            format: 'bar-graph-read',
            chart: chart(shown),
            question: {
              type: (q === 'combined' ? 'difference' : q) as
                | 'how-many'
                | 'total'
                | 'difference'
                | 'most'
                | 'least',
              categories:
                q === 'how-many'
                  ? [catA]
                  : q === 'difference'
                    ? [catA, catB]
                    : q === 'combined'
                      ? [catA, catB, catC as string]
                      : shown.map((c) => c.id),
            },
          },
          answer,
        };
        break;
      }
      case 'number-pad': {
        math['q.total'] = q === 'total' ? 1 : 0;
        math['q.difference'] = q === 'difference' ? 1 : 0;
        math['count.over5'] = over5;
        p = {
          params,
          vars,
          math,
          widget: {
            format: 'number-pad',
            // A scaled graph is told in the prompt (the key and each row's pictures); when the
            // bound prompt says them it is drawn too (#239): the picture graph, rows in the order
            // said, with its key and no totals.
            stimulus:
              scale === 1
                ? {
                    kind: 'scene',
                    context: CHART_SCENE,
                    sprites: shown.map((c) => ({ sprite: c.id, count: c.value })),
                  }
                : promptSays(t, 'scale') && promptSays(t, 'unitsA')
                  ? { kind: 'chart', chart: chart(cats) }
                  : { kind: 'none' },
            blanks: [{ id: 'n', maxDigits: scale === 1 ? 2 : 3 }],
            unit: null,
          },
          answer: { kind: 'number', value: numberAnswer },
        };
        break;
      }
      case 'compare': {
        const [first, second] = cats as [Category, Category];
        const swap = rng.fork('sides').bool(0.5);
        const [left, right] = swap ? [second, first] : [first, second];
        const id =
          left.value === right.value
            ? 'same'
            : left.value > right.value === (q === 'more')
              ? 'left'
              : 'right';
        math.closeness = closeness(vs, q);
        const side = (c: Category): StimulusSpec => ({ kind: 'chart', chart: chart([c]) });
        p = {
          params,
          vars,
          math,
          widget: {
            format: 'compare',
            left: side(left),
            right: side(right),
            ask: q === 'fewer' ? 'fewer' : 'more',
            allowMatchLines: false,
          },
          answer: { kind: 'choice', id },
        };
        break;
      }
      case 'bar-graph-build': {
        const data = asStr(params.data, 'objects') as 'objects' | 'tally' | 'table';
        const mode = asStr(params.mode, 'tally') as 'bars' | 'pictures' | 'tally';
        math['data.raw'] = data === 'objects' ? 1 : 0;
        math.marks = Math.max(0, sum(vs) - n) / 10;
        p = {
          params,
          vars,
          math,
          widget: {
            format: 'bar-graph-build',
            chart: chart(shown.map((c) => ({ ...c, value: 0 }))),
            data: { kind: data, values: shown.map((c) => c.value) },
            mode,
          },
          answer: {
            kind: 'state',
            checker: 'chart.values',
            target: { values: shown.map((c) => c.value) },
          },
        };
        break;
      }
      default:
        throw new Error(`data.chart cannot build ${t.format}`);
    }
    return finish(dataChart, ctx, p);
  },
  exampleCorrect(out): ResponseValue {
    const a = out.answer;
    if (a.kind !== 'state') return correctFromAnswer(a);
    return { kind: 'state', value: { values: [...(a.target.values as number[])] } };
  },
  solution(out): LessonStep[] {
    const w = out.widget;
    const a = out.answer;
    const cat = (id: string) => ({ cat: id, many: 2 });
    switch (w.format) {
      case 'bar-graph-read': {
        const ids = w.question.categories;
        const op = w.chart.kind === 'bar' ? 'read-axis' : 'count-pictures';
        if (a.kind === 'choice') {
          return [
            say('gen.data.chart.compare', {}),
            say('gen.data.chart.pick', {}, { op: 'answer', args: { id: a.id } }),
          ];
        }
        const value = a.kind === 'number' ? a.value : 0;
        const scale = w.chart.scale;
        const steps: LessonStep[] = ids.map((id) =>
          scale === 1
            ? say('gen.data.chart.count', cat(id), { op, args: { id } })
            : say(
                w.chart.kind === 'bar' ? 'gen.data.chart.read-scaled' : 'gen.data.chart.count-by',
                cat(id),
                { op, args: { id } },
              ),
        );
        const last =
          w.question.type === 'total'
            ? 'gen.data.chart.all'
            : w.question.type === 'difference' && ids.length === 3
              ? 'gen.data.chart.combined'
              : w.question.type === 'difference'
                ? 'gen.data.chart.more'
                : 'gen.data.chart.is';
        steps.push(say(last, { n: value }, { op: 'answer', args: { value } }));
        return steps;
      }
      case 'number-pad': {
        const value = a.kind === 'number' ? a.value : 0;
        if (w.stimulus.kind === 'none') {
          // a scaled graph told in words: each row's pictures times the key, then compare
          return [
            say('gen.data.chart.times-key', {}),
            say('gen.data.chart.more', { n: value }, { op: 'type', args: { blank: 'n', value } }),
          ];
        }
        return [
          say('gen.data.chart.find', {}, { op: 'show-stimulus' }),
          say('gen.data.chart.is', { n: value }, { op: 'type', args: { blank: 'n', value } }),
        ];
      }
      case 'compare': {
        const id = a.kind === 'choice' ? a.id : 'same';
        return [
          say('gen.data.chart.compare', {}),
          say('gen.data.chart.pick', {}, { op: 'answer', args: { id } }),
        ];
      }
      case 'bar-graph-build': {
        const op =
          w.mode === 'bars' ? 'raise-bar' : w.mode === 'pictures' ? 'add-picture' : 'tally';
        const steps: LessonStep[] = w.chart.categories.map((c, i) => {
          const count = w.data.values[i] as number;
          return say(
            w.chart.scale === 1 ? 'gen.data.chart.mark' : 'gen.data.chart.mark-scaled',
            cat(c.id),
            op === 'raise-bar'
              ? { op, args: { id: c.id, to: count } }
              : // add-picture counts symbols, each worth the scale (a half is 0.5)
                {
                  op,
                  args: { id: c.id, count: op === 'add-picture' ? count / w.chart.scale : count },
                },
          );
        });
        steps.push(say('gen.data.chart.done', {}));
        return steps;
      }
      default:
        return [];
    }
  },
};

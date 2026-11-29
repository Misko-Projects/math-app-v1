// Scaled graph reading (03 §7.2), on `data.chart` items whose chart has a scale above 1 (DAT.06,
// DAT.07, K02 slice 6c), read on bar-graph-read or told in words on number-pad:
// - MC.graph-scale-ignored (`graphScaleIgnored`): counts the pictures (or a bar's gridline steps)
//   as ones, not what each stands for; a half picture counts as one picture it sees;
// - MC.graph-half-as-whole (`graphHalfAsWhole`): reads through the key but takes a half picture
//   for a whole one.
// The question is worked out on the buggy counts exactly as on the true ones (how many, a − b, or
// (a + b) − c). Each returns null (never matches) when its buggy answer equals the correct one, and
// half-as-whole also when it equals scale-ignored's (a response cannot tell the two apart).

import type { GeneratedItem, ResponseValue } from '@number-island/shared';
import { type MisconceptionRule, sameResponse } from '../rules';

interface Scaled {
  /** The asked categories' values, in question order. */
  values: number[];
  scale: number;
  correct: number;
}

function scaled(item: GeneratedItem): Scaled | null {
  // the library entry limits these to data.chart (appliesTo); a scaled chart is only its
  if (item.answer.kind !== 'number') return null;
  const w = item.widget;
  if (w.format === 'bar-graph-read') {
    const { chart, question } = w;
    if (chart.scale === 1 || (chart.kind !== 'picture' && chart.kind !== 'bar')) return null;
    if (question.type !== 'how-many' && question.type !== 'difference') return null;
    const values = question.categories.map(
      (id) => chart.categories.find((c) => c.id === id)?.value ?? Number.NaN,
    );
    if (values.some(Number.isNaN)) return null;
    return { values, scale: chart.scale, correct: item.answer.value };
  }
  if (w.format === 'number-pad' && w.stimulus.kind === 'none') {
    const scale = Number(item.params.scale ?? 1);
    if (scale === 1) return null;
    const a = Number(item.params.a) * scale;
    const b = Number(item.params.b) * scale;
    return { values: [a, b], scale, correct: item.answer.value };
  }
  return null;
}

/** how many (one value), a − b (two), or (a + b) − c (three). */
function work(vs: number[]): number {
  const [a = 0, b = 0, c = 0] = vs;
  return vs.length === 1 ? a : vs.length === 2 ? a - b : a + b - c;
}

function predictIgnored(item: GeneratedItem): ResponseValue | null {
  const s = scaled(item);
  if (!s) return null;
  // each picture (a half one too) or gridline step counted as one
  const buggy = work(s.values.map((v) => Math.ceil(v / s.scale - 1e-9)));
  return buggy === s.correct ? null : { kind: 'number', value: buggy };
}

function predictHalfWhole(item: GeneratedItem): ResponseValue | null {
  const s = scaled(item);
  if (!s || !s.values.some((v) => !Number.isInteger(v / s.scale))) return null;
  const buggy = work(s.values.map((v) => Math.ceil(v / s.scale - 1e-9) * s.scale));
  const ignored = predictIgnored(item);
  if (buggy === s.correct || (ignored?.kind === 'number' && ignored.value === buggy)) return null;
  return { kind: 'number', value: buggy };
}

export const graphScaleIgnored: MisconceptionRule = {
  id: 'graphScaleIgnored',
  kind: 'answer',
  applies: (item) => predictIgnored(item) !== null,
  predict: predictIgnored,
  match(item, r) {
    const buggy = predictIgnored(item);
    return buggy !== null && sameResponse(buggy, r);
  },
};

export const graphHalfAsWhole: MisconceptionRule = {
  id: 'graphHalfAsWhole',
  kind: 'answer',
  applies: (item) => predictHalfWhole(item) !== null,
  predict: predictHalfWhole,
  match(item, r) {
    const buggy = predictHalfWhole(item);
    return buggy !== null && sameResponse(buggy, r);
  },
};

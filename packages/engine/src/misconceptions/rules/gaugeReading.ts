// Reading a scale or a jug (03 §7.2; K02 slice 6c, MEA.17 and MEA.18), on mea.massvolume reads
// (a `gauge` stimulus on number-pad or numeral-pick):
// - MC.gauge-nearest-label (`gaugeNearestLabel`): gives a numbered mark next to the reading
//   instead of the mark the needle or the water is on (the reading sits between two numbers);
// - MC.gauge-count-ticks (`gaugeCountTicks`): counts the marks up to the reading as ones when
//   each mark stands for more (grams by 50: 250 read as 5).
// Each returns null (never matches) when its buggy answer equals the correct one.

import type { GeneratedItem, ResponseValue } from '@number-island/shared';
import { numberOptionId, optionNumber } from '../../formats/numeral-pick';
import { type MisconceptionRule, sameResponse } from '../rules';

interface Reading {
  value: number;
  ticksEvery: number;
  labelsEvery: number;
  min: number;
}

/**
 * The reading, from the item's params (mea.massvolume's `value` and `ticksEvery`, a numbered mark
 * every second tick from 0: gaugeFor), so a provisional item for numeral-pick distractors reads
 * the same as the built one.
 */
function reading(item: GeneratedItem): Reading | null {
  const p = item.params;
  // a read: number-pad or numeral-pick (a unit sort on shape-sort reads nothing)
  if (item.widget.format !== 'number-pad' && item.widget.format !== 'numeral-pick') return null;
  if (p.instrument !== 'scale' && p.instrument !== 'beaker') return null;
  const ticksEvery = Number(p.ticksEvery ?? 1);
  return { value: Number(p.value), ticksEvery, labelsEvery: 2 * ticksEvery, min: 0 };
}

/** The response that answers `n` on this item's format (a number, or numeral-pick's option). */
function respond(item: GeneratedItem, n: number | undefined): ResponseValue | null {
  if (n === undefined) return null;
  return item.answer.kind === 'choice'
    ? { kind: 'choice', id: numberOptionId(n) }
    : { kind: 'number', value: n };
}

/** The number a response gives (a typed number, or a picked numeral). */
const given = (r: ResponseValue): number | null =>
  r.kind === 'number' ? r.value : r.kind === 'choice' ? (optionNumber(r.id) ?? null) : null;

/** The numbered marks on either side of a reading that is not on one (empty when it is). */
function neighbourLabels(item: GeneratedItem): number[] {
  const r = reading(item);
  if (!r) return [];
  const k = (r.value - r.min) / r.labelsEvery;
  if (Math.abs(k - Math.round(k)) < 1e-9) return [];
  const below = r.min + Math.floor(k) * r.labelsEvery;
  return [below, below + r.labelsEvery];
}

function predictCount(item: GeneratedItem): ResponseValue | null {
  const r = reading(item);
  if (!r || r.ticksEvery === 1) return null;
  const marks = Math.round((r.value - r.min) / r.ticksEvery);
  return marks === r.value ? null : respond(item, marks);
}

export const gaugeNearestLabel: MisconceptionRule = {
  id: 'gaugeNearestLabel',
  kind: 'answer',
  applies: (item) => neighbourLabels(item).length > 0,
  predict: (item) => respond(item, neighbourLabels(item)[0]),
  match(item, r) {
    const n = given(r);
    return n !== null && neighbourLabels(item).includes(n);
  },
};

export const gaugeCountTicks: MisconceptionRule = {
  id: 'gaugeCountTicks',
  kind: 'answer',
  applies: (item) => predictCount(item) !== null,
  predict: predictCount,
  match(item, r) {
    const buggy = predictCount(item);
    return buggy !== null && sameResponse(buggy, r);
  },
};

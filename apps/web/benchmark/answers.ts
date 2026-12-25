// The responses a synthetic child gives. The child's hidden ability decides whether an answer is
// right (`@number-island/engine/sim`); here that decision becomes a real `ResponseValue`, which the
// app's own TaskRunner then judges with the engine's own checker.

import { checkResponse, itemExampleCorrect, type Rng } from '@number-island/engine';
import { choiceOptions } from '@number-island/engine/sim';
import type { GeneratedItem, ItemTemplate, ResponseValue } from '@number-island/shared';

export const rightResponse = (item: GeneratedItem, template: ItemTemplate): ResponseValue =>
  itemExampleCorrect(item, template);

/** Small changes to a manipulative's end state: one number moved, one entry left out, one flag. */
function* changedStates(value: unknown): Generator<unknown> {
  if (typeof value === 'number') {
    yield value + 1;
    if (value > 0) yield value - 1;
    return;
  }
  if (typeof value === 'boolean') {
    yield !value;
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) yield value.filter((_, j) => j !== i);
    for (let i = 0; i < value.length; i += 1)
      for (const v of changedStates(value[i])) yield value.map((old, j) => (j === i ? v : old));
    if (value.length > 1) yield [...value].reverse();
    return;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value);
    for (const [key, old] of entries)
      for (const v of changedStates(old)) yield { ...value, [key]: v };
    for (const [key] of entries) yield Object.fromEntries(entries.filter(([k]) => k !== key));
  }
}

function* candidates(item: GeneratedItem, right: ResponseValue): Generator<ResponseValue> {
  switch (right.kind) {
    case 'number':
      // Far ones too: an estimate accepts everything near.
      for (const d of [1, -1, 2, 10, -10, 30, 100, 1000])
        if (right.value + d >= 0) yield { kind: 'number', value: right.value + d };
      return;
    case 'numbers':
      for (let i = 0; i < right.values.length; i += 1)
        for (const d of [1, -1])
          yield { kind: 'numbers', values: right.values.map((v, j) => (j === i ? v + d : v)) };
      return;
    case 'choice':
      for (const id of choiceOptions(item)) if (id !== right.id) yield { kind: 'choice', id };
      return;
    case 'placement':
      // Far ones too: rounding to the nearest 100,000 accepts everything near.
      for (const d of [1, -1, 5, -5, 0.5, 100, 1000, -1000, 100_000, -100_000])
        yield { kind: 'placement', value: right.value + d };
      return;
    case 'state':
      for (const v of changedStates(right.value))
        yield { kind: 'state', value: v as Record<string, unknown> };
      return;
    case 'skip':
  }
}

/** How many wrong answers are considered before one is drawn: near misses come first. */
const NEAR = 4;

/**
 * A wrong answer the checker really refuses, drawn from the nearest ones. Null when none is found:
 * the caller stops the run, because an answer judged differently from the child's draw would make
 * every number after it wrong.
 */
export function wrongResponse(
  item: GeneratedItem,
  template: ItemTemplate,
  rng: Rng,
): ResponseValue | null {
  const near: ResponseValue[] = [];
  for (const r of candidates(item, rightResponse(item, template))) {
    let refused = false;
    try {
      refused = !checkResponse(item, r).correct;
    } catch {
      // Not a state this widget could submit.
    }
    if (refused) near.push(r);
    if (near.length === NEAR) break;
  }
  return near.length === 0 ? null : (near[rng.int(0, near.length - 1)] as ResponseValue);
}

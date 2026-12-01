// K02 slice 6h (#17) misconception rules: balance riddles with two kinds of things (PUZ.05,
// alg.balance) (03 §7.2). All answer rules; 1 crab = k shells, the question m crabs + n shells.
// - MC.riddle-counted-things: the things on the pan counted (m + n), not weighed.
// - MC.riddle-clue-number: the clue's number given back (k).
// - MC.riddle-loose-forgotten: the crabs swapped for shells but the loose shells left out (m·k).
// When two predictions are one number (m = 1 makes m·k = k; k = 2, m = n = 1 makes m + n = m·k),
// the library's priority picks one feedback: loose-forgotten, then counted-things, then clue.

import type { GeneratedItem, ResponseValue } from '@number-island/shared';
import { riddleOf } from '../../generators/alg/balance';
import { type MisconceptionRule, sameResponse } from '../rules';

const answerRule = (
  id: string,
  predict: (r: { k: number; m: number; n: number }) => number,
): MisconceptionRule => {
  const value = (item: GeneratedItem): ResponseValue | null => {
    const r = riddleOf(item.params);
    return r ? { kind: 'number', value: predict(r) } : null;
  };
  return {
    id,
    kind: 'answer',
    applies: (item) => riddleOf(item.params) !== null,
    predict: value,
    match(item, response) {
      const p = value(item);
      return p !== null && sameResponse(p, response);
    },
  };
};

export const riddleCountedThings = answerRule('riddleCountedThings', (r) => r.m + r.n);
export const riddleClueNumber = answerRule('riddleClueNumber', (r) => r.k);
export const riddleLooseForgotten = answerRule('riddleLooseForgotten', (r) => r.m * r.k);

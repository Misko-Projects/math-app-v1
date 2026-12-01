// MC.groups-added (03 §7.2, #17 slice 6f), answer: on a two-step story with × or ÷ (story.twostep,
// MDA.20) the child adds or takes away where the story multiplies or shares: "4 bags of 6 shells,
// gives away 5" → 4 + 6 − 5 = 5; "finds 6 more of 30, shares them into 4 bags" → 36 − 4 = 32.
// story.twostep keeps one route to the key for these stories, so the buggy number is never the
// answer; it fires only where it is also not the first step's result (MC.first-step-only's).

import type { GeneratedItem, ResponseValue } from '@number-island/shared';
import { MULDIV_OPS, twoStep } from '../../generators/story/twostep';
import type { MisconceptionRule } from '../rules';
import { responseWith, rewritesAsked } from './asked';

/** The number the child gives who adds (× first) or takes away (÷ second) instead. */
export function groupsAddedAnswer(item: GeneratedItem): number | null {
  if (typeof item.params.ops !== 'string' || !MULDIV_OPS.includes(item.params.ops)) return null;
  const s = twoStep(item.params);
  const v = s.ops[0] === '×' ? (s.ops[1] === '+' ? s.a + s.b + s.c : s.a + s.b - s.c) : s.r1 - s.c;
  return v >= 0 && v !== s.result && v !== s.r1 ? v : null;
}

export const groupsAdded: MisconceptionRule = {
  id: 'groupsAdded',
  kind: 'answer',
  applies: (item) => groupsAddedAnswer(item) !== null,
  predict(item): ResponseValue | null {
    const v = groupsAddedAnswer(item);
    return v === null ? null : responseWith(item, [v]);
  },
  match(item, r) {
    const v = groupsAddedAnswer(item);
    if (v === null) return false;
    const s = twoStep(item.params);
    return rewritesAsked(item, r, (want, got) => want === s.result && got === v);
  },
};

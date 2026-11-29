// MC.area-perimeter-swap (03 §7.2): gives the perimeter for the area, or the area for the
// perimeter. Answer: a typed number on an item that asks a shape's area (`ask: 'area'`) equal to
// that SAME shape's perimeter, or on one that asks its perimeter (`ask: 'perimeter'`) equal to its
// area; mea.area and mea.perimeter derive both (`area`/`result` and `perimeter`). The rule
// predicts nothing when the two measures are equal (a 4 × 4 square, a 3 × 6 rectangle: the swap
// would be the right answer), when the shape has no area in squares (a `poly` fence, area 0), and
// on items that ask neither (a missing side, a design).

import type { GeneratedItem, ResponseValue } from '@number-island/shared';
import { type MisconceptionRule, sameResponse } from '../rules';

function predict(item: GeneratedItem): ResponseValue | null {
  const a = item.answer;
  if (a.kind !== 'number') return null;
  const ask = item.params.ask;
  const other =
    ask === 'area'
      ? Number(item.params.perimeter ?? 0)
      : ask === 'perimeter'
        ? Number(item.params.area ?? 0)
        : 0;
  if (!(other > 0) || other === a.value) return null;
  return { kind: 'number', value: other };
}

export const areaPerimeterSwap: MisconceptionRule = {
  id: 'areaPerimeterSwap',
  kind: 'answer',
  predict,
  match(item, r) {
    const buggy = predict(item);
    return buggy !== null && sameResponse(buggy, r);
  },
};

// What a Practice Pier request delivered (#364, 05 §4): read from the request's committed end,
// never from what its card promised. Framework-free.
//
// Two different things come out of a request. Goods (materials) are written by the runner's
// `finish()` as `material.produced` and go to the Storehouse; `summary.materials` is that event's
// amount. Decor is granted only by a request played to its end (`../decorGrant`, before the
// summary is out) and goes to the island. Task progress is neither, and is drawn as beads.

import type { NarrationKey, Recipe } from '@number-island/shared';
import { dealMaterials, type RequestSummary } from '@/runner/TaskRunner';

/** One product and how many of it there are (always at least one). */
export interface Goods {
  id: string;
  n: number;
}

export interface Delivery {
  goods: Goods[];
  /** The decor ids this request granted. */
  decor: readonly string[];
}

const goodsOf = (materials: Recipe): Goods[] =>
  Object.entries(materials).flatMap(([id, n]) => (n && n > 0 ? [{ id, n }] : []));

/** The goods made so far: what the request would write if it ended now. */
export const goodsMade = (reward: Recipe, materialEarned: number): Goods[] =>
  goodsOf(dealMaterials(reward, materialEarned));

export const countGoods = (goods: readonly Goods[]): number =>
  goods.reduce((sum, g) => sum + g.n, 0);

export function deliveryOf(
  summary: Pick<RequestSummary, 'reason' | 'materials'>,
  /** The decor the request offered. */
  decor: readonly string[] | undefined,
): Delivery {
  return {
    goods: goodsOf(summary.materials),
    decor: summary.reason === 'complete' ? (decor ?? []) : [],
  };
}

/** The summary's line: where what was made goes; with nothing made, only that the work is done. */
export function deliveryLine({ goods, decor }: Delivery): NarrationKey {
  const n = countGoods(goods);
  if (n > 0 && decor.length > 0) return 'ui.pier.both';
  if (n > 0) return n === 1 ? 'ui.pier.stored-one' : 'ui.pier.stored';
  return decor.length > 0 ? 'ui.puzzle.done' : 'ui.pier.done';
}

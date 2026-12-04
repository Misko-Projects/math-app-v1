// What each unit of a Builder's Yard request pays, in the order it is paid (04 §6.3: one unit per
// item, alternating the workshop's two products). The runner deals the reward (`dealMaterials`);
// this reads that same deal, never a copy of its rule, so tray place k always shows the product
// unit k really pays. Framework-free.

import type { Recipe } from '@number-island/shared';
import { dealMaterials } from '@/runner/TaskRunner';

/** The yard's two products. */
export type YardProduct = 'glass' | 'beam';

export const isYardProduct = (id: string): id is YardProduct => id === 'glass' || id === 'beam';

/**
 * The product of each unit of `reward`, in pay order: the unit the k-th rise of `materialEarned`
 * pays is `payOrder(reward)[k]`. A product other than glass or beam (none is planned here) is left
 * out, so the tray never draws a piece it cannot show truthfully.
 */
export function payOrder(reward: Recipe): YardProduct[] {
  const total = Object.values(reward).reduce<number>((sum, n) => sum + (n ?? 0), 0);
  const out: YardProduct[] = [];
  let before: Recipe = {};
  for (let k = 1; k <= total; k += 1) {
    const now = dealMaterials(reward, k);
    const paid = Object.keys(now).find(
      (id) => (now[id as keyof Recipe] ?? 0) > (before[id as keyof Recipe] ?? 0),
    );
    if (paid !== undefined && isYardProduct(paid)) out.push(paid);
    before = now;
  }
  return out;
}

/** How many of each product a list of units holds. */
export function countProducts(units: readonly YardProduct[]): Record<YardProduct, number> {
  return {
    glass: units.filter((u) => u === 'glass').length,
    beam: units.filter((u) => u === 'beam').length,
  };
}

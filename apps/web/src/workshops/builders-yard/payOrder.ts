// The Builder's Yard's two products, in pay order (04 §6.3): the shared rule (`../play/payOrder`,
// which reads the runner's own deal) for glass and beams. Framework-free.

import type { Recipe } from '@number-island/shared';
import { countProducts as count, payOrder as order } from '../play/payOrder';

/** The yard's two products. */
export type YardProduct = 'glass' | 'beam';

export const isYardProduct = (id: string): id is YardProduct => id === 'glass' || id === 'beam';

/** The product of each unit of `reward`, in pay order (`../play/payOrder`). */
export const payOrder = (reward: Recipe): YardProduct[] => order(reward, isYardProduct);

/** How many of each product a list of units holds. */
export const countProducts = (units: readonly YardProduct[]): Record<YardProduct, number> =>
  count(units, ['glass', 'beam']);

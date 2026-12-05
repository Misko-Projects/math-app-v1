// What each unit of a two-product workshop's request pays, in the order it is paid (04 §6.3: one
// unit per item, alternating the workshop's two products): glass and beams at the Builder's Yard
// (W10), rope and flags at the Weigh Station & Lookout (W11). The runner deals the reward
// (`dealMaterials`); this reads that same deal, never a copy of its rule, so tray place k always
// shows the product unit k really pays. With it, which task paid which unit (`PaidLedger`) and what
// the place shows for the moment on screen (`viewFor`). Framework-free.

import type { Recipe } from '@number-island/shared';
import { dealMaterials } from '@/runner/TaskRunner';
import type { SceneMoment } from './RequestPlay';

/**
 * The product of each unit of `reward`, in pay order: the unit the k-th rise of `materialEarned`
 * pays is `payOrder(reward, isProduct)[k]`. A product the workshop does not make (none is planned)
 * is left out, so the tray never draws a piece it cannot show truthfully.
 */
export function payOrder<P extends string>(
  reward: Recipe,
  isProduct: (id: string) => id is P,
): P[] {
  const total = Object.values(reward).reduce<number>((sum, n) => sum + (n ?? 0), 0);
  const out: P[] = [];
  let before: Recipe = {};
  for (let k = 1; k <= total; k += 1) {
    const now = dealMaterials(reward, k);
    const paid = Object.keys(now).find(
      (id) => (now[id as keyof Recipe] ?? 0) > (before[id as keyof Recipe] ?? 0),
    );
    if (paid !== undefined && isProduct(paid)) out.push(paid);
    before = now;
  }
  return out;
}

/** How many of each product a list of units holds. */
export function countProducts<P extends string>(
  units: readonly P[],
  products: readonly P[],
): Record<P, number> {
  const out = {} as Record<P, number>;
  for (const p of products) out[p] = units.filter((u) => u === p).length;
  return out;
}

/** The unit the latest rise of `materialEarned` paid, and the task whose answer paid it. */
export interface PaidUnit {
  key: string | number;
  unit: number;
}

/** Which task paid which unit: written by the flight when `materialEarned` rises. */
export interface PaidLedger {
  get(): PaidUnit | null;
  set(next: PaidUnit | null): void;
  subscribe(listener: () => void): () => void;
}

export function createPaidLedger(): PaidLedger {
  let paid: PaidUnit | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => paid,
    set(next) {
      if (next?.key === paid?.key && next?.unit === paid?.unit) return;
      paid = next;
      for (const f of listeners) f();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** What the place's product moment shows: a product made, or the one the next place waits for. */
export type PaidView<P extends string> = null | { product: P; made: boolean };

/**
 * The product moment for the moment on screen: after a right answer that paid a unit, that unit's
 * product made; after a wrong first try or a missed lesson turn, the product the next place waits
 * for, not made (nothing when the tray is full); otherwise nothing (before an answer, or a right
 * answer that paid nothing, such as a lesson turn).
 */
export function viewFor<P extends string>(
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>,
  order: readonly P[],
  paid: PaidUnit | null,
  lit: number,
): PaidView<P> {
  if (!moment.given || order.length === 0) return null;
  // A full tray (a right warm-up can pay a unit, so it can fill before the last item) has no
  // next place: nothing waits.
  const waiting = (): PaidView<P> => {
    const product = order[lit];
    return product ? { product, made: false } : null;
  };
  if (!moment.cue) return moment.missed ? waiting() : null;
  if (moment.cue.kind !== 'right') return waiting();
  if (!paid || paid.key !== moment.key) return null;
  const product = order[paid.unit];
  return product ? { product, made: true } : null;
}

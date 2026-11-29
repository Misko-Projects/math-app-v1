// K02 slice 6b (03 §7.2):
// - MC.elapsed-hundred: finds elapsed time by subtracting the clock readings as numbers, as if an
//   hour had 100 minutes: 3:50 to 4:10 → 410 − 350 = 60. On time.elapsed duration items that cross
//   the hour: the number typed on the pad, or the total typed on the timeline (after hopping to
//   the end), equals that difference.
// - MC.change-is-price: gives the price as the change (65¢ paid with a dollar → 65¢). On
//   money.coins change items: coins totalling the price on make-change, or the price typed as the
//   total jump on the count-up line.
// Null whenever the buggy answer equals the right one.

import type { GeneratedItem, ResponseValue } from '@number-island/shared';
import { ALL_COINS, fewestPieces, PIECE_CENTS } from '../../formats/money';
import { changeHops } from '../../generators/money/change';
import { elapsedHops, hundredDifference } from '../../generators/time/elapsed';
import type { MisconceptionRule } from '../rules';

const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);

/** The number typed for a duration or change item: the pad's number, or the line's total. */
function typedValue(item: GeneratedItem, r: ResponseValue): number | null {
  const w = item.widget;
  if (w.format === 'number-pad') return r.kind === 'number' ? r.value : null;
  if (w.format === 'number-line-jump') return r.kind === 'state' ? num(r.value.value) : null;
  return null;
}

function hundredPredict(item: GeneratedItem): number | null {
  const p = item.params;
  const h = num(p.h);
  const m = num(p.m);
  const minutes = num(p.minutes);
  if (h === null || m === null || minutes === null || p.unknown !== 'duration') return null;
  if (m + minutes <= 60) return null;
  const v = hundredDifference(h, m, minutes);
  return v === minutes ? null : v;
}

export const elapsedHundred: MisconceptionRule = {
  id: 'elapsedHundred',
  kind: 'answer',
  // Only a duration is found by subtracting readings; finding a start or an end on the clock is not.
  applies: (item) => item.params.unknown === 'duration',
  predict: (item) => {
    const v = hundredPredict(item);
    if (v === null) return null;
    if (item.widget.format === 'number-pad') return { kind: 'number', value: v };
    // On the timeline: the right hops to the end dot, then the difference typed.
    const m = num(item.params.m) ?? 0;
    const minutes = num(item.params.minutes) ?? 0;
    return { kind: 'state', value: { jumps: elapsedHops(m, minutes), value: v } };
  },
  match: (item, r) => {
    const v = hundredPredict(item);
    return v !== null && typedValue(item, r) === v;
  },
};

function pricePredict(item: GeneratedItem): number | null {
  const w = item.widget;
  if (item.params.mode !== 'change') return null;
  const price =
    w.format === 'make-change' ? w.price : w.format === 'number-line-jump' ? w.start : null;
  const paid =
    w.format === 'make-change' ? w.paid : w.format === 'number-line-jump' ? w.target : undefined;
  if (price === null || paid === undefined || price === paid - price) return null;
  return price;
}

/** The fewest coins (no bills) that make `cents`, as a response's coins; null past a tray of 5. */
function priceCoins(cents: number): Record<string, number> | null {
  const n = fewestPieces(cents, ALL_COINS);
  if (n === null || n > 5) return null;
  const out: Record<string, number> = {};
  let left = cents;
  for (const k of ['quarter', 'dime', 'nickel', 'penny'] as const) {
    const c = Math.floor(left / PIECE_CENTS[k]);
    if (c > 0) out[k] = c;
    left -= c * PIECE_CENTS[k];
  }
  return out;
}

/** The cents of a make-change response's coins. */
function coinsCents(r: ResponseValue): number | null {
  if (r.kind !== 'state' || typeof r.value.coins !== 'object' || r.value.coins === null)
    return null;
  let total = 0;
  for (const [k, n] of Object.entries(r.value.coins as Record<string, unknown>)) {
    const each = PIECE_CENTS[k as keyof typeof PIECE_CENTS];
    if (each === undefined || typeof n !== 'number') return null;
    total += each * n;
  }
  return total;
}

export const changeIsPrice: MisconceptionRule = {
  id: 'changeIsPrice',
  kind: 'answer',
  applies: (item) => item.params.mode === 'change',
  predict: (item) => {
    const price = pricePredict(item);
    const w = item.widget;
    if (price === null) return null;
    if (w.format === 'make-change') {
      // The price in the fewest coins, when the tray could hold them.
      const coins = priceCoins(price);
      return coins ? { kind: 'state', value: { coins } } : null;
    }
    if (w.format !== 'number-line-jump' || w.target === undefined) return null;
    return { kind: 'state', value: { jumps: changeHops(w.start, w.target) ?? [], value: price } };
  },
  match: (item, r) => {
    const price = pricePredict(item);
    if (price === null) return false;
    if (item.widget.format === 'make-change') return coinsCents(r) === price;
    return typedValue(item, r) === price;
  },
};

// K02 (#17) slice 7b: numbers below zero (CMP.14).
// - MC.negative-mirror (negativeMirror): a number below zero taken as the number as far above it,
//   counting from zero the wrong way: −4 planted or read as 4 (number-line-place `place` and
//   `read`), and one hop from a number below zero taken the wrong way: one less than −3 → −2
//   (a `cross: zero` jump, `next`).
// - MC.negative-order (negativeOrder): "which is colder?" answered with the warmer one, −7 taken
//   as warmer than −2 because 7 is more than 2 (the flag planted on target + warmer).
// - MC.zero-skipped (zeroSkipped): a hop that lands on 0 taken one past it (one less than 1 → −1).

import type { GeneratedItem, ResponseValue } from '@number-island/shared';
import type { MisconceptionRule } from '../rules';
import { responseWith, rewritesAsked } from './asked';

/** A number-line-place `place` item and where the slip plants the flag; null if none. */
function placeSlip(item: GeneratedItem, which: 'mirror' | 'order'): number | null {
  const w = item.widget;
  if (w.format !== 'number-line-place' || w.mode !== 'place' || w.min >= 0) return null;
  const warmer = typeof item.params.warmer === 'number' ? item.params.warmer : 0;
  if (which === 'order') return warmer > 0 ? w.target + warmer : null;
  if (warmer > 0 || w.target >= 0) return null;
  return -w.target <= w.max ? -w.target : null;
}

/** Whether a placement response lands at `at` within the item's tolerance. */
function placedAt(item: GeneratedItem, r: ResponseValue, at: number): boolean {
  const a = item.answer;
  if (a.kind !== 'placement' || r.kind !== 'placement') return false;
  return Math.abs(r.value - at) <= a.tolerance;
}

/** A one-hop jump below zero (count.sequence `cross: zero`): start, hop and landing. */
function hop(item: GeneratedItem): { start: number; dir: number; land: number } | null {
  const w = item.widget;
  if (w.format !== 'number-line-jump' || w.goal !== 'next' || w.min >= 0) return null;
  const dir = (w.allowedJumps[0] ?? 0) < 0 ? -1 : 1;
  return { start: w.start, dir, land: w.start + dir };
}

/** A typed number on a line below zero: number-line-place `read`, its target. */
function readBelow(item: GeneratedItem): number | null {
  const w = item.widget;
  return w.format === 'number-line-place' && w.mode === 'read' && w.target < 0 ? w.target : null;
}

/** A rule over the typed or planted number, from the slip each item kind can make. */
function lineRule(
  id: string,
  place: 'mirror' | 'order' | null,
  typed: (item: GeneratedItem) => { want: number; slip: number } | null,
): MisconceptionRule {
  const typedSlip = (item: GeneratedItem) => {
    const s = typed(item);
    return s && s.slip !== s.want ? s : null;
  };
  return {
    id,
    kind: 'answer',
    applies: (item) =>
      (place !== null && placeSlip(item, place) !== null) || typedSlip(item) !== null,
    predict(item) {
      const at = place !== null ? placeSlip(item, place) : null;
      if (at !== null) return { kind: 'placement', value: at };
      const s = typedSlip(item);
      return s ? responseWith(item, [s.slip]) : null;
    },
    match(item, r) {
      const at = place !== null ? placeSlip(item, place) : null;
      if (at !== null) return placedAt(item, r, at);
      const s = typedSlip(item);
      return (
        s !== null && rewritesAsked(item, r, (want, given) => want === s.want && given === s.slip)
      );
    },
  };
}

export const negativeMirror = lineRule('negativeMirror', 'mirror', (item) => {
  const read = readBelow(item);
  if (read !== null) return { want: read, slip: -read };
  const h = hop(item);
  return h && h.start < 0 ? { want: h.land, slip: h.start - h.dir } : null;
});

export const negativeOrder = lineRule('negativeOrder', 'order', () => null);

export const zeroSkipped = lineRule('zeroSkipped', null, (item) => {
  const h = hop(item);
  return h && h.land === 0 ? { want: 0, slip: h.dir } : null;
});

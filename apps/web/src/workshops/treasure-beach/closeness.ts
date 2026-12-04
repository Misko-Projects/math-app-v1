// What Treasure Beach's dig shows (05 §4 W4: "the dig shows hot/cold closeness"), from the item's
// widget and the answer the checker got (`SceneMoment.given`), never from the widget on screen.
//
// Only a number-line-place item has a distance: where the child put the flag (`place`), the number
// they read off the line (`read`), or the benchmark they chose (`closer`, the rounding items among
// them). The answer is the engine's own (`numberLineAnswer`, the one the generators build and the
// checker judges), so its tolerance `t` is the checker's:
//
// - found: the checker accepted the answer (the scene shows the treasure dug up);
// - hot: within 2u of the treasure, warm: within 4u, cool: beyond, where u is the checker's
//   tolerance (a read item, judged exactly, warms by half a tick instead).
// - A wrong benchmark is warm when the treasure was near the middle of the two (within a fifth of
//   half the gap), else cool: a close call reads warmer than a far one.
//
// The scene never shows where the treasure is, and no direction: the feedback flow's hints keep
// that. Compare and order items have no distance: the scene opens a chest or leaves it shut.

import { numberLineAnswer } from '@number-island/engine/shell';
import type { NumberLinePlaceConfig, ResponseValue, WidgetConfig } from '@number-island/shared';

export type Warmth = 'found' | 'hot' | 'warm' | 'cool';

/** Warmth steps, coolest first; `rays(w)` rings of felt rays show round the dig. */
export const WARMTH: readonly Warmth[] = ['cool', 'warm', 'hot', 'found'];

export interface Dig {
  warmth: Warmth;
  /** Distance from the treasure, in the line's own units (for tests and the label). */
  distance: number;
  /** The checker's tolerance, in the line's units (0 when judged exactly). */
  tolerance: number;
  /** The warmth unit: the tolerance, or half a tick for an item judged exactly. */
  unit: number;
}

const round6 = (v: number) => Number(v.toFixed(6));

/** The warmth unit of a line judged exactly: half a tick, else a fortieth of the line. */
function exactUnit(c: NumberLinePlaceConfig): number {
  return (c.ticksEvery ?? (c.max - c.min) / 20) / 2;
}

/**
 * The dig a number-line-place answer makes, or null for any other widget or an answer of another
 * kind. Found exactly when the checker's own rule accepts it.
 */
export function digOf(widget: WidgetConfig, response: ResponseValue): Dig | null {
  if (widget.format !== 'number-line-place') return null;
  const answer = numberLineAnswer(widget);
  if (answer.kind === 'choice') {
    if (response.kind !== 'choice' || !widget.benchmarks) return null;
    const [b0, b1] = widget.benchmarks;
    const chosen = response.id === 'b0' ? b0 : b1;
    const distance = Math.abs(chosen - widget.target);
    if (response.id === answer.id) return { warmth: 'found', distance, tolerance: 0, unit: 0 };
    const half = Math.abs(b1 - b0) / 2;
    const fromMiddle = Math.abs(widget.target - (b0 + b1) / 2);
    return {
      warmth: fromMiddle <= half / 5 ? 'warm' : 'cool',
      distance,
      tolerance: 0,
      unit: half / 5,
    };
  }
  let given: number;
  if (answer.kind === 'placement' && response.kind === 'placement') given = response.value;
  else if (answer.kind === 'number' && response.kind === 'number') given = response.value;
  else return null;
  const tolerance = answer.kind === 'placement' ? answer.tolerance : (answer.tolerance ?? 0);
  const distance = round6(Math.abs(given - answer.value));
  const unit = tolerance > 0 ? tolerance : exactUnit(widget);
  const warmth: Warmth =
    distance <= tolerance
      ? 'found'
      : distance <= 2 * unit
        ? 'hot'
        : distance <= 4 * unit
          ? 'warm'
          : 'cool';
  return { warmth, distance, tolerance, unit };
}

/** Rings of felt rays round the dig: three for hot, two for warm, one for cool. */
export function rays(w: Warmth): number {
  return w === 'hot' ? 3 : w === 'warm' ? 2 : w === 'cool' ? 1 : 0;
}

/**
 * What the beach shows for the moment on screen. A number-line item answered: the dig (found when
 * the checker said right, whatever the arithmetic: the scene never disagrees with the checker).
 * Any other item answered: the chest opens for a right answer and stays shut for a wrong one.
 * Nothing answered yet: null.
 */
export type BeachView = { kind: 'dig'; dig: Dig } | { kind: 'chest'; open: boolean } | null;

export function beachView(
  given: { widget: WidgetConfig; response: ResponseValue } | null,
  right: boolean | null,
): BeachView {
  if (!given || right === null) return null;
  const dig = digOf(given.widget, given.response);
  if (!dig) return { kind: 'chest', open: right };
  if (right) return { kind: 'dig', dig: { ...dig, warmth: 'found' } };
  // A refused answer is never shown as found (it cannot be: the test proves the rule is the
  // checker's); at worst it reads hot.
  return { kind: 'dig', dig: dig.warmth === 'found' ? { ...dig, warmth: 'hot' } : dig };
}

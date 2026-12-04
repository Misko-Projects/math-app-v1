// The answer of a number-line-place item (03 §5.5) from its widget alone. The generators build
// their answer with it (`generators/numberline/line.ts` re-exports it), and the app reads it from
// the shell entry: Treasure Beach (#28 W4) shows how close an answer came against the same
// tolerance the checker uses. A pure function of the config; it imports only types.

import type { AnswerSpec, NumberLinePlaceConfig } from '@number-island/shared';

/**
 * The placement answer (03 §5.5): half a tick when snapping to ticks, else
 * max(1, 5% of the range).
 */
export function placementAnswer(c: NumberLinePlaceConfig): AnswerSpec {
  const tolerance =
    c.snap === 'tick' && c.ticksEvery !== null
      ? c.ticksEvery / 2
      : Math.max(1, 0.05 * (c.max - c.min));
  return { kind: 'placement', value: c.target, min: c.min, max: c.max, tolerance };
}

/**
 * `read` the marked number exactly, `closer` the benchmark nearer the target (the second one at
 * the halfway point), `place` the placement within `placementAnswer`'s tolerance.
 */
export function numberLineAnswer(c: NumberLinePlaceConfig): AnswerSpec {
  if (c.mode === 'read') return { kind: 'number', value: c.target };
  if (c.mode === 'closer' && c.benchmarks) {
    const [b0, b1] = c.benchmarks;
    return { kind: 'choice', id: Math.abs(c.target - b0) < Math.abs(b1 - c.target) ? 'b0' : 'b1' };
  }
  return placementAnswer(c);
}

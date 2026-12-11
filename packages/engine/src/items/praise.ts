// The praise line of a right answer (03 §5.7, #34): one of the six `fb.correct.*` clips, chosen
// among those that fit the item, by its seed. Pure and deterministic.
//
// | key          | words                          | fits                                  |
// |--------------|--------------------------------|---------------------------------------|
// | fb.correct.1 | "You did it!"                  | every item                            |
// | fb.correct.2 | "Yes! You counted carefully."  | counting formats only                 |
// | fb.correct.3 | "That's it! Great thinking."   | every item                            |
// | fb.correct.4 | "Yes! You kept trying."        | a right answer after a wrong try only |
// | fb.correct.5 | "You got it! Nice work."       | every item                            |
// | fb.correct.6 | "Hooray! That's right."        | every item                            |
//
// Strategy praise (`fb.praise.*`) replaces this line in the runner when a strategy shows.

import type { ItemFormat, NarrationKey } from '@number-island/shared';

/**
 * The formats where the child counts things out one by one, so "You counted carefully" fits.
 * Dot-flash is not here: it is seeing a quantity at a glance, not counting.
 */
export const COUNTING_PRAISE_FORMATS: readonly ItemFormat[] = [
  'tap-count',
  'make-set',
  'tenframe-fill',
  'coin-count',
];

const GENERAL = [1, 3, 5, 6] as const;
const COUNTING = [1, 2, 3, 5, 6] as const;
const KEPT_TRYING = 4;

const pick = <T>(list: readonly T[], seed: number): T =>
  list[((seed % list.length) + list.length) % list.length] as T;

/**
 * The praise line for a right answer on try `attemptNo` (1 = first try) of an item of `format`
 * with `seed`. A first try never hears "You kept trying". A later try hears it about half of the
 * time (by seed), so a child who often needs a second try still hears different lines.
 */
export function praiseKey(format: ItemFormat, seed: number, attemptNo = 1): NarrationKey {
  const fits = COUNTING_PRAISE_FORMATS.includes(format) ? COUNTING : GENERAL;
  if (attemptNo > 1) {
    const s = Math.trunc(seed);
    const n = ((s % 2) + 2) % 2 === 0 ? KEPT_TRYING : pick(fits, Math.floor(s / 2));
    return `fb.correct.${n}`;
  }
  return `fb.correct.${pick(fits, Math.trunc(seed))}`;
}

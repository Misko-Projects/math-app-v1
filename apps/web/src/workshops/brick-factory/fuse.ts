// What the Brick Factory shows for an answer (05 §4 W5: ten clay units fuse into a rod, ten rods
// into a pallet; a rod is traded for ten units to "borrow"). Framework-free.
//
// Only the item's own numbers decide the fuses and trades (`regroupingOf`, from the engine's shell
// entry, so the workshop chunk stays clear of the item core): an addition that carries fuses, a
// subtraction that borrows trades, a regrouping of pieces fuses or trades as it does; an order
// that does not regroup shows none. They show only once the checker accepted the answer: shown
// after a miss, they would tell the child how the sum works out. A wrong answer, or a lesson
// turn answered wrong, shows the clay lump instead, the same whatever the answer was.

import { type RegroupStep, regroupingOf } from '@number-island/engine/shell';
import type { WidgetConfig } from '@number-island/shared';

export type FactoryView =
  | null
  /** A right answer: the brick, and the fuses and trades the item's numbers make (maybe none). */
  | { kind: 'made'; steps: RegroupStep[] }
  /** A wrong answer: the clay slumps back into a lump. */
  | { kind: 'lump' };

export function factoryView(
  given: { widget: WidgetConfig } | null,
  right: boolean,
): FactoryView {
  if (!given) return null;
  return right ? { kind: 'made', steps: regroupingOf(given.widget) } : { kind: 'lump' };
}

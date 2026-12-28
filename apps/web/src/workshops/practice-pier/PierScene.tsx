// What the Practice Pier draws around the shared workshop screen (#364; 05 §4), without the runner
// or the store: a plain felt bench under the mat, with the friend who asked and the request's
// progress beads (how many questions are done).
//
// No goods are drawn here. They are written once, when the request ends (`TaskRunner.finish`), so
// until then nothing on screen says that anything was made or delivered; the summary shows it
// (`./PierParade`). The footer keeps its height (28 px), so the widget's room is unchanged.

import type { NarrationKey, ResidentDef } from '@number-island/shared';
import {
  materialArtFor,
  Pebbling,
  pebblingFromResident,
  useNarrationText,
} from '@number-island/ui';
import { Beads } from '../play/PlayScreen';
import type { Goods } from './delivery';
import './pier.css';

/** A product as it is drawn and named: its kit art and its name's narration key. */
export interface ProductLook {
  id: string;
  art: string;
  name: string;
}

const BENCH_FRIEND = 40;

/** "planks: 3, glass: 2": right for any count, one included. */
export function useGoodsLabel(
  products: readonly ProductLook[],
): (goods: readonly Goods[]) => string {
  const t = useNarrationText();
  return (goods) =>
    goods
      .map(({ id, n }) => {
        const name = products.find((p) => p.id === id)?.name;
        return `${name ? t(name as NarrationKey) : id}: ${n}`;
      })
      .join(', ');
}

export function ProductPiece({
  id,
  products,
  size,
}: {
  id: string;
  products: readonly ProductLook[];
  size: number;
}) {
  const Art = materialArtFor(products.find((p) => p.id === id)?.art ?? '');
  return Art ? <Art size={size} /> : null;
}

/** The friend who asked, named for a screen reader. */
export function Friend({
  resident,
  size,
  pose,
}: {
  resident: ResidentDef;
  size: number;
  pose: 'idle' | 'cheer';
}) {
  return (
    <span
      role="img"
      aria-label={resident.name}
      className="flex-none leading-[0]"
      data-testid="pier-friend"
      data-resident={resident.id}
    >
      <Pebbling {...pebblingFromResident(resident)} size={size} pose={pose} />
    </span>
  );
}

export function PierBottom({
  done,
  total,
  friend,
  cheer,
}: {
  done: number;
  total: number;
  friend: ResidentDef | undefined;
  /** A right answer is on screen. */
  cheer: boolean;
}) {
  return (
    <div
      // 44 px in the footer's 28, moved down: 8 px clear of the mat (its look-again ring takes 6)
      // and 4 px clear of the screen's edge.
      className="ni-pier-bench -mt-1 -mb-3 flex h-11 flex-none items-center gap-4 px-5"
      data-testid="pier-bench"
    >
      {friend ? (
        <Friend resident={friend} size={BENCH_FRIEND} pose={cheer ? 'cheer' : 'idle'} />
      ) : null}
      <Beads done={done} total={total} />
    </div>
  );
}

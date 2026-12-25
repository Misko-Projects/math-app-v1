// What the Practice Pier draws around the shared workshop screen (#364; 05 §4), without the runner
// or the store: the friend who asked, at a plain felt bench, with what has been made for them.
//
// The footer keeps its height (28 px), so the widget's room is exactly what it was. On the left:
// the request's progress beads (how many questions are done). On the right: the bench, with the
// friend and one piece per unit made so far. The bench has no empty places: beads count questions,
// pieces count goods, and a piece is there only once a right answer has made it. A request that
// makes no goods (decor only) has the friend and the bench alone.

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

/** A piece on the bench, px (06 §4: a counted piece is at least 22 px). */
const BENCH_PIECE = 30;
const BENCH_FRIEND = 44;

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
  goods,
  products,
  cheer,
}: {
  done: number;
  total: number;
  friend: ResidentDef | undefined;
  /** Made so far (`goodsMade`). */
  goods: readonly Goods[];
  products: readonly ProductLook[];
  /** A right answer is on screen. */
  cheer: boolean;
}) {
  const label = useGoodsLabel(products);
  return (
    <div className="flex w-full items-center justify-between gap-4">
      <Beads done={done} total={total} />
      <div
        className="ni-pier-bench -my-2.5 flex h-12 flex-none items-center gap-2 ps-3 pe-6"
        data-testid="pier-bench"
      >
        {friend ? (
          <Friend resident={friend} size={BENCH_FRIEND} pose={cheer ? 'cheer' : 'idle'} />
        ) : null}
        {goods.length > 0 ? (
          <div
            role="img"
            aria-label={label(goods)}
            className="flex items-center gap-2"
            data-testid="pier-goods"
          >
            {goods.map(({ id, n }) => (
              <span key={id} className="flex items-center gap-0.5" data-product={id} data-count={n}>
                {Array.from({ length: n }, (_, i) => (
                  <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: pieces have no identity beyond their place
                    key={i}
                    className="ni-pier-piece leading-[0]"
                    data-piece={id}
                  >
                    <ProductPiece id={id} products={products} size={BENCH_PIECE} />
                  </span>
                ))}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

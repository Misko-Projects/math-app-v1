// The end of a Practice Pier request (#364; 05 §4 rule 3): what it really made, and where each
// thing goes. On a felt panel (sky over the pier's boards) the friend who asked stands at the left;
// the goods lie in fives, one group per product, on the way to the felt Storehouse; a piece of
// decor the request granted stands apart, on the island's green. Only what the request's end wrote
// is drawn (`./delivery`): with no goods there is no Storehouse, with no decor no green, and with
// nothing at all the friend stands beside the finished beads. Decorative: the summary's buttons
// work from the first frame. Reduced motion: a still. Nothing moves past where it rests.

import type { ResidentDef } from '@number-island/shared';
import {
  BuildingArtView,
  decorArtFor,
  useNarrationText,
  useReducedMotion,
} from '@number-island/ui';
import { Beads } from '../play/PlayScreen';
import type { Delivery, Goods } from './delivery';
import { Friend, type ProductLook, ProductPiece, useGoodsLabel } from './PierScene';

const FIVE = 5;
/**
 * The sizes drawn on a low screen, px. On a taller one the panel is taller and `pier.css` draws
 * the same pictures larger (`--pier-friend`, `--pier-piece`, `--pier-decor`).
 */
const FRIEND = 76;
const PIECE = 40;
const DECOR = 68;

function GoodsGroup({ goods, products }: { goods: Goods; products: readonly ProductLook[] }) {
  const fives = Array.from({ length: Math.ceil(goods.n / FIVE) }, (_, g) =>
    Math.min(FIVE, goods.n - g * FIVE),
  );
  return (
    <div
      className="flex flex-wrap items-end justify-center gap-x-3 gap-y-0.5"
      data-product={goods.id}
      data-count={goods.n}
    >
      {fives.map((k, g) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fives have no identity beyond their place
        <div key={g} className="flex flex-none items-end" data-group={k}>
          {Array.from({ length: k }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: pieces have no identity beyond their place
            <span key={i} className="leading-[0]" data-piece={goods.id}>
              <ProductPiece id={goods.id} products={products} size={PIECE} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function PierParade({
  friend,
  delivery,
  decorArt,
  products,
  done,
  total,
}: {
  friend: ResidentDef | undefined;
  delivery: Delivery;
  /** The kit art of each piece of decor granted. */
  decorArt: readonly string[];
  products: readonly ProductLook[];
  /** The request's questions, drawn only when it made nothing. */
  done: number;
  total: number;
}) {
  const t = useNarrationText();
  const label = useGoodsLabel(products);
  const move = useReducedMotion() ? '' : 'ni-pier-deliver';
  const { goods } = delivery;
  const nothing = goods.length === 0 && decorArt.length === 0;
  return (
    <div
      className="ni-pier-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#7f9dbb]"
      data-testid="pier-parade"
    >
      <div className="ni-pier-panel__boards absolute inset-x-0 bottom-0 h-[26%]" />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),12rem)] items-end justify-center gap-4 px-6 pb-3">
        {/* The friend who asked. What they say about it belongs to them, here. */}
        {friend ? <Friend resident={friend} size={FRIEND} pose="cheer" /> : null}
        {nothing ? (
          <div className="mb-3 rounded-pill bg-paper px-4 py-2">
            <Beads done={done} total={total} />
          </div>
        ) : null}
        {goods.length > 0 ? (
          <div className="flex min-w-0 flex-1 items-end gap-4" data-testid="pier-stored">
            <div
              role="img"
              aria-label={label(goods)}
              className={`flex min-w-0 flex-1 flex-wrap items-end justify-center gap-x-5 gap-y-0.5 ${move}`}
              data-testid="pier-parade-goods"
            >
              {goods.map((g) => (
                <GoodsGroup key={g.id} goods={g} products={products} />
              ))}
            </div>
            <span
              role="img"
              aria-label={t('game.building.storehouse')}
              className="flex h-[4.75rem] flex-none [@media(min-height:44rem)]:h-28"
              data-part="storehouse"
            >
              <BuildingArtView id="storehouse" stage={1} size={200} className="h-full w-auto" />
            </span>
          </div>
        ) : null}
        {decorArt.length > 0 ? (
          <div
            role="img"
            aria-label={t('ui.puzzle.card')}
            className={`ni-pier-green relative flex flex-none items-end justify-center px-5 pb-2.5 ${move}`}
            data-testid="pier-parade-decor"
          >
            {decorArt.map((art, i) => {
              const Piece = decorArtFor(art);
              return Piece ? (
                // biome-ignore lint/suspicious/noArrayIndexKey: the same piece can be earned twice
                <span key={`${art}-${i}`} className="relative leading-[0]" data-decor-piece={art}>
                  <Piece size={DECOR} />
                </span>
              ) : null;
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// The request-complete parade (05 §4 rule 3) and the fuller picture of the yard: on the summary, a
// felt day panel (sky over the sawdust floor). The shed stands at the left (0.8 s); then the glass
// and the beams the request made go to the felt Storehouse at the right (about 2 s in all). They
// lie in two groups, the panes and then the beams, each piece drawn large enough to count, so a
// child sees how many of each at a glance (no digits). Nothing made: the shed and the Storehouse
// with nothing between. Decorative: the summary's buttons work throughout. Reduced motion: a
// still. Nothing moves past where it rests.

import { BuildingArtView, useNarrationText, useReducedMotion } from '@number-island/ui';
import type { YardProduct } from './payOrder';
import { productArt, Shed } from './YardScene';

const GROUP = 5;
/** A piece's art box on the summary (a pane is drawn about 40 px wide, a beam about 54). */
const PARADE_ART = 58;

/** One product's pieces, in fives. */
function ProductGroup({ product, n }: { product: YardProduct; n: number }) {
  const Piece = productArt(product);
  const fives = Array.from({ length: Math.ceil(n / GROUP) }, (_, g) =>
    Math.min(GROUP, n - g * GROUP),
  );
  return (
    <div
      className="flex flex-none items-end gap-2 max-[899px]:flex-col max-[899px]:items-center max-[899px]:gap-0"
      data-testid={`yard-parade-${product}`}
      data-count={n}
    >
      {fives.map((k, g) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fives have no identity beyond their place
        <div key={g} className="flex flex-none items-end" data-group={k}>
          {Array.from({ length: k }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: pieces have no identity beyond their place
            <span key={i} className="-mx-[3px] leading-[0]" data-parade-piece={product}>
              <Piece size={PARADE_ART} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function YardParade({ glass, beams }: { glass: number; beams: number }) {
  const narrationText = useNarrationText();
  const reduced = useReducedMotion();
  return (
    <div
      className="ni-yard-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#8fb0c4]"
      data-testid="yard-parade"
      data-glass={glass}
      data-beams={beams}
    >
      <div className="ni-yard-panel__floor absolute inset-x-0 top-[62%] bottom-0" />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),12rem)] items-end gap-3 ps-6 pe-4 pb-2">
        <div
          aria-hidden="true"
          className={`flex flex-none items-end ${reduced ? '' : 'ni-yard-arrive'}`}
          data-testid="yard-parade-shed"
        >
          <Shed size={58} />
        </div>
        <div className="flex min-w-0 flex-1 items-end justify-between gap-3">
          <div
            role="img"
            aria-label={narrationText('ui.yard.parade', { glass, beams })}
            className={`flex min-w-0 flex-1 items-end justify-center gap-6 max-[899px]:gap-3 ${reduced ? '' : 'ni-yard-store'}`}
            data-testid="yard-parade-made"
          >
            {glass > 0 ? <ProductGroup product="glass" n={glass} /> : null}
            {beams > 0 ? <ProductGroup product="beam" n={beams} /> : null}
          </div>
          <span className="relative flex h-[4.5rem] w-[7.875rem] flex-none" data-part="storehouse">
            <BuildingArtView
              id="storehouse"
              stage={1}
              size={126}
              className="absolute -bottom-[8px] left-0"
            />
          </span>
        </div>
      </div>
    </div>
  );
}

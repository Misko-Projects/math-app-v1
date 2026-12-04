// The request-complete parade (05 §4 rule 3) and the fuller picture of the Market: on the summary,
// a felt day panel (sky over the market square). The stall stands with its last island coin
// (0.8 s); then the island coins the request brought go along the square to the felt Storehouse at
// its end (about 2 s in all). The coins lie in a row, in fives, each drawn large enough to count.
// Decorative: the summary's buttons work throughout. Reduced motion: a still. A request that
// brought nothing shows the stall and the Storehouse. Nothing moves past where it rests.

import {
  type ArtProps,
  BuildingArtView,
  materialArt,
  useNarrationText,
  useReducedMotion,
} from '@number-island/ui';
import type { ComponentType } from 'react';
import { Stall } from './MarketScene';

const GROUP = 5;
/** The island coin's art box on the summary (its disc is about 41 px). */
const PARADE_ART = 62;

export function MarketParade({
  made,
  Coin = materialArt.coin,
}: {
  made: number;
  Coin?: ComponentType<ArtProps>;
}) {
  const narrationText = useNarrationText();
  const reduced = useReducedMotion();
  const groups = Array.from({ length: Math.ceil(made / GROUP) }, (_, g) =>
    Math.min(GROUP, made - g * GROUP),
  );
  return (
    <div
      className="ni-market-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#c4a06c]"
      data-testid="market-parade"
      data-made={made}
    >
      <div className="ni-market-panel__square absolute inset-x-0 top-[62%] bottom-0" />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),12rem)] items-end gap-3 ps-8 pe-4 pb-2">
        <div
          aria-hidden="true"
          className={`flex flex-none items-end ${reduced ? '' : 'ni-market-arrive'}`}
          data-testid="market-parade-stall"
        >
          <Stall coin={made > 0} size={72} Coin={Coin} />
        </div>
        <div className="flex min-w-0 flex-1 items-end justify-between gap-3">
          <div
            role="img"
            aria-label={narrationText('ui.market.parade', { n: made })}
            className={`flex min-w-0 flex-1 items-end justify-center gap-3 ${reduced ? '' : 'ni-market-store'}`}
            data-testid="market-parade-coins"
            data-coins={made}
          >
            {groups.map((n, g) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: groups have no identity beyond their place
              <div key={g} className="flex flex-none items-end" data-group={n}>
                {Array.from({ length: n }, (_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: coins have no identity beyond their place
                  <span key={i} className="-mx-[8px] leading-[0]" data-parade-coin={i}>
                    <Coin size={PARADE_ART} />
                  </span>
                ))}
              </div>
            ))}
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

// The request-complete parade (05 §4 rule 3) and the fuller picture of the beach: on the summary,
// a felt day panel (sky over the sand, grain and an even stitch like every felt surface). The crab
// stands by its chest, dug up and open (0.8 s); then the gems the request made go along the sand to
// the felt Storehouse at its end (about 2 s in all). The gems lie in a row, in fives, each drawn
// 40 px, so a child can count them. Decorative: the summary's buttons work throughout. Reduced
// motion: a still. A request that made no gem shows the chest shut and the Storehouse. Nothing
// moves past where it rests, so no frame of the motion is clipped by the panel.

import { BuildingArtView, Pebbling, useNarrationText, useReducedMotion } from '@number-island/ui';
import { FeltChest, FeltGem } from './BeachScene';

/** Gems to a group. */
const GROUP = 5;

export function BeachParade({ made }: { made: number }) {
  const narrationText = useNarrationText();
  const reduced = useReducedMotion();
  const groups = Array.from({ length: Math.ceil(made / GROUP) }, (_, g) =>
    Math.min(GROUP, made - g * GROUP),
  );
  return (
    <div
      className="ni-beach-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#c9a76a]"
      data-testid="beach-parade"
      data-made={made}
    >
      <div className="ni-beach-panel__sand absolute inset-x-0 top-[62%] bottom-0" />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),12rem)] items-end gap-3 ps-8 pe-4 pb-2">
        {/* The crab by its chest, dug up: open when a gem was made. */}
        <div
          aria-hidden="true"
          className={`flex flex-none items-end gap-1 ${reduced ? '' : 'ni-beach-arrive'}`}
          data-testid="beach-parade-chest"
        >
          <Pebbling species="crab" palette="coral" number={null} pose="idle" size={44} />
          <FeltChest open={made > 0} gems={Math.min(3, made)} size={64} />
        </div>
        <div className="flex min-w-0 flex-1 items-end justify-between gap-3">
          <div
            role="img"
            aria-label={narrationText('ui.beach.parade', { n: made })}
            className={`flex min-w-0 flex-1 items-end justify-center gap-4 ${reduced ? '' : 'ni-beach-store'}`}
            data-testid="beach-parade-gems"
            data-gems={made}
          >
            {groups.map((n, g) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: groups have no identity beyond their place
              <div key={g} className="flex flex-none items-end gap-1" data-group={n}>
                {Array.from({ length: n }, (_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: gems have no identity beyond their place
                  <FeltGem key={i} size={40} />
                ))}
              </div>
            ))}
          </div>
          {/* The building's drawing box has room round the art (about a quarter of its height):
              drawn 126 px wide (101 px tall), the Storehouse itself is 72 px or more, standing on
              the sand with its box's foot hanging into the panel's padding, inside the panel. */}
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

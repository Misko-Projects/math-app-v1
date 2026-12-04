// The request-complete parade (05 §4 rule 3) and the fuller picture of the garden: on the summary,
// a felt day panel (sky over the meadow). The potting shed stands with its last carrot (0.8 s);
// then the carrots the request grew go along the meadow to the felt Storehouse at its end (about
// 2 s in all). The carrots lie in a row, in fives, each drawn large enough to count. Decorative:
// the summary's buttons work throughout. Reduced motion: a still. A request that grew nothing
// shows the shed and the Storehouse. Nothing moves past where it rests.

import { BuildingArtView, useNarrationText, useReducedMotion } from '@number-island/ui';
import { Carrot, Shed } from './GardenScene';

const GROUP = 5;

export function GardenParade({ made }: { made: number }) {
  const narrationText = useNarrationText();
  const reduced = useReducedMotion();
  const groups = Array.from({ length: Math.ceil(made / GROUP) }, (_, g) =>
    Math.min(GROUP, made - g * GROUP),
  );
  return (
    <div
      className="ni-garden-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#9cb67a]"
      data-testid="garden-parade"
      data-made={made}
    >
      <div className="ni-garden-panel__meadow absolute inset-x-0 top-[62%] bottom-0" />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),12rem)] items-end gap-3 ps-8 pe-4 pb-2">
        <div
          aria-hidden="true"
          className={`flex flex-none items-end ${reduced ? '' : 'ni-garden-arrive'}`}
          data-testid="garden-parade-shed"
        >
          <Shed carrot={made > 0} size={72} />
        </div>
        <div className="flex min-w-0 flex-1 items-end justify-between gap-3">
          <div
            role="img"
            aria-label={narrationText('ui.garden.parade', { n: made })}
            className={`flex min-w-0 flex-1 items-end justify-center gap-4 ${reduced ? '' : 'ni-garden-store'}`}
            data-testid="garden-parade-carrots"
            data-carrots={made}
          >
            {groups.map((n, g) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: groups have no identity beyond their place
              <div key={g} className="flex flex-none items-end gap-0.5" data-group={n}>
                {Array.from({ length: n }, (_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: carrots have no identity beyond their place
                  <Carrot key={i} size={46} />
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

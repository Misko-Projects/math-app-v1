// The request-complete parade (05 §4 rule 3) and the fuller picture of the dock: on the summary,
// a felt day panel (sky over the water, grain and an even stitch like every felt surface). The
// Ten-Boat comes home with its crew of ten (1 s); then the planks it brought go along the felt pier
// (the foot band's own piece) to the felt Storehouse at its end (about 2 s in all). The planks lie
// stacked on the pier, five to a stack, each drawn 56 px long, so a child can count them.
// Decorative: the summary's buttons work throughout. Reduced motion: a still. A request that made
// no plank shows the boat home and the Storehouse. Nothing moves past where it rests, so no frame
// of the motion is clipped by the panel.

import { BuildingArtView, useNarrationText, useReducedMotion } from '@number-island/ui';
import { FlatPlank, TenBoat } from './DockScene';

/** Planks to a stack. */
const STACK = 5;

export function DockParade({ made }: { made: number }) {
  const narrationText = useNarrationText();
  const reduced = useReducedMotion();
  const stacks = Array.from({ length: Math.ceil(made / STACK) }, (_, s) =>
    Math.min(STACK, made - s * STACK),
  );
  return (
    <div
      className="ni-dock-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#7f9dbb]"
      data-testid="dock-parade"
      data-made={made}
    >
      <div className="ni-dock-panel__water absolute inset-x-0 top-[78%] bottom-0" />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),12rem)] items-end ps-8">
        {/* The boat home on the water, its crew aboard. */}
        <div
          aria-hidden="true"
          className={`mb-1 flex-none ${reduced ? '' : 'ni-dock-arrive'}`}
          data-testid="dock-parade-boat"
        >
          <TenBoat view={{ seats: true, sails: false, aboard: 10, wait: 0 }} momentKey="parade" />
        </div>
        {/* The felt pier from the boat to the Storehouse; the planks lie on it. */}
        <div className="ni-dock-pier relative mb-[12px] ms-3 flex h-4 min-w-0 flex-1 rounded-s-[14px] border-e-0">
          <div className="absolute right-3 bottom-full left-4 flex items-end justify-between gap-3">
            <div
              role="img"
              aria-label={narrationText('ui.dock.parade', { n: made })}
              className={`flex min-w-0 flex-1 items-end justify-center gap-2 ${reduced ? '' : 'ni-dock-store'}`}
              data-testid="dock-parade-planks"
              data-planks={made}
            >
              {stacks.map((n, s) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: stacks have no identity beyond their place
                <div key={s} className="flex flex-none flex-col-reverse gap-px" data-stack={n}>
                  {Array.from({ length: n }, (_, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: planks have no identity beyond their place
                    <FlatPlank key={i} />
                  ))}
                </div>
              ))}
            </div>
            <span className="flex h-11 flex-none [@media(min-height:44rem)]:h-24" data-part="storehouse">
              <BuildingArtView
                id="storehouse"
                stage={1}
                size={200}
                className="h-full w-auto"
              />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

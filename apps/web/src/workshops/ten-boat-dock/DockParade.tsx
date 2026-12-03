// The request-complete parade (05 §4 rule 3) and the fuller picture of the dock: on the summary,
// a felt day panel (sky over the water, grain and an even stitch like every felt surface). The
// Ten-Boat comes in to the pier (1 s), then the planks the request made go along the pier to the
// felt Storehouse (about 2 s in all). The planks are drawn 24 × 48 px or more, so a child can
// count them. Decorative: the summary's buttons work throughout. Reduced motion: a still. A request
// that made no plank shows the boat moored and the Storehouse. Nothing moves past where it rests,
// so no frame of the motion is clipped by the panel.

import { BuildingArtView, useNarrationText, useReducedMotion } from '@number-island/ui';
import { BoatHull, FeltPlank } from './DockScene';

export function DockParade({ made }: { made: number }) {
  const narrationText = useNarrationText();
  const reduced = useReducedMotion();
  return (
    <div
      className="ni-dock-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#7f9dbb]"
      data-testid="dock-parade"
      data-made={made}
    >
      <div className="ni-dock-panel__water absolute inset-x-0 top-[58%] bottom-0" />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),12rem)] items-end gap-3 px-8 pb-[6%]">
        <span
          className={`flex h-[min(56%,72px)] flex-none ${reduced ? '' : 'ni-dock-arrive'}`}
          data-testid="dock-parade-boat"
        >
          <BoatHull height={72} />
        </span>
        {/* The pier from the boat to the Storehouse: the planks go along it. */}
        <div className="ni-dock-pier relative flex h-[min(80%,9.5rem)] min-w-0 flex-1 items-center justify-end gap-3 rounded-[14px] pe-3 ps-4">
          <div
            role="img"
            aria-label={narrationText('ui.dock.parade', { n: made })}
            className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 ${reduced ? '' : 'ni-dock-store'}`}
            data-testid="dock-parade-planks"
            data-planks={made}
          >
            {Array.from({ length: made }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: planks have no identity beyond their place
              <span key={i} aria-hidden="true" className="flex-none">
                <FeltPlank width={24} />
              </span>
            ))}
          </div>
          <BuildingArtView
            id="storehouse"
            stage={1}
            size={200}
            className="h-[min(92%,120px)] w-auto max-w-[24%] flex-none"
          />
        </div>
      </div>
    </div>
  );
}

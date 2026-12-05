// The request-complete parade (05 §4 rule 3) and the fuller picture of the orchard: on the summary,
// a felt day panel (sky over the meadow). The bandstand and the tree stand at the left (0.8 s);
// then the fruit the request picked goes along the meadow to the felt Storehouse at its end (about
// 2 s in all). The fruit lies in a row, in fives, each drawn large enough to count. Decorative: the
// summary's buttons work throughout. Reduced motion: a still. A request that picked nothing shows
// the bare tree, the bandstand and the Storehouse. Nothing moves past where it rests.

import { BuildingArtView, useNarrationText, useReducedMotion } from '@number-island/ui';
import { Bandstand, Fruit, FruitTree } from './OrchardScene';

const GROUP = 5;

export function OrchardParade({ picked }: { picked: number }) {
  const narrationText = useNarrationText();
  const reduced = useReducedMotion();
  const groups = Array.from({ length: Math.ceil(picked / GROUP) }, (_, g) =>
    Math.min(GROUP, picked - g * GROUP),
  );
  return (
    <div
      className="ni-orchard-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#a3b97c]"
      data-testid="orchard-parade"
      data-picked={picked}
    >
      <div className="ni-orchard-panel__meadow absolute inset-x-0 top-[62%] bottom-0" />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),12rem)] items-end gap-3 ps-8 pe-4 pb-2">
        <div
          aria-hidden="true"
          className={`flex flex-none items-end gap-1 ${reduced ? '' : 'ni-orchard-arrive'}`}
          data-testid="orchard-parade-building"
        >
          <FruitTree fruit={false} beatMs={2000} />
          <Bandstand size={62} />
        </div>
        <div className="flex min-w-0 flex-1 items-end justify-between gap-3">
          <div
            role="img"
            aria-label={narrationText('ui.orchard.parade', { n: picked })}
            className={`flex min-w-0 flex-1 items-end justify-center gap-4 ${reduced ? '' : 'ni-orchard-store'}`}
            data-testid="orchard-parade-fruit"
            data-fruit={picked}
          >
            {groups.map((n, g) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: groups have no identity beyond their place
              <div key={g} className="flex flex-none items-end gap-0.5" data-group={n}>
                {Array.from({ length: n }, (_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: fruit has no identity beyond its place
                  <span key={i} className="leading-[0]" data-parade-piece="fruit">
                    <Fruit size={42} />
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

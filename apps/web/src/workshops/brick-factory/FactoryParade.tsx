// The request-complete parade (05 §4 rule 3) and the fuller picture of the factory: on the
// summary, a felt day panel (sky over the clay yard, grain and an even stitch like every felt
// surface). The kiln stands with its last brick in its mouth (0.8 s); then the bricks the request
// made go along the yard to the felt Storehouse at its end (about 2 s in all). The bricks lie in a
// row, in fives, each drawn 40 px wide, so a child can count them. Decorative: the summary's
// buttons work throughout. Reduced motion: a still. A request that made no brick shows the empty
// kiln and the Storehouse. Nothing moves past where it rests, so no frame of the motion is clipped.

import { BuildingArtView, useNarrationText, useReducedMotion } from '@number-island/ui';
import { FeltBrick, Kiln } from './FactoryScene';

/** Bricks to a group. */
const GROUP = 5;

export function FactoryParade({ made }: { made: number }) {
  const narrationText = useNarrationText();
  const reduced = useReducedMotion();
  const groups = Array.from({ length: Math.ceil(made / GROUP) }, (_, g) =>
    Math.min(GROUP, made - g * GROUP),
  );
  return (
    <div
      className="ni-factory-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#c4a27c]"
      data-testid="factory-parade"
      data-made={made}
    >
      <div className="ni-factory-panel__yard absolute inset-x-0 top-[62%] bottom-0" />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),12rem)] items-end gap-3 ps-8 pe-4 pb-2">
        <div
          aria-hidden="true"
          className={`flex flex-none items-end ${reduced ? '' : 'ni-factory-arrive'}`}
          data-testid="factory-parade-kiln"
        >
          <Kiln brick={made > 0} />
        </div>
        <div className="flex min-w-0 flex-1 items-end justify-between gap-3">
          <div
            role="img"
            aria-label={narrationText('ui.factory.parade', { n: made })}
            className={`flex min-w-0 flex-1 items-end justify-center gap-4 ${reduced ? '' : 'ni-factory-store'}`}
            data-testid="factory-parade-bricks"
            data-bricks={made}
          >
            {groups.map((n, g) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: groups have no identity beyond their place
              <div key={g} className="flex flex-none items-end gap-1" data-group={n}>
                {Array.from({ length: n }, (_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: bricks have no identity beyond their place
                  <FeltBrick key={i} size={40} />
                ))}
              </div>
            ))}
          </div>
          {/* As at the beach: drawn 126 px wide, the Storehouse itself is 72 px or more, standing
              on the yard with its box's foot hanging into the panel's padding. */}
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

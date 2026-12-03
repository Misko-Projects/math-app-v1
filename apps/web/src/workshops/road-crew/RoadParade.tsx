// The request-complete parade (05 §4 rule 3) and the fuller picture of the road site: on the
// summary, a felt day panel (sky over grass, grain and an even stitch like every felt surface)
// across which the island's cream road runs to the felt Storehouse. It shows the two places the
// stones go, in order: first one stone hops from the request's stones onto the end of the road and
// shows the road's next number (the child's counting made the road longer), after the road's last
// laid stones; then the other stones travel along the road to the Storehouse (about 2 s in all).
// The stones are drawn 48 px wide or more, so a child can count them. Decorative: the summary's
// buttons work throughout. Reduced motion: a still. While the road stone is being written its
// place is an empty dashed stone; a request that made no stone shows the road and the Storehouse.

import { BuildingArtView, RoadStone, useNarrationText, useReducedMotion } from '@number-island/ui';
import { FeltStone } from './RoadCrewScene';

/** How many of the road's earlier stones the picture shows before the new one. */
const BEHIND = 2;

export function RoadParade({
  made,
  laid,
}: {
  made: number;
  /** The number of the road stone laid; null when none was, undefined while it is being laid. */
  laid: number | null | undefined;
}) {
  const narrationText = useNarrationText();
  const reduced = useReducedMotion();
  const stored = laid == null ? made : made - 1;
  const behind =
    laid == null
      ? []
      : Array.from({ length: Math.min(BEHIND, laid - 1) }, (_, i) => laid - 1 - i).reverse();
  return (
    <div
      className="ni-road-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#8fa782]"
      data-testid="road-crew-parade"
      data-made={made}
      data-laid={laid === undefined ? 'pending' : (laid ?? 'none')}
    >
      <div className="ni-road-panel__grass absolute inset-x-0 bottom-0 h-[42%]" />
      <div className="ni-road__way absolute inset-x-0 bottom-[10%] h-[24%]" data-part="road-way" />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),18rem)] items-end gap-3 px-4 pb-[8%]">
        {/* The road's earlier stones, as the island draws them: where the new one goes. */}
        <div className="flex h-[min(70%,96px)] flex-none items-end gap-1" data-part="road-behind">
          {behind.map((n) => (
            <RoadStone key={n} n={n} className="h-[62%] w-auto opacity-90" />
          ))}
          {laid != null ? (
            <span
              role="img"
              aria-label={narrationText('ui.roadcrew.laid', { n: laid })}
              className={`flex h-full flex-none items-end ${reduced ? '' : 'ni-road-onto'}`}
              data-testid="road-crew-laid"
            >
              <RoadStone n={laid} className="h-full w-auto" />
            </span>
          ) : laid === undefined && made > 0 ? (
            <span className="flex h-full items-center" data-part="road-pending">
              <FeltStone set={false} width={64} />
            </span>
          ) : null}
        </div>
        <div className="min-w-2 flex-1" />
        {/* The other stones, on their way along the road to the Storehouse. */}
        <div
          role="img"
          aria-label={narrationText('ui.roadcrew.stored', { n: stored })}
          className={`flex min-w-0 flex-wrap items-end justify-end gap-1 ${reduced ? '' : 'ni-road-store'}`}
          data-testid="road-crew-stored"
          data-stones={stored}
        >
          {Array.from({ length: stored }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: stones have no identity beyond their place
            <span key={i} aria-hidden="true" className="flex-none">
              <FeltStone width={52} />
            </span>
          ))}
        </div>
        <BuildingArtView
          id="storehouse"
          stage={1}
          size={200}
          className="h-[min(100%,170px)] w-auto max-w-[24%] flex-none"
        />
      </div>
    </div>
  );
}

// The request-complete parade (05 §4 rule 3) and the fuller picture of the road site: on the
// summary, a felt day panel (sky over grass, grain and an even stitch like every felt surface)
// across which the island's cream road runs to the felt Storehouse. It shows the two places the
// stones go, in order: first one stone is set onto the end of the road (it grows into its place) and
// shows the road's next number (the child's counting made the road longer), after the road's last
// laid stones; then the other stones travel along the road to the Storehouse (about 2 s in all).
// The stones are drawn 48 px wide or more, so a child can count them. Decorative: the summary's
// buttons work throughout. Reduced motion: a still. While the road stone is being written its
// place is an empty dashed stone; a request that made no stone shows the road and the Storehouse.

import { BuildingArtView, RoadStone, useNarrationText, useReducedMotion } from '@number-island/ui';
import { trayLabelKey } from '../play/tray';
import { FeltStone } from './RoadCrewScene';

/** How many of the road's earlier stones the picture shows before the new one (one when many stones go to the Storehouse). */
const behindCount = (stored: number) => (stored > 5 ? 1 : 2);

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
  const pending = laid === undefined;
  const stored = laid == null ? made : made - 1;
  const behind =
    laid == null
      ? []
      : Array.from(
          { length: Math.max(0, Math.min(behindCount(stored), laid - 1)) },
          (_, i) => laid - 1 - i,
        ).reverse();
  return (
    <div
      className="ni-road-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#8fa782]"
      data-testid="road-crew-parade"
      data-made={made}
      data-laid={laid === undefined ? 'pending' : (laid ?? 'none')}
    >
      {/* Sky above, the island's cream road across the middle, grass below: everything stands on the road. */}
      <div className="ni-road-panel__grass absolute inset-x-0 top-[24%] bottom-0" />
      <div
        className="ni-road__way absolute inset-x-0 top-[34%] bottom-[18%]"
        data-part="road-way"
      />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),12rem)] items-center gap-2 px-5">
        {/* The road's earlier stones, as the island draws them, then the new one: the road is longer. */}
        {behind.map((n) => (
          <RoadStone key={n} n={n} className="h-[min(66%,64px)] w-auto flex-none" />
        ))}
        {laid != null ? (
          <span
            role="img"
            aria-label={narrationText('ui.roadcrew.laid', { n: laid })}
            className={`flex h-[min(92%,90px)] flex-none ${reduced ? '' : 'ni-road-onto'}`}
            data-testid="road-crew-laid"
          >
            <RoadStone n={laid} state="counting" className="h-full w-auto" />
          </span>
        ) : laid === undefined && made > 0 ? (
          <span className="flex flex-none" data-part="road-pending">
            <FeltStone set={false} width={64} />
          </span>
        ) : null}
        <div className="min-w-2 flex-1" />
        {/* The other stones, on their way along the road to the Storehouse. While the road stone is
            being written they wait, still (nothing is told about the Storehouse yet); the row is
            drawn anew when the write is in, so their journey starts with the new stone's. */}
        <div
          key={pending ? 'pending' : 'settled'}
          role="img"
          aria-label={
            pending
              ? narrationText(trayLabelKey('ui.roadcrew.tray', made), { n: made })
              : narrationText('ui.roadcrew.stored', { n: stored })
          }
          className={`flex flex-none items-center gap-1 ${reduced || pending ? '' : 'ni-road-store'}`}
          data-testid="road-crew-stored"
          data-stones={stored}
          data-pending={pending ? 'true' : undefined}
        >
          {Array.from({ length: stored }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: stones have no identity beyond their place
            <span key={i} aria-hidden="true" className="flex-none">
              <FeltStone width={48} />
            </span>
          ))}
        </div>
        <BuildingArtView
          id="storehouse"
          stage={1}
          size={200}
          className="h-[min(86%,120px)] w-auto max-w-[18%] flex-none"
        />
      </div>
    </div>
  );
}

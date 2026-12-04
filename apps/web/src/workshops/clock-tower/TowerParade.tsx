// The request-complete parade (05 §4 rule 3) and the fuller picture of the harbour: on the
// summary, a felt day panel (sky over the water). The tower stands at its jetty (0.8 s); then the
// tickets the request brought go along the jetty to the felt Storehouse at its end (about 2 s in
// all). The tickets lie in a row, in fives, each drawn large enough to count.
//
// The ferry tells one true thing (`./ferry`): when the island's Build sheet can now build the
// tower's next level (which brings a Clockfish by the ferry), the ferry waits at the jetty with
// the Build button's hammer beside it; otherwise it is out on the water and nothing is promised.
// While that is still being read, no ferry is drawn. Decorative: the summary's buttons work
// throughout. Reduced motion: a still. Nothing moves past where it rests.

import {
  type ArtProps,
  BuildingArtView,
  materialArt,
  useNarrationText,
  useReducedMotion,
} from '@number-island/ui';
import type { ComponentType } from 'react';
import { HammerIcon } from '@/island/building/BuildIcons';
import type { FerryState } from './ferry';
import { FELT, Tower } from './TowerScene';

const GROUP = 5;
/** The ticket's art box on the summary (the ticket itself is about 46 px wide). */
const PARADE_ART = 58;

/** The little ferry: a blue hull, a paper cabin with portholes, a coral funnel (the island's). */
export function Ferry({ width = 84 }: { width?: number }) {
  return (
    <svg
      width={width}
      height={(width * 44) / 84}
      viewBox="0 0 84 44"
      aria-hidden="true"
      data-part="ferry"
    >
      <rect
        x="44"
        y="4"
        width="9"
        height="14"
        rx="1.6"
        fill={FELT.roof}
        stroke={FELT.roofEdge}
        strokeWidth="1.6"
      />
      <path d="M44 9H53" stroke={FELT.face} strokeWidth="2.4" />
      <rect
        x="22"
        y="14"
        width="34"
        height="15"
        rx="4"
        fill={FELT.paper}
        stroke={FELT.woodEdge}
        strokeWidth="1.6"
      />
      <circle
        cx="31"
        cy="21.5"
        r="3.3"
        fill={FELT.seaLight}
        stroke={FELT.woodEdge}
        strokeWidth="1.5"
      />
      <circle
        cx="43"
        cy="21.5"
        r="3.3"
        fill={FELT.seaLight}
        stroke={FELT.woodEdge}
        strokeWidth="1.5"
      />
      <path
        d="M4 28H80Q76 41 64 42H20Q8 41 4 28Z"
        fill={FELT.sea}
        stroke="#2c4566"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9 34H75" stroke={FELT.face} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** The Build button's hammer on its cloud disc: a sign, not a button (nothing to tap here). */
function HammerSign() {
  return (
    <span
      className="ni-tower-hammer flex h-[40px] w-[40px] flex-none items-center justify-center rounded-full"
      data-part="hammer"
    >
      <HammerIcon size={30} />
    </span>
  );
}

export function TowerParade({
  made,
  ferry,
  Ticket = materialArt.ticket,
}: {
  made: number;
  /** The ferry's state; null while it is being read (no ferry drawn). */
  ferry: FerryState | null;
  Ticket?: ComponentType<ArtProps>;
}) {
  const narrationText = useNarrationText();
  const reduced = useReducedMotion();
  const groups = Array.from({ length: Math.ceil(made / GROUP) }, (_, g) =>
    Math.min(GROUP, made - g * GROUP),
  );
  return (
    <div
      className="ni-tower-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#8fb0c4]"
      data-testid="tower-parade"
      data-made={made}
      data-ferry={ferry ?? 'pending'}
    >
      <div className="ni-tower-panel__water absolute inset-x-0 top-[58%] bottom-0" />
      <div className="ni-tower-panel__jetty absolute bottom-[10px] left-[6.75rem] right-4 h-[12px]" />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),12rem)] items-end gap-3 ps-6 pe-4 pb-2">
        <div
          role="img"
          aria-hidden={ferry === null ? true : undefined}
          aria-label={
            ferry === 'waiting'
              ? narrationText('ui.tower.ferry-waiting')
              : ferry === 'out'
                ? narrationText('ui.tower.ferry-out')
                : undefined
          }
          className="relative flex h-full w-[5.5rem] flex-none items-end justify-center"
          data-testid="tower-parade-ferry"
          data-ferry={ferry ?? 'pending'}
        >
          {ferry === 'waiting' ? (
            // The hammer stands over the moored ferry (88 px tall together), so the tickets keep
            // their room beside the tower.
            <div className={`flex flex-col items-center gap-0.5 ${reduced ? '' : 'ni-tower-dock'}`}>
              <HammerSign />
              <Ferry width={84} />
            </div>
          ) : ferry === 'out' ? (
            <div className="absolute bottom-[34%] left-2" data-part="ferry-out">
              <Ferry width={42} />
            </div>
          ) : null}
        </div>
        <div
          aria-hidden="true"
          className={`flex flex-none items-end ${reduced ? '' : 'ni-tower-arrive'}`}
          data-testid="tower-parade-tower"
        >
          <Tower size={58} />
        </div>
        <div className="flex min-w-0 flex-1 items-end justify-between gap-3">
          <div
            role="img"
            aria-label={narrationText('ui.tower.parade', { n: made })}
            className={`flex min-w-0 flex-1 items-end justify-center gap-3 max-[899px]:flex-col max-[899px]:items-center max-[899px]:gap-1 ${reduced ? '' : 'ni-tower-store'}`}
            data-testid="tower-parade-tickets"
            data-tickets={made}
          >
            {groups.map((n, g) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: groups have no identity beyond their place
              <div key={g} className="flex flex-none items-end" data-group={n}>
                {Array.from({ length: n }, (_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: tickets have no identity beyond their place
                  <span key={i} className="-mx-[6px] leading-[0]" data-parade-ticket={i}>
                    <Ticket size={PARADE_ART} />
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

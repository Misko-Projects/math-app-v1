// The request-complete parade (05 §4 rule 3) and the fuller picture of the grove: on the summary,
// a felt night panel with the grove's trees and the felt Storehouse; the lanterns the request lit
// travel along their string into the Storehouse in about 1.6 s and are counted beside its door.
// Decorative: the summary's buttons work throughout. Reduced motion: a still of the lanterns
// arrived. A request that made no light shows the Storehouse and the grove, and no lantern.

import { BuildingArtView, useNarrationText, useReducedMotion } from '@number-island/ui';
import { Lantern } from './GroveScene';

/** A felt tree of the grove: a trunk and a round crown, standing on the moss at y 150. */
function Tree({ x, s = 1 }: { x: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${150 - 150 * s}) scale(${s})`}>
      <rect x="-6" y="96" width="12" height="54" rx="3" fill="#5c4630" />
      <path d="M0 100V146" stroke="#8e6741" strokeWidth="1.2" strokeDasharray="3 3" />
      <path
        d="M0 22C26 22 40 44 40 66C40 90 22 104 0 104C-22 104 -40 90 -40 66C-40 44 -26 22 0 22Z"
        fill="#4a6649"
        stroke="#354d35"
        strokeWidth="2"
      />
      <path
        d="M0 32C20 32 31 49 31 66C31 85 17 95 0 95"
        fill="none"
        stroke="#7f9c78"
        strokeWidth="1.4"
        strokeDasharray="3 2.5"
      />
    </g>
  );
}

export function GroveParade({ made }: { made: number }) {
  const label = useNarrationText()('ui.grove.parade', { n: made });
  const reduced = useReducedMotion();
  return (
    <div
      role="img"
      aria-label={label}
      className="relative w-full max-w-[44rem] overflow-hidden rounded-card border-[3px] border-[#22385a] bg-[#2b4467]"
      data-testid="grove-parade"
      data-made={made}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 640 170"
        className="absolute inset-0 size-full"
        preserveAspectRatio="xMidYMax slice"
      >
        <g fill="none" stroke="#e9ddc4" strokeWidth="1.6" strokeDasharray="2.2 1.6" opacity="0.7">
          <path d="M60 18v12M54 24h12M250 30v9M245.5 34.5h9M420 14v10M415 19h10M560 40v8M556 44h8" />
        </g>
        <path d="M0 150H640V170H0Z" fill="#354d35" />
        <path d="M0 150H640" stroke="#4a6649" strokeWidth="3" />
        <Tree x={44} s={0.62} />
        <Tree x={104} s={0.48} />
      </svg>
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),18rem)] items-end justify-between gap-4 px-6 pb-2">
        <div
          className={`relative flex min-w-0 flex-wrap items-start justify-end gap-1.5 pt-[3px] pb-3 pl-20 before:absolute before:top-[3px] before:right-0 before:left-20 before:border-t-2 before:border-[#c89a69] before:content-[''] ${
            reduced ? '' : 'motion-safe:animate-[ni-grove-parade_1600ms_ease-out_1]'
          }`}
          data-testid="grove-parade-lanterns"
        >
          {Array.from({ length: made }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lanterns have no identity beyond their place
            <span key={i} className="flex-none">
              <Lantern state="lit" size={36} />
            </span>
          ))}
        </div>
        <BuildingArtView
          id="storehouse"
          stage={1}
          size={200}
          className="h-full w-auto max-w-[40%] flex-none"
        />
      </div>
    </div>
  );
}

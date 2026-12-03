// The request-complete parade (05 §4 rule 3) and the fuller picture of the grove: on the summary,
// a felt night panel (grain and an even stitch, like every felt surface) whose subject is the
// string of lanterns the request lit (drawn 48 px tall or more), strung between two felt trees, travelling towards
// the felt Storehouse where the lights go (about 1.6 s). A child can count their lanterns there.
// Decorative: the summary's buttons work throughout. Reduced motion: a still. A request that made
// no light shows the trees, an empty string and the Storehouse.

import { BuildingArtView, useNarrationText, useReducedMotion } from '@number-island/ui';
import { Lantern } from './GroveScene';

const star = (x: number, y: number, r: number) => {
  const k = r * 0.22;
  return `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`;
};

/** Felt sparkles in the panel's sky, three sizes, scattered unevenly (never a plus sign). */
function Stars() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 60"
      preserveAspectRatio="xMidYMin slice"
      className="pointer-events-none absolute inset-x-0 top-0 h-14 w-full"
    >
      <path
        d={[
          star(30, 18, 5),
          star(118, 38, 3),
          star(196, 14, 4),
          star(288, 30, 6),
          star(366, 12, 3),
        ].join('')}
        fill="#f0e3c4"
        stroke="#bfa27a"
        strokeWidth="0.8"
        opacity="0.85"
      />
    </svg>
  );
}

/** A felt tree of the grove: a trunk and a round stitched crown. */
function Tree() {
  return (
    <svg aria-hidden="true" viewBox="0 0 80 150" className="h-full w-auto flex-none">
      <rect x="34" y="92" width="12" height="58" rx="3" fill="#5c4630" />
      <path d="M40 96V146" stroke="#8e6741" strokeWidth="1.2" strokeDasharray="3 3" />
      <path
        d="M40 18C66 18 78 40 78 62C78 86 62 100 40 100C18 100 2 86 2 62C2 40 14 18 40 18Z"
        fill="#4a6649"
        stroke="#354d35"
        strokeWidth="2"
      />
      <path
        d="M40 28C60 28 70 45 70 62C70 81 57 91 40 91"
        fill="none"
        stroke="#7f9c78"
        strokeWidth="1.4"
        strokeDasharray="3 2.5"
      />
    </svg>
  );
}

export function GroveParade({ made }: { made: number }) {
  const label = useNarrationText()('ui.grove.parade', { n: made });
  const reduced = useReducedMotion();
  return (
    <div
      role="img"
      aria-label={label}
      className="ni-grove-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#22385a]"
      data-testid="grove-parade"
      data-made={made}
    >
      <Stars />
      <div className="absolute inset-x-0 bottom-0 h-3 bg-[#354d35]" />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),18rem)] items-end gap-2 px-4">
        <div
          className={`flex h-[min(100%,150px)] min-w-0 items-start ${
            reduced ? '' : 'motion-safe:animate-[ni-grove-parade_1600ms_ease-out_1]'
          }`}
          data-testid="grove-parade-lanterns"
        >
          <Tree />
          {/* The string runs from crown to crown; the lanterns hang from it. */}
          <div className="relative -mx-3 mt-6 flex items-start gap-1 px-3 pt-[3px] before:absolute before:inset-x-0 before:top-[3px] before:border-t-2 before:border-[#c89a69] before:content-['']">
            {Array.from({ length: made }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lanterns have no identity beyond their place
              <span key={i} className="flex-none">
                <Lantern lit height={60} />
              </span>
            ))}
          </div>
          <Tree />
        </div>
        <div className="flex-1" />
        <BuildingArtView
          id="storehouse"
          stage={1}
          size={200}
          className="h-[min(100%,170px)] w-auto max-w-[30%] flex-none"
        />
      </div>
    </div>
  );
}

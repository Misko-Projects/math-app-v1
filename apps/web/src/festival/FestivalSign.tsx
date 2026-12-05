// The home's sign that the weekly event is on (#25 slice 3): one card at the top of the request
// column. It is not a request: no Pebbling asks, no star, no speaker. A felt pennant banner with
// the event's picture and the family's co-op picture (how much is left, with no numbers); a tap
// opens the event's scene. It needs no reading: its label is spoken only by a screen reader.

import type { FestivalDef } from '@number-island/shared';
import { useNarrationText, useUiPreferences } from '@number-island/ui';
import { type CoopBadge, CoopRow } from './CoopRow';
import { EventPicture } from './EventPicture';

export function FestivalSign({
  festival,
  art,
  done,
  total,
  onOpen,
}: {
  festival: Pick<FestivalDef, 'id' | 'kind'>;
  art?: string;
  done: readonly (CoopBadge | null)[];
  total: number;
  onOpen: () => void;
}) {
  const { ageMode } = useUiPreferences();
  const text = useNarrationText();
  const k = ageMode === 'k';
  const height = k ? 88 : 80;
  const ring = k ? 18 : 16;
  return (
    <button
      type="button"
      data-testid="festival-sign"
      data-festival={festival.id}
      aria-label={text('ui.festival.on')}
      onClick={onOpen}
      className="relative flex w-full flex-none cursor-pointer items-center justify-center gap-3 rounded-[14px] px-3 shadow-soft focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink active:brightness-95"
      style={{
        height,
        background: festival.kind === 'storm-watch' ? '#dfe6ec' : '#fbe7c2',
        boxShadow: 'inset 0 0 0 3px rgba(255,255,255,0.55)',
      }}
    >
      {/* Pennants along the top: the island is dressed up. */}
      <svg
        className="pointer-events-none absolute inset-x-2 top-0"
        height="14"
        width="100%"
        aria-hidden
        preserveAspectRatio="none"
        viewBox="0 0 120 14"
      >
        <path d="M0 2 Q60 9 120 2" fill="none" stroke="#8a6f5c" strokeWidth="1" />
        {[8, 26, 44, 62, 80, 98].map((x, i) => (
          <path
            key={x}
            d={`M${x} ${3.2 + (x > 60 ? (120 - x) / 26 : x / 26)} l5 0 l-2.5 8 z`}
            fill={['#da614a', '#e5b84e', '#179489', '#508f41', '#95cbf8', '#d3aef8'][i]}
          />
        ))}
      </svg>
      <EventPicture festival={festival} art={art} size={k ? 64 : 58} />
      <CoopRow done={done} total={total} ring={ring} gap={4} />
    </button>
  );
}

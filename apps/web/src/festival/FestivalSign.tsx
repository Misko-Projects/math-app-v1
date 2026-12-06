// The home's sign that the weekly event is on (#25 slice 3): one card at the top of the request
// column, loaded only while an event is on. It is not a request: no Pebbling asks, no star, no
// speaker. A felt button (the kit's sand edge and stitch) with the event's picture and the family's
// row: one plain dot in each child's colour, with their letter, per item done, in order; empty
// rings are the places left. No numbers. A tap opens the event's scene; a screen reader hears it.

import type { ChildId, FestivalDef } from '@number-island/shared';
import { useNarrationText, useUiPreferences } from '@number-island/ui';
import type { FamilyMember } from '@/island/shared/family';
import { badgesFor, CoopRow } from './CoopRow';
import { EventPicture } from './EventPicture';

export default function FestivalSign({
  festival,
  art,
  members,
  done,
  total,
  onOpen,
}: {
  festival: Pick<FestivalDef, 'id' | 'kind'>;
  art?: string;
  members: readonly FamilyMember[];
  done: readonly (ChildId | null)[];
  total: number;
  onOpen: () => void;
}) {
  const { ageMode } = useUiPreferences();
  const text = useNarrationText();
  const k = ageMode === 'k';
  return (
    <button
      type="button"
      data-testid="festival-sign"
      data-festival={festival.id}
      data-done={done.length}
      aria-label={text('ui.festival.on')}
      onClick={onOpen}
      className="relative flex w-full flex-none cursor-pointer items-center justify-center gap-3 rounded-[20px] px-3 shadow-soft ring-4 ring-sand-deep focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink active:brightness-95"
      style={{
        height: k ? 92 : 84,
        background: festival.kind === 'storm-watch' ? '#e3e9ee' : '#fbe9c8',
      }}
    >
      {/* The kit's running stitch, just inside the edge. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-[5px] rounded-[15px] border-2 border-white/85 border-dashed"
      />
      <EventPicture festival={festival} art={art} size={k ? 76 : 70} />
      <CoopRow done={badgesFor(members, done)} total={total} ring={k ? 24 : 22} gap={5} plain />
    </button>
  );
}

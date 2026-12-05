// The weekly event on the home (#25 slice 3), loaded on demand after the island's first render: the
// sign at the top of the request column while an event is on, the start or completion the island
// owes (written once the island's first plan is in, so it never delays the requests), and the end
// card for a child who has not seen the family's latest finished event on this device.

import { FESTIVAL_ITEMS } from '@number-island/engine/shell';
import type { ChildId, IslandState, PlannedRequest } from '@number-island/shared';
import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import type { HomeMoment } from '@/island/homeMoments';
import type { FamilyMember } from '@/island/shared/family';
import FestivalSign from './FestivalSign';
import { festivalSeen } from './seen';
import { festivalDue, settleFestival } from './settle';

export default function FestivalLead({
  childId,
  festival,
  members,
  requests,
  addMoment,
}: {
  childId: ChildId;
  festival: IslandState['festival'];
  members: readonly FamilyMember[];
  /** The island's first plan, once it is in: its reviews lead the event's items. */
  requests: readonly Pick<PlannedRequest, 'tasks'>[] | undefined;
  addMoment: (m: HomeMoment) => void;
}) {
  const { store, content } = useAppServices();
  const { gameData } = content.store;
  const navigate = useNavigate();
  const planned = requests !== undefined;
  const due = festivalDue(gameData, festival) !== null;
  useEffect(() => {
    if (!planned || !due) return;
    const t = setTimeout(
      () =>
        void settleFestival(store, gameData, childId).catch((e) =>
          recordDiagnostic('festival.settle', e),
        ),
      0,
    );
    return () => clearTimeout(t);
  }, [planned, due, store, gameData, childId]);

  const { completed, active } = festival;
  useEffect(() => {
    if (completed > 0 && festivalSeen(childId) < completed)
      addMoment({ kind: 'festival-done', occurrence: completed });
  }, [completed, childId, addMoment]);

  const def = active ? gameData.festivals.find((f) => f.id === active.festivalId) : undefined;
  if (!active || !def) return null;
  return (
    <FestivalSign
      festival={def}
      art={gameData.decor.find((d) => d.id === def.rewardDecor[0])?.art}
      members={members}
      done={active.done}
      total={FESTIVAL_ITEMS}
      onOpen={() =>
        navigate(`/play/${childId}/festival`, {
          state: { requests: (requests ?? []).map((r) => ({ tasks: r.tasks })) },
        })
      }
    />
  );
}

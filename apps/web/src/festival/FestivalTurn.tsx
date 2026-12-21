// One turn of the weekly event at `/play/:childId/festival/turn` (#25 slice 3): up to five items of
// mixed review (`planEventItems`) on the Practice Pier's question screen, through the app's
// TaskRunner, so every answer is a real attempt. Each resolved item is one ring for the family.
// However the turn ends (all done, a wind-down, a break, Home, or the family finishing the event on
// another tablet), the child goes back to the event's scene, never to an error or an empty screen.

import { planEventItems } from '@number-island/engine';
import type { ChildProfile, IslandState, PlannedRequest } from '@number-island/shared';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import type { ActiveSession } from '@/app/session/SessionController';
import { useIsland, useSkillStates } from '@/data/hooks';
import { useRequestRunner } from '@/runner/useRequestRunner';
import { RequestPlay } from '@/workshops/play/RequestPlay';
import { pierPlayable } from '@/workshops/practice-pier/pierRequest';
import { settleFestival } from './settle';

/** The items one visit plays, at most. */
export const TURN_ITEMS = 5;
const TOTAL = 10;

/** What the island's plan offered, passed along by the sign (the planner's own reviews). */
export interface FestivalNavState {
  requests?: Pick<PlannedRequest, 'tasks'>[];
}

type Active = NonNullable<IslandState['festival']['active']>;

/** Whether the event this turn plays for is still open for items. */
export const stillOpen = (festival: IslandState['festival'] | undefined, occurrence: number) =>
  festival?.active?.occurrence === occurrence && festival.active.done.length < TOTAL;

export function FestivalTurn({
  child,
  session,
  active,
}: {
  child: ChildProfile;
  session: ActiveSession;
  active: Active;
}) {
  const { content } = useAppServices();
  const location = useLocation();
  const learner = useSkillStates(child.id);
  const nav = (location.state ?? {}) as FestivalNavState;
  // Planned once, when the child's learner state is in.
  const [request, setRequest] = useState<PlannedRequest | null>(null);
  if (request === null && learner) {
    const turnId = `${session.sessionId}-${Date.now().toString(36)}`;
    const { graph } = content.store;
    const tasks = planEventItems(
      {
        requests: nav.requests ?? [],
        state: learner,
        graph,
        // The same child at the same point of the event gets the same items (the turn's id, which
        // names its items in the log, stays unique).
        key: `${child.id}:${active.occurrence}:${active.done.length}`,
        playable: (t) => {
          const tpl = graph.templates[t.templateId];
          return tpl !== undefined && pierPlayable(tpl);
        },
      },
      Math.max(1, Math.min(TURN_ITEMS, TOTAL - active.done.length)),
    );
    setRequest({
      id: turnId,
      residentId: 'guide',
      workshopId: 'practice-pier',
      tasks,
      reward: { materials: {} },
      narration: 'ui.festival.together',
      vars: {},
    });
  }
  if (!request) return null;
  return <Turn child={child} session={session} active={active} request={request} />;
}

function Turn({
  child,
  session,
  active,
  request,
}: {
  child: ChildProfile;
  session: ActiveSession;
  active: Active;
  request: PlannedRequest;
}) {
  const { store, content } = useAppServices();
  const navigate = useNavigate();
  const location = useLocation();
  const island = useIsland();
  const festival = useRef(island?.festival);
  festival.current = island?.festival;
  const event = useMemo(
    () => ({
      festivalId: active.festivalId,
      occurrence: active.occurrence,
      turnId: request.id,
      stillOn: () => stillOpen(festival.current, active.occurrence),
    }),
    [active.festivalId, active.occurrence, request.id],
  );
  // The completion, when this turn's items made ten (or the synced fold shows ten).
  const settle = useCallback(
    () =>
      settleFestival(store, content.store.gameData).catch((e) =>
        recordDiagnostic('festival.settle', e),
      ),
    [store, content],
  );
  const runner = useRequestRunner(child, session, request, settle, event);
  if (!runner) return null;
  // The family finished the event while this turn was loading: straight back to its scene.
  if (runner.current() === null && runner.progress().done === 0 && runner.endReason() !== null) {
    return <Navigate to={`/play/${child.id}/festival`} replace state={location.state} />;
  }
  return (
    <RequestPlay
      runner={runner}
      onLeave={() => {
        void settle();
        navigate(`/play/${child.id}/festival`, { replace: true, state: location.state });
      }}
    />
  );
}

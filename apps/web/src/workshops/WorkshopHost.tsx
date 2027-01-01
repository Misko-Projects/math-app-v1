// The workshop host at `/play/:childId/workshop/:workshopId` (02 §5.6): the request the child
// picked on the island, played by its workshop's module with the app's TaskRunner. The module's
// screen loads on demand (it is fetched ahead, when the app is idle and again when the island
// shows its requests). However the child leaves, the request is finished first and what it
// produced goes back to the island with it.

import type {
  ChildProfile,
  PlannedRequest,
  Recipe,
  WorkshopExitReason,
} from '@number-island/shared';
import {
  type ComponentType,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { ChildUi, useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import { writeOnceGone } from '@/app/moduleReload';
import type { ActiveSession } from '@/app/session/SessionController';
import { useSession } from '@/app/session/SessionProvider';
import { useProfiles } from '@/data/hooks';
import { type PickedPlacement, useHub } from '@/island/hub';
import type { PierTaskRunner, RequestSummary } from '@/runner/TaskRunner';
import { useRequestRunner } from '@/runner/useRequestRunner';
import type { JarFill } from '@/runner/weeklyGoal';
import { type DecorGrant, decorGrantFor, settleDecorGrant } from './decorGrant';
import { workshopFor } from './registry';
import { requestResult } from './requestResult';
import type { AppWorkshop, AppWorkshopProps } from './types';

const sameId = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * One lazy component per workshop module, so its screen keeps its state across renders. One that
 * failed stays failed until the page loads again (as `WidgetHost`'s).
 */
const screens = new Map<AppWorkshop, ComponentType<AppWorkshopProps>>();
function screenOf(workshop: AppWorkshop): ComponentType<AppWorkshopProps> {
  let screen = screens.get(workshop);
  if (!screen) {
    screen = lazy(workshop.load);
    screens.set(workshop, screen);
  }
  return screen;
}

export function WorkshopHost() {
  const { childId = '', workshopId = '' } = useParams();
  const profiles = useProfiles();
  const { session } = useSession();
  const { picked, placement } = useHub();
  if (profiles === undefined) return null;
  const child = profiles.find((p) => sameId(p.id, childId));
  // Only a started session plays here, like the island.
  if (!child || session === null || !sameId(session.childId, childId)) {
    return <Navigate to="/" replace />;
  }
  // A request is picked on the island: a typed URL or a reload has none.
  if (picked === null || picked.workshopId !== workshopId) {
    return <Navigate to={`/play/${child.id}`} replace />;
  }
  return (
    <ChildUi ageMode={child.grade === 'K' ? 'k' : 'g1-up'} childId={child.id} guide={child.guide}>
      {placement ? (
        <HostedPlacement key={picked.id} child={child} request={picked} placement={placement} />
      ) : (
        <HostedRequest key={picked.id} child={child} session={session} request={picked} />
      )}
    </ChildUi>
  );
}

const StrandPlacementPlay = lazy(() => import('@/placement/StrandPlacementPlay'));

/**
 * The first request of a strand the child was never placed into: its mini-placement on the pier's
 * question screen (`placement/StrandPlacementPlay.tsx`). It brings back what it paid, as any
 * request brings back what it made.
 */
function HostedPlacement({
  child,
  request,
  placement,
}: {
  child: ChildProfile;
  request: PlannedRequest;
  placement: PickedPlacement;
}) {
  const navigate = useNavigate();
  const { store, content } = useAppServices();
  const { session } = useSession();
  const { claim, complete } = useHub();
  const me = useRef({});
  const [mine, setMine] = useState<boolean | null>(null);
  const owned = useRef(false);
  useEffect(() => {
    const ok = claim(request.id, me.current);
    owned.current = ok;
    setMine(ok);
  }, [claim, request.id]);

  // The answer being written, if any: the end waits for it, so it is in the completion.
  const pending = useRef<Promise<unknown>>(Promise.resolve());
  const answered = useRef(false);
  const track = useCallback((answer: Promise<unknown>) => {
    answered.current = true;
    pending.current = answer;
  }, []);
  // The request ends once, however the child leaves, also before its screen has loaded (a Back
  // during the chunk's load): the island always gets its result and plans again.
  const finishing = useRef<Promise<void> | null>(null);
  const sessionId = session?.sessionId ?? null;
  const finish = useCallback((): Promise<void> => {
    finishing.current ??= (async () => {
      // Nothing answered (left before the first answer, or before the screen even loaded): there
      // is nothing to write, so the island gets the request back at once, without waiting for a
      // download the child has just left.
      if (!answered.current) {
        complete(requestResult(request.id, {}, [], null));
        return;
      }
      await pending.current.catch(() => {});
      let paid: Recipe = {};
      let jarFilled: JarFill | null = null;
      let failed: { error: unknown } | null = null;
      try {
        const [engine, { endStrandPlacement }] = await Promise.all([
          import('@number-island/engine'),
          import('@/placement/StrandPlacementPlay'),
        ]);
        paid = await endStrandPlacement(engine, store, {
          child,
          graph: content.store.graph,
          strand: placement.strand,
          placementId: placement.placementId,
          card: request.reward.materials,
          sessionId,
          onJarFilled: (jar) => {
            jarFilled = jar;
          },
        });
      } catch (e) {
        recordDiagnostic('strand-placement.end', e);
        failed = { error: e };
      }
      // A shell that filled the jar has its moment, as a request's does (no mastery card: probes
      // place the child, they are not practice).
      const filled: JarFill | null = jarFilled;
      complete({
        ...requestResult(request.id, paid, [], null),
        ...(filled
          ? { moments: Promise.resolve({ workshopId: request.workshopId, jarFilled: filled }) }
          : {}),
      });
      if (failed) {
        // The next call writes what this one could not (the pay is made once per placement).
        finishing.current = null;
        throw failed.error;
      }
    })();
    return finishing.current;
  }, [store, content, child, placement, request, sessionId, complete]);
  const leave = useCallback(() => {
    // The unmount below makes a failed end once more.
    void finish()
      .catch(() => {})
      .then(() => navigate(`/play/${child.id}`, { replace: true }));
  }, [finish, navigate, child.id]);
  // Left by Back, a route change or a part that failed to load.
  const mounted = useRef(false);
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      writeOnceGone(
        () => !mounted.current && owned.current,
        () => finishRef.current(),
      );
    };
  }, []);

  if (mine === null) return null;
  if (!mine) return <Navigate to={`/play/${child.id}`} replace />;
  return (
    <Suspense fallback={null}>
      <StrandPlacementPlay
        child={child}
        strand={placement.strand}
        placementId={placement.placementId}
        onLeave={leave}
        track={track}
      />
    </Suspense>
  );
}

interface HostedProps {
  child: ChildProfile;
  session: ActiveSession;
  request: PlannedRequest;
}

/**
 * One screen plays a picked request. The browser's Forward into a request the child has left,
 * while it is still being written, is not a second start: that visit goes back to the island.
 */
function HostedRequest(props: HostedProps) {
  const { claim } = useHub();
  // The ref outlives StrictMode's simulated remount: the same screen claims the same request.
  const me = useRef({});
  const [mine, setMine] = useState<boolean | null>(null);
  const requestId = props.request.id;
  useEffect(() => setMine(claim(requestId, me.current)), [claim, requestId]);
  if (mine === null) return null;
  if (!mine) return <Navigate to={`/play/${props.child.id}`} replace />;
  return <OwnedRequest {...props} />;
}

function OwnedRequest({ child, session, request }: HostedProps) {
  const { audio, store } = useAppServices();
  const navigate = useNavigate();
  const { complete, lamp } = useHub();
  // The runner the screen plays with: its `finish()` also writes the decor a request played to
  // its end earns (`decorGrant.ts`), so the family owns it as soon as the request is over.
  const granting = useRef<DecorGrant<PierTaskRunner> | null>(null);
  // The road stone the workshop is laying at its parade: the island gets the request's result
  // once it is written, whichever way the child left (the workshop's exit, Home, Back).
  const road = useRef<Promise<number | null> | null>(null);
  const onRoadStone = useCallback((laying: Promise<number | null>) => {
    road.current = laying;
  }, []);
  // Called once the screen is gone and the request is over, whichever way the child left. A
  // request that could not be written made nothing.
  const finished = useCallback(
    async (summary: RequestSummary | null) => {
      // The grants of a request that ended complete are in before the island shows them.
      // (`settleDecorGrant`: a write that failed while this joined it is made once more.)
      const owed: unknown[] = [];
      const decor =
        summary && granting.current
          ? await settleDecorGrant(granting.current, (e) => {
              recordDiagnostic('decor.earned', e);
              owed.push(e);
            })
          : [];
      // A stone that could not be written is on the workshop's error screen; none was laid.
      const laid = await (road.current ?? Promise.resolve(null)).catch(() => null);
      // The badges owed, the skills this request's answers mastered and a jar its shell filled:
      // the island shows at once, and these join its queue when the badges are written.
      const moments = summary
        ? import('@/island/requestMoments')
            .then((m) => m.requestMoments(store, child.id, request, summary))
            .catch((e) => {
              recordDiagnostic('home.moments', e);
              return {};
            })
        : undefined;
      const result = requestResult(request.id, summary?.materials ?? {}, decor, laid);
      // What it did for the Lighthouse (#369), when that code is here: it is never waited for.
      const lighthouse = await lamp.current?.delivered(result.materials).catch(() => null);
      complete({
        ...result,
        ...(moments ? { moments } : {}),
        ...(lighthouse ? { lighthouse } : {}),
      });
      // The badges are part of what the child earned: the caller holds a reload for them too. So is
      // the decor: a grant still owed rejects here, and the caller keeps this call to be made
      // again. It is not made after the island was told, which would then not show the piece.
      await moments;
      if (owed.length > 0) throw owed[0];
    },
    [complete, lamp, request, store, child.id],
  );
  const base = useRequestRunner(child, session, request, finished);
  const runner = useMemo(() => {
    if (!base) return null;
    // One per runner (`decorGrantFor`), so a second render gets the same one.
    granting.current = decorGrantFor<RequestSummary, PierTaskRunner>(
      base,
      request.reward.decor ?? [],
      (id) => store.append('collection.unlocked', { kind: 'decor', id }, { childId: child.id }),
    );
    return granting.current.runner;
  }, [base, request, store, child.id]);
  const Screen = screenOf(workshopFor(request.workshopId));
  const exit = useCallback(
    (_reason: WorkshopExitReason) => navigate(`/play/${child.id}`, { replace: true }),
    [navigate, child.id],
  );
  return (
    <Suspense fallback={null}>
      {runner && (
        <Screen
          request={request}
          runner={runner}
          childId={child.id}
          avatar={child.avatar}
          audio={audio}
          onRoadStone={onRoadStone}
          onExit={exit}
        />
      )}
    </Suspense>
  );
}

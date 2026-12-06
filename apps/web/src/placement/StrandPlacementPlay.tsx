// A strand's mini-placement played in place of the request it replaces (04 §5 "Incremental
// placement", Refs #26; rules in `strand.ts`). To the child it is that request: its card on the
// island, then the pier's question screen. What differs is what the adventure's probes do: no
// right or wrong, no hint, no second try, the same small cheer after every answer, and "I haven't
// learned this" (the sprout key) in the hint's place. No boxes and no beach.
//
// It ends when the runner stops (1–6 items), at Home or Back, or at the session's wind-down after
// the current item. Ending writes, in ONE transaction, the placement's completion when the last
// answer did not already write it, and the request card's materials with the week's shell (the
// child helped that Pebbling, #25), once per placement: the same whatever its length and whatever
// the answers. Ended before its first answer, it writes nothing and is offered again.

import { isEvent } from '@number-island/engine/shell';
import type {
  AnyEventEnvelope,
  ChildProfile,
  PlannedRequest,
  Recipe,
  StrandId,
} from '@number-island/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import { useSession } from '@/app/session/SessionProvider';
import type { DataStore } from '@/data/store';
import { childContext } from '@/runner/childContext';
import {
  createPlacementRunner,
  DayChanged,
  type PlacementRunner,
  ProbeAnsweredElsewhere,
} from '@/runner/PlacementRunner';
import { useRaise } from '@/runner/useRequestRunner';
import { AlreadyCounted, type JarFill, shellGuard, shellOf } from '@/runner/weeklyGoal';
import { pierPlayable } from '@/workshops/practice-pier/pierRequest';
import { type PlacementEngine, probeAnswered } from './adventure';
import { ProbeView } from './PlacementScreen';
import { startStrandPlacement, stoppedStrandRun, strandPayOwed } from './strand';

class ChangedMeanwhile extends Error {}

/**
 * Ends the child's mini-placement of `strand`: its completion (if its last answer did not write
 * one) and the card's materials (if not paid yet), in one transaction, rechecked inside it. Resolves
 * what it paid. Nothing at all when no item was answered.
 */
export async function endStrandPlacement(
  engine: Pick<PlacementEngine, 'startPlacement' | 'resumePlacement' | 'completePlacement'>,
  store: Pick<
    DataStore,
    'events' | 'appendBatch' | 'db' | 'skillStates' | 'childSettings' | 'familySettings' | 'now'
  >,
  input: {
    child: ChildProfile;
    graph: Parameters<PlacementEngine['startPlacement']>[0]['graph'];
    strand: StrandId;
    placementId: string;
    card: Recipe;
    sessionId: string | null;
    /** Called when the shell written with the payment is the one that filled the week's jar. */
    onJarFilled?: (jar: JarFill) => void;
  },
): Promise<Recipe> {
  const { child, placementId } = input;
  // The card's payment carries the request's shell (one per placement, as the payment is).
  const shell = await shellOf(store, child.id, placementId);
  let withShell = true;
  const facts = (events: readonly AnyEventEnvelope[]) => {
    const mine = events.filter(
      (e) => e.childId !== null && e.childId.toLowerCase() === child.id.toLowerCase(),
    );
    return {
      // How many items are answered (each seed once): an answer that commits while the end is
      // being written changes it, so the guard retries and the completion includes it.
      answered: new Set(
        mine.flatMap((e) =>
          isEvent(e, 'placement.probe') && e.payload.placementId === placementId
            ? [e.payload.seed]
            : [],
        ),
      ).size,
      completed: mine.some(
        (e) => isEvent(e, 'placement.completed') && e.payload.placementId === placementId,
      ),
      owed: strandPayOwed(mine, child.id, placementId, input.card),
    };
  };
  for (let tries = 0; tries < 3; tries++) {
    const events = await store.events();
    const before = facts(events);
    if (before.answered === 0) return {};
    const batch: Parameters<DataStore['appendBatch']>[0][number][] = [];
    if (!before.completed) {
      const state = await store.skillStates(child.id);
      if (!state) throw new Error(`strand placement: no learner state for ${child.id}`);
      const ctx = childContext(child, await store.childSettings(child.id));
      const run = stoppedStrandRun(engine, {
        events,
        graph: input.graph,
        child: ctx,
        state,
        strand: input.strand,
        placementId,
      });
      batch.push({ type: 'placement.completed', payload: engine.completePlacement(run) });
    }
    const pay = Object.keys(before.owed).length > 0;
    if (pay) {
      batch.push({
        type: 'material.produced',
        payload: {
          sessionId: input.sessionId,
          requestId: placementId,
          workshopId: null,
          materials: before.owed,
        },
      });
      if (withShell) batch.push({ type: 'goal.progress', payload: shell.goal });
    }
    if (batch.length === 0) return {};
    let jarFilled: JarFill | null = null;
    try {
      await store.appendBatch(batch, {
        childId: child.id,
        guard: async () => {
          const now = (await store.db.events
            .where('type')
            .anyOf('material.produced', 'placement.completed', 'placement.probe')
            .toArray()) as AnyEventEnvelope[];
          if (JSON.stringify(facts(now)) !== JSON.stringify(before)) throw new ChangedMeanwhile();
          if (pay && withShell)
            jarFilled = await shellGuard(store.db, child.id, shell.goal, shell.places);
        },
      });
      if (jarFilled) input.onJarFilled?.(jarFilled);
      return pay ? before.owed : {};
    } catch (e) {
      // A shell of this placement already in the log: the payment goes without one.
      if (e instanceof AlreadyCounted) withShell = false;
      else if (!(e instanceof ChangedMeanwhile)) throw e;
    }
  }
  return {};
}

export function StrandPlacementPlay({
  child,
  strand,
  placementId,
  onLeave,
  track,
}: {
  child: ChildProfile;
  strand: StrandId;
  /** The plan's placement id (`findMiniPlacement`: one per strand and placement reset). */
  placementId: string;
  /** The child is done (the runner stopped, Home, the wind-down): the host ends the request. */
  onLeave: () => void;
  /** Each answer as it is being written: the host waits for it before ending the request. */
  track: (answer: Promise<unknown>) => void;
}) {
  const { store, content, audio } = useAppServices();
  const { session, controller } = useSession();
  const raise = useRaise();
  const runner = useRef<PlacementRunner | null>(null);
  const [probeNo, setProbeNo] = useState(0);

  const load = useCallback(
    async (alive: () => boolean) => {
      if (!session) throw new Error('strand placement: no session');
      const engine = await import('@number-island/engine');
      const ctx = childContext(child, await store.childSettings(child.id));
      const state = await store.skillStates(child.id);
      if (!state) throw new Error(`strand placement: no learner state for ${child.id}`);
      const run = startStrandPlacement(engine, {
        graph: content.store.graph,
        child: ctx,
        state,
        strand,
        placementId,
      });
      if (!alive()) return;
      if (run.done !== null) {
        onLeave();
        return;
      }
      const base = createPlacementRunner(
        {
          engine,
          store,
          graph: content.store.graph,
          child: ctx,
          hosts: pierPlayable,
          answered: async (id, seed) =>
            probeAnswered(
              await store.db.events.where('type').equals('placement.probe').toArray(),
              id,
              seed,
            ),
          session: {
            sessionId: session.sessionId,
            recordMath: (ms) => controller.recordMath(ms),
            recordItem: () => controller.recordItem(),
          },
        },
        run,
      );
      // Every answer is handed to the host as it is written (an end must wait for it).
      runner.current = {
        run: () => base.run(),
        current: () => base.current(),
        idle: () => base.idle(),
        answer: (r, meta) => {
          const written = base.answer(r, meta);
          track(written);
          return written;
        },
      };
      setProbeNo((n) => n + 1);
    },
    [child, store, content, strand, placementId, session, controller, onLeave, track],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: read once, when the screen opens
  useEffect(() => {
    let alive = true;
    load(() => alive).catch(raise);
    return () => {
      alive = false;
    };
  }, []);

  const afterAnswer = useCallback(() => {
    const snap = controller.getSnapshot();
    const windingDown = snap.status === 'active' && snap.windDown !== null;
    if (!windingDown && runner.current?.current()) {
      setProbeNo((n) => n + 1);
      return;
    }
    onLeave();
  }, [controller, onLeave]);

  const active = runner.current;
  if (!active) return null;
  return (
    <div className="contents" data-testid="strand-placement" data-strand={strand}>
      <ProbeView
        key={probeNo}
        runner={active}
        audio={audio}
        boxes={false}
        onLeave={onLeave}
        onAnswered={afterAnswer}
        // Another tablet answered the same item, or the day changed: the request ends with what
        // was answered (the next plan offers the strand's ordinary request).
        onError={(e) =>
          e instanceof ProbeAnsweredElsewhere || e instanceof DayChanged ? onLeave() : raise(e)
        }
      />
    </div>
  );
}

export default StrandPlacementPlay;

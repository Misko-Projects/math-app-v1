// The app's TaskRunner for one request on screen (02 §5.6: the app owns the runner, a workshop
// only renders). One runner per mounted request: the request is accepted (and its event written)
// once, and it is finished however the child leaves (Home, the browser's back button, or before
// the runner was ready).

import type { ChildProfile, PlannedRequest } from '@number-island/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import { writeOnceGone } from '@/app/moduleReload';
import type { ActiveSession } from '@/app/session/SessionController';
import { useSession } from '@/app/session/SessionProvider';
import { pierPlayable } from '@/workshops/practice-pier/pierRequest';
import { childContext } from './childContext';
import { remediationQueue } from './remediationQueue';
import type { PierTaskRunner, RequestSummary, TaskRunnerDeps } from './TaskRunner';

/** The runner's code loads on demand (02 §6); the island fetches it ahead with its requests. */
export const loadRunner = () => import('./TaskRunner');

/** Throws `error` from render, so the route's error screen shows it (never a silent stall). */
export function useRaise(): (error: unknown) => void {
  const [, set] = useState<null>(null);
  return useCallback((error: unknown) => {
    set(() => {
      throw error;
    });
  }, []);
}

/**
 * The runner of `request`, or null until it is ready. The request of the first render is played.
 * `onFinished` is called once the screen is gone and the request is over: with its summary, or
 * with null when it could not be written (the error is in the diagnostics). What it returns is
 * waited for before this tab reloads (`moduleReload.ts`). An end that was not written is made
 * again before that reload, and `onFinished` is then called again, now with its summary.
 */
export function useRequestRunner(
  child: ChildProfile,
  session: ActiveSession,
  request: PlannedRequest,
  onFinished?: (summary: RequestSummary | null) => unknown,
  /** A turn of the weekly event instead of a request (`TaskRunnerDeps.event`). */
  event?: TaskRunnerDeps['event'],
): PierTaskRunner | null {
  const { store, content } = useAppServices();
  const { controller } = useSession();
  const raise = useRaise();
  const [runner, setRunner] = useState<PierTaskRunner | null>(null);
  // The ref outlives StrictMode's simulated remount, so the request is accepted once.
  const starting = useRef<Promise<PierTaskRunner> | null>(null);
  useEffect(() => {
    let alive = true;
    starting.current ??= (async () => {
      const [engine, { createTaskRunner }] = await Promise.all([
        import('@number-island/engine'),
        loadRunner(),
      ]);
      const ctx = childContext(child, await store.childSettings(child.id));
      const budgetMs = session.budgetMinutes * 60_000;
      // The AI helper (07 §2): its code loads only while the family's switch is on, and never for
      // a turn of the weekly event. The server checks the parent's consent as well.
      const family = event ? null : await store.familySettings();
      const ai = family?.['ai.feedback']
        ? (await import('@/ai/helper')).createAiHelper({
            store,
            content: {
              graph: content.store.graph,
              misconceptions: content.misconceptions,
              narrationKeys: Object.keys(content.narration),
            },
            child: ctx,
            mode: family['ai.feedbackMode'],
            paced: request.workshopId === 'rhythm-orchard',
          })
        : undefined;
      return createTaskRunner({
        engine,
        residents: content.store.gameData.residents,
        store,
        graph: content.store.graph,
        child: ctx,
        request,
        hosts: pierPlayable,
        misconceptions: content.misconceptions,
        queueRemediation: (r) => remediationQueue.add(child.id, r),
        ...(event ? { event } : {}),
        ...(ai ? { ai } : {}),
        session: {
          sessionId: session.sessionId,
          budgetMs,
          elapsedMs: () => controller.activeMs(),
          windingDown: () => {
            const snap = controller.getSnapshot();
            return snap.status === 'active' && snap.windDown !== null;
          },
          recordMath: (ms) => controller.recordMath(ms),
          recordItem: () => controller.recordItem(),
        },
      });
    })();
    starting.current.then((r) => alive && setRunner(r), raise);
    return () => {
      alive = false;
    };
  }, [child, session, request, store, content, controller, raise, event]);

  const mounted = useRef(false);
  const finished = useRef(onFinished);
  finished.current = onFinished;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      writeOnceGone(
        () => !mounted.current,
        async () => {
          const report = (e: unknown) => {
            recordDiagnostic('pier.finish', e);
            return null;
          };
          // Without a runner (its file did not load) nothing was answered: nothing is owed.
          const r = await starting.current?.catch(report);
          const owed: unknown[] = [];
          let summary: RequestSummary | null = null;
          if (r) {
            // Three tries, all before the host is told: none is made behind its back.
            const end = () => r.finish();
            summary = await end()
              .catch(end)
              .catch(end)
              .catch((e) => {
                owed.push(e);
                return report(e);
              });
          }
          await finished.current?.(summary);
          // Kept (`writeOnceGone`). Once it is written the host is called again: it pays the decor.
          if (owed.length > 0) throw owed[0];
        },
      );
    };
  }, []);
  return runner;
}

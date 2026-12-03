// The first resident's moment, the part on the island's own path (Refs #26 slice 26b, #35): when it
// starts. What it says and draws is in ./firstRunMoments, a chunk of its own that the island
// fetches as soon as the child's first build is ahead (`useMoments`), long before the moment.

import type { AudioManager } from '@number-island/shared';
import { useEffect, useRef, useState } from 'react';
import type { FirstBuildTarget } from './firstRun';

export type Moments = typeof import('./firstRunMoments');

let loading: Promise<Moments> | null = null;
/** The moment's chunk, fetched once (a failed fetch is tried again on the next call). */
export function loadMoments(): Promise<Moments> {
  loading ??= import('./firstRunMoments').catch((e: unknown) => {
    loading = null;
    throw e;
  });
  return loading;
}

/**
 * The moment's chunk once it is here; `wanted` fetches it (the first build is ahead). Its
 * components are drawn only from the module this returns, so nothing waits on a Suspense boundary.
 */
export function useMoments(wanted: boolean, onError: (e: unknown) => void): Moments | null {
  const [moments, setMoments] = useState<Moments | null>(null);
  const report = useRef(onError);
  report.current = onError;
  useEffect(() => {
    if (!wanted || moments) return;
    let alive = true;
    loadMoments().then(
      (m) => {
        if (alive) setMoments(m);
      },
      (e) => report.current(e),
    );
    return () => {
      alive = false;
    };
  }, [wanted, moments]);
  return moments;
}

export type Moment = 'door' | 'done' | null;

/**
 * The first home has gone up (its construction step ended): its resident moves in. `door`: the
 * guide says a new friend lives here, then the resident says their line, standing at the door for
 * at least AT_DOOR_MS; `done`: the guide says the day is done; then `onDone` (the wind-down).
 * Every line waits for quiet. The telling runs once, from the moment it starts to its end (its
 * own `done` does not restart or cancel it); leaving the island ends it.
 */
export function useMovedIn({
  target,
  construction,
  audio,
  onDone,
  onError,
}: {
  target: FirstBuildTarget | null;
  construction: { instanceId: string } | null;
  audio: AudioManager;
  onDone: () => void;
  onError: (e: unknown) => void;
}): Moment {
  const [moment, setMoment] = useState<Moment>(null);
  const buildingId = target?.building.id ?? null;
  const residentId = target?.residentId ?? null;
  const lastBuilt = useRef<string | null>(null);
  useEffect(() => {
    if (construction) {
      lastBuilt.current = construction.instanceId;
      return;
    }
    if (buildingId !== null && lastBuilt.current === buildingId)
      setMoment((m) => (m === null ? 'door' : m));
    lastBuilt.current = null;
  }, [construction, buildingId]);
  const latest = useRef({ onDone, onError });
  latest.current = { onDone, onError };
  const started = moment !== null;
  useEffect(() => {
    if (!started) return;
    let alive = true;
    let cancel = () => {};
    (async () => {
      const { tellMovedIn } = await loadMoments();
      if (!alive) return;
      await tellMovedIn({
        audio,
        residentId,
        alive: () => alive,
        onCancel: (c) => {
          cancel = c;
        },
        onDoorDone: () => setMoment('done'),
      });
      if (!alive) return;
      latest.current.onDone();
    })().catch((e) => latest.current.onError(e));
    return () => {
      alive = false;
      cancel();
    };
  }, [started, residentId, audio]);
  return moment;
}

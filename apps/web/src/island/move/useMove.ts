// The Move screen's state (`state.ts`) joined to the app (#358): the live island, the survey in
// turns, the session's time limit (05 §8), the write and the guide's voice.

import type { BuildingId, CollectionState, IslandState } from '@number-island/shared';
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef } from 'react';
import { useAppServices } from '@/app/AppServices';
import { useSession } from '@/app/session/SessionProvider';
import { useRaise } from '@/runner/useRequestRunner';
import { buildClock } from '../building/clock';
import { nonMathLeft, sentToTray } from '../decorate/rules';
import { useHub } from '../hub';
import { moveBuilding } from './actions';
import { movedTo } from './rules';
import { canMove, type MoveEvent, moveReducer, openMove, shownLines } from './state';
import { runSurvey, surveyKey } from './survey';
import { useGuideLines } from './useGuideLines';

/**
 * How long the keys wait for the survey on an island a move may repair, so the repairs can stand
 * first. Later answers only add their sign: the order does not change once it is shown.
 */
export const KEYS_WAIT_MS = 500;

export function useMove(
  island: IslandState,
  collection: CollectionState,
  forBuilding: BuildingId | null,
  on: {
    /** `written`: the last write, settled when it has ended. */
    close: (limit: boolean, written: Promise<unknown> | null) => void;
    /** Moving one building is not enough for `forBuilding` any more (#359). */
    all: (written: Promise<unknown> | null) => void;
  },
) {
  const { store, content } = useAppServices();
  const { controller } = useSession();
  const hub = useHub();
  const raise = useRaise();
  const { gameData } = content.store;
  const reducer = useMemo(() => moveReducer(gameData), [gameData]);
  const left = useCallback(() => {
    const active = controller.activeMs();
    return nonMathLeft(active, hub.nonMath.ms(active));
  }, [controller, hub.nonMath]);
  const [state, send] = useReducer(reducer, null, () =>
    openMove(island, { forBuilding, limited: left() < 1 }),
  );
  /** The state as the last event left it, for what runs outside a render. */
  const now = useRef(state);
  now.current = state;
  const live = useRef(island);
  live.current = island;

  // The island as it is: before it is painted, so the keys never act on a building that has gone.
  const key = surveyKey(island);
  const seen = useRef(key);
  useLayoutEffect(() => {
    if (seen.current !== key) send({ type: 'island', island: live.current });
    seen.current = key;
    return runSurvey(
      gameData,
      live.current,
      {
        fact: (fact) => send({ type: 'fact', fact }),
        settled: () => send({ type: 'settled' }),
      },
      // The building the child waits for is asked about next.
      (ids) => ids.find((id) => id === now.current.chosen?.instanceId),
    );
  }, [gameData, key]);
  useEffect(() => {
    const timer = setTimeout(() => send({ type: 'show' }), KEYS_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  // The time limit, as Decorate counts it: checked when what is left has passed, and again if the
  // session's clock stood still meanwhile.
  const { limit } = state;
  useEffect(() => {
    if (limit !== 'no') return;
    let cancel = () => {};
    const arm = () => {
      const ms = left();
      if (ms < 1) send({ type: 'limit' });
      else cancel = buildClock.current.after(ms, arm);
    };
    arm();
    return () => cancel();
  }, [limit, left]);

  const { saying, speak, hush } = useGuideLines(state.say, state.said);

  /** The last write, settled when it has ended; refused, something here is not as it was shown. */
  const written = useRef<Promise<unknown> | null>(null);
  const then = useRef(on);
  then.current = on;
  const over = state.left;
  useLayoutEffect(() => {
    if (!over) return;
    hush();
    if (over === 'all') then.current.all(written.current);
    else then.current.close(over === 'limit', written.current);
  }, [over, hush]);

  /** Set in the press itself: a second press in the same moment finds it. */
  const writing = useRef(false);
  const move = useCallback(() => {
    const { chosen, to } = now.current;
    if (writing.current || !canMove(now.current) || !chosen || !to) return;
    writing.current = true;
    send({ type: 'write' });
    written.current = moveBuilding(store, gameData, chosen.instanceId, chosen.from, to)
      .then((r) => {
        if (!r.ok) return send({ type: 'wrote', refusal: r.reason, away: [] });
        const after = movedTo(r.before, chosen.instanceId, to);
        const away = sentToTray(gameData, collection, r.before, after);
        send({ type: 'wrote', refusal: null, away });
      })
      .catch((error) => {
        written.current = null;
        send({ type: 'failed' });
        raise(error);
      })
      .finally(() => {
        writing.current = false;
      });
  }, [store, gameData, collection, raise]);

  return {
    state,
    send: send as (event: MoveEvent) => void,
    move,
    saying,
    /** The guide's words again, for the speaker. */
    replay: () => speak(shownLines(now.current)),
    speak,
  };
}

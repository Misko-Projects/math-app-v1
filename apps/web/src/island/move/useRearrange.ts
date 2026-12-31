// A rearrangement's state (`rearrangeState.ts`) joined to the app (#359): the live island, the search
// in turns, the write and the guide's voice.

import type { BuildingId, CollectionState, IslandState } from '@number-island/shared';
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import { useAppServices } from '@/app/AppServices';
import { useRaise } from '@/runner/useRequestRunner';
import { sentToTray } from '../decorate/rules';
import { rearrangeBuildings } from './actions';
import {
  canRearrange,
  openRearrange,
  planOf,
  rearrangeLines,
  rearrangeReducer,
  searching,
} from './rearrangeState';
import { findWay } from './room';
import { allMoved } from './rules';
import { inTurns } from './survey';
import { useGuideLines } from './useGuideLines';
import { KEYS_WAIT_MS } from './useMove';

export function useRearrange(
  island: IslandState,
  collection: CollectionState,
  forBuilding: BuildingId,
  on: {
    /**
     * Moving one building is enough now. `island`: the live one, or what a refused write read, while
     * the live one has not changed since.
     * `written`: the last write, settled when it has ended.
     */
    one: (written: Promise<unknown> | null, island: IslandState) => void;
    /** The child left. A write that fails from now on rejects `written`: it is told of there. */
    close: (written: Promise<unknown> | null) => void;
  },
) {
  const { store, content } = useAppServices();
  const raise = useRaise();
  const { gameData } = content.store;
  const [state, send] = useReducer(rearrangeReducer, island, openRearrange);
  /** The state as the last event left it, for what runs outside a render. */
  const now = useRef(state);
  now.current = state;

  // Before it is painted: the tick never stands beside a plan for an island that is gone.
  const seen = useRef(island);
  useLayoutEffect(() => {
    if (seen.current !== island) send({ type: 'island', island });
    seen.current = island;
  }, [island]);

  /** What a refused write read, and the live island it was read after: any newer one wins. */
  const read = useRef<{ after: IslandState; island: IslandState } | null>(null);

  const { search } = state;
  const searches = searching(state);
  useEffect(() => {
    if (!searches) return;
    const timer = setTimeout(() => send({ type: 'wait', search }), KEYS_WAIT_MS);
    const cancel = inTurns(findWay(gameData, now.current.island, forBuilding), (found) =>
      send({ type: 'found', search, found }),
    );
    return () => {
      clearTimeout(timer);
      cancel();
    };
  }, [searches, search, gameData, forBuilding]);

  const { saying, speak, hush } = useGuideLines(state.say, state.said);

  /** The last write, settled when it has ended; refused, something here is not as it was shown. */
  const written = useRef<Promise<unknown> | null>(null);
  const then = useRef(on);
  then.current = on;
  const over = state.left;
  useLayoutEffect(() => {
    if (!over) return;
    hush();
    // The live one may have come with the answer, too late for the state.
    const live = seen.current;
    const known = read.current?.after === live ? read.current.island : live;
    if (over === 'one') then.current.one(written.current, known);
    else then.current.close(written.current);
  }, [over, hush]);

  /** Set in the press itself: a second press in the same moment finds it. */
  const writing = useRef(false);
  const rearrange = useCallback(() => {
    if (writing.current || !canRearrange(now.current)) return;
    const moves = planOf(now.current);
    writing.current = true;
    send({ type: 'write' });
    written.current = rearrangeBuildings(store, gameData, moves)
      .then(async (r) => {
        if (!r.ok) {
          const after = seen.current;
          read.current = { after, island: await store.island() };
          const live = seen.current;
          return send({ type: 'refused', island: live === after ? read.current.island : live });
        }
        const after = allMoved(r.before, moves);
        const away = sentToTray(gameData, collection, r.before, after);
        send({ type: 'wrote', island: after, away });
      })
      .catch((error) => {
        // This screen is gone, and could not raise it: whoever has `written` does.
        if (now.current.left) throw error;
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
    home: useCallback(() => send({ type: 'home' }), []),
    rearrange,
    saying,
    /** The guide's words again, for the speaker. */
    replay: () => speak(rearrangeLines(now.current)),
    speak,
  };
}

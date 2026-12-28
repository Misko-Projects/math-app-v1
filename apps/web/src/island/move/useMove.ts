// The Move screen's state (`state.ts`) joined to the app (#358): the live island, the survey in
// turns, the session's time limit (05 §8), the write and the guide's voice.

import type { BuildingId, CollectionState, IslandState, NarrationKey } from '@number-island/shared';
import { sayLines } from '@number-island/ui';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { useAppServices } from '@/app/AppServices';
import { useSession } from '@/app/session/SessionProvider';
import { useRaise } from '@/runner/useRequestRunner';
import { buildClock } from '../building/clock';
import { decorItems, nonMathLeft } from '../decorate/rules';
import { useHub } from '../hub';
import { moveBuilding } from './actions';
import { movedTo } from './rules';
import { canMove, type MoveEvent, moveReducer, openMove, shownLines } from './state';
import { buildingsKey, runSurvey, surveyKey } from './survey';

/**
 * How long the keys wait for the survey on an island a move may repair, so the repairs can stand
 * first. Later answers only add their sign: the order does not change once it is shown.
 */
export const KEYS_WAIT_MS = 500;

export function useMove(
  island: IslandState,
  collection: CollectionState,
  forBuilding: BuildingId | null,
  onClose: (limit: boolean, changed: Promise<unknown> | null) => void,
) {
  const { store, content, audio } = useAppServices();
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

  // The guide's words, and the one being said now (the picture it is about stands out with it).
  const [saying, setSaying] = useState<NarrationKey | null>(null);
  const turn = useRef(0);
  const speak = useCallback(
    (lines: readonly NarrationKey[]) => {
      turn.current += 1;
      const mine = turn.current;
      const over = () => turn.current !== mine;
      audio.cancelSpeech();
      void sayLines(
        audio,
        lines.map((line) => ({ key: line })),
        {
          stopped: over,
          onLine: (i) => {
            if (!over()) setSaying(i === null ? null : (lines[i] ?? null));
          },
        },
      );
    },
    [audio],
  );
  const { said } = state;
  useEffect(() => {
    if (said > 0) speak(now.current.say);
  }, [said, speak]);
  useEffect(
    () => () => {
      turn.current += 1;
    },
    [],
  );

  const close = useRef(onClose);
  close.current = onClose;
  const over = state.left;
  const [opened] = useState(() => buildingsKey(island));
  /** The last write, settled when it has ended; null when it changed nothing. */
  const written = useRef<Promise<unknown> | null>(null);
  useLayoutEffect(() => {
    if (!over) return;
    turn.current += 1;
    audio.cancelSpeech();
    // A move counts from its press: this screen may close before it hears that the island changed.
    const synced = buildingsKey(live.current) !== opened;
    close.current(over === 'limit', written.current ?? (synced ? Promise.resolve() : null));
    // Opened from the Build sheet, which has closed: the focus goes back to that sheet's button.
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>('[data-testid="build-open"]')?.focus(),
    );
  }, [over, audio, opened]);

  /** Set in the press itself: a second press in the same moment finds it. */
  const writing = useRef(false);
  const move = useCallback(() => {
    const { chosen, to } = now.current;
    if (writing.current || !canMove(now.current) || !chosen || !to) return;
    writing.current = true;
    send({ type: 'write' });
    written.current = moveBuilding(store, gameData, chosen.instanceId, chosen.from, to)
      .then((r) => {
        if (!r.ok) {
          // Refused for a road or a land that came meanwhile: the menu stays the one it was.
          if (buildingsKey(r.before) === opened) written.current = null;
          return send({ type: 'wrote', refusal: r.reason, away: [] });
        }
        // The decorations that stood where the building stands now are in the tray again.
        const standing = (i: IslandState) =>
          decorItems(gameData, i, collection).filter((d) => d.pos !== null);
        const after = standing(movedTo(r.before, chosen.instanceId, to));
        const away = standing(r.before)
          .map((d) => d.instanceId)
          .filter((id) => !after.some((d) => d.instanceId === id));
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
  }, [store, gameData, collection, raise, opened]);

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

// Decorate mode on the island (05 §6, §8; 06 §2 "Build / Decorate"; #22 part 4, #285): the state
// (`state.ts`) with the pieces as they stand, the time cap that closes it, and its writes.
//
// - Opening asks the time cap first (`nonMathLeft`): with nothing left, the mode stays closed and
//   the guide says that decorating is open after the next request. While it is open a timer on
//   the island's clock (`buildClock`, which tests move) ends it when the cap is reached.
// - A piece is picked in the tray (or by pressing it on the map), then put on one of the offered
//   plots: an event is written and the piece is no longer in hand. The last change can be taken
//   back until the mode closes.

import type { ChildProfile, NarrationKey, Plot } from '@number-island/shared';
import { useSpeech } from '@number-island/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { useSession } from '@/app/session/SessionProvider';
import { useCollection, useIsland } from '@/data/hooks';
import { useRaise } from '@/runner/useRequestRunner';
import { buildClock } from '../building/clock';
import { useHub } from '../hub';
import { type DecorItem, decorAnchors, decorItems, nonMathLeft } from './rules';
import { CLOSED, type DecorEvent, decorLine, decorNext } from './state';

export interface Decorate {
  /** The mode is on: the requests step aside and the tray shows. */
  open: boolean;
  /** The tray was opened once: its code is loaded and stays. */
  used: boolean;
  /** The cap closed the mode, or kept it closed: said until the child leaves the island. */
  capped: boolean;
  /** The guide's line while the mode is open; null until the pieces are read. */
  line: NarrationKey | null;
  /** Every owned piece, with where it stands. */
  items: DecorItem[];
  /** The piece in hand. */
  selected: DecorItem | null;
  /** Where the piece in hand may go. */
  anchors: Plot[];
  /** The plot that was refused for it. */
  refused: Plot | null;
  /** The last change can be asked back. */
  canUndo: boolean;
  /** Whether `start` would open decorating now (the session's non-math time is not used up). */
  canOpen(): boolean;
  start(): void;
  done(): void;
  /** Takes a piece in hand, in the tray or `onMap`; null lets it go. */
  select(instanceId: string | null, onMap?: boolean): void;
  place(plot: Plot): void;
  putAway(): void;
  undo(): void;
}

const NONE: DecorItem[] = [];

export function useDecorate(
  child: ChildProfile,
  /** What the guide says when the cap closes the mode, or keeps it closed. */
  closedLine: NarrationKey,
  /** The cap did: the way back to a friend may show. */
  onCapped: () => void,
): Decorate {
  const { store, content, audio } = useAppServices();
  const { controller } = useSession();
  const { say } = useSpeech();
  const raise = useRaise();
  const hub = useHub();
  const island = useIsland();
  const collection = useCollection();
  const { gameData } = content.store;
  const [used, setUsed] = useState(false);
  // Every event is taken on the state as it is, not as it was drawn: two presses can come before
  // the screen is drawn again.
  const now = useRef(CLOSED);
  const [state, setState] = useState(CLOSED);
  const send = useCallback(
    (e: DecorEvent) => {
      const was = now.current;
      const next = decorNext(was, e);
      now.current = next;
      setState(next);
      const { job } = next;
      if (!job || was.job) return;
      import('./actions')
        .then(({ changeDecor }) => changeDecor(store, gameData, child.id, job))
        .then(
          (answer) => send({ type: 'answer', answer, at: performance.now() }),
          (error) => {
            send({ type: 'failed' });
            raise(error);
          },
        );
    },
    [store, gameData, child.id, raise],
  );

  const left = useCallback(() => {
    const active = controller.activeMs();
    return nonMathLeft(active, hub.nonMath.ms(active));
  }, [controller, hub.nonMath]);
  /** Whether the Decorate button would open now (the one check: `start` and the gift's line). */
  const canOpen = useCallback(() => left() >= 1, [left]);

  const closed = useRef(() => {});
  closed.current = () => {
    audio.stop();
    say(closedLine);
    onCapped();
  };

  /** The time is up: the mode ends. */
  const cap = useCallback(() => {
    if (!now.current.open) return;
    send({ type: 'cap' });
    closed.current();
  }, [send]);
  /** What writes: a press that comes after the time is up, and before the timer below, ends it too. */
  const write = (e: DecorEvent) => (canOpen() ? send(e) : cap());

  // The time cap ends the mode: checked when what is left has passed, and again if the session's
  // clock stood still meanwhile (the screen was hidden).
  const { open } = state;
  useEffect(() => {
    if (!open) return;
    let cancel = () => {};
    const arm = () => {
      if (canOpen()) cancel = buildClock.current.after(left(), arm);
      else cap();
    };
    arm();
    return () => cancel();
  }, [open, left, canOpen, cap]);

  const items = useMemo(
    () => (island && collection ? decorItems(gameData, island, collection) : NONE),
    [gameData, island, collection],
  );
  /** The pieces are read (the island and the collection): until then `items` is empty, not "all placed". */
  const known = island !== undefined && collection !== undefined;
  useEffect(() => {
    if (known) send({ type: 'owned', ids: items.map((i) => i.instanceId) });
  }, [known, items, send]);
  const selected = items.find((i) => i.instanceId === state.hand) ?? null;
  const anchors = useMemo(
    () => (island && selected ? decorAnchors(gameData, island, items, selected) : []),
    [gameData, island, items, selected],
  );

  // Opened before the pieces were read (a fast tap as the island opens), the line comes once they
  // are, so the guide never says everything is placed when nothing was read yet (#35).
  const line =
    open && known
      ? decorLine(state, {
          room: anchors.length > 0,
          spare: items.some((i) => i.pos === null),
        })
      : null;
  // Said when the child did something, and when the last plot goes, or one comes, for the piece
  // in hand.
  const said = useRef({ n: 0, room: true });
  const room = selected === null || anchors.length > 0;
  useEffect(() => {
    if (!line) return;
    const was = said.current;
    said.current = { n: state.said, room };
    if (was.n === state.said && (was.room === room || state.hand === null)) return;
    audio.stop();
    say(line);
  }, [line, room, state.said, state.hand, audio, say]);

  return {
    open,
    used,
    capped: state.capped,
    line,
    items,
    selected,
    anchors,
    refused: state.refused,
    canUndo: state.last !== null,
    canOpen,
    start() {
      const free = canOpen();
      send({ type: 'open', left: free });
      if (!free) return closed.current();
      setUsed(true);
      audio.stop();
    },
    done: () => send({ type: 'close' }),
    select: (instanceId, onMap) =>
      send({ type: 'take', instanceId, ...(onMap ? { at: performance.now() } : {}) }),
    place: (plot) => write({ type: 'put', plot }),
    putAway: () => write({ type: 'away' }),
    undo: () => write({ type: 'undo' }),
  };
}

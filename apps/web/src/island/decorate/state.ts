// What decorate mode does next (05 §6, §8; #22 part 4, #285), as one pure function: touches, a
// second finger, the answer of a write, a sync and the time cap can come in any order. The hook
// (`useDecorate`) sends the events and makes the writes; it decides nothing itself.
//
// - One change is written at a time (`job`). A touch that would write another one meanwhile does
//   nothing, so a double press writes one event.
// - A piece stays in hand until its write is answered. A piece the child took meanwhile stays in
//   hand; a refused plot leaves the piece in hand and the child chooses again.
// - `last` is the change that can be taken back: the latest one of this opening of the mode. It
//   goes with the next change, once taken back, and when the mode closes. Whether it still can be
//   is asked as it is written (`actions.ts`), never guessed here.
// - The mode closes at once, whatever is being written: that is written whole or not at all, and
//   its answer changes nothing any more.

import type { NarrationKey, Plot } from '@number-island/shared';

/** A change of one piece as it was written: where it stood before and after (null: in the tray). */
export interface DecorChange {
  instanceId: string;
  from: Plot | null;
  to: Plot | null;
  /** The event that made it. */
  eventId: string;
}

/** What is to be written. */
export type DecorAct =
  | { act: 'put'; instanceId: string; plot: Plot }
  | { act: 'away'; instanceId: string }
  | { act: 'undo'; change: DecorChange };

/**
 * - `taken`: the plot is not free any more; another one may be.
 * - `gone`: the piece is not the family's any more, or no longer stands: nothing to do.
 * - `late`: the change can no longer be taken back.
 */
export type DecorRefusal = 'taken' | 'gone' | 'late';
export type DecorAnswer = { ok: true; change: DecorChange } | { ok: false; why: DecorRefusal };

export interface DecorState {
  open: boolean;
  /** The cap closed the mode, or kept it closed. */
  capped: boolean;
  /** The piece in hand (its instance id). */
  hand: string | null;
  /** The plot that was refused for it. */
  refused: Plot | null;
  /** The last change could not be taken back. */
  late: boolean;
  /** What is being written; `over`: the mode has closed since. */
  job: (DecorAct & { over?: boolean }) | null;
  last: DecorChange | null;
  /** The piece just put down, and until when a press on the map does not take it up again. */
  put: { instanceId: string; until: number } | null;
  /** Grows whenever the guide's line is to be said. */
  said: number;
}

export type DecorEvent =
  /** The Decorate button; `left`: the cap leaves time for it. */
  | { type: 'open'; left: boolean }
  | { type: 'close' }
  | { type: 'cap' }
  /** A press on a piece in the tray or on the map (`at`: on the map, when), or null: let it go. */
  | { type: 'take'; instanceId: string | null; at?: number }
  | { type: 'put'; plot: Plot }
  | { type: 'away' }
  | { type: 'undo' }
  | { type: 'answer'; answer: DecorAnswer; at: number }
  /** The write failed (it is reported elsewhere): nothing was written. */
  | { type: 'failed' }
  /** A sync: these pieces are the family's now. */
  | { type: 'owned'; ids: readonly string[] };

/** The second tap of a double tap would land on the piece the first one put down (06 §4). */
export const DOUBLE_TAP_MS = 400;

export const CLOSED: DecorState = {
  open: false,
  capped: false,
  hand: null,
  refused: null,
  late: false,
  job: null,
  last: null,
  put: null,
  said: 0,
};

const shut = (s: DecorState): DecorState => ({
  ...CLOSED,
  capped: s.capped,
  said: s.said,
  job: s.job && { ...s.job, over: true },
});

export function decorNext(s: DecorState, e: DecorEvent): DecorState {
  if (e.type === 'answer' || e.type === 'failed') {
    const { job } = s;
    if (!job) return s;
    const idle = { ...s, job: null };
    if (e.type === 'failed' || job.over) return idle;
    if (!e.answer.ok) {
      const { why } = e.answer;
      if (why === 'late') return { ...idle, last: null, late: true, said: s.said + 1 };
      // The child has let the piece go, or taken another one: it is about nothing any more.
      if (job.act === 'undo' || s.hand !== job.instanceId) return idle;
      if (why === 'gone') return { ...idle, hand: null, refused: null };
      return { ...idle, refused: job.act === 'put' ? job.plot : null, said: s.said + 1 };
    }
    if (job.act === 'undo') return { ...idle, last: null };
    const { instanceId } = job;
    return {
      ...idle,
      last: e.answer.change,
      ...(s.hand === instanceId ? { hand: null, refused: null } : {}),
      put: job.act === 'put' ? { instanceId, until: e.at + DOUBLE_TAP_MS } : null,
    };
  }
  if (e.type === 'open')
    return e.left
      ? { ...shut(s), open: true, capped: false, said: s.said + 1 }
      : { ...shut(s), capped: true };
  if (!s.open) return s;
  switch (e.type) {
    case 'close':
      return shut(s);
    case 'cap':
      return { ...shut(s), capped: true };
    case 'take': {
      const { instanceId, at } = e;
      if (at !== undefined && s.put?.instanceId === instanceId && at < s.put.until) return s;
      const said = instanceId === null ? s.said : s.said + 1;
      return { ...s, hand: instanceId, refused: null, late: false, said };
    }
    case 'put':
      if (s.job || s.hand === null) return s;
      return { ...s, job: { act: 'put', instanceId: s.hand, plot: e.plot }, late: false };
    case 'away':
      if (s.job || s.hand === null) return s;
      return { ...s, job: { act: 'away', instanceId: s.hand }, late: false };
    case 'undo':
      if (s.job || !s.last) return s;
      return { ...s, job: { act: 'undo', change: s.last }, hand: null, refused: null, late: false };
    case 'owned':
      return s.hand === null || e.ids.includes(s.hand) ? s : { ...s, hand: null, refused: null };
  }
}

/** The guide's line while the mode is open. `room`: the piece in hand has a legal plot. */
export function decorLine(
  s: Pick<DecorState, 'hand' | 'refused' | 'late'>,
  { room, spare }: { room: boolean; spare: boolean },
): NarrationKey {
  if (s.late) return 'ui.decor.late';
  if (s.hand === null) return spare ? 'ui.decor.pick' : 'ui.decor.all';
  if (!room) return 'ui.build.noroom';
  return s.refused ? 'ui.build.other' : 'ui.decor.place';
}

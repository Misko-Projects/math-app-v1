// @vitest-environment node
// Decorate mode's state on its own (#285): every order in which touches, a second finger, the answer
// of a write, a sync and the time cap can come. The writes themselves are in `decorate.test.ts`.

import type { Plot } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import {
  CLOSED,
  type DecorAnswer,
  type DecorChange,
  type DecorEvent,
  type DecorState,
  DOUBLE_TAP_MS,
  decorLine,
  decorNext,
} from './state';

const A = 'bench-1';
const B = 'pot-1';
const P: Plot = [3, 4];
const Q: Plot = [5, 4];
const change = (instanceId = A, to: Plot | null = P, from: Plot | null = null): DecorChange => ({
  instanceId,
  from,
  to,
  eventId: `event ${instanceId}`,
});
const run = (events: readonly DecorEvent[], from: DecorState = CLOSED) =>
  events.reduce(decorNext, from);
const open: DecorEvent = { type: 'open', left: true };
const take = (instanceId: string | null, at?: number): DecorEvent => ({
  type: 'take',
  instanceId,
  ...(at === undefined ? {} : { at }),
});
const put = (plot: Plot): DecorEvent => ({ type: 'put', plot });
const ok = (c = change(), at = 1000): DecorEvent => ({
  type: 'answer',
  answer: { ok: true, change: c },
  at,
});
const no = (why: Extract<DecorAnswer, { ok: false }>['why']): DecorEvent => ({
  type: 'answer',
  answer: { ok: false, why },
  at: 1000,
});
/** A piece was put down: it can be taken back. */
const placed = [open, take(A), put(P), ok()];

describe('putting a piece down', () => {
  it('writes once for a double press, and the piece stays in hand until the answer', () => {
    const once = run([open, take(A), put(P)]);
    expect(once.job).toEqual({ act: 'put', instanceId: A, plot: P });
    expect(once.hand).toBe(A);
    // The second press, and one on another plot, while it is being written.
    expect(decorNext(once, put(P))).toBe(once);
    expect(decorNext(once, put(Q))).toBe(once);
    expect(decorNext(once, { type: 'away' })).toBe(once);
    const done = decorNext(once, ok());
    expect(done).toMatchObject({ job: null, hand: null, last: change() });
    // A third press after the answer: nothing is in hand.
    expect(decorNext(done, put(P))).toBe(done);
  });

  it('the second tap of a double tap does not take up the piece just put down', () => {
    const s = run(placed);
    expect(decorNext(s, take(A, 1000 + DOUBLE_TAP_MS - 1))).toBe(s);
    // Later it does; so do another piece at once, and the same one from the tray.
    expect(decorNext(s, take(A, 1000 + DOUBLE_TAP_MS)).hand).toBe(A);
    expect(decorNext(s, take(B, 1001)).hand).toBe(B);
    expect(decorNext(s, take(A)).hand).toBe(A);
  });

  it('a piece taken while the last one is being written stays in hand', () => {
    const s = run([open, take(A), put(P), take(B), ok()]);
    expect(s).toMatchObject({ hand: B, job: null, last: change() });
    // Let go meanwhile: nothing is in hand, and a refusal says nothing.
    const free = run([open, take(A), put(P), take(null)]);
    expect(decorNext(free, no('taken'))).toMatchObject({ hand: null, refused: null, job: null });
    expect(decorNext(free, no('taken')).said).toBe(free.said);
    expect(run([open, take(A), put(P), take(B), no('taken')])).toMatchObject({
      hand: B,
      refused: null,
    });
  });

  it('a refused plot keeps the piece in hand and asks for another place', () => {
    const before = run([open, take(A), put(P)]);
    const s = decorNext(before, no('taken'));
    expect(s).toMatchObject({ hand: A, refused: P, job: null, last: null });
    expect(s.said).toBe(before.said + 1);
    expect(decorLine(s, { room: true, spare: true })).toBe('ui.build.other');
    expect(run([put(Q), ok(change(A, Q))], s)).toMatchObject({ hand: null, refused: null });
    // The change before it can still be taken back: the refusal changed nothing.
    expect(run([...placed, take(B), put(Q), no('taken')]).last).toEqual(change());
  });

  it('a failed write leaves everything as it was', () => {
    const s = run([open, take(A), put(P), { type: 'failed' }]);
    expect(s).toMatchObject({ hand: A, job: null, last: null, refused: null });
  });

  it('a piece that is not the family’s any more leaves the hand', () => {
    expect(run([open, take(A), { type: 'owned', ids: [B] }]).hand).toBeNull();
    expect(run([open, take(A), { type: 'owned', ids: [A, B] }]).hand).toBe(A);
    expect(run([open, take(A), put(P), no('gone')]).hand).toBeNull();
  });
});

describe('taking the last change back', () => {
  it('is offered after placing, moving and putting away; one step, once', () => {
    expect(run([open]).last).toBeNull();
    const s = run(placed);
    const undoing = decorNext(s, { type: 'undo' });
    expect(undoing.job).toEqual({ act: 'undo', change: change() });
    // Pressed twice.
    expect(decorNext(undoing, { type: 'undo' })).toBe(undoing);
    const done = decorNext(undoing, ok(change(A, null, P)));
    expect(done).toMatchObject({ last: null, job: null, hand: null });
    expect(decorNext(done, { type: 'undo' })).toBe(done);
    const away = run([take(A), { type: 'away' }, ok(change(A, null, P))], s);
    expect(away.last).toEqual(change(A, null, P));
  });

  it('goes to the next change, but not to one that was refused or failed', () => {
    const next = change(B, Q);
    expect(run([...placed, take(B), put(Q), ok(next)]).last).toEqual(next);
    expect(run([...placed, take(B), put(Q), { type: 'failed' }]).last).toEqual(change());
    // Not while the next one is being written: nobody knows yet which one it would be.
    const writing = run([...placed, take(B), put(Q)]);
    expect(decorNext(writing, { type: 'undo' })).toBe(writing);
  });

  it('lets go of the piece in hand', () => {
    expect(run([...placed, take(B), { type: 'undo' }]).hand).toBeNull();
  });

  it('too late: says so once, and is over', () => {
    const undoing = run([...placed, { type: 'undo' }]);
    const s = decorNext(undoing, no('late'));
    expect(s).toMatchObject({ last: null, late: true, job: null });
    expect(s.said).toBe(undoing.said + 1);
    expect(decorLine(s, { room: true, spare: true })).toBe('ui.decor.late');
    expect(decorNext(s, take(B)).late).toBe(false);
    // The undo failed to be written: it can be tried again.
    expect(decorNext(undoing, { type: 'failed' }).last).toEqual(change());
  });
});

describe('the mode closes', () => {
  const ends: DecorEvent[] = [{ type: 'close' }, { type: 'cap' }];

  it('with a piece in hand: nothing is written and nothing can be taken back', () => {
    for (const end of ends) {
      const s = run([...placed, take(B), end]);
      expect(s).toMatchObject({ open: false, hand: null, job: null, last: null });
      expect(s.capped).toBe(end.type === 'cap');
      for (const late of [take(A), put(P), { type: 'undo' }, { type: 'away' }] as DecorEvent[])
        expect(decorNext(s, late)).toBe(s);
    }
  });

  it('while a change is being written: its answer changes nothing, also after it opens again', () => {
    for (const end of ends)
      for (const answer of [ok(), no('taken'), no('late'), { type: 'failed' } as DecorEvent]) {
        const s = run([open, take(A), put(P), end, answer]);
        expect(s).toMatchObject({ open: false, job: null, last: null, late: false });
        const again = run([open, take(A), put(P), end, open, take(A), answer]);
        expect(again).toMatchObject({ hand: A, job: null, last: null, refused: null });
      }
  });

  it('the cap keeps it closed, and says no line of the mode', () => {
    const s = decorNext(CLOSED, { type: 'open', left: false });
    expect(s).toMatchObject({ open: false, capped: true, said: 0 });
    expect(decorNext(s, open)).toMatchObject({ open: true, capped: false, said: 1 });
  });
});

it('the line follows the piece in hand', () => {
  const s = run([open]);
  expect(decorLine(s, { room: false, spare: true })).toBe('ui.decor.pick');
  expect(decorLine(s, { room: false, spare: false })).toBe('ui.decor.all');
  const held = decorNext(s, take(A));
  expect(decorLine(held, { room: true, spare: true })).toBe('ui.decor.place');
  expect(decorLine(held, { room: false, spare: true })).toBe('ui.build.noroom');
});

// Every order of up to six events, on a small island that the writes really change: whatever
// comes, each press writes at most one change, only the open mode holds or offers anything, and what can be
// taken back is what this opening wrote last.
it('holds in every order', () => {
  const events = [
    'open',
    'capped',
    'cap',
    'close',
    'A',
    'B',
    'none',
    'put',
    'away',
    'undo',
    'sync',
  ];
  let orders = 0;
  // Compared without `expect`, which is slow this many times over (CI ran out of its 5 s).
  const wrong: string[] = [];
  const check = (rule: string, good: boolean, s: DecorState) => {
    if (!good && wrong.length < 5) wrong.push(`${rule}: ${JSON.stringify(s)}`);
  };
  const sameJob = (a: DecorState['job'], b: DecorState['job']) =>
    JSON.stringify({ ...a, over: false }) === JSON.stringify({ ...b, over: false });
  const walk = (
    s: DecorState,
    at: Record<string, Plot | null>,
    wrote: string | null,
    n: number,
  ) => {
    orders += 1;
    const empty = s.hand === null && s.last === null && !s.late && s.refused === null;
    check('closed, it holds nothing', s.open || empty, s);
    check('what can go back', (s.last?.eventId ?? null) === (s.open ? wrote : null), s);
    if (n === 0) return;
    const step = (e: DecorEvent, where = at) => {
      const next = decorNext(s, e);
      check('said never goes back', next.said >= s.said, next);
      // Only one write at a time: a job stays the same until it is answered.
      if (s.job) check('one write at a time', next.job !== null && sameJob(next.job, s.job), next);
      walk(next, where, next.open && s.open ? wrote : null, n - 1);
    };
    if (s.job) {
      const { job } = s;
      const id = job.act === 'undo' ? job.change.instanceId : job.instanceId;
      const from = at[id] ?? null;
      const to = job.act === 'put' ? job.plot : job.act === 'undo' ? job.change.from : null;
      const made = { instanceId: id, from, to, eventId: `${n}` };
      const kept = s.open && !job.over;
      walk(
        decorNext(s, ok(made)),
        { ...at, [id]: to },
        kept ? (job.act === 'undo' ? null : `${n}`) : wrote,
        n - 1,
      );
      const refused = decorNext(s, no(job.act === 'undo' ? 'late' : 'taken'));
      walk(refused, at, kept && job.act === 'undo' ? null : wrote, n - 1);
    }
    for (const e of events) {
      if (e === 'open' || e === 'capped') {
        if (!s.open) step({ type: 'open', left: e === 'open' });
      } else if (e === 'A' || e === 'B') step(take(e));
      else if (e === 'none') step(take(null));
      else if (e === 'put') step(put(P));
      else if (e === 'sync') step({ type: 'owned', ids: ['B'] });
      else step({ type: e as 'cap' | 'close' | 'away' | 'undo' });
    }
  };
  walk(run([open, take('A'), put(Q)]), { A: null, B: null }, null, 5);
  expect(wrong).toEqual([]);
  expect(orders).toBeGreaterThan(10_000);
});

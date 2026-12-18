import { describe, expect, it } from 'vitest';
import {
  type FocusCommit,
  type LostFocus,
  type LostFocusEvent,
  layoutSettled,
  nextLostFocus,
} from './focusRestore';

// The record of a control a turn took away (#263, review rounds 6 and 7): one at most, never an
// element, resolved exactly once.

const NEXT = '[data-cue="next"] button';
const KEY = '.ni-pad__key[data-key="3"]';

/** A quiet commit of room change `gen`: nothing lost, focus nowhere, not settled. */
const commit = (gen: number, over: Partial<FocusCommit> = {}): FocusCommit => ({
  kind: 'commit',
  lost: null,
  gen,
  focusElsewhere: false,
  locked: false,
  settled: false,
  has: () => true,
  ...over,
});

/** Plays events from no record; the record after each, and every control focused. */
function play(events: readonly LostFocusEvent[]) {
  let record: LostFocus | null = null;
  const restored: string[] = [];
  for (const e of events) {
    const out = nextLostFocus(record, e);
    record = out.record;
    if (out.restore) restored.push(out.restore);
  }
  return { record, restored };
}

describe('the record of a control a turn took away', () => {
  it('opens when a focused control is gone, held until the layout settles', () => {
    const out = nextLostFocus(null, commit(2, { lost: NEXT }));
    expect(out).toEqual({ record: { sel: NEXT, gen: 2 }, restore: null });
    expect(nextLostFocus(out.record, commit(2))).toEqual({ record: out.record, restore: null });
  });

  it('gives the focus back once, in the first settled layout with a replacement', () => {
    const { record, restored } = play([
      commit(2, { lost: KEY }),
      commit(2),
      commit(2, { settled: true }),
      commit(2, { settled: true }),
      commit(3, { settled: true }),
    ]);
    expect(restored).toEqual([KEY]);
    expect(record).toBeNull();
  });

  it('resolves in the commit that loses it when that layout is already settled', () => {
    expect(nextLostFocus(null, commit(2, { lost: KEY, settled: true }))).toEqual({
      record: null,
      restore: KEY,
    });
  });

  // Every way a pending record ends without the focus given back.
  const pending = { sel: NEXT, gen: 2 } as const;
  const drops: [string, LostFocusEvent][] = [
    ['a settled layout without a replacement', commit(2, { settled: true, has: () => false })],
    ['the focus moved outside the widget (or anywhere)', { kind: 'focusin' }],
    [
      'a focus on another control in the widget, seen at a commit',
      commit(2, { focusElsewhere: true }),
    ],
    ['a second room change before the first settled', commit(3)],
    ['the child’s Next or Back', { kind: 'step' }],
    ['an accepted answer or the guide’s turn (the widget locked)', commit(2, { locked: true })],
  ];
  it.each(drops)('is dropped on %s', (_, e) => {
    expect(nextLostFocus(pending, e)).toEqual({ record: null, restore: null });
  });

  it.each(drops)('once dropped on %s, nothing brings it back', (_, e) => {
    const { record, restored } = play([
      commit(2, { lost: NEXT }),
      e,
      commit(2),
      commit(2, { settled: true }),
      commit(3),
      commit(3, { settled: true }),
      commit(4, { settled: true }),
    ]);
    expect(restored).toEqual([]);
    expect(record).toBeNull();
  });

  it('a newer room change replaces the older record, never both', () => {
    const { restored } = play([
      commit(2, { lost: NEXT }),
      commit(3, { lost: KEY }),
      commit(3, { settled: true }),
    ]);
    expect(restored).toEqual([KEY]);
    // A newer change that lost nothing: no record at all.
    expect(play([commit(2, { lost: NEXT }), commit(3), commit(3, { settled: true })])).toEqual({
      record: null,
      restored: [],
    });
  });

  it('the reviewer’s round trip: lost, focus outside, then the body, a turn back', () => {
    // Round 6: Next lost in the column, focus moved outside and back to the body, the turn back
    // draws Next again. The record ended when the focus moved; the later turn lost nothing.
    const { restored } = play([
      commit(2, { lost: NEXT, settled: true, has: () => false }),
      { kind: 'focusin' },
      commit(3),
      commit(3, { settled: true }),
    ]);
    expect(restored).toEqual([]);
  });

  it('the do-nothing round trip: lost, a wait, a turn back', () => {
    const { restored } = play([
      commit(2, { lost: NEXT }),
      commit(2, { settled: true, has: () => false }),
      commit(2, { settled: true }),
      commit(3),
      commit(3, { settled: true }),
    ]);
    expect(restored).toEqual([]);
  });

  it('a commit while nothing is pending and nothing is lost gives nothing', () => {
    for (const e of [commit(1), commit(1, { settled: true }), commit(5, { settled: true })])
      expect(nextLostFocus(null, e)).toEqual({ record: null, restore: null });
  });
});

describe('a settled layout', () => {
  const base = {
    planned: true,
    arrangedForPlan: true,
    measuredHere: true,
    sizesPending: false,
    stepPending: false,
  };
  it('is the plan room’s own arrangement, measured here, nothing left to change', () => {
    expect(layoutSettled(base)).toBe(true);
  });
  it.each([
    ['no plan room yet', { planned: false }],
    ['an arrangement chosen for another room, or none', { arrangedForPlan: false }],
    ['parts measured in the other orientation', { measuredHere: false }],
    ['kindergarten’s sizes about to give way to grade 1’s', { sizesPending: true }],
    ['two steps not yet on the step of the last move', { stepPending: true }],
  ])('is not while %s', (_, over) => {
    expect(layoutSettled({ ...base, ...over })).toBe(false);
  });
});

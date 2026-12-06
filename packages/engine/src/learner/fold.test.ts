// Two parents, two devices (06 §3 overrides, 02 §4.3): `skill.override` events are ordinary events
// in the family log, so after sync both devices fold the same learner state whatever order the
// events arrived in: the later `ts` wins, a tie goes by event id.

import type { AnyEventEnvelope, ChildId } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { foldLearnerState } from './fold';
import { A, attempt, B, day, syntheticGraph } from './synthetic.test-support';

const graph = syntheticGraph();
const CHILD = '019c0000-0000-7000-8000-0000000c0de1' as ChildId;
let n = 0;
const nextN = (): number => {
  n += 1;
  return n;
};

function env(
  type: AnyEventEnvelope['type'],
  payload: unknown,
  ts: number,
  device: string,
  id = `${ts.toString(16).padStart(12, '0')}-${device}-${nextN()}`,
): AnyEventEnvelope {
  return {
    id,
    familyId: 'fam',
    childId: CHILD,
    deviceId: device,
    ts,
    type,
    v: 1,
    payload,
  } as unknown as AnyEventEnvelope;
}

const override = (
  skillId: string,
  to: 'mastered' | 'reset',
  ts: number,
  device: string,
  id?: string,
) => env('skill.override', { skillId, to }, ts, device, id);

const fold = (events: AnyEventEnvelope[]) => foldLearnerState(events, graph, { childId: CHILD });

/** Every order of the events folds to the same state. */
function expectOrderFree(events: AnyEventEnvelope[]) {
  const forward = fold(events);
  expect(fold([...events].reverse())).toEqual(forward);
  expect(fold([...events.slice(1), events[0] as AnyEventEnvelope])).toEqual(forward);
  return forward;
}

describe('two overrides of one skill from two devices', () => {
  const played = [0, 1, 2].map((i) =>
    env('attempt', attempt(A, 1, { correct: true }), day(0) + i * 60_000, 'tablet'),
  );

  it('mark on one device, then start again on the other: the reset stands in both orders', () => {
    const state = expectOrderFree([
      ...played,
      override(A, 'mastered', day(1), 'phone'),
      override(A, 'reset', day(2), 'tablet'),
    ]);
    expect(state.skills[A]?.override).toBe('reset');
    expect(state.skills[A]?.masteredAt).toBeNull();
    expect(state.skills[A]?.n).toBe(0);
  });

  it('start again, then mark on the other device: the mark stands in both orders', () => {
    const state = expectOrderFree([
      ...played,
      override(A, 'reset', day(1), 'tablet'),
      override(A, 'mastered', day(2), 'phone'),
    ]);
    expect(state.skills[A]?.override).toBe('mastered');
    expect(state.skills[A]?.masteredAt).toBe(day(2));
  });

  it('the same millisecond: the event id decides, the same way on both devices', () => {
    const ts = day(3);
    const state = expectOrderFree([
      ...played,
      override(A, 'mastered', ts, 'phone', `${ts.toString(16)}-a`),
      override(A, 'reset', ts, 'tablet', `${ts.toString(16)}-b`),
    ]);
    expect(state.skills[A]?.override).toBe('reset');
  });

  it('overrides of two skills on two devices do not touch each other', () => {
    const state = expectOrderFree([
      override(A, 'mastered', day(1), 'phone'),
      override(B, 'mastered', day(1) + 5, 'tablet'),
      override(A, 'reset', day(2), 'tablet'),
    ]);
    expect(state.skills[A]?.override).toBe('reset');
    expect(state.skills[B]?.override).toBe('mastered');
  });
});

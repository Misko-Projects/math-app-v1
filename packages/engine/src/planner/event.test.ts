import type { LearnerState, PlannedTask, SkillGraph, SkillState } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { planEventItems } from './event';

const task = (
  skillId: string,
  context: PlannedTask['context'],
  mode: PlannedTask['mode'] = 'item',
) => ({ skillId, templateId: `${skillId}.t1`, seed: 1, context, mode }) as PlannedTask;

const skillState = (n: number, dueTs: number | null): SkillState =>
  ({
    theta: 0,
    n,
    recent: [],
    assumed: false,
    override: null,
    practicedAt: null,
    fluentAt: null,
    masteredAt: null,
    memory:
      dueTs === null
        ? null
        : {
            intervalDays: 1,
            lastReviewTs: 0,
            dueTs,
            reps: 1,
            reviewsPassed: [],
            consecutiveFails: 0,
          },
    atRiskDueTs: null,
    misconceptionHits: [],
  }) as SkillState;

const graph = {
  skills: Object.fromEntries(
    ['A', 'B', 'C', 'D'].map((s) => [
      s,
      {
        id: s,
        templates: [`${s}.lesson`, `${s}.t1`, `${s}.t2`],
        lesson: { templateId: `${s}.lesson` },
      },
    ]),
  ),
  templates: Object.fromEntries(
    ['A', 'B', 'C', 'D'].flatMap((s) =>
      [`${s}.lesson`, `${s}.t1`, `${s}.t2`].map((t) => [t, { id: t }]),
    ),
  ),
} as unknown as SkillGraph;

const state = (skills: Record<string, SkillState>) => ({ skills }) as unknown as LearnerState;

describe('planEventItems (the weekly event: mixed review, #25 slice 3)', () => {
  it("takes the planner's reviews first, in its order, then practised skills earliest due first", () => {
    const items = planEventItems(
      {
        requests: [
          { tasks: [task('D', 'practice'), task('B', 'review'), task('A', 'transfer-probe')] },
        ],
        state: state({ C: skillState(3, 50), D: skillState(2, 10), B: skillState(4, 5) }),
        graph,
        key: 'turn-1',
      },
      5,
    );
    expect(items.map((t) => t.skillId)).toEqual(['B', 'A', 'D', 'C', 'B']);
    expect(items.map((t) => t.context)).toEqual([
      'review',
      'transfer-probe',
      'review',
      'review',
      'review',
    ]);
    expect(items.every((t) => t.mode === 'item' && !t.templateId.endsWith('.lesson'))).toBe(true);
    expect(new Set(items.map((t) => t.seed)).size).toBe(5);
  });

  it('never takes new learning: no lesson, no practice item while there is review', () => {
    const items = planEventItems(
      {
        requests: [
          { tasks: [task('A', 'lesson', 'lesson'), task('A', 'practice'), task('B', 'review')] },
        ],
        state: state({}),
        graph,
        key: 'k',
      },
      3,
    );
    expect(items.map((t) => [t.skillId, t.context])).toEqual([
      ['B', 'review'],
      ['B', 'review'],
      ['B', 'review'],
    ]);
  });

  it('a child with nothing practised gets the first request practice items, at their level', () => {
    const items = planEventItems(
      {
        requests: [
          { tasks: [task('A', 'lesson', 'lesson'), task('A', 'practice'), task('C', 'practice')] },
        ],
        state: state({ D: skillState(0, null) }),
        graph,
        key: 'k',
      },
      4,
    );
    expect(items.map((t) => t.skillId)).toEqual(['A', 'C', 'A', 'C']);
    expect(items.every((t) => t.context === 'practice')).toBe(true);
  });

  it('skips what the app cannot show, and is the same for the same key', () => {
    const input = {
      requests: [{ tasks: [task('A', 'review'), task('B', 'review')] }],
      state: state({ C: skillState(1, 1) }),
      graph,
      key: 'same',
      playable: (t: PlannedTask) => t.skillId !== 'A',
    };
    const items = planEventItems(input, 4);
    expect(items.map((t) => t.skillId)).toEqual(['B', 'C', 'B', 'C']);
    expect(planEventItems(input, 4)).toEqual(items);
    expect(planEventItems({ ...input, requests: [], state: state({}) }, 4)).toEqual([]);
  });
});

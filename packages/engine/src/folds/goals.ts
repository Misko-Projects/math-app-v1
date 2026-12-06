// foldGoals (02 §4.3, 05 §7 weekly goal): per child, the current week's progress toward
// `ChildSettings.weeklyGoal`. Accumulate-only: progress never decreases within a week and a past
// week is never lost. `goal.progress` carries the week (Monday, family timezone) the app computed.
// A request's shell counts once: the earliest `goal.progress` of a (child, requestId).
// A week is met once a shell in it reached the goal it was earned under (`goal.progress.target`,
// #23); a later change of the goal never un-meets a week, and counts from the next shell.

import type {
  AnyEventEnvelope,
  ChildId,
  ChildSettings,
  WeeklyGoalState,
} from '@number-island/shared';
import { weekMet } from '@number-island/shared';
import { isEvent, sortEvents } from './order';
import { own } from './records';
import { childKey, fromDeletedChild } from './tombstones';

/**
 * The weekly targets by child. A child without settings uses the G1+ default (6, 04 §6.1 / 02 §5.8).
 * `untargeted`: the goal a shell that records none was earned under. Shells record their goal from
 * #23 on, and before it no control could change the goal, so it is the grade's default; when
 * absent, the current goal stands in.
 */
export type GoalSettings = Readonly<
  Record<ChildId, Pick<ChildSettings, 'weeklyGoal'> & { untargeted?: number }>
>;
export const DEFAULT_WEEKLY_GOAL = 6;

/** Private bookkeeping: progress per week per child. */
export type EngineWeeklyGoalState = WeeklyGoalState & {
  _weeks?: Record<ChildId, Record<string, number>>;
  /** The shell counted for each request of each child: the earliest of its `goal.progress`. */
  _shells?: Record<
    ChildId,
    Record<string, { ts: number; id: string; weekStart: string; delta: number; target?: number }>
  >;
  /** Lower-case ids of tombstoned children (08 §4). */
  _deleted?: string[];
};

export function initGoals(): EngineWeeklyGoalState {
  return { byChild: {} };
}

/**
 * The child's target, with the settings' child ids compared case-insensitively. When several
 * spellings of one child are present, the canonical lower-case key wins, then the smallest key,
 * so the result never depends on record order.
 */
function weeklyTarget(
  settings: GoalSettings,
  child: string,
): { target: number; untargeted: number } {
  const first = Object.keys(settings)
    .filter((id) => childKey(id) === child)
    .sort()[0];
  const entry = own(settings, child) ?? (first !== undefined ? own(settings, first) : undefined);
  const target = entry?.weeklyGoal ?? DEFAULT_WEEKLY_GOAL;
  return { target, untargeted: entry?.untargeted ?? target };
}

// `weekMet` lives in shared so the child app's write-time check (runner/weeklyGoal) does not pull
// this whole fold into the initial JS; the fold and the check share the one rule.
export { type GoalShell, weekMet } from '@number-island/shared';

type CountedShell = { ts: number; id: string; weekStart: string; delta: number; target?: number };

function summarize(
  weeks: Record<string, number>,
  shells: Record<string, CountedShell>,
  { target, untargeted }: { target: number; untargeted: number },
) {
  const starts = Object.keys(weeks).sort();
  const weekStart = starts[starts.length - 1] as string;
  const all = Object.values(shells);
  const met = (w: string) =>
    weekMet(
      all.filter((s) => s.weekStart === w),
      untargeted,
    );
  return {
    weekStart,
    target,
    progress: weeks[weekStart] as number,
    met: met(weekStart),
    weeksCompleted: starts.filter(met).length,
  };
}

export function applyGoalsEvent(
  state: EngineWeeklyGoalState,
  e: AnyEventEnvelope,
  settings: GoalSettings,
): EngineWeeklyGoalState {
  if (fromDeletedChild(state._deleted, e)) return state;
  if (isEvent(e, 'goal.progress')) {
    if (e.childId === null) return state;
    const child = childKey(e.childId);
    // One shell per (child, request): of several (two tablets that each wrote it), the earliest
    // counts (ts, then event id), whatever order they arrive in, so every tablet agrees on its week.
    const counted = { ...(own(state._shells, child) ?? {}) };
    const before = own(counted, e.payload.requestId);
    if (before && (before.ts < e.ts || (before.ts === e.ts && before.id <= e.id))) return state;
    const weeks = { ...(own(state._weeks, child) ?? {}) };
    if (before) {
      const left = (own(weeks, before.weekStart) ?? 0) - before.delta;
      if (left > 0) weeks[before.weekStart] = left;
      else delete weeks[before.weekStart];
    }
    const delta = Math.max(0, e.payload.delta);
    weeks[e.payload.weekStart] = (own(weeks, e.payload.weekStart) ?? 0) + delta;
    counted[e.payload.requestId] = {
      ts: e.ts,
      id: e.id,
      weekStart: e.payload.weekStart,
      delta,
      ...(e.payload.target !== undefined ? { target: e.payload.target } : {}),
    };
    const goal = weeklyTarget(settings, child);
    return {
      ...state,
      byChild: { ...state.byChild, [child]: summarize(weeks, counted, goal) },
      _weeks: { ...state._weeks, [child]: weeks },
      _shells: { ...state._shells, [child]: counted },
    };
  }
  if (isEvent(e, 'child.deleted')) {
    const key = childKey(e.payload.childId);
    if (state._deleted?.includes(key)) return state;
    const { [key]: _a, ...byChild } = state.byChild;
    const { [key]: _b, ...weeks } = state._weeks ?? {};
    const { [key]: _c, ...shells } = state._shells ?? {};
    return {
      byChild,
      _weeks: weeks,
      _shells: shells,
      _deleted: [...(state._deleted ?? []), key].sort(),
    };
  }
  return state;
}

export function foldGoals(
  events: readonly AnyEventEnvelope[],
  settings: GoalSettings,
): EngineWeeklyGoalState {
  return sortEvents(events).reduce((s, e) => applyGoalsEvent(s, e, settings), initGoals());
}

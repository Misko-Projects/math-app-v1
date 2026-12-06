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
import { isEvent, sortEvents } from './order';
import { own } from './records';
import { childKey, fromDeletedChild } from './tombstones';

/** The weekly targets by child. A child without settings uses the G1+ default (6, 04 §6.1 / 02 §5.8). */
export type GoalSettings = Readonly<Record<ChildId, Pick<ChildSettings, 'weeklyGoal'>>>;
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
function weeklyTarget(settings: GoalSettings, child: string): number {
  const exact = own(settings, child);
  if (exact) return exact.weeklyGoal;
  const ids = Object.keys(settings)
    .filter((id) => childKey(id) === child)
    .sort();
  const first = ids[0];
  return first !== undefined
    ? (own(settings, first)?.weeklyGoal ?? DEFAULT_WEEKLY_GOAL)
    : DEFAULT_WEEKLY_GOAL;
}

/** One counted shell, as `weekMet` reads it. */
export interface GoalShell {
  ts: number;
  id: string;
  delta: number;
  /** The goal the shell was earned under; absent on shells written before it was recorded. */
  target?: number | undefined;
}

/**
 * Whether a week's shells met its goal: in (ts, event id) order, some shell brought the week's
 * count to the goal it was earned under (`fallback`, today's goal, for a shell without one). A
 * week once met stays met whatever the goal later becomes; a goal changed mid-week counts from
 * the next shell.
 */
export function weekMet(shells: readonly GoalShell[], fallback: number): boolean {
  const ordered = [...shells].sort((a, b) =>
    a.ts !== b.ts ? a.ts - b.ts : a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  let count = 0;
  for (const s of ordered) {
    count += s.delta;
    if (count >= (s.target ?? fallback)) return true;
  }
  return false;
}

type CountedShell = { ts: number; id: string; weekStart: string; delta: number; target?: number };

function summarize(
  weeks: Record<string, number>,
  shells: Record<string, CountedShell>,
  target: number,
) {
  const byWeek = new Map<string, CountedShell[]>();
  for (const s of Object.values(shells)) {
    const list = byWeek.get(s.weekStart);
    if (list) list.push(s);
    else byWeek.set(s.weekStart, [s]);
  }
  const starts = Object.keys(weeks).sort();
  const weekStart = starts[starts.length - 1] as string;
  const met = (w: string) => weekMet(byWeek.get(w) ?? [], target);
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
    const target = weeklyTarget(settings, child);
    return {
      ...state,
      byChild: { ...state.byChild, [child]: summarize(weeks, counted, target) },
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

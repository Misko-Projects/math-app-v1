// foldGoals (02 §4.3, 05 §7 weekly goal): per child, the current week's progress toward
// `ChildSettings.weeklyGoal`. Accumulate-only: progress never decreases within a week and a past
// week is never lost. `goal.progress` carries the week (Monday, family timezone) the app computed.
// A request's shell counts once in a week, however many copies tablets wrote (`weekProgress`).
// A week is met once a shell in it reached the goal it was earned under (`goal.progress.target`,
// #23; `weekMet`); a later change of the goal never un-meets a week, and counts from the next
// shell. Both read the set of a week's copies: neither goes down, and arrival order never matters.

import type {
  AnyEventEnvelope,
  ChildId,
  ChildSettings,
  WeeklyGoalState,
} from '@number-island/shared';
import { weekMet, weekProgress } from '@number-island/shared';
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

/** Private bookkeeping, per child: every copy of each week's shells, and what each week shows. */
export type EngineWeeklyGoalState = WeeklyGoalState & {
  /** Progress per week (each request once, `weekProgress`). */
  _weeks?: Record<ChildId, Record<string, number>>;
  /** Every `goal.progress` of each week, copies included (two tablets that each wrote one). */
  _copies?: Record<ChildId, Record<string, GoalCopy[]>>;
  /** The weeks that are met (`weekMet`), sorted: a week once met stays met. */
  _met?: Record<ChildId, string[]>;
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
  const entry =
    own(settings, child) ??
    own(
      settings,
      Object.keys(settings)
        .filter((id) => childKey(id) === child)
        .sort()[0] ?? '',
    );
  const target = entry?.weeklyGoal ?? DEFAULT_WEEKLY_GOAL;
  return { target, untargeted: entry?.untargeted ?? target };
}

// `weekMet` lives in shared so the child app's write-time check (runner/weeklyGoal) does not pull
// this whole fold into the initial JS; the fold and the check share the one rule.
export { type GoalShell, weekMet, weekProgress } from '@number-island/shared';

type GoalCopy = { ts: number; id: string; requestId: string; delta: number; target?: number };

function summarize(weeks: Record<string, number>, met: readonly string[], target: number) {
  const starts = Object.keys(weeks).sort();
  const weekStart = starts[starts.length - 1] as string;
  return {
    weekStart,
    target,
    progress: weeks[weekStart] as number,
    met: met.includes(weekStart),
    weeksCompleted: met.length,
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
    // Every copy is kept (two tablets can each write one for a request): a request counts once
    // in a week (`weekProgress`), and a copy that arrives later, with any ts, only adds to what
    // reaches a goal (`weekMet`). So progress never goes down, a met week stays met, and the order
    // copies arrive in never matters. A request whose copies fall either side of Monday counts in
    // both weeks (accepted: neither week goes down; it needs two tablets at midnight).
    const w = e.payload.weekStart;
    const byWeek = own(state._copies, child) ?? {};
    const copies = own(byWeek, w) ?? [];
    if (copies.some((c) => c.id === e.id)) return state;
    const next: GoalCopy[] = [
      ...copies,
      {
        ts: e.ts,
        id: e.id,
        requestId: e.payload.requestId,
        delta: e.payload.delta,
        ...(e.payload.target !== undefined ? { target: e.payload.target } : {}),
      },
      // Kept in fold order (ts, then id), so the stored state too is the same in any arrival order.
    ].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const goal = weeklyTarget(settings, child);
    const weeks = { ...(own(state._weeks, child) ?? {}), [w]: weekProgress(next) };
    const metBefore = own(state._met, child) ?? [];
    const met =
      metBefore.includes(w) || !weekMet(next, goal.untargeted)
        ? metBefore
        : [...metBefore, w].sort();
    return {
      ...state,
      byChild: { ...state.byChild, [child]: summarize(weeks, met, goal.target) },
      _weeks: { ...state._weeks, [child]: weeks },
      _copies: { ...state._copies, [child]: { ...byWeek, [w]: next } },
      _met: { ...state._met, [child]: met },
    };
  }
  if (isEvent(e, 'child.deleted')) {
    const key = childKey(e.payload.childId);
    if (state._deleted?.includes(key)) return state;
    const { [key]: _a, ...byChild } = state.byChild;
    const { [key]: _b, ...weeks } = state._weeks ?? {};
    const { [key]: _c, ...copies } = state._copies ?? {};
    const { [key]: _d, ...met } = state._met ?? {};
    return {
      byChild,
      _weeks: weeks,
      _copies: copies,
      _met: met,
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

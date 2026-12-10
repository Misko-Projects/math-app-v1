// One week of one child's play, as numbers and content ids (07 §5): what the template words and
// what the AI request carries. Pure: the Overview passes in the child's events (dated at their
// session's start, as the Overview reads them), the skill states and the graph.
//
// A week is Monday to Sunday in the family's time zone (`weekStartOf`, as the shell jar and the
// Overview count it). "Last week" is the full week before the current one.

import {
  accuracyBand,
  foldLearnerState,
  isEvent,
  learnerModelFor,
  mathDensity,
  misconceptionAlerts,
  skillMap,
  timeSignals,
} from '@number-island/engine/shell';
import type {
  AnyEventEnvelope,
  ChildId,
  LearnerState,
  MisconceptionId,
  MisconceptionSpec,
  SkillGraph,
  SkillId,
} from '@number-island/shared';
import { weekStartOf } from '@number-island/shared';
import { countedLearnerEvents } from '../../data/placementEvents';

const DAY_MS = 86_400_000;

export function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The Monday of the last full week before `now`'s week, in the family's zone. */
export function lastWeekStart(now: number, timezone: string): string {
  return addDays(weekStartOf(now, timezone), -7);
}

/** Skills, misconceptions and lists the template and the request carry at most. */
export const UPCOMING_LIMIT = 5;

export interface WeekStats {
  weekStart: string;
  minutes: number;
  sessions: number;
  days: number;
  /** Mastered by the child's own answers in the week (a parent's mark is not counted). */
  mastered: SkillId[];
  /** Practised in the week and not mastered, most practised first. */
  inProgress: SkillId[];
  /** Ready to start now. */
  upcoming: SkillId[];
  /**
   * What the Overview's alert rule (`misconceptionAlerts`: the last tries on a skill) flagged at the
   * end of the week, kept when its newest match fell in the week; most often first. The card and
   * "Things to know" use one rule, so the page never says two different things.
   */
  misconceptions: { id: MisconceptionId; count: number }[];
  /** First tries of the week against the game's aim; null with no first try. */
  accuracy: 'low' | 'medium' | 'high' | null;
  /** Share of active play time spent on maths questions, 0..1. */
  mathDensity: number;
  /** True when no attempt, session or ending of this child happened in the week. */
  empty: boolean;
}

export interface WeekInput {
  childId: ChildId;
  isK: boolean;
  /** This child's events, each `session.ended` dated at its start (`datedAtStart`). */
  events: readonly AnyEventEnvelope[];
  state: LearnerState | null;
  graph: SkillGraph;
  misconceptions: readonly MisconceptionSpec[];
  timezone: string;
  now: number;
  weekStart: string;
}

export function weekStats(input: WeekInput): WeekStats {
  const {
    childId,
    isK,
    events,
    state,
    graph,
    misconceptions: specs,
    timezone,
    now,
    weekStart,
  } = input;
  const inWeek = (ts: number) => weekStartOf(ts, timezone) === weekStart;
  const week = events.filter((e) => inWeek(e.ts));

  const signals = timeSignals(week, { timezone }).byChild[childId];
  const minutesByDay = signals?.minutesByDay ?? {};
  const minutes = Math.round(Object.values(minutesByDay).reduce((s, m) => s + m, 0));
  const days = Object.values(minutesByDay).filter((m) => m >= 0.5).length;
  const sessions = week.filter((e) => isEvent(e, 'session.started')).length;

  // A week that is over is read as it stood on its last day: play, a mastery or a parent's reset
  // after it never rewrites it (nor the request made from it). The week still going reads now.
  const upToWeekEnd = events.filter((e) => weekStartOf(e.ts, timezone) <= weekStart);
  const over = weekStart < weekStartOf(now, timezone);
  const endState =
    state && over
      ? foldLearnerState(countedLearnerEvents(upToWeekEnd, childId, 'projection'), graph, {
          childId,
          isK,
        })
      : state;
  const endNow = over ? upToWeekEnd.reduce((t, e) => Math.max(t, e.ts), 0) || now : now;

  const mastered = endState
    ? graph.nodes.filter((id) => {
        const st = endState.skills[id];
        return st?.masteredAt != null && inWeek(st.masteredAt) && st.override !== 'mastered';
      })
    : [];

  const practised = new Map<SkillId, number>();
  let attempts = 0;
  for (const e of week) {
    if (!isEvent(e, 'attempt') || e.payload.context === 'placement') continue;
    attempts++;
    practised.set(e.payload.skillId, (practised.get(e.payload.skillId) ?? 0) + 1);
  }
  const masteredSet = new Set(mastered);
  const order = new Map(graph.nodes.map((id, i) => [id, i]));
  const inProgress = [...practised]
    .filter(([id]) => !masteredSet.has(id) && endState?.skills[id]?.masteredAt == null)
    .sort((a, b) => b[1] - a[1] || (order.get(a[0]) ?? 0) - (order.get(b[0]) ?? 0))
    .map(([id]) => id);

  let upcoming: SkillId[] = [];
  if (endState) {
    const model = learnerModelFor(graph, { childId, isK });
    upcoming = skillMap(model, endState, endNow)
      .filter((e) => e.status === 'ready')
      .slice(0, UPCOMING_LIMIT)
      .map((e) => e.skillId as SkillId);
  }

  // The alert rule as it stood when the week ended: only tries up to the week's end count.
  const seen = new Map<MisconceptionId, number>();
  for (const a of misconceptionAlerts(upToWeekEnd, childId, specs)) {
    if (!inWeek(a.lastTs)) continue;
    seen.set(a.misconceptionId, (seen.get(a.misconceptionId) ?? 0) + a.count);
  }
  const misconceptions = [...seen]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .map(([id, count]) => ({ id, count }));

  const band = accuracyBand(week, childId, { isK }).band;
  const accuracy =
    band === 'below' ? 'low' : band === 'above' ? 'high' : band === 'on' ? 'medium' : null;

  let active = 0;
  let maths = 0;
  for (const s of mathDensity(week, childId)) {
    if (!inWeek(s.ts)) continue;
    active += s.activeMs;
    maths += Math.min(s.mathMs, s.activeMs);
  }

  const empty = attempts === 0 && sessions === 0 && !week.some((e) => isEvent(e, 'session.ended'));
  return {
    weekStart,
    minutes,
    sessions,
    days,
    mastered,
    inProgress,
    upcoming,
    misconceptions,
    accuracy,
    mathDensity: active > 0 ? maths / active : 0,
    empty,
  };
}

/** True while the child has no play before `weekStart`'s week is over: no full week yet. */
export function noFullWeekYet(
  events: readonly AnyEventEnvelope[],
  timezone: string,
  now: number,
): boolean {
  const current = weekStartOf(now, timezone);
  return !events.some(
    (e) =>
      (isEvent(e, 'attempt') || isEvent(e, 'session.started')) &&
      weekStartOf(e.ts, timezone) < current,
  );
}

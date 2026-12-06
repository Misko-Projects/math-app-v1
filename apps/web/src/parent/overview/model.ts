// The Overview's view model (06 §3 Dashboard, 04 §7): ONE child's week, from this device's copy of
// that child's events. Pure: the page reads the store and passes everything in. It describes the
// child against their own targets only; it never takes another child's events or names a sibling.
//
// "This week" is the shell jar's week: an event is in it when `weekStartOf(its ts)` equals
// `weekStartOf(now)` in the family's time zone (Monday, `@number-island/shared` week.ts).
//
// Each part is computed on its own: one part that fails shows one plain sentence and never blanks
// the page.

import {
  accuracyBand,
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
  Grade,
  LearnerState,
  MisconceptionSpec,
  SkillGraph,
  SkillId,
} from '@number-island/shared';
import { localDateOf, weekStartOf } from '@number-island/shared';
import { skillName, strandTitle } from '../curriculumNames';
import { exampleText, type Rebuild } from './examples';

export interface OverviewChild {
  id: ChildId;
  name: string;
  grade: Grade;
}

export interface OverviewInput {
  child: OverviewChild;
  /** This child's events only (`DataStore.childEvents`). */
  events: readonly AnyEventEnvelope[];
  state: LearnerState | null;
  graph: SkillGraph;
  misconceptions: readonly MisconceptionSpec[];
  timezone: string;
  now: number;
  /** `ai.parentSummary` (07 §8.6). */
  aiSummary: boolean;
  /** Rebuilds an example's item; null while the engine's item core is not loaded. */
  rebuild: Rebuild | null;
}

/** A part of the page: its content, or `failed` (shown as one plain sentence). */
export type Part<T> = { ok: true; value: T } | { ok: false };

export const PART_FAILED = 'This part could not be read on this device.';

function part<T>(compute: () => T): Part<T> {
  try {
    return { ok: true, value: compute() };
  } catch {
    return { ok: false };
  }
}

export interface AlertView {
  key: string;
  /** What the child tends to do (the misconception's name in content). */
  heading: string;
  skill: string;
  howOften: string;
  lastSeen: string;
  /**
   * When some flagged answers were right (a process rule, 03 §7.2): it is the way of working the
   * game noticed, not a wrong answer.
   */
  rightAnswers: string | null;
  /** The suggested activity away from the tablet (`parentTip`), when content has one. */
  tip: string | null;
  examples: string[];
}

export interface DayView {
  /** "Mon". */
  short: string;
  /** "Monday". */
  long: string;
  /** Minutes played, 0 when none; null for a day still to come. */
  minutes: number | null;
}

export interface WeekView {
  summary: string;
  days: DayView[];
  /** How sessions ended, or null when no session of this week has ended. */
  endings: string | null;
}

export interface AccuracyView {
  lines: string[];
}

export interface SkillGroup {
  /** The strand's title, or null when the list is short enough to show ungrouped. */
  title: string | null;
  skills: string[];
}

export interface NextView {
  working: string[];
  ready: string[];
}

export interface OverviewModel {
  /** No attempt and no ended session in the log: one sentence replaces the week's parts. */
  noPlay: boolean;
  alerts: Part<AlertView[]>;
  /** null: no play this week. */
  week: Part<WeekView | null>;
  /** The sentence shown for a week with no play. */
  quietWeek: string;
  accuracy: Part<AccuracyView>;
  /** null: no active time this week. */
  maths: Part<string | null>;
  learned: Part<SkillGroup[]>;
  next: Part<NextView>;
  /** The weekly summary placeholder; null when `ai.parentSummary` is off. */
  summary: string | null;
}

const DAY_MS = 86_400_000;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Above this many skills, the learned list is grouped by strand. */
export const GROUP_ABOVE = 6;
/** Skills shown in each "Coming next" list. */
export const NEXT_LIMIT = 5;

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

function daysBetween(fromIso: string, toIso: string): number {
  return Math.round(
    (Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY_MS,
  );
}

function longDate(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/** "today", "yesterday", "3 days ago", or "on Monday, November 3" in the family's zone. */
export function whenSeen(ts: number, now: number, timezone: string): string {
  const then = localDateOf(ts, timezone);
  const days = daysBetween(then, localDateOf(now, timezone));
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  return `on ${longDate(then)}`;
}

export function inWeekOf(ts: number, now: number, timezone: string): boolean {
  return weekStartOf(ts, timezone) === weekStartOf(now, timezone);
}

function alertsPart(input: OverviewInput): AlertView[] {
  const { child, events, graph, misconceptions, timezone, now, rebuild } = input;
  const specs = new Map(misconceptions.map((m) => [m.id, m]));
  return misconceptionAlerts(events, child.id, misconceptions)
    .slice()
    .sort((a, b) => b.lastTs - a.lastTs)
    .map((a) => {
      const spec = specs.get(a.misconceptionId);
      const examples: string[] = [];
      for (const ex of a.examples) {
        try {
          examples.push(exampleText(ex, graph.templates, rebuild));
        } catch {
          // One example that cannot be read is left out; the alert stays.
        }
      }
      return {
        key: `${a.skillId}|${a.misconceptionId}`,
        heading: spec?.name ?? 'Makes the same kind of mistake more than once',
        skill: skillName(graph, a.skillId),
        howOften: `In ${a.count} of ${child.name}’s last ${plural(a.tries, 'try', 'tries')} on this skill.`,
        lastSeen: `Last seen ${whenSeen(a.lastTs, now, timezone)}.`,
        // Counted over every match, not only the examples shown.
        rightAnswers:
          a.rightCount > 0
            ? `${a.rightCount === a.count ? 'The answers were right' : 'Some answers were right'}: what the game noticed is how ${child.name} got there.`
            : null,
        tip: spec?.parentTip?.trim() || null,
        examples,
      };
    });
}

function weekPart(input: OverviewInput, weekEvents: readonly AnyEventEnvelope[]): WeekView | null {
  const { child, timezone, now } = input;
  const signals = timeSignals(weekEvents, { timezone }).byChild[child.id];
  const started = weekEvents.filter((e) => isEvent(e, 'session.started')).length;
  if (!signals && started === 0) return null;
  const minutesByDay = signals?.minutesByDay ?? {};
  const total = Object.values(minutesByDay).reduce((s, m) => s + m, 0);
  if (started === 0 && total === 0) return null;
  const monday = weekStartOf(now, timezone);
  const today = localDateOf(now, timezone);
  const days = WEEKDAYS.map((long, i) => {
    const date = addDays(monday, i);
    return {
      short: long.slice(0, 3),
      long,
      minutes: date > today ? null : Math.round(minutesByDay[date] ?? 0),
    };
  });
  const minutes = Math.round(total);
  const summary = `${plural(minutes, 'minute')} in ${plural(started, 'session')} since Monday.`;
  const e = signals?.endings ?? { natural: 0, abandoned: 0, other: 0 };
  const parts: string[] = [];
  if (e.natural > 0) parts.push(`${e.natural} ended with the goodbye at the end of playtime`);
  if (e.abandoned > 0) parts.push(`${e.abandoned} stopped partway because the app was closed`);
  if (e.other > 0)
    parts.push(`${e.other} ended when ${child.name} chose to stop or a time limit was reached`);
  const endings =
    parts.length === 0
      ? null
      : `How sessions ended: ${
          parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
        }.`;
  return { summary, days, endings };
}

function quietWeekText(input: OverviewInput): string {
  const { events, timezone, now } = input;
  let last: number | null = null;
  for (const e of events) {
    if (isEvent(e, 'attempt') || isEvent(e, 'session.ended')) {
      if (last === null || e.ts > last) last = e.ts;
    }
  }
  if (last === null) return 'No play on this device since Monday.';
  const lastDay = longDate(localDateOf(last, timezone));
  // A session that began before Monday is counted on its start day, but its play after midnight is
  // still play this week: say so rather than "no play".
  if (inWeekOf(last, now, timezone))
    return `No session has started since Monday. The last one began before Monday and went on until ${lastDay}.`;
  return `No play on this device since Monday. Last played on ${lastDay}.`;
}

function accuracyPart(input: OverviewInput): AccuracyView {
  const { child, events } = input;
  const band = accuracyBand(events, child.id, { isK: child.grade === 'K' });
  if (band.accuracy === null || band.n === 0) {
    return { lines: ['No questions answered yet.'] };
  }
  const right = Math.round(band.accuracy * band.n);
  const aim = Math.round(band.target * 20);
  const lines = [
    `Right on the first try: ${right} of the last ${plural(band.n, 'question')}.`,
    `The game aims for about ${aim} in 20, so questions feel just hard enough.`,
  ];
  // The controller (04 §7a, elo-fire.ts) looks at a full window of 20 new first tries, steps once
  // when it is out of the band, and stays within limits: this describes the band, never a step
  // happening now.
  if (band.n < 20) lines.push('After 20 questions the game starts tuning how hard they are.');
  else if (band.band === 'below')
    lines.push(
      'That is fewer than it aims for. After every 20 questions the game checks, and while it stays low it makes the next ones a little easier, up to a limit.',
    );
  else if (band.band === 'above')
    lines.push(
      'That is more than it aims for. After every 20 questions the game checks, and while it stays high it makes the next ones a little harder, up to a limit.',
    );
  else lines.push('That is about where it aims.');
  return { lines };
}

function mathsPart(input: OverviewInput): string | null {
  const { child, events, timezone, now } = input;
  let active = 0;
  let maths = 0;
  for (const s of mathDensity(events, child.id)) {
    if (!inWeekOf(s.ts, now, timezone)) continue;
    active += s.activeMs;
    maths += Math.min(s.mathMs, s.activeMs);
  }
  if (active <= 0) return null;
  const tenths = Math.round((maths / active) * 10);
  return `About ${tenths} of every 10 minutes of play this week were maths. The rest is time on the island: building, decorating and choosing what to do next.`;
}

function learnedPart(input: OverviewInput): SkillGroup[] {
  const { state, graph, timezone, now } = input;
  if (!state) return [];
  const learned = graph.nodes.filter((id) => {
    const at = state.skills[id]?.masteredAt ?? null;
    return at !== null && inWeekOf(at, now, timezone);
  });
  if (learned.length <= GROUP_ABOVE) {
    return learned.length === 0
      ? []
      : [{ title: null, skills: learned.map((id) => skillName(graph, id)) }];
  }
  const byStrand = new Map<string, string[]>();
  for (const id of learned) {
    const strand = graph.skills[id]?.strand;
    const title = strand ? strandTitle(strand) : 'Other';
    byStrand.set(title, [...(byStrand.get(title) ?? []), skillName(graph, id)]);
  }
  return [...byStrand].map(([title, skills]) => ({ title, skills }));
}

function nextPart(input: OverviewInput): NextView {
  const { child, state, graph, now } = input;
  if (!state) return { working: [], ready: [] };
  const model = learnerModelFor(graph, { childId: child.id, isK: child.grade === 'K' });
  const entries = skillMap(model, state, now);
  const names = (status: string): string[] =>
    entries
      .filter((e) => e.status === status)
      .slice(0, NEXT_LIMIT)
      .map((e) => skillName(graph, e.skillId as SkillId));
  return { working: names('learning'), ready: names('ready') };
}

/**
 * Each `session.ended` dated at its session's start, when this device has the start. A session
 * left open is ended by the next app start's sweep (SessionController), maybe days later; its
 * minutes, ending and maths time belong to the day it was played (as `playedMsOnDay` counts it).
 */
export function datedAtStart(events: readonly AnyEventEnvelope[]): AnyEventEnvelope[] {
  const starts = new Map<string, number>();
  for (const e of events) {
    if (isEvent(e, 'session.started')) starts.set(e.payload.sessionId, e.ts);
  }
  return events.map((e) => {
    if (!isEvent(e, 'session.ended')) return e;
    const start = starts.get(e.payload.sessionId);
    return start === undefined || start === e.ts ? e : { ...e, ts: start };
  });
}

export function overviewModel(raw: OverviewInput): OverviewModel {
  const input = { ...raw, events: datedAtStart(raw.events) };
  const { events, timezone, now, aiSummary } = input;
  const noPlay = !events.some((e) => isEvent(e, 'attempt') || isEvent(e, 'session.ended'));
  const weekEvents = events.filter((e) => inWeekOf(e.ts, now, timezone));
  return {
    noPlay,
    alerts: part(() => alertsPart(input)),
    week: part(() => weekPart(input, weekEvents)),
    quietWeek: quietWeekText(input),
    accuracy: part(() => accuracyPart(input)),
    maths: part(() => mathsPart(input)),
    learned: part(() => learnedPart(input)),
    next: part(() => nextPart(input)),
    summary: aiSummary ? 'A weekly summary written by AI arrives with a later update.' : null,
  };
}

/** The sentence for a child with no play at all on this device. */
export function noPlayText(name: string): string {
  return `${name} has no play on this device yet. After the first session, or the first sync from another tablet, this page fills in.`;
}

/** The sentence when there is nothing to flag. */
export function noAlertsText(name: string): string {
  return `Nothing to flag. If ${name} keeps making the same kind of mistake on a skill, it shows here with something to try together.`;
}

/**
 * The mastery rule in words (04 §7a "Mastered": two passed reviews, the first ≥ 1 day after
 * `practicedAt` (or `fluentAt` for fact-fluency skills), the second ≥ 6 days after the first).
 */
export function learnedRuleText(name: string): string {
  return `A skill counts as learned when ${name} gets it right again on two later days, the last at least a week after first practising it.`;
}

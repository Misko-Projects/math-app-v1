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
  PARAMS,
  skillMap,
  sortEvents,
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
  StrandId,
} from '@number-island/shared';
import { localDateOf, weekStartOf } from '@number-island/shared';
import { sinceReset } from '@/data/placementEvents';
import { skillName, strandTitle } from '../curriculumNames';
import { STRAND_IDEAS } from '../summary/ideas';
import { withName } from '../summary/template';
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
  /** The skill-state read failed: only Learned this week, Next step and Coming next say so. */
  stateFailed?: boolean;
  graph: SkillGraph;
  misconceptions: readonly MisconceptionSpec[];
  timezone: string;
  now: number;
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

/** A skill as the Overview names it, with what its page address needs. */
export interface SkillName {
  id: SkillId;
  strand: StrandId | null;
  name: string;
}

export interface AlertView {
  key: string;
  /** What the child tends to do (the misconception's name in content). */
  heading: string;
  skill: SkillName;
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
  skills: SkillName[];
}

export interface LearnedView {
  /** Skills the child's own answers mastered this week. */
  groups: SkillGroup[];
  /** Skills a parent marked as learned this week (a standing `skill.override`). */
  marked: SkillName[];
}

/** The one skill named above the weekly summary, with something to do about it. */
export interface NextStep {
  skill: SkillName;
  /**
   * `working`: being learned now; `practised`: nothing is, and this was practised last but is not
   * learned yet; `ready`: nothing is under way, and it can start.
   */
  kind: 'working' | 'practised' | 'ready';
  /** The idea to try at home for the skill's strand (07 §5), when there is one. */
  idea: string | null;
}

export interface NextView {
  working: SkillName[];
  ready: SkillName[];
  /** null: no skill is under way or ready to start. */
  step: NextStep | null;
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
  learned: Part<LearnedView>;
  next: Part<NextView>;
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
        skill: nameOf(graph, a.skillId),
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

/**
 * The quiet week's sentence, from the raw events (not `datedAtStart`): an ordinary ending at its
 * own time (a session that started Sunday and ended after midnight played into this week), an
 * ending a later sweep wrote for an abandoned session at that session's start.
 */
function quietWeekText(input: OverviewInput, raw: readonly AnyEventEnvelope[]): string {
  const { timezone, now } = input;
  const starts = new Map<string, number>();
  for (const e of raw) if (isEvent(e, 'session.started')) starts.set(e.payload.sessionId, e.ts);
  let last: number | null = null;
  for (const e of raw) {
    let ts: number | null = null;
    if (isEvent(e, 'attempt')) ts = e.ts;
    else if (isEvent(e, 'session.ended'))
      ts = e.payload.reason === 'abandoned' ? (starts.get(e.payload.sessionId) ?? e.ts) : e.ts;
    if (ts !== null && (last === null || ts > last)) last = ts;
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
  const offset = input.state?.successOffset ?? null;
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
  // `_sinceAdjust`: once 20 first tries are in, each new one is checked against the last 20;
  // after a step the game waits for 20 more first tries before the next.
  if (band.n < 20) lines.push('After 20 questions the game starts tuning how hard they are.');
  // At the controller's floor or cap a step changes nothing (`Math.max(floor, …)`, `Math.min(cap, …)`).
  else if (band.band === 'below')
    lines.push(
      offset !== null && offset <= PARAMS.controller.floor
        ? 'The questions are already as easy as the game makes them, so nothing changes.'
        : 'When it stays below that, the game makes the next questions a little easier, and looks again after another 20 questions.',
    );
  else if (band.band === 'above')
    lines.push(
      offset !== null && offset >= PARAMS.controller.cap
        ? 'The questions are already as hard as the game makes them, so nothing changes.'
        : 'When it stays above that, the game makes the next questions a little harder, and looks again after another 20 questions.',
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

function nameOf(graph: Pick<SkillGraph, 'skills'>, id: SkillId): SkillName {
  return { id, strand: graph.skills[id]?.strand ?? null, name: skillName(graph, id) };
}

/**
 * Skills whose mastery this week is a parent's mark: the override stands and `masteredAt` is the
 * time of one of the child's `skill.override` events to mastered (applyOverride sets it so).
 */
function markedThisWeek(input: OverviewInput): Set<SkillId> {
  const { state, events, timezone, now } = input;
  const out = new Set<SkillId>();
  if (!state) return out;
  for (const e of events) {
    if (!isEvent(e, 'skill.override') || e.payload.to !== 'mastered') continue;
    const st = state.skills[e.payload.skillId];
    if (st?.override === 'mastered' && st.masteredAt === e.ts && inWeekOf(e.ts, now, timezone))
      out.add(e.payload.skillId);
  }
  return out;
}

function learnedPart(input: OverviewInput): LearnedView {
  const { state, graph, timezone, now } = input;
  if (input.stateFailed) throw new Error('skill states not read');
  if (!state) return { groups: [], marked: [] };
  const marked = markedThisWeek(input);
  const learned = graph.nodes.filter((id) => {
    const at = state.skills[id]?.masteredAt ?? null;
    return at !== null && inWeekOf(at, now, timezone) && !marked.has(id);
  });
  const markedNames = graph.nodes.filter((id) => marked.has(id)).map((id) => nameOf(graph, id));
  if (learned.length <= GROUP_ABOVE) {
    return {
      groups:
        learned.length === 0
          ? []
          : [{ title: null, skills: learned.map((id) => nameOf(graph, id)) }],
      marked: markedNames,
    };
  }
  const byStrand = new Map<string, SkillName[]>();
  for (const id of learned) {
    const strand = graph.skills[id]?.strand;
    const title = strand ? strandTitle(strand) : 'Other';
    byStrand.set(title, [...(byStrand.get(title) ?? []), nameOf(graph, id)]);
  }
  return {
    groups: [...byStrand].map(([title, skills]) => ({ title, skills })),
    marked: markedNames,
  };
}

/** "You marked 2 skills as learned this week:" (the names follow, each a link). */
export function markedLead(n: number): string {
  return `You marked ${plural(n, 'skill')} as learned this week:`;
}

function nextPart(input: OverviewInput): NextView {
  const { child, state, graph, now } = input;
  if (input.stateFailed) throw new Error('skill states not read');
  if (!state) return { working: [], ready: [], step: null };
  const model = learnerModelFor(graph, { childId: child.id, isK: child.grade === 'K' });
  const entries = skillMap(model, state, now);
  const names = (status: string): SkillName[] =>
    entries
      .filter((e) => e.status === status)
      .slice(0, NEXT_LIMIT)
      .map((e) => nameOf(graph, e.skillId as SkillId));
  return {
    working: names('learning'),
    ready: names('ready'),
    step: nextStep(input, state, entries),
  };
}

/** Practised enough to come back for review (04 §7a); a learned skill can be due for another look too. */
const KEEP_GOING: ReadonlySet<string> = new Set(['practiced', 'fluent', 'needs-review']);

/**
 * The skill being learned that was tried last; with none, the one practised last that is not
 * learned yet; else the first that is ready to start. Placement's questions are not practice, as in
 * the weekly summary. Nor is what came before a reset, of the placement or of that skill: the
 * skill picture (`state`) starts again there too.
 */
function nextStep(
  { child, events, graph }: OverviewInput,
  state: LearnerState,
  entries: ReturnType<typeof skillMap>,
): NextStep | null {
  const last = new Map<string, number>();
  for (const e of sortEvents(sinceReset(events, child.id)))
    if (isEvent(e, 'attempt') && e.payload.context !== 'placement')
      last.set(e.payload.skillId, e.ts);
    else if (isEvent(e, 'skill.override') && e.payload.to === 'reset')
      last.delete(e.payload.skillId);
  const latest = (fits: (e: (typeof entries)[number]) => boolean) =>
    entries
      .filter((e) => last.has(e.skillId) && fits(e))
      // The sort is stable: with equal times the curriculum's order stays.
      .sort((a, b) => (last.get(b.skillId) ?? 0) - (last.get(a.skillId) ?? 0))[0];
  const working = latest((e) => e.status === 'learning');
  const practised =
    working ??
    latest((e) => KEEP_GOING.has(e.status) && state.skills[e.skillId]?.masteredAt == null);
  const entry = practised ?? entries.find((e) => e.status === 'ready');
  if (!entry) return null;
  const skill = nameOf(graph, entry.skillId as SkillId);
  const idea = skill.strand ? STRAND_IDEAS[skill.strand] : undefined;
  return {
    skill,
    kind: working ? 'working' : practised ? 'practised' : 'ready',
    idea: idea ? withName(idea, child.name) : null,
  };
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
  const { events, timezone, now } = input;
  const noPlay = !events.some((e) => isEvent(e, 'attempt') || isEvent(e, 'session.ended'));
  const weekEvents = events.filter((e) => inWeekOf(e.ts, now, timezone));
  return {
    noPlay,
    alerts: part(() => alertsPart(input)),
    week: part(() => weekPart(input, weekEvents)),
    quietWeek: quietWeekText(input, raw.events),
    accuracy: part(() => accuracyPart(input)),
    maths: part(() => mathsPart(input)),
    learned: part(() => learnedPart(input)),
    next: part(() => nextPart(input)),
  };
}

/** The sentence for a child with no play at all on this device. */
export function noPlayText(name: string): string {
  return `${name} has no play on this device yet. After the first session, or the first sync from another tablet, this page fills in.`;
}

/** The one quiet line when there is nothing to flag: true with and without play. */
export const NO_ALERTS =
  'Nothing to flag. Repeated mistakes would show here, with something to try together.';

/** The next step's line for a child with no play at all on this device. */
export function noStepText(name: string): string {
  return `${name}’s next skill shows here after the first session.`;
}

/**
 * The mastery rule in words (04 §7a "Mastered": two passed reviews, the first ≥ 1 day after
 * `practicedAt` (or `fluentAt` for fact-fluency skills), the second ≥ 6 days after the first).
 */
export function learnedRuleText(name: string): string {
  return `A skill counts as learned when ${name} gets it right again on two later days, the last at least a week after first practising it.`;
}

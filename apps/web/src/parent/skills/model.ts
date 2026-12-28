// The Skills section's view model (06 §3 Skill Map, 04 §7): one child's strands, one strand's
// skills by grade, and the evidence for one skill, from `skillMap` and the child's own events.
// Pure: it reads, it never writes. Every sentence a parent reads is built here.

import type { SkillMapEntry } from '@number-island/engine/shell';
import type {
  AnyEventEnvelope,
  AttemptPayload,
  Grade,
  SkillGraph,
  SkillId,
  SkillStatus,
  StrandId,
} from '@number-island/shared';
import { STRAND_TITLES, skillName, strandTitle } from '../curriculumNames';
import { exampleText, type Rebuild } from '../overview/examples';
import { STRAND_IDEAS } from '../summary/ideas';
import { withName } from '../summary/template';
import { canPractise, type PracticePath, practicePath } from './practicePath';
import {
  chanceWords,
  FORMAT_WORDS,
  listWords,
  longDay,
  type MapStatus,
  STATUS_WORDS,
  shortDay,
  TIER_WORDS,
} from './words';

/** On the practiced track: practiced or assumed (04 §3), whatever came after. */
const ON_TRACK: ReadonlySet<SkillStatus> = new Set([
  'practiced',
  'fluent',
  'mastered',
  'needs-review',
]);

export const GRADE_TITLES: Readonly<Record<Grade, string>> = {
  K: 'Kindergarten',
  '1': 'Grade 1',
  '2': 'Grade 2',
  '3': 'Grade 3',
  '4': 'Grade 4',
  '5': 'Grade 5',
  '6': 'Grade 6',
  '7': 'Grade 7',
  '8': 'Grade 8',
  HS: 'High school',
};

export interface SkillsInput {
  name: string;
  graph: Pick<SkillGraph, 'nodes' | 'skills' | 'prereqs' | 'dependents' | 'templates'>;
  entries: readonly SkillMapEntry[];
  /** The child's events (`store.childEvents`): override dates and the questions of the tries. */
  events: readonly AnyEventEnvelope[];
  /** The child's badges (`CollectionState.badges[childId]`). */
  badges: readonly { skillId: SkillId; ts: number }[];
  timezone: string;
  now: number;
  locale?: string;
  rebuild?: Rebuild | null;
}

export interface SkillRow {
  id: SkillId;
  name: string;
  status: MapStatus;
  /** The status in words, with "(set by you)" or "(from the placement check)". */
  words: string;
}

export interface StrandRow {
  strand: StrandId;
  title: string;
  /** One mark per skill, graph order. */
  marks: MapStatus[];
  summary: string;
  working: string | null;
}

export interface TopPart {
  label: string;
  links: Link[];
  /** How many more beyond `links` (0: none). */
  more: number;
}

export interface GradeGroup {
  title: string;
  skills: SkillRow[];
}

export interface Link {
  id: SkillId;
  strand: StrandId;
  name: string;
  words: string;
}

export interface TryRow {
  key: string;
  right: boolean;
  /** "Right" / "Not right", with "with help". */
  result: string;
  kind: string;
  day: string;
  question: string | null;
}

/** One item of the path. The items stand in the order the skills come in. */
export interface PathItem {
  kind: 'before' | 'this' | 'next';
  title: string;
  /** The next step's skill, a link; null when this skill is the next step, or there is none. */
  link: Link | null;
  /** Skills that are not known yet, by name and status. */
  open: Link[];
  text: string | null;
}

export interface PathView {
  items: PathItem[];
  /** The idea to try at home for the next step's area (07 §5), or for this skill's own. */
  idea: { area: string; text: string } | null;
}

export interface Evidence {
  row: SkillRow;
  strand: StrandId;
  place: string;
  path: PathView;
  chance: string;
  /** For a skill that waits and has an estimate: the two are separate things. */
  chanceNote: string | null;
  tries: TryRow[];
  triesEmpty: string | null;
  /** What the child answered right alone, without help (`formats`, `tiers` of `recent`). */
  alone: { kinds: string; levels: string } | null;
  next: string | null;
  assumed: string | null;
  setByYou: string | null;
  badge: string | null;
  /** Why it waits, for a skill that is on hold or not ready yet. */
  waits: string | null;
  needsFirst: Link[];
  leadsTo: Link[];
  canMarkLearned: boolean;
  canStartAgain: boolean;
  confirmLearned: string[];
  confirmStartAgain: string[];
}

export const UNDO_TEXT = 'There is no undo: neither button brings back how it was before.';

/** Said once under a strand's counts when some of its skills wait for others. */
export const NOT_READY_REASON = 'Not ready yet: needs other skills first.';

const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** At most two names, then "and 3 more". */
function someOf(names: readonly string[]): string {
  if (names.length <= 2) return listWords(names);
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
}

function entryMap(input: SkillsInput): Map<SkillId, SkillMapEntry> {
  return new Map(input.entries.map((e) => [e.skillId, e]));
}

function badgeOf(input: SkillsInput, id: SkillId) {
  return input.badges.find((b) => b.skillId === id) ?? null;
}

const triedCache = new WeakMap<readonly AnyEventEnvelope[], Set<SkillId>>();

/** Every skill with an attempt in the child's log (a reset keeps the events, not the window). */
function triedSkills(input: SkillsInput): Set<SkillId> {
  let tried = triedCache.get(input.events);
  if (!tried) {
    tried = new Set();
    for (const ev of input.events) {
      if (ev.type === 'attempt') tried.add((ev.payload as AttemptPayload).skillId);
    }
    triedCache.set(input.events, tried);
  }
  return tried;
}

function hasHistory(input: SkillsInput, e: SkillMapEntry): boolean {
  return (
    e.recent.length > 0 || badgeOf(input, e.skillId) !== null || triedSkills(input).has(e.skillId)
  );
}

/** The status the map shows: `locked` with history reads "on hold", never as a loss. */
export function mapStatus(input: SkillsInput, e: SkillMapEntry): MapStatus {
  return e.status === 'locked' && hasHistory(input, e) ? 'on-hold' : e.status;
}

function rowOf(input: SkillsInput, e: SkillMapEntry, full = false): SkillRow {
  const status = mapStatus(input, e);
  let words = STATUS_WORDS[status];
  if (full && (status === 'locked' || status === 'on-hold')) words += ' (needs other skills first)';
  if (e.override === 'mastered' && ON_TRACK.has(e.status)) words += ' (set by you)';
  else if (e.assumed && e.status === 'practiced') words += ' (from the placement check)';
  return { id: e.skillId, name: skillName(input.graph, e.skillId), status, words };
}

/** "5 learned, 4 can do, 2 being learned, 1 due for another look, 8 not started." */
export function summaryWords(statuses: readonly MapStatus[]): string {
  const n = (want: readonly MapStatus[]) => statuses.filter((s) => want.includes(s)).length;
  const parts: string[] = [];
  const learned = n(['mastered']);
  const can = n(['practiced', 'fluent']);
  const learning = n(['learning']);
  const due = n(['needs-review']);
  const onHold = n(['on-hold']);
  const notStarted = n(['ready', 'locked']);
  if (learned) parts.push(`${learned} learned`);
  if (can) parts.push(`${can} can do`);
  if (learning) parts.push(`${learning} being learned`);
  if (due) parts.push(`${due} due for another look`);
  if (onHold) parts.push(`${onHold} on hold`);
  if (notStarted) parts.push(`${notStarted} not started`);
  return `${parts.join(', ')}.`;
}

const STRAND_ORDER = Object.keys(STRAND_TITLES);

/** The strands of the graph in curriculum order (03 §3.3–§3.18, as `STRAND_TITLES` lists them). */
export function strandRows(input: SkillsInput): StrandRow[] {
  const byStrand = new Map<StrandId, SkillMapEntry[]>();
  for (const e of input.entries) byStrand.set(e.strand, [...(byStrand.get(e.strand) ?? []), e]);
  const rank = (s: StrandId) => {
    const i = STRAND_ORDER.indexOf(s);
    return i < 0 ? STRAND_ORDER.length : i;
  };
  return [...byStrand]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([strand, entries]) => {
      const marks = entries.map((e) => mapStatus(input, e));
      const working = entries.filter((e) => e.status === 'learning');
      return {
        strand,
        title: strandTitle(strand),
        marks,
        summary: summaryWords(marks),
        working:
          working.length === 0
            ? null
            : `Working on: ${someOf(working.map((e) => skillName(input.graph, e.skillId)))}.`,
      };
    });
}

/** Whether a strand has skills waiting for others (its rows say only "Not ready yet"). */
export function hasWaiting(statuses: readonly MapStatus[]): boolean {
  return statuses.some((s) => s === 'locked' || s === 'on-hold');
}

export const TOP_LIMIT = 3;

/**
 * The line above the areas: what is being learned, due for another look and ready to start,
 * across all strands, in graph order, at most `TOP_LIMIT` names each. Empty parts are left out.
 */
export function topParts(input: SkillsInput): TopPart[] {
  const map = entryMap(input);
  const now = input.now;
  const part = (label: string, status: SkillStatus): TopPart | null => {
    const ids = input.entries
      .filter((e) => e.status === status || (status === 'needs-review' && checkDue(e, now)))
      .map((e) => e.skillId);
    if (ids.length === 0) return null;
    const links = ids
      .slice(0, TOP_LIMIT)
      .map((id) => linkOf(input, map, id))
      .filter((l): l is Link => l !== null);
    return { label, links, more: ids.length - links.length };
  };
  return [
    part('Being learned now', 'learning'),
    part('Due for another look', 'needs-review'),
    part('Ready to start next', 'ready'),
  ].filter((p): p is TopPart => p !== null);
}

/** One strand's skills in graph order, under grade headings. */
export function strandGroups(input: SkillsInput, strand: StrandId): GradeGroup[] {
  const groups: GradeGroup[] = [];
  for (const e of input.entries) {
    if (e.strand !== strand) continue;
    const grade = input.graph.skills[e.skillId]?.grade;
    const title = grade ? GRADE_TITLES[grade] : 'Other';
    let g = groups.find((x) => x.title === title);
    if (!g) {
      g = { title, skills: [] };
      groups.push(g);
    }
    g.skills.push(rowOf(input, e));
  }
  return groups;
}

function linkOf(input: SkillsInput, map: Map<SkillId, SkillMapEntry>, id: SkillId): Link | null {
  const e = map.get(id);
  if (!e) return null;
  return { id, strand: e.strand, name: skillName(input.graph, id), words: rowOf(input, e).words };
}

/**
 * The path in the order the skills come in. While something the skill needs first is not known, the
 * next step comes first, then what else is open, then the skill; otherwise what it needs first, the
 * skill, and the next step after it.
 */
function pathView(
  input: SkillsInput,
  map: Map<SkillId, SkillMapEntry>,
  id: SkillId,
  { open, step }: PracticePath,
): PathView {
  const { graph, name } = input;
  const links = open.map((s) => linkOf(input, map, s)).filter((l): l is Link => l !== null);
  const item = (kind: PathItem['kind'], title: string, over: Partial<PathItem>): PathItem => ({
    kind,
    title,
    link: null,
    open: [],
    text: null,
    ...over,
  });
  const now = (s: SkillId) =>
    map.get(s)?.status === 'learning'
      ? `${name} is learning this now.`
      : `${name} can start this now.`;
  const link = step && step.id !== id ? linkOf(input, map, step.id) : null;
  const strand = link?.strand ?? map.get(id)?.strand;
  const text = strand ? STRAND_IDEAS[strand] : undefined;
  const idea = strand && text ? { area: strandTitle(strand), text: withName(text, name) } : null;

  if (step?.kind === 'first') {
    const direct = open.includes(step.id);
    const rest = links.filter((l) => l.id !== step.id);
    const waits = map.get(id)?.status === 'locked';
    const first = waits ? 'Waits for' : 'Still to learn';
    const why = direct
      ? waits
        ? 'This skill waits for it.'
        : 'This skill builds on it.'
      : `It comes before what this skill ${waits ? 'waits for' : 'builds on'}.`;
    return {
      items: [
        item('next', 'Next step', { link, text: `${now(step.id)} ${why}` }),
        ...(rest.length > 0
          ? [item('before', direct ? `Also ${first.toLowerCase()}` : first, { open: rest })]
          : []),
        item('this', 'This skill', {}),
      ],
      idea,
    };
  }

  const needs = (graph.prereqs[id] ?? []).length;
  const before = item('before', 'Needs first', {
    text:
      needs === 0
        ? 'No other skill.'
        : needs === 1
          ? 'The skill it needs first counts as known.'
          : `The ${needs} skills it needs first count as known.`,
  });
  if (step?.kind === 'this')
    return { items: [before, item('this', 'Next step: this skill', { text: now(id) })], idea };
  return {
    items: [
      before,
      item('this', 'This skill', {}),
      item('next', 'Next step', {
        link,
        text: step
          ? `${now(step.id)} ${step.kind === 'after' ? 'It builds on this skill.' : 'It comes before a skill that builds on this one.'}`
          : 'No skill that builds on this one is waiting.',
      }),
    ],
    idea,
  };
}

/** The latest override event for the skill that matches the override standing now. */
function overrideTs(input: SkillsInput, e: SkillMapEntry): number | null {
  let at: number | null = null;
  for (const ev of input.events) {
    if (ev.type !== 'skill.override') continue;
    const p = ev.payload as { skillId: SkillId; to: string };
    if (p.skillId === e.skillId && p.to === e.override && (at === null || ev.ts > at)) at = ev.ts;
  }
  return at;
}

function attemptsOf(input: SkillsInput, id: SkillId): Map<number, AttemptPayload> {
  const out = new Map<number, AttemptPayload>();
  for (const ev of input.events) {
    if (ev.type !== 'attempt') continue;
    const a = ev.payload as AttemptPayload;
    if (a.skillId === id) out.set(ev.ts, a);
  }
  return out;
}

/** On the track with its check due (the planner's `dueReviews`): the page says "due now". */
function checkDue(e: SkillMapEntry, now: number): boolean {
  return ON_TRACK.has(e.status) && e.nextReviewTs !== null && e.nextReviewTs <= now;
}

export function evidence(input: SkillsInput, id: SkillId): Evidence | null {
  const map = entryMap(input);
  const e = map.get(id);
  if (!e) return null;
  const { name, graph, timezone, now, locale } = input;
  const row = rowOf(input, e, true);
  const skill = graph.skills[id];
  const place = [strandTitle(e.strand), skill ? GRADE_TITLES[skill.grade] : null]
    .filter(Boolean)
    .join(', ');

  const attempts = attemptsOf(input, id);
  const tries: TryRow[] = [...e.recent].reverse().map((r, i) => {
    const a = attempts.get(r.ts);
    let question: string | null = null;
    if (a) {
      try {
        question = exampleText(
          {
            templateId: a.templateId,
            seed: a.seed,
            params: a.params,
            response: a.response,
            correct: a.correct,
          },
          graph.templates,
          input.rebuild ?? null,
        );
      } catch {
        question = null;
      }
    }
    return {
      key: `${r.ts}-${i}`,
      right: r.correct,
      result: `${r.correct ? 'Right' : 'Not right'}${r.hinted ? ', with help' : ''}`,
      kind: capital(`${FORMAT_WORDS[r.format] ?? 'a question'}, ${TIER_WORDS[r.tier]}`),
      day: shortDay(r.ts, timezone, locale),
      question,
    };
  });

  const alone =
    e.formats.length === 0
      ? null
      : {
          kinds: `${capital(listWords(e.formats.map((f) => FORMAT_WORDS[f] ?? 'a question')))}.`,
          levels: `${capital(listWords(e.tiers.map((t) => TIER_WORDS[t])))}.`,
        };

  const next =
    e.nextReviewTs === null || !ON_TRACK.has(e.status)
      ? null
      : checkDue(e, now)
        ? 'Next check: due now.'
        : `Next check: ${longDay(e.nextReviewTs, timezone, locale)}.`;

  const setAt = e.override ? overrideTs(input, e) : null;
  const setByYou =
    e.override === 'mastered' && setAt !== null
      ? `Marked as learned by you on ${longDay(setAt, timezone, locale)}.`
      : e.override === 'reset' && setAt !== null
        ? `Started again by you on ${longDay(setAt, timezone, locale)}.`
        : null;

  const badge = badgeOf(input, id);
  const status = row.status;
  const steps = practicePath(graph, (s) => map.get(s)?.status, id);
  const open = steps.open.length;
  const until = `It waits until ${name} can do the ${open === 1 ? 'skill' : `${open} skills`} it still needs first`;
  const whyWaits =
    status === 'on-hold'
      ? `${name} reached this skill before. ${until}${badge ? '; the badge stays' : ''}.`
      : status === 'locked'
        ? `${name} has not started this skill. ${until}.`
        : null;

  const near = (ids: readonly SkillId[] | undefined) =>
    (ids ?? [])
      .map((s) => linkOf(input, map, s))
      .filter((l): l is Link => l !== null)
      .map((l) =>
        canPractise(map.get(l.id)?.status) ? { ...l, words: `${l.words}, can practise now` } : l,
      );
  const needsFirst = near(graph.prereqs[id]);
  const leadsTo = near(graph.dependents[id]);

  const onTrack = (s: SkillId) => {
    const x = map.get(s);
    return x !== undefined && ON_TRACK.has(x.status);
  };
  // What marking does to its neighbours: prerequisites are not touched (applyOverride changes
  // this skill only), so one not on track stays in the planner's frontier; a dependent not on
  // track whose other prerequisites are all on track joins the frontier (`prereqsMet`).
  // Only when this skill is not on the track yet does marking it open anything.
  const prereqsOpen = needsFirst.filter((l) => !onTrack(l.id)).map((l) => l.name);
  const opens = onTrack(id)
    ? []
    : leadsTo
        .filter(
          (l) => !onTrack(l.id) && (graph.prereqs[l.id] ?? []).every((p) => p === id || onTrack(p)),
        )
        .map((l) => l.name);
  // Undone by missed checks (`demote`), it is taught again only once its prerequisites are on
  // the track (`frontier`); until then it waits.
  const undone =
    prereqsOpen.length === 0
      ? 'the game stops counting it as learned and teaches it again when it is ready.'
      : 'the game stops counting it as learned, and teaches it again once the skills it needs first are learned.';
  const confirmLearned = [
    `${onTrack(id) ? 'The game will count it as learned' : 'The game will stop teaching it'} and bring it back for a quick check from tomorrow. ${
      // The placement check's guess stays a guess (`reviewFailure`): one miss undoes it.
      e.assumed
        ? `The placement check only guessed this skill, so if ${name} misses that check, ${undone}`
        : `If ${name} misses two checks in a row, ${undone}`
    }`,
    prereqsOpen.length === 0
      ? 'The skills it needs first are not changed.'
      : `The skills it needs first are not changed. Still to learn: ${someOf(prereqsOpen)}.`,
    ...(opens.length > 0 ? [`Skills that build on it can start now: ${someOf(opens)}.`] : []),
  ];
  // A reset takes this skill off the track: a dependent not on track waits for it again
  // (`prereqsMet`); a dependent already on the track is not changed.
  const waits = onTrack(id) ? leadsTo.filter((l) => !onTrack(l.id)).map((l) => l.name) : [];
  // After a reset the skill is taught only once its prerequisites are on the track (`frontier`).
  const confirmStartAgain = [
    prereqsOpen.length === 0
      ? 'The game will treat it as new and teach it again.'
      : `The game will treat it as new. It teaches it again once these are learned: ${someOf(prereqsOpen)}.`,
    'Earlier answers stay in the history, but the tries that count toward learning it start over.',
    ...(waits.length > 0
      ? [`Skills that build on it and are not learned yet wait until it is: ${someOf(waits)}.`]
      : []),
  ];

  const touched = e.recent.length > 0 || e.override !== null || e.assumed || ON_TRACK.has(e.status);

  const guess = e.recent.length === 0 && !ON_TRACK.has(e.status);

  return {
    row,
    strand: e.strand,
    place,
    path: pathView(input, map, id, steps),
    chance: guess
      ? 'No answers yet, so this is the game’s first guess.'
      : `How likely a right first answer is on a typical question: ${chanceWords(e.pRef)}.`,
    chanceNote:
      whyWaits !== null && !guess
        ? `This is an estimate of today’s answers. The wait is about the skills before this one, not about ${name}’s answers here.`
        : null,
    tries,
    triesEmpty:
      tries.length === 0
        ? `No tries counted yet. They show here once ${name} answers questions on this skill.`
        : null,
    alone,
    next,
    assumed:
      e.assumed && e.recent.length === 0
        ? 'Not practised yet: the placement check put this skill as known. The game will check it.'
        : null,
    setByYou,
    badge:
      badge && e.override !== 'mastered'
        ? `Badge earned on ${longDay(badge.ts, timezone, locale)}.`
        : null,
    waits: whyWaits,
    needsFirst,
    leadsTo,
    canMarkLearned: e.status !== 'mastered',
    canStartAgain: touched,
    confirmLearned,
    confirmStartAgain,
  };
}

import type { AgeBand, Grade, ParentSummaryRequest } from '@number-island/shared';
import table from '../feedback/content-table.gen.json';

// The weekly summary's provider input (07 §5, §8.0). The request carries numbers and content ids
// only; every word the provider sees is the server's own: skill names and misconception
// descriptions come from the content table by id (as the feedback route's gate does), and the
// child is "your child". No name, no id of a child, device or family, no date.

/** At most this many skills in each list the provider sees. */
export const SUMMARY_LIST_MAX = 12;
/** At most this many noticed patterns. */
export const SUMMARY_PATTERNS_MAX = 6;
/** Oldest week a summary may be asked for, in days before the current one. */
export const SUMMARY_OLDEST_DAYS = 56;

export interface SummaryProviderInput {
  child: 'your child';
  ageBand: AgeBand;
  grade: Grade;
  skillsLearned: string[];
  skillsPractised: string[];
  skillsComingNext: string[];
  patternsNoticed: { description: string; timesSeen: number }[];
  minutesPlayed: number;
  firstTryAccuracy: 'low' | 'medium' | 'high';
  mathsShareOfPlay: number;
}

const SKILLS: Readonly<Record<string, string>> = table.skills;
const MISCONCEPTIONS: Readonly<Record<string, string>> = table.misconceptions;

export type SummaryRefusal = 'week' | 'skill' | 'misconception';

export type SummaryInputResult =
  | { ok: true; value: SummaryProviderInput }
  | { ok: false; reason: SummaryRefusal };

const DAY_MS = 86_400_000;

/**
 * A week the summary may describe: a Monday whose week is over (in any time zone: its Sunday
 * ended at the latest 14 hours after UTC midnight of the next Monday, so the next Monday must have
 * begun in UTC) and not older than `SUMMARY_OLDEST_DAYS`.
 */
export function summaryWeekOk(weekStart: string, now: number): boolean {
  const start = Date.parse(`${weekStart}T00:00:00Z`);
  if (!Number.isFinite(start) || new Date(start).getUTCDay() !== 1) return false;
  const nextMonday = start + 7 * DAY_MS;
  // The family's next Monday has begun somewhere: UTC+14 reaches it 14 hours before UTC.
  if (now < nextMonday - 14 * 3_600_000) return false;
  return now - nextMonday <= SUMMARY_OLDEST_DAYS * DAY_MS;
}

function names(ids: readonly string[]): string[] | null {
  const out: string[] = [];
  for (const id of new Set(ids)) {
    const name = SKILLS[id];
    if (name === undefined) return null;
    out.push(name);
  }
  return out.slice(0, SUMMARY_LIST_MAX);
}

/** The provider input for a validated request, or why it is refused (no provider call). */
export function buildSummaryInput(body: ParentSummaryRequest, now: number): SummaryInputResult {
  if (!summaryWeekOk(body.weekStart, now)) return { ok: false, reason: 'week' };
  const learned = names(body.skillsMastered);
  const practised = names(body.skillsInProgress);
  const next = names(body.upcomingSkills);
  if (!learned || !practised || !next) return { ok: false, reason: 'skill' };
  const seen = new Map<string, number>();
  for (const m of body.misconceptions) {
    if (MISCONCEPTIONS[m.id] === undefined) return { ok: false, reason: 'misconception' };
    // The tablet sends each id once; a repeat could add up to any number (a birth year, say).
    if (seen.has(m.id)) return { ok: false, reason: 'misconception' };
    seen.set(m.id, m.count);
  }
  const patternsNoticed = [...seen]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, SUMMARY_PATTERNS_MAX)
    .map(([id, timesSeen]) => ({ description: MISCONCEPTIONS[id] as string, timesSeen }));
  return {
    ok: true,
    value: {
      child: 'your child',
      ageBand: body.ageBand,
      grade: body.grade,
      skillsLearned: learned,
      skillsPractised: practised,
      skillsComingNext: next,
      patternsNoticed,
      minutesPlayed: Math.round(body.minutes),
      firstTryAccuracy: body.accuracyBand,
      mathsShareOfPlay: Math.round(body.mathDensity * 10) / 10,
    },
  };
}

/** Every text of the input, for the output checks (topics and numbers). */
export function inputText(input: SummaryProviderInput): string {
  return [
    ...input.skillsLearned,
    ...input.skillsPractised,
    ...input.skillsComingNext,
    ...input.patternsNoticed.map((p) => p.description),
  ].join('\n');
}

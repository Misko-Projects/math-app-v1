// The weekly summary made by Number Island (07 §5): the same structure the AI rewrites (a
// headline, three highlights, up to two things to watch for, two things to try at home), worded
// from the week's numbers alone. It always exists: with AI off, with no key, offline, and when the
// server answers null. It uses the child's first name, which never leaves the tablet.

import type { MisconceptionId, SkillId, StrandId } from '@number-island/shared';
import { STRAND_IDEAS, WATCH_WORDING } from './ideas';
import type { WeekStats } from './week';

export interface SummaryText {
  headline: string;
  highlights: string[];
  watchFor: string[];
  tryAtHome: string[];
}

export interface TemplateContext {
  name: string;
  skillName(id: SkillId): string;
  strandOf(id: SkillId): StrandId | null;
  /** The misconception's name and its tip for parents, from content. */
  misconception(id: MisconceptionId): { name: string; parentTip: string | null } | null;
}

/** Which week the words are about. */
export type Period = 'last' | 'this';

const WHEN: Record<Period, string> = { last: 'last week', this: 'so far this week' };
/** The alert's count is a rolling one (the latest tries on a skill), as of the week's end. */
const UP_TO: Record<Period, string> = { last: 'up to the end of last week', this: 'up to now' };

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "A", "A and B", "A, B and 3 more". */
export function nameList(names: readonly string[]): string {
  if (names.length <= 2) return names.join(' and ');
  const rest = names.length - 2;
  return `${names[0]}, ${names[1]} and ${rest} more`;
}

/** The description as the rest of a sentence: "Counts both…" → "counts both…". */
function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * "Ada sometimes counts the starting number when counting on. Seen in 3 of the latest tries up to the end of last week."
 * The count is the alert rule's: matches among the last tries on a skill (`weekStats`).
 */
export function watchLine(
  ctx: Pick<TemplateContext, 'name' | 'misconception'>,
  id: MisconceptionId,
  count: number,
  period: Period,
): string | null {
  const spec = ctx.misconception(id);
  if (!spec) return null;
  const words = WATCH_WORDING[id] ?? lowerFirst(spec.name.trim());
  return `${ctx.name} sometimes ${words}. Seen in ${count} of the latest tries ${UP_TO[period]}.`;
}

export const ACCURACY_LINES: Record<'low' | 'medium' | 'high', string> = {
  high: 'Most first tries were right.',
  medium:
    'The questions were at about the right level: most first tries were right, and some took a second try.',
  low: 'Many questions took a second try, which is normal while skills are new.',
};

/** The template's words for one week. */
export function templateSummary(
  stats: WeekStats,
  ctx: TemplateContext,
  period: Period,
): SummaryText {
  const { name } = ctx;
  const when = WHEN[period];
  const names = (ids: readonly SkillId[]) => ids.map((id) => ctx.skillName(id));

  const watchFor = stats.misconceptions
    .map((m) => watchLine(ctx, m.id, m.count, period))
    .filter((l): l is string => l !== null)
    .slice(0, 2);
  const tryAtHome = ideas(stats, ctx);

  if (stats.empty) {
    const next = stats.upcoming[0];
    return {
      headline:
        period === 'last'
          ? `${name} did not play last week.`
          : `${name} has not played yet this week.`,
      highlights: next ? [`Coming next: ${ctx.skillName(next)}.`] : [],
      watchFor: [],
      tryAtHome,
    };
  }

  const headline =
    stats.mastered.length > 0
      ? stats.mastered.length === 1
        ? `${name} learned a new skill ${when}.`
        : `${name} learned ${stats.mastered.length} new skills ${when}.`
      : stats.inProgress.length > 0
        ? `${name} kept practising ${plural(stats.inProgress.length, 'skill')} ${when}.`
        : `${name} played ${plural(stats.minutes, 'minute')} ${when}.`;

  const pool: string[] = [];
  if (stats.mastered.length > 0) pool.push(`Learned: ${nameList(names(stats.mastered))}.`);
  if (stats.inProgress.length > 0) pool.push(`Working on: ${nameList(names(stats.inProgress))}.`);
  if (stats.minutes > 0)
    pool.push(
      `Played ${plural(stats.minutes, 'minute')} on ${plural(stats.days, 'day')}, in ${plural(stats.sessions, 'session')}.`,
    );
  if (stats.accuracy) pool.push(ACCURACY_LINES[stats.accuracy]);
  if (stats.minutes > 0 && stats.mathDensity > 0)
    pool.push(
      `About ${Math.round(stats.mathDensity * 10)} of every 10 minutes of play were maths.`,
    );
  if (stats.upcoming[0]) pool.push(`Coming next: ${ctx.skillName(stats.upcoming[0])}.`);

  return { headline, highlights: pool.slice(0, 3), watchFor, tryAtHome };
}

/** Two ideas: the tips of what was noticed, then one idea per strand being practised or next. */
function ideas(stats: WeekStats, ctx: TemplateContext): string[] {
  const out: string[] = [];
  const add = (line: string | null | undefined) => {
    const t = line?.trim();
    if (t && !out.includes(t)) out.push(t);
  };
  for (const m of stats.misconceptions) add(ctx.misconception(m.id)?.parentTip);
  for (const id of [...stats.inProgress, ...stats.upcoming, ...stats.mastered]) {
    const strand = ctx.strandOf(id);
    if (strand) add(STRAND_IDEAS[strand]);
  }
  add(STRAND_IDEAS.CNT);
  add(STRAND_IDEAS.ADD);
  return out.slice(0, 2).map((line) => withName(line, ctx.name));
}

/** The AI's "your child" as the child's name, on this tablet only (the name is never sent). */
export function withName(text: string, name: string): string {
  return text
    .replace(/\b[Yy]our child’s\b|\b[Yy]our child's\b/g, `${name}’s`)
    .replace(/\b[Yy]our child\b/g, name);
}

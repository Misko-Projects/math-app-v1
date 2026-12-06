// The skill map's words for parents (06 §3, §7): one list of statuses, the kinds of question and
// the levels, the chance of a right first answer, dates. Plain English, no ids, no dashes.

import type { ItemFormat, SkillStatus, Tier } from '@number-island/shared';

/**
 * What the map shows for a status (engine `status()`, 04 §3). `locked` with history (answers
 * counted before, or a badge) is "on hold": the skill was reached, then a skill it needs was found
 * not to be steady (a failed placement check demotes it with its assumed descendants).
 */
export type MapStatus = SkillStatus | 'on-hold';

export const STATUS_WORDS: Readonly<Record<MapStatus, string>> = {
  // Rows say only this; "needs other skills first" is said once per strand and in full on the
  // skill's own page.
  locked: 'Not ready yet',
  'on-hold': 'On hold',
  ready: 'Ready to start',
  learning: 'Being learned',
  practiced: 'Can do it',
  fluent: 'Quick and sure',
  mastered: 'Learned',
  'needs-review': 'Due for another look',
};

/** One kind of question, as a parent would say what the child did. */
export const FORMAT_WORDS: Readonly<Record<ItemFormat, string>> = {
  'tap-count': 'counting things by tapping',
  'make-set': 'making a group of a given size',
  'dot-flash': 'saying how many at a glance',
  'numeral-pick': 'choosing the right number',
  'number-pad': 'typing the answer',
  compare: 'comparing two amounts',
  order: 'putting numbers in order',
  'tenframe-fill': 'filling a ten frame',
  'number-bond': 'splitting a number into two parts',
  rekenrek: 'sliding beads on a bead frame',
  'number-line-place': 'placing a number on a number line',
  'number-line-jump': 'hopping along a number line',
  'hundred-chart': 'finding numbers on a hundred chart',
  'base-ten-build': 'building numbers with tens and ones',
  'base-ten-trade': 'trading ten ones for a ten',
  'expanded-form': 'splitting a number into hundreds, tens and ones',
  'array-build': 'building rows and columns',
  'equal-groups': 'making equal groups',
  'equal-share': 'sharing out equally',
  'fraction-cut': 'cutting a shape into equal parts',
  'fraction-pick': 'choosing a fraction',
  'fraction-line': 'placing fractions on a number line',
  'clock-set': 'setting a clock',
  'clock-read': 'reading a clock',
  'coin-pay': 'paying with coins',
  'coin-count': 'counting coins',
  'make-change': 'giving change',
  'measure-length': 'measuring a length',
  'compare-length': 'comparing lengths',
  'area-tiles': 'covering a shape with tiles',
  'perimeter-walk': 'going round the edge of a shape',
  'shape-compose': 'putting shapes together',
  'shape-sort': 'sorting shapes',
  'pattern-extend': 'carrying on a pattern',
  balance: 'balancing both sides',
  'bar-graph-read': 'reading a bar graph',
  'bar-graph-build': 'making a bar graph',
  'story-problem': 'story problems',
  'puzzle-grid': 'number puzzles',
};

export const TIER_WORDS: Readonly<Record<Tier, string>> = {
  concrete: 'with objects to move',
  pictorial: 'with pictures',
  abstract: 'with numbers only',
};

/** P(ref) as "about 8 in 10" (never a percentage, never 0 or 10 in 10). */
export function chanceWords(p: number): string {
  const tenths = Math.round(p * 10);
  if (tenths <= 0) return 'less than 1 in 10';
  if (tenths >= 10) return 'more than 9 in 10';
  return `about ${tenths} in 10`;
}

/** "Friday, December 6" (the device's own order and words). */
export function longDay(ts: number, timezone: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: timezone,
  }).format(ts);
}

/** "Fri, Dec 6" (the device's own order and words). */
export function shortDay(ts: number, timezone: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: timezone,
  }).format(ts);
}

/** "1 skill", "3 skills". */
export function count(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "A", "A and B", "A, B and C". */
export function listWords(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

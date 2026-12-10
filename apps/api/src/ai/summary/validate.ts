import { AI_HELPER_NAME, type ParentSummary } from '@number-island/shared';
import { z } from 'zod';
import { type PersonalData, textCarriesPersonalData } from '../feedback/personal';
import { DENY_WORDS } from '../feedback/validate';
import { inputText, type SummaryProviderInput } from './input';

// The weekly summary's output checks (07 §5, §8.2). A reply that fails any check is dropped and
// the parent reads the template made from the same numbers. Words are matched whole, in any case.

/**
 * What the provider is asked for. Plain arrays (the counts are checked after), because tuple
 * schemas are not accepted by every provider's structured outputs; the reply that passes every
 * check is the shared `ParentSummary`.
 */
export const summaryOutputSchema = z.object({
  headline: z.string(),
  highlights: z.array(z.string()),
  watchFor: z.array(z.string()),
  tryAtHome: z.array(z.string()),
});

export type SummaryRejection =
  | 'schema'
  | 'count'
  | 'too_long'
  | 'sentences'
  | 'characters'
  | 'shape'
  | 'deny_word'
  | 'judgement'
  | 'pronoun'
  | 'topic'
  | 'number'
  | 'personal'
  | 'helper_name';

export type SummaryCheck =
  | { ok: true; value: ParentSummary }
  | { ok: false; reason: SummaryRejection };

/** Characters: the headline, each highlight or watch line, each try at home line, all of it. */
export const SUMMARY_CAPS = { headline: 90, item: 180, tryAtHome: 200, total: 1200 } as const;
const MAX_SENTENCES = 2;

/**
 * Plain text: letters, digits, spaces and . , ; : ! ? ' ’ " “ ” ( ) + = %, and a hyphen only
 * inside a word ("two-digit"). No markup, links, lists, emoji, line breaks or dashes.
 */
const ALLOWED = /^[A-Za-z0-9 .,;:!?'’"“”()+=%]+$/;
const IN_WORD_HYPHEN = /(?<=[A-Za-z0-9])-(?=[A-Za-z0-9])/g;
/** A link or address of any kind, even without a known top-level domain. */
const LINK = /https?|www\.|\b[a-z0-9-]+\.[a-z]{2,}\b|@/i;

/** Words a parent summary never says (the feedback list: unkind, scary, personal, the outside world). */
const DENY = new Set(DENY_WORDS);

/**
 * A diagnosis, a medical or developmental judgement, a label, or a comparison with other children.
 * Never loosened to let a reply through.
 */
export const JUDGEMENT: readonly RegExp[] = [
  /\bdiagnos\w*/i,
  /\bdisorders?\b/i,
  /\bdisab\w*/i,
  /\bdyscalcul\w*/i,
  /\bdyslex\w*/i,
  /\badhd\b/i,
  /\badd\/adhd\b/i,
  /\bautis\w*/i,
  /\bdeficits?\b/i,
  /\bdelay(?:s|ed)?\b/i,
  /\bimpair\w*/i,
  /\btherap\w*/i,
  /\bdoctors?\b/i,
  /\bpediatric\w*/i,
  /\bpsycholog\w*/i,
  /\bspecialists?\b/i,
  /\bevaluat\w*/i,
  /\bassess\w*/i,
  /\bscreen(?:ed|ing)\b/i,
  /\biq\b/i,
  /\bintelligen\w*/i,
  /\bgifted\b/i,
  /\bgenius\b/i,
  /\btalented\b/i,
  /\blazy\b/i,
  /\bslow\b/i,
  /\babnormal\w*/i,
  /\bnormal for\b/i,
  /\bdevelopment\w*/i,
  /\bcognitive\w*/i,
  /\banxi\w*/i,
  /\bstruggl\w*/i,
  /\bbehind\b/i,
  /\bahead\b/i,
  /\bfor (?:his|her|their|your child's|a child's) age\b/i,
  /\b(?:above|below) (?:average|grade)\b/i,
  /\baverage\b/i,
  /\bpeers?\b/i,
  /\bclassmates?\b/i,
  /\bother (?:children|kids)\b/i,
  /\bgrade level\b/i,
];

/** The model does not know the child's gender. */
const PRONOUN = /\b(?:he|she|him|her|his|hers|himself|herself)\b/i;

/**
 * Maths topics a summary may mention only when the week's skills or patterns do. Each group's
 * words are matched whole; a group the output uses must have one of its words in the input.
 * Words that are also everyday English ("time", "times", "round", "half", "quarter", "minutes",
 * "count", "number") are deliberately not topic words.
 */
export const TOPICS: readonly (readonly string[])[] = [
  [
    'fraction',
    'fractions',
    'numerator',
    'numerators',
    'denominator',
    'denominators',
    'halves',
    'thirds',
    'fourths',
    'sixths',
    'eighths',
    'unit fraction',
  ],
  [
    'multiply',
    'multiplying',
    'multiplication',
    'multiplied',
    'times table',
    'times tables',
    'equal groups',
  ],
  ['divide', 'dividing', 'division', 'divided', 'quotient', 'share equally', 'sharing equally'],
  ['array', 'arrays'],
  [
    'clock',
    'clocks',
    "o'clock",
    'o’clock',
    'hour hand',
    'minute hand',
    'tell time',
    'telling time',
    'tell the time',
    'telling the time',
  ],
  [
    'money',
    'coin',
    'coins',
    'cent',
    'cents',
    'dollar',
    'dollars',
    'penny',
    'pennies',
    'nickel',
    'nickels',
    'dime',
    'dimes',
  ],
  ['area'],
  ['perimeter'],
  [
    'triangle',
    'triangles',
    'rectangle',
    'rectangles',
    'hexagon',
    'hexagons',
    'pentagon',
    'pentagons',
    'quadrilateral',
    'quadrilaterals',
    'cube',
    'cubes',
    'cylinder',
    'cylinders',
    'cone',
    'cones',
    'sphere',
    'spheres',
    'shape',
    'shapes',
  ],
  [
    'measure',
    'measuring',
    'measurement',
    'ruler',
    'rulers',
    'length',
    'lengths',
    'inch',
    'inches',
    'centimeter',
    'centimeters',
    'centimetre',
    'centimetres',
    'meter',
    'meters',
    'metre',
    'metres',
    'weigh',
    'weighing',
    'weight',
    'mass',
    'gram',
    'grams',
    'kilogram',
    'kilograms',
    'volume',
    'liter',
    'liters',
    'litre',
    'litres',
    'capacity',
  ],
  [
    'graph',
    'graphs',
    'chart',
    'charts',
    'tally',
    'tallies',
    'pictograph',
    'pictographs',
    'line plot',
    'line plots',
    'data',
  ],
  ['pattern', 'patterns'],
  ['place value', 'hundreds', 'thousand', 'thousands'],
  ['number line', 'number lines'],
  ['rounding', 'rounded', 'round to'],
  ['estimate', 'estimates', 'estimating', 'estimation'],
  ['subtract', 'subtracting', 'subtraction', 'take away', 'taking away', 'minus'],
  ['add', 'adding', 'addition', 'plus', 'sum', 'sums', 'add-to'],
  ['regroup', 'regrouping', 'borrow', 'borrowing'],
  ['equation', 'equations', 'equal sign', 'unknown'],
  ['decimal', 'decimals', 'decimal point'],
];

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
const TOPIC_RES = TOPICS.map((g) => new RegExp(`\\b(?:${g.map(escapeRe).join('|')})\\b`, 'i'));

/** Numbers up to 10 are ordinary words ("two ideas", "3 times"); larger ones must be in the input. */
const SMALL_NUMBER = 10;

function sentences(text: string): number {
  return text.split(/[.!?]+(?:\s+|$)/).filter((s) => s.trim() !== '').length;
}

function numbersIn(text: string): string[] {
  return text.match(/\d+(?:\.\d+)?/g) ?? [];
}

/** Checks a provider reply against the input it answered. */
export function validateSummary(
  raw: unknown,
  input: SummaryProviderInput,
  personal: PersonalData,
): SummaryCheck {
  const parsed = summaryOutputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: 'schema' };
  const out = {
    headline: parsed.data.headline.trim(),
    highlights: parsed.data.highlights.map((s) => s.trim()),
    watchFor: parsed.data.watchFor.map((s) => s.trim()),
    tryAtHome: parsed.data.tryAtHome.map((s) => s.trim()),
  };
  const maxWatch = Math.min(2, input.patternsNoticed.length);
  if (out.highlights.length !== 3 || out.tryAtHome.length !== 2 || out.watchFor.length > maxWatch)
    return { ok: false, reason: 'count' };

  const lines: { text: string; cap: number }[] = [
    { text: out.headline, cap: SUMMARY_CAPS.headline },
    ...out.highlights.map((text) => ({ text, cap: SUMMARY_CAPS.item })),
    ...out.watchFor.map((text) => ({ text, cap: SUMMARY_CAPS.item })),
    ...out.tryAtHome.map((text) => ({ text, cap: SUMMARY_CAPS.tryAtHome })),
  ];
  const all = lines.map((l) => l.text).join(' ');
  const source = inputText(input);
  const inputNumbers = new Set([
    ...numbersIn(source),
    String(input.minutesPlayed),
    ...input.patternsNoticed.map((p) => String(p.timesSeen)),
    String(input.skillsLearned.length),
    String(input.skillsPractised.length),
    String(Math.round(input.mathsShareOfPlay * 10)),
  ]);

  if (all.length > SUMMARY_CAPS.total) return { ok: false, reason: 'too_long' };
  for (const { text, cap } of lines) {
    if (text === '' || text.length > cap) return { ok: false, reason: 'too_long' };
    if (sentences(text) > MAX_SENTENCES) return { ok: false, reason: 'sentences' };
    if (!ALLOWED.test(text.replace(IN_WORD_HYPHEN, ''))) return { ok: false, reason: 'characters' };
    if (LINK.test(text)) return { ok: false, reason: 'shape' };
    const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
    if (words.some((w) => DENY.has(w))) return { ok: false, reason: 'deny_word' };
    if (JUDGEMENT.some((re) => re.test(text))) return { ok: false, reason: 'judgement' };
    if (PRONOUN.test(text)) return { ok: false, reason: 'pronoun' };
    if (new RegExp(`\\b${escapeRe(AI_HELPER_NAME)}\\b`, 'i').test(text))
      return { ok: false, reason: 'helper_name' };
    for (const re of TOPIC_RES)
      if (re.test(text) && !re.test(source)) return { ok: false, reason: 'topic' };
    for (const n of numbersIn(text))
      if (Number(n) > SMALL_NUMBER && !inputNumbers.has(n)) return { ok: false, reason: 'number' };
    // Names of three letters or more: a short nickname would match ordinary words.
    if (textCarriesPersonalData(text, personal, 3)) return { ok: false, reason: 'personal' };
  }
  return {
    ok: true,
    value: {
      headline: out.headline,
      highlights: [out.highlights[0], out.highlights[1], out.highlights[2]] as [
        string,
        string,
        string,
      ],
      watchFor: out.watchFor,
      tryAtHome: [out.tryAtHome[0], out.tryAtHome[1]] as [string, string],
    },
  };
}

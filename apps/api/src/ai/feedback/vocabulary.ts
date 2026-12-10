import table from './content-table.gen.json';
import type { FeedbackProviderInput } from './request';
import { MATH_WORDS } from './request';

// The content gate (07 §8.0): a feedback request may carry only the app's own words. The tablet
// builds the request from the shipped content, so every id in it is a content id and every word of
// its text (the prompt, the answers, the params) is a word the content can render. The server
// checks that against its own table of the content (`content-table.gen.json`, written by
// `pnpm ai:table` from the built content), and takes the skill's name and the misconceptions'
// descriptions from that table, never from the request. A request with an unknown id or any other
// word is refused: no AI line, the screen's own line only.
//
// So a child's name, a family's or a device's name can reach a provider only when it is also a
// word of the content ("May", "Penny", "Look"), and then it is the content's word, not the name.
// Digits are not words: they pass this gate, so the personal-data screen (personal.ts) still
// refuses a child's birth year, ids, and contact shapes.
//
// A tablet whose content is newer than the server's can send an id or a word this table does not
// hold: it gets no AI line until the server is updated too.

/** The content version the table was written from. */
export const GATE_CONTENT_VERSION: string = table.contentVersion;

const UNITS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const ORDINALS = [
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
  'eighth',
  'ninth',
  'tenth',
  'eleventh',
  'twelfth',
];

/** Number words: cardinals, ordinals and their plurals (thirds, sixths, tenths). */
export const NUMBER_WORDS: readonly string[] = (() => {
  const big = ['hundred', 'thousand', 'million'];
  const ordinal = [
    ...ORDINALS,
    ...UNITS.slice(13).map((u) => `${u}th`),
    ...TENS.map((t) => `${t.slice(0, -1)}ieth`),
    ...big.map((b) => `${b}th`),
  ];
  return [...UNITS, ...TENS, ...big, ...ordinal, ...ordinal.map((o) => `${o}s`)];
})();

/** Every word a request's text may hold: the content's, the math words and the number words. */
export const VOCABULARY: ReadonlySet<string> = new Set([
  ...table.words,
  ...MATH_WORDS,
  ...NUMBER_WORDS,
]);

const SKILLS: Readonly<Record<string, string>> = table.skills;
const MISCONCEPTIONS: Readonly<Record<string, string>> = table.misconceptions;
const PHRASES: Readonly<Record<string, string>> = table.phrases;

/** The words a phrase-bank line says, or undefined for an id the content does not ship. */
export function phraseText(id: string): string | undefined {
  return Object.hasOwn(PHRASES, id) ? PHRASES[id] : undefined;
}

/** Lower-case letter runs, a camelCase name split at its humps ("perGroup": per, group). */
export function gateWords(text: string): string[] {
  return (
    text
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .match(/\p{L}+/gu) ?? []
  );
}

export type GateRefusal = 'skill' | 'misconception' | 'phrase' | 'word';

export type GateResult =
  | { ok: true; value: FeedbackProviderInput }
  | { ok: false; reason: GateRefusal };

/**
 * The input with the server's own skill name and misconception descriptions, or the reason it is
 * refused: an id the content does not ship, or a word that is not the content's.
 */
export function contentGate(input: FeedbackProviderInput): GateResult {
  const skillName = Object.hasOwn(SKILLS, input.skill.id) ? SKILLS[input.skill.id] : undefined;
  if (skillName === undefined) return { ok: false, reason: 'skill' };
  const known = (id: string) => Object.hasOwn(MISCONCEPTIONS, id);
  if (!input.matchedMisconceptions.every(known)) return { ok: false, reason: 'misconception' };
  if (!input.misconceptionLibrary.every((m) => known(m.id))) {
    return { ok: false, reason: 'misconception' };
  }
  if (!input.phraseBank.every((id) => phraseText(id) !== undefined)) {
    return { ok: false, reason: 'phrase' };
  }
  const texts = [
    input.item.promptText,
    input.correctAnswer,
    input.childResponse,
    ...Object.entries(input.item.params).flatMap(([k, v]) => [k, String(v)]),
  ];
  if (texts.some((t) => gateWords(t).some((w) => !VOCABULARY.has(w)))) {
    return { ok: false, reason: 'word' };
  }
  return {
    ok: true,
    value: {
      ...input,
      skill: { id: input.skill.id, name: skillName },
      misconceptionLibrary: input.misconceptionLibrary.map((m) => ({
        id: m.id,
        description: MISCONCEPTIONS[m.id] as string,
      })),
    },
  };
}

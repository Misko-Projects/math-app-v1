import type { AiFeedbackRequest } from '@number-island/shared';

// The provider request for feedback, built from a WHITELISTED field set (07 §8.0): age band,
// grade, skill and item data, the anonymous response, misconception ids and phrase-bank ids.
// Every field is copied by name, so anything else in the body (a name, a child or device id, a
// birth year, free text) can never reach a provider. Children never type to the model (07 §8.1):
// answers are numbers, number lists or choice ids, and anything else is refused.

export type FeedbackMode = 'phrases' | 'text';

export interface FeedbackProviderInput {
  ageBand: AiFeedbackRequest['ageBand'];
  grade: AiFeedbackRequest['grade'];
  mode: FeedbackMode;
  skill: { id: string; name: string };
  item: {
    format: string;
    tier: string;
    promptText: string;
    params: Record<string, number | string | boolean>;
  };
  correctAnswer: string;
  childResponse: string;
  attemptNo: number;
  matchedMisconceptions: string[];
  misconceptionLibrary: { id: string; description: string }[];
  recentPattern: { sameSkillWrongInRow: number };
  phraseBank: string[];
}

/**
 * The shape of an answer: digits, lowercase choice-id words and math punctuation, at most 40
 * characters. Uppercase letters, sentences and anything a child could type as free text fail.
 */
const ANSWER = /^[0-9a-z .,:/+\-−×÷=<>()$¢%½¼¾]{1,40}$/;
const MAX_ANSWER_WORDS = 4;

/** Words in a param name (camelCase or snake_case) that could carry who the child is. */
const IDENTIFYING_WORDS = new Set([
  'name',
  'child',
  'kid',
  'player',
  'user',
  'family',
  'device',
  'birth',
  'born',
  'age',
  'email',
  'id',
]);

function isIdentifyingParam(key: string): boolean {
  const parts = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
  return parts.some((part) => IDENTIFYING_WORDS.has(part));
}

const CONTROL_CHARS = /[\p{Cc}\u2028\u2029]/gu;

function clean(text: string, max: number): string {
  return text.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Words an answer may use without the item using them (place value, comparisons, units). */
export const MATH_WORDS: ReadonlySet<string> = new Set(
  (
    'and or ones tens hundreds thousands one ten hundred thousand more less than equal equals ' +
    'same half halves third thirds fourth fourths quarter quarters cent cents dollar dollars ' +
    'am pm oclock o clock minutes hours left right yes no true false none'
  ).split(' '),
);

function letterWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
}

export function isAnswerShaped(value: string): boolean {
  const v = value.trim();
  return ANSWER.test(v) && letterWords(v).length <= MAX_ANSWER_WORDS;
}

/**
 * Builds the provider input, or returns null when the request must not reach a provider (an
 * answer that is not answer-shaped, or phrases mode with no phrase bank).
 */
export function buildFeedbackInput(
  body: AiFeedbackRequest,
  mode: FeedbackMode,
): FeedbackProviderInput | null {
  const correctAnswer = body.correctAnswer.trim();
  const childResponse = body.childResponse.trim();
  if (!isAnswerShaped(correctAnswer) || !isAnswerShaped(childResponse)) return null;
  // The child's response may only use words the item itself offers (a choice id, a shape name)
  // or plain math words, so nothing a child could type about themselves gets through.
  const itemWords = new Set([
    ...MATH_WORDS,
    ...letterWords(correctAnswer),
    ...letterWords(body.item.promptText),
    ...Object.values(body.item.params).flatMap((v) =>
      typeof v === 'string' ? letterWords(v) : [],
    ),
  ]);
  if (letterWords(childResponse).some((w) => !itemWords.has(w))) return null;

  const phraseBank = [...new Set(body.phraseBank)].slice(0, 300);
  if (mode === 'phrases' && phraseBank.length === 0) return null;

  const params: Record<string, number | string | boolean> = {};
  for (const [key, value] of Object.entries(body.item.params).slice(0, 32)) {
    if (isIdentifyingParam(key) || !/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(key)) continue;
    if (typeof value === 'string') {
      const v = clean(value, 60);
      if (isAnswerShaped(v)) params[key] = v;
    } else if (typeof value === 'number') {
      if (Number.isFinite(value)) params[key] = value;
    } else {
      params[key] = value;
    }
  }

  return {
    ageBand: body.ageBand,
    grade: body.grade,
    mode,
    skill: { id: body.skill.id, name: clean(body.skill.name, 120) },
    item: {
      format: body.item.format,
      tier: body.item.tier,
      promptText: clean(body.item.promptText, 500),
      params,
    },
    correctAnswer,
    childResponse,
    attemptNo: Math.min(body.attemptNo, 3),
    matchedMisconceptions: body.matchedMisconceptions.slice(0, 16),
    misconceptionLibrary: body.misconceptionLibrary
      .slice(0, 32)
      .map((m) => ({ id: m.id, description: clean(m.description, 300) })),
    recentPattern: { sameSkillWrongInRow: Math.min(body.recentPattern.sameSkillWrongInRow, 10) },
    phraseBank: mode === 'phrases' ? phraseBank : [],
  };
}

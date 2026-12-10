import {
  AI_TEXT_MAX_CHARS,
  type AiFeedbackOutput,
  aiFeedbackOutputSchema,
} from '@number-island/shared';
import { leaksAnswer } from './numbers';
import type { FeedbackProviderInput } from './request';
import { phraseText } from './vocabulary';

// Output filtering for feedback (07 §2, §8.2). Every check failing means the deterministic line:
// the route answers { feedback: null }. AI never decides right or wrong.

export type FeedbackRejection =
  | 'schema'
  | 'mode'
  | 'empty'
  | 'too_many_parts'
  | 'unknown_phrase'
  | 'number_slot'
  | 'too_long'
  | 'reading_level'
  | 'characters'
  | 'deny_word'
  | 'url'
  | 'answer_leak'
  | 'reveals_answer';

export type FeedbackCheck =
  | { ok: true; value: AiFeedbackOutput }
  | { ok: false; reason: FeedbackRejection };

/** 07 §2: ≤ 18 words for K, ≤ 28 for G1+. */
export const MAX_WORDS = { K: 18, other: 28 } as const;
export const MAX_PHRASE_PARTS = 8;
/** Number slots must be whole or two-decimal numbers in 0..1000 (the v1 curriculum's range). */
export const NUMBER_SLOT_MAX = 1000;
/** What the helper's bubble can show (AI_TEXT_MAX_CHARS); the prompt asks for no more. */
export const MAX_TEXT_CHARS = AI_TEXT_MAX_CHARS;

/** Letters, digits, spaces and . , ! ? ' ’ - : only. Emojis, symbols, slashes and @ fail. */
const ALLOWED_CHARS = /^[A-Za-z0-9 .,!?'’:-]+$/;
const URL_LIKE =
  /https?|www\.|\b[a-z0-9-]+\.(?:com|org|net|io|ai|app|dev|co|edu|gov|me|tv|ly|gg|us|uk|ca|au)\b/i;

/**
 * Words a coach for young children never says: unkind or scary words, personal questions, and the
 * outside world (07 §8.3). Matched as whole words, any case.
 */
export const DENY_WORDS: readonly string[] = [
  'stupid',
  'dumb',
  'idiot',
  'silly',
  'lazy',
  'bad',
  'hate',
  'kill',
  'die',
  'dead',
  'death',
  'blood',
  'gun',
  'knife',
  'hurt',
  'scary',
  'monster',
  'devil',
  'hell',
  'damn',
  'sex',
  'sexy',
  'drug',
  'drugs',
  'beer',
  'wine',
  'address',
  'phone',
  'password',
  'secret',
  'email',
  'school',
  'teacher',
  'mom',
  'mum',
  'dad',
  'parents',
  'internet',
  'website',
  'online',
  'google',
  'youtube',
  'tiktok',
  'download',
  'click',
  'subscribe',
  'chatgpt',
  'openai',
  'claude',
  'anthropic',
];
const DENY = new Set(DENY_WORDS);
/** Multi-word phrases that ask about the child. */
const DENY_PHRASES = [/\byour name\b/i, /\bhow old\b/i, /\bwhere do you live\b/i];

/** Math and number words a K child hears often; exempt from the 3-syllable limit (07 §2). */
export const K_LONG_WORD_ALLOW: readonly string[] = [
  'altogether',
  'addition',
  'subtraction',
  'difference',
  'equivalent',
  'rectangle',
  'triangle',
  'hexagon',
  'pentagon',
  'octagon',
  'cylinder',
  'calculator',
  'number',
  'numbers',
  'eleven',
  'seventeen',
  'seventy',
  'together',
  'tenframe',
  'everything',
];
const K_ALLOW = new Set(K_LONG_WORD_ALLOW);

/** A vowel-group syllable estimate (a silent final "e" does not count). */
export function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length <= 3) return 1;
  const trimmed = w.replace(/(?:[^laeiouy]es|[^laeiouy]ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]+/g);
  return Math.max(1, groups?.length ?? 1);
}

function wordsOf(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

function checkText(text: string, input: FeedbackProviderInput): FeedbackRejection | null {
  if (text.length === 0) return 'empty';
  if (text.length > MAX_TEXT_CHARS) return 'too_long';
  if (URL_LIKE.test(text)) return 'url';
  if (!ALLOWED_CHARS.test(text)) return 'characters';
  const words = wordsOf(text);
  if (words.length > (input.grade === 'K' ? MAX_WORDS.K : MAX_WORDS.other)) return 'too_long';
  for (const raw of words) {
    for (const part of raw.toLowerCase().split(/[^a-z]+/)) {
      if (part && DENY.has(part)) return 'deny_word';
    }
  }
  if (DENY_PHRASES.some((re) => re.test(text))) return 'deny_word';
  if (input.grade === 'K') {
    for (const raw of words) {
      for (const part of raw.toLowerCase().split(/[^a-z]+/)) {
        if (part && !K_ALLOW.has(part) && syllables(part) > 3) return 'reading_level';
      }
    }
  }
  return null;
}

/** Validates a provider reply against the request it answers. Returns the normalised output. */
export function validateFeedback(raw: unknown, input: FeedbackProviderInput): FeedbackCheck {
  const parsed = aiFeedbackOutputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: 'schema' };
  const out = parsed.data;
  if (out.mode !== input.mode) return { ok: false, reason: 'mode' };
  const firstAttempt = input.attemptNo === 1;
  if (firstAttempt && out.revealsAnswer) return { ok: false, reason: 'reveals_answer' };

  const libraryIds = new Set(input.misconceptionLibrary.map((m) => m.id));
  const likelyMisconception =
    out.likelyMisconception !== null && libraryIds.has(out.likelyMisconception)
      ? out.likelyMisconception
      : null;
  const confidence = likelyMisconception === null ? 0 : out.confidence;

  if (out.mode === 'phrases') {
    if (out.phrases.length === 0) return { ok: false, reason: 'empty' };
    if (out.phrases.length > MAX_PHRASE_PARTS) return { ok: false, reason: 'too_many_parts' };
    const bank = new Set(input.phraseBank);
    let spoken = '';
    let hasPhrase = false;
    for (const part of out.phrases) {
      if ('id' in part) {
        if (!bank.has(part.id)) return { ok: false, reason: 'unknown_phrase' };
        hasPhrase = true;
        // The line's own words ("A dime is worth ten cents.") are what the child hears. The
        // content gate admits only shipped ids, so every id has its words.
        spoken += ` ${phraseText(part.id) ?? part.id.replace(/[.-]+/g, ' ')}`;
      } else {
        const n = part.number;
        if (
          !Number.isFinite(n) ||
          n < 0 ||
          n > NUMBER_SLOT_MAX ||
          Math.abs(Math.round(n * 100) - n * 100) > 1e-6
        ) {
          return { ok: false, reason: 'number_slot' };
        }
        spoken += ` ${n}`;
      }
    }
    if (!hasPhrase) return { ok: false, reason: 'empty' };
    if (firstAttempt && leaksAnswer(spoken, input.correctAnswer)) {
      return { ok: false, reason: 'answer_leak' };
    }
    return {
      ok: true,
      value: {
        mode: 'phrases',
        phrases: out.phrases,
        text: '',
        likelyMisconception,
        confidence,
        revealsAnswer: false,
      },
    };
  }

  const text = out.text.replace(/\s+/g, ' ').trim();
  const rejection = checkText(text, input);
  if (rejection) return { ok: false, reason: rejection };
  if (firstAttempt && leaksAnswer(text, input.correctAnswer)) {
    return { ok: false, reason: 'answer_leak' };
  }
  return {
    ok: true,
    value: {
      mode: 'text',
      phrases: [],
      text,
      likelyMisconception,
      confidence,
      revealsAnswer: out.revealsAnswer,
    },
  };
}

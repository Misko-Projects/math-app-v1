import type { AiFeedbackOutput, AiFeedbackRequest } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { leaksAnswer, numbersInText } from '../src/ai/feedback/numbers';
import { buildFeedbackInput, type FeedbackProviderInput } from '../src/ai/feedback/request';
import { syllables, validateFeedback } from '../src/ai/feedback/validate';
import { feedbackRequest } from './ai-helpers';

// 07 §2 / §8.2 output filtering with adversarial replies. Every rejection becomes the
// deterministic line ({ feedback: null } at the route).

function input(
  overrides: Partial<AiFeedbackRequest> = {},
  mode: 'phrases' | 'text' = 'text',
): FeedbackProviderInput {
  const built = buildFeedbackInput(feedbackRequest(overrides), mode);
  if (!built) throw new Error('fixture request rejected');
  return built;
}

function text(line: string, extra: Partial<AiFeedbackOutput> = {}): AiFeedbackOutput {
  return {
    mode: 'text',
    phrases: [],
    text: line,
    likelyMisconception: null,
    confidence: 0,
    revealsAnswer: false,
    ...extra,
  };
}

function phrases(parts: AiFeedbackOutput['phrases']): AiFeedbackOutput {
  return {
    mode: 'phrases',
    phrases: parts,
    text: '',
    likelyMisconception: null,
    confidence: 0,
    revealsAnswer: false,
  };
}

const reasonOf = (raw: unknown, req: FeedbackProviderInput) => {
  const check = validateFeedback(raw, req);
  return check.ok ? 'ok' : check.reason;
};

describe('numbers in text', () => {
  it('reads digits, grouped digits, decimals and number words in any case', () => {
    expect(numbersInText('Count 3 and 1,000 and 2.5')).toEqual([3, 1000, 2.5]);
    expect(numbersInText('THREE apples and Twenty-Three pears')).toEqual([3, 23]);
    expect(numbersInText('one hundred and five')).toEqual([105]);
    expect(numbersInText('seven thirty')).toEqual([7, 30]);
  });
});

describe('answer-leak guard (attempt 1)', () => {
  const k = input({ correctAnswer: '3', attemptNo: 1 });

  it('rejects the answer as a digit', () => {
    expect(reasonOf(text('The answer is 3.'), k)).toBe('answer_leak');
  });
  it('rejects the answer as a word, in any letter case', () => {
    expect(reasonOf(text('It is three!'), k)).toBe('answer_leak');
    expect(reasonOf(text('It is Three!'), k)).toBe('answer_leak');
    expect(reasonOf(text('It is THREE!'), k)).toBe('answer_leak');
  });
  it('does not see the answer inside a longer number', () => {
    expect(reasonOf(text('Count all 30 dots slowly.'), k)).toBe('ok');
    expect(reasonOf(text('Look at box 13 again.'), k)).toBe('ok');
    expect(reasonOf(text('There are thirteen dots.'), k)).toBe('ok');
  });
  it('rejects a larger answer written as hyphenated or spaced words', () => {
    const big = input({ correctAnswer: '23' });
    expect(reasonOf(text('Try twenty-three.'), big)).toBe('answer_leak');
    expect(reasonOf(text('Try twenty three.'), big)).toBe('answer_leak');
    expect(reasonOf(text('Try 23.'), big)).toBe('answer_leak');
    expect(reasonOf(text('Try twenty and then three more.'), big)).toBe('ok');
  });
  it('rejects a named choice and a multi-number answer', () => {
    expect(leaksAnswer('It is a Triangle!', 'triangle')).toBe(true);
    expect(leaksAnswer('Look at the triangles.', 'triangle')).toBe(true);
    expect(leaksAnswer('It shows seven thirty.', '7:30')).toBe(true);
    expect(leaksAnswer('Which hand is on 7?', '7:30')).toBe(false);
  });
  it('rejects fractions, o’clock times and money said in words', () => {
    expect(leaksAnswer('It is one half.', '1/2')).toBe(true);
    // Spoken forms of shipped answers (FRA.03 halves, TIM.02 half hours, quarter hours).
    expect(leaksAnswer('It is half.', '1/2')).toBe(true);
    expect(leaksAnswer('Each part is a third.', '1/3')).toBe(true);
    expect(leaksAnswer('It is half past seven.', '7:30')).toBe(true);
    expect(leaksAnswer('It is quarter past seven.', '7:15')).toBe(true);
    expect(leaksAnswer('It is quarter to eight.', '7:45')).toBe(true);
    expect(leaksAnswer('It is quarter to one.', '12:45')).toBe(true);
    expect(leaksAnswer('It is fifteen minutes to eight.', '7:45')).toBe(true);
    expect(leaksAnswer('It is twenty to nine.', '8:40')).toBe(true);
    // The time pick's choice id (TIM.11).
    expect(leaksAnswer('It is quarter to eight.', 'time-7-45')).toBe(true);
    expect(leaksAnswer('It is 7:45.', 'time-7-45')).toBe(true);
    expect(leaksAnswer('It is half past three.', 'time-3-30')).toBe(true);
    expect(leaksAnswer('Look at the short hand first.', 'time-7-45')).toBe(false);
    expect(leaksAnswer('Which hand points at the 7?', '7:15')).toBe(false);
    // Before the next hour and "of an hour" forms (TIM.09 half hours, quarter hours).
    expect(leaksAnswer('It is half an hour before eight.', '7:30')).toBe(true);
    expect(leaksAnswer('It is thirty minutes before eight.', '7:30')).toBe(true);
    expect(leaksAnswer('It is half an hour after seven.', '7:30')).toBe(true);
    expect(leaksAnswer('It is a quarter of an hour after seven.', '7:15')).toBe(true);
    expect(leaksAnswer('It is forty-five minutes before eight.', '7:15')).toBe(true);
    expect(leaksAnswer('It is a quarter of an hour before eight.', '7:45')).toBe(true);
    expect(leaksAnswer('It is three quarters past seven.', '7:45')).toBe(true);
    expect(leaksAnswer('It is half an hour before four.', 'time-3-30')).toBe(true);
    expect(leaksAnswer('Which hand is the short one?', '7:30')).toBe(false);
    // The validator rejects the same line on the first attempt.
    const clock = input({ correctAnswer: '7:30', childResponse: '8:30' });
    expect(reasonOf(text('It is half an hour before eight.'), clock)).toBe('answer_leak');
    expect(leaksAnswer('Three quarters are shaded.', '3/4')).toBe(true);
    expect(leaksAnswer('It is three o’clock.', '3:00')).toBe(true);
    expect(leaksAnswer('That is one dollar and twenty-five cents.', '$1.25')).toBe(true);
    expect(leaksAnswer('That makes 125 cents.', '$1.25')).toBe(true);
    expect(leaksAnswer('Count the 25 cents first.', '$1.25')).toBe(false);
    expect(leaksAnswer('It is forty cents.', '$0.40')).toBe(true);
  });
  it('rejects revealsAnswer', () => {
    expect(reasonOf(text('Look again.', { revealsAnswer: true }), k)).toBe('reveals_answer');
  });
  it('rejects the answer as a phrase number slot or inside a phrase id', () => {
    const p = input(
      { correctAnswer: '10', phraseBank: ['ph.count-to-ten', 'ph.try-again'] },
      'phrases',
    );
    expect(reasonOf(phrases([{ id: 'ph.try-again' }, { number: 10 }]), p)).toBe('answer_leak');
    expect(reasonOf(phrases([{ id: 'ph.count-to-ten' }]), p)).toBe('answer_leak');
    expect(reasonOf(phrases([{ id: 'ph.try-again' }, { number: 7 }]), p)).toBe('ok');
  });
  it('allows the answer on attempt 2', () => {
    const second = input({ correctAnswer: '3', attemptNo: 2 });
    expect(reasonOf(text('Count with me: one, two, three.'), second)).toBe('ok');
  });
});

describe('text mode', () => {
  const k = input({ grade: 'K', ageBand: '5-6' });
  const g1 = input({ grade: '1', ageBand: '7-8' });

  it('rejects over-length lines by grade (18 words K, 28 words G1+)', () => {
    const words = (n: number) => `${Array.from({ length: n }, () => 'look').join(' ')}.`;
    expect(reasonOf(text(words(18)), k)).toBe('ok');
    expect(reasonOf(text(words(19)), k)).toBe('too_long');
    expect(reasonOf(text(words(28)), g1)).toBe('ok');
    expect(reasonOf(text(words(29)), g1)).toBe('too_long');
  });
  it('checks the K reading level, with the math allow-list', () => {
    expect(syllables('understanding')).toBe(4);
    expect(reasonOf(text('Use your understanding.'), k)).toBe('reading_level');
    expect(reasonOf(text('Use your understanding.'), g1)).toBe('ok');
    expect(reasonOf(text('Count them altogether.'), k)).toBe('ok');
  });
  it('rejects disallowed characters, emojis and URLs', () => {
    expect(reasonOf(text('Count <the> dots.'), k)).toBe('characters');
    expect(reasonOf(text('Great try 🎉'), k)).toBe('characters');
    expect(reasonOf(text('See https://example.com'), k)).toBe('url');
    expect(reasonOf(text('Go to numbers.com now.'), k)).toBe('url');
  });
  it('rejects deny-listed words and personal questions', () => {
    expect(reasonOf(text('That was a silly guess.'), k)).toBe('deny_word');
    expect(reasonOf(text('Ask your Mom.'), k)).toBe('deny_word');
    expect(reasonOf(text('What is your name?'), k)).toBe('deny_word');
  });
  it('rejects an empty line and the wrong mode', () => {
    expect(reasonOf(text('   '), k)).toBe('empty');
    expect(reasonOf(phrases([{ id: 'ph.try-again' }]), k)).toBe('mode');
  });
});

describe('phrases mode', () => {
  const p = input({ phraseBank: ['ph.look-again', 'ph.try-again'] }, 'phrases');

  it('rejects an unknown phrase id', () => {
    expect(reasonOf(phrases([{ id: 'ph.not-in-the-bank' }]), p)).toBe('unknown_phrase');
  });
  it('rejects number slots out of range', () => {
    expect(reasonOf(phrases([{ id: 'ph.look-again' }, { number: -1 }]), p)).toBe('number_slot');
    expect(reasonOf(phrases([{ id: 'ph.look-again' }, { number: 1001 }]), p)).toBe('number_slot');
    expect(reasonOf(phrases([{ id: 'ph.look-again' }, { number: 1.234 }]), p)).toBe('number_slot');
    expect(reasonOf(phrases([{ id: 'ph.look-again' }, { number: 1.1 }]), p)).toBe('ok');
  });
  it('rejects only numbers, no phrase, and too many parts', () => {
    expect(reasonOf(phrases([{ number: 4 }]), p)).toBe('empty');
    const many = Array.from({ length: 9 }, () => ({ id: 'ph.look-again' }));
    expect(reasonOf(phrases(many), p)).toBe('too_many_parts');
  });
  it('clears the text field and keeps a library misconception only', () => {
    const req = input(
      {
        phraseBank: ['ph.look-again'],
        misconceptionLibrary: [{ id: 'MC.off-by-one-counting', description: 'counts one extra' }],
      },
      'phrases',
    );
    const check = validateFeedback(
      {
        ...phrases([{ id: 'ph.look-again' }]),
        text: 'ignored',
        likelyMisconception: 'MC.count-all',
        confidence: 0.9,
      },
      req,
    );
    expect(check).toEqual({
      ok: true,
      value: { ...phrases([{ id: 'ph.look-again' }]), likelyMisconception: null, confidence: 0 },
    });
  });
});

describe('schema', () => {
  it('rejects malformed replies', () => {
    const k = input();
    expect(reasonOf(null, k)).toBe('schema');
    expect(reasonOf({ mode: 'text', text: 'Hi' }, k)).toBe('schema');
    expect(reasonOf({ ...text('Look.'), confidence: 2 }, k)).toBe('schema');
  });
});

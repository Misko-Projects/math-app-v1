import {
  AI_TEXT_MAX_CHARS,
  type AiFeedbackOutput,
  type AiFeedbackRequest,
} from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { leaksAnswer, numbersInText } from '../src/ai/feedback/numbers';
import { FEEDBACK_SYSTEM_PROMPT } from '../src/ai/feedback/prompt';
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
  it('rejects a decimal said as tenths or hundredths (#17 slice 7c)', () => {
    expect(leaksAnswer('Try three tenths.', '0.3')).toBe(true);
    expect(leaksAnswer('Try thirty hundredths.', '0.3')).toBe(true);
    expect(leaksAnswer('It is forty-seven hundredths.', '0.47')).toBe(true);
    expect(leaksAnswer('Four tenths and seven hundredths.', '0.47')).toBe(true);
    expect(leaksAnswer('Five tenths.', '0.5')).toBe(true);
    expect(leaksAnswer('Fifty hundredths.', '0.5')).toBe(true);
    expect(leaksAnswer('Five hundredths.', '0.05')).toBe(true);
    // A hint that names the unit without the answer stays.
    expect(leaksAnswer('Count the tenths from 0 to the flag.', '0.3')).toBe(false);
    expect(leaksAnswer('Write both numbers in hundredths first.', '0.47')).toBe(false);
    expect(leaksAnswer('Count four tenths, then the hundredths.', '0.47')).toBe(false);
  });
  it('rejects a decimal said with "point" (review R2)', () => {
    expect(leaksAnswer('Try zero point three.', '0.3')).toBe(true);
    expect(leaksAnswer('It is point three.', '0.3')).toBe(true);
    expect(leaksAnswer('It is zero point four seven.', '0.47')).toBe(true);
    expect(leaksAnswer('It is zero point forty-seven.', '0.47')).toBe(true);
    expect(leaksAnswer('Zero point zero five.', '0.05')).toBe(true);
    expect(leaksAnswer('Two point five.', '2.5')).toBe(true);
    // Another decimal, or "point" as an ordinary word, stays.
    expect(leaksAnswer('Is it more than zero point four?', '0.47')).toBe(false);
    expect(leaksAnswer('Point to the flag, then count.', '0.3')).toBe(false);
    expect(leaksAnswer('At this point, count the tenths.', '0.3')).toBe(false);
    // The validator rejects them on the first attempt, with the answer the child typed.
    const line = input({ correctAnswer: '0.47', childResponse: '0.74' });
    expect(reasonOf(text('Try zero point four seven.'), line)).toBe('answer_leak');
    expect(reasonOf(text('Try 0.47.'), line)).toBe('answer_leak');
  });
  it('rejects a spoken decimal before another sentence, and a decimal written from its point (review R3)', () => {
    expect(leaksAnswer('Try zero point four seven. Four is the tenths digit.', '0.47')).toBe(true);
    expect(leaksAnswer('Zero point three! Count again.', '0.3')).toBe(true);
    expect(leaksAnswer('Try .3.', '0.3')).toBe(true);
    expect(leaksAnswer('Is it .47?', '0.47')).toBe(true);
    // Punctuation inside a spoken decimal does not hide it.
    expect(leaksAnswer('It is zero point: four seven.', '0.47')).toBe(true);
    // A full stop after a word is not a decimal point.
    expect(leaksAnswer('Look again. 3 is too big.', '0.3')).toBe(false);
    const line = input({ correctAnswer: '0.47', childResponse: '0.74' });
    expect(reasonOf(text('Try zero point four seven. Four is the tenths digit.'), line)).toBe(
      'answer_leak',
    );
    const tenths = input({ correctAnswer: '0.3', childResponse: '3' });
    expect(reasonOf(text('Try .3.'), tenths)).toBe('answer_leak');
  });
  it('rejects a decimal said as a half or quarters (DEC.01 0.5, DEC.02 0.25 and 0.75)', () => {
    expect(leaksAnswer('Try a half.', '0.5')).toBe(true);
    expect(leaksAnswer('It is one half.', '0.50')).toBe(true);
    expect(leaksAnswer('A quarter!', '0.25')).toBe(true);
    expect(leaksAnswer('It is three quarters.', '0.75')).toBe(true);
    expect(leaksAnswer('Count the shaded parts again.', '0.5')).toBe(false);
    const half = input({ correctAnswer: '0.5', childResponse: '0.2' });
    expect(reasonOf(text('Try a half.'), half)).toBe('answer_leak');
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
  it('reads a phrase’s own words, not its id: a line that says the answer is refused', () => {
    // Each of these lines says a number in words ("A dime is worth ten cents.").
    for (const [id, answer] of [
      ['ph.money.dime', '10'],
      ['ph.tens.ten-ones', '10'],
      ['ph.frame.full-ten', '10'],
      ['ph.blocks.rods', '10'],
      ['ph.time.sixty', '60'],
      ['ph.chart.down', '10'],
    ] as const) {
      const first = input(
        { correctAnswer: answer, phraseBank: [id, 'ph.kind.good-try'] },
        'phrases',
      );
      expect(reasonOf(phrases([{ id }]), first), id).toBe('answer_leak');
      expect(reasonOf(phrases([{ id: 'ph.kind.good-try' }]), first), id).toBe('ok');
      const second = input(
        { correctAnswer: answer, attemptNo: 2, phraseBank: [id, 'ph.kind.good-try'] },
        'phrases',
      );
      expect(reasonOf(phrases([{ id }]), second), id).toBe('ok');
    }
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
    // Short words, so the word cap is met before the character cap.
    const words = (n: number) => `${Array.from({ length: n }, () => 'go').join(' ')}.`;
    expect(reasonOf(text(words(18)), k)).toBe('ok');
    expect(reasonOf(text(words(19)), k)).toBe('too_long');
    expect(reasonOf(text(words(28)), g1)).toBe('ok');
    expect(reasonOf(text(words(29)), g1)).toBe('too_long');
  });
  it('refuses a line longer than the helper’s bubble shows (AI_TEXT_MAX_CHARS), and the prompt asks for no more', () => {
    // Long words, so the character cap is met before the word cap.
    const line = (n: number) => {
      let s = 'Look';
      while (s.length + ' together'.length < n) s += ' together';
      return `${s}.`;
    };
    expect(line(AI_TEXT_MAX_CHARS).length).toBeGreaterThan(AI_TEXT_MAX_CHARS - 9);
    expect(line(AI_TEXT_MAX_CHARS).length).toBeLessThanOrEqual(AI_TEXT_MAX_CHARS);
    expect(reasonOf(text(line(AI_TEXT_MAX_CHARS)), g1)).toBe('ok');
    const over = `${line(AI_TEXT_MAX_CHARS)} Go together.`;
    expect(over.length).toBeGreaterThan(AI_TEXT_MAX_CHARS);
    expect(reasonOf(text(over), g1)).toBe('too_long');
    expect(FEEDBACK_SYSTEM_PROMPT).toContain(`${AI_TEXT_MAX_CHARS} characters`);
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

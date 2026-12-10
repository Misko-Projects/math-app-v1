import { AI_HELPER_NAME } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import type { PersonalData } from '../src/ai/feedback/personal';
import { buildSummaryInput, type SummaryProviderInput } from '../src/ai/summary/input';
import { SUMMARY_CAPS, validateSummary } from '../src/ai/summary/validate';

// The weekly summary's output checks (07 §5, §8.2), one reason at a time: a reply that fails any
// of them never reaches a parent.

const INPUT: SummaryProviderInput = {
  child: 'your child',
  ageBand: '5-6',
  grade: '1',
  skillsLearned: ['Add within 10'],
  skillsPractised: ['Count on from a number up to 20'],
  skillsComingNext: ['Subtract within 10'],
  patternsNoticed: [{ description: 'Counts the starting number when counting on', timesSeen: 3 }],
  minutesPlayed: 42,
  firstTryAccuracy: 'medium',
  mathsShareOfPlay: 0.8,
};

const PERSONAL: PersonalData = {
  ids: new Set(['019c0000-0000-7000-8000-00000000a0a1']),
  words: new Set(['ada', 'rivers', 'jo']),
  numbers: new Set(['2019']),
};

const GOOD = {
  headline: 'A steady week of maths for your child.',
  highlights: [
    'Your child played for 42 minutes across the week.',
    'Your child learned to add within 10.',
    'Counting on is coming along with practice.',
  ],
  watchFor: ['Your child sometimes counts the starting number when counting on.'],
  tryAtHome: [
    'At dinner, count the forks together.',
    'Count on from 5 while walking up the stairs.',
  ],
};

const check = (over: Partial<typeof GOOD>, input = INPUT) =>
  validateSummary({ ...GOOD, ...over }, input, PERSONAL);
const withLine = (line: string) => check({ highlights: [line, ...GOOD.highlights.slice(1)] });

describe('validateSummary', () => {
  it('passes a plain, kind summary built from the input', () => {
    expect(check({})).toEqual({ ok: true, value: GOOD });
  });

  it('counts: three highlights, two ideas, watch lines only for patterns, at most two', () => {
    expect(check({ highlights: GOOD.highlights.slice(0, 2) })).toEqual({
      ok: false,
      reason: 'count',
    });
    expect(check({ tryAtHome: [GOOD.tryAtHome[0] as string] })).toEqual({
      ok: false,
      reason: 'count',
    });
    expect(check({}, { ...INPUT, patternsNoticed: [] })).toEqual({ ok: false, reason: 'count' });
    expect(validateSummary({ headline: 'x' }, INPUT, PERSONAL)).toEqual({
      ok: false,
      reason: 'schema',
    });
  });

  it('length and sentences', () => {
    expect(check({ headline: 'A'.repeat(SUMMARY_CAPS.headline + 1) }).ok).toBe(false);
    expect(withLine('One. Two. Three.')).toEqual({ ok: false, reason: 'sentences' });
    expect(withLine('')).toEqual({ ok: false, reason: 'too_long' });
  });

  it('plain characters only: no dash, markup, emoji or line break; a hyphen inside a word is fine', () => {
    for (const line of [
      'Your child added – well.',
      '**Great** week.',
      'Fun week 🎉.',
      'Line\nbreak.',
    ]) {
      expect(withLine(line), line).toEqual({ ok: false, reason: 'characters' });
    }
    expect(withLine('Your child practised two-step counting.').ok).toBe(true);
  });

  it('no link of any kind', () => {
    for (const line of [
      'See https://example.com today.',
      'Visit www.example.org.',
      'Try mathgames.io now.',
      'Write to us at help@x',
    ]) {
      expect(withLine(line).ok, line).toBe(false);
    }
  });

  it('no unkind word, no judgement or diagnosis, no comparison with other children', () => {
    expect(withLine('Your child was silly at times.')).toEqual({ ok: false, reason: 'deny_word' });
    for (const line of [
      'Your child may have dyscalculia.',
      'Ask a specialist about this.',
      'Your child is ahead of classmates.',
      'Your child is behind in counting.',
      'Your child is struggling with counting on.',
      'Above average work this week.',
    ]) {
      expect(withLine(line), line).toEqual({ ok: false, reason: 'judgement' });
    }
  });

  it('no pronoun: the model does not know the child', () => {
    for (const line of ['She played well.', 'His counting grew.', 'Proud of him this week.']) {
      expect(withLine(line), line).toEqual({ ok: false, reason: 'pronoun' });
    }
    // Whole words only: "the", "here", "this" are not pronouns.
    expect(withLine('Here is the week in short.').ok).toBe(true);
  });

  it('no topic the week did not have, matched as whole words', () => {
    expect(withLine('Your child is ready for fractions.')).toEqual({ ok: false, reason: 'topic' });
    expect(withLine('Next comes multiplication.')).toEqual({ ok: false, reason: 'topic' });
    // In the input: adding and subtracting are fine; "address" is not "add".
    expect(withLine('Subtracting within 10 comes next.').ok).toBe(true);
  });

  it('numbers above 10 must come from the input', () => {
    expect(withLine('Your child played for 45 minutes.')).toEqual({ ok: false, reason: 'number' });
    expect(withLine('Your child played for 42 minutes.').ok).toBe(true);
    expect(withLine('Your child played on 3 days.').ok).toBe(true);
    expect(withLine('Counted on up to 20 with ease.').ok).toBe(true);
  });

  it('nothing personal: a name, the family name, a birth year or an id', () => {
    expect(withLine('Ada played on 3 days.')).toEqual({ ok: false, reason: 'personal' });
    expect(withLine('The Rivers family played well.')).toEqual({ ok: false, reason: 'personal' });
    // A two-letter name is too short to tell from ordinary words.
    expect(withLine('Count to 5 and jump.').ok).toBe(true);
  });

  it('never names the helper', () => {
    expect(withLine(`${AI_HELPER_NAME} cheered your child on.`)).toEqual({
      ok: false,
      reason: 'helper_name',
    });
  });
});

describe('buildSummaryInput', () => {
  it('drops every id: names from the content table, "your child", no week date', () => {
    const now = Date.parse('2026-11-11T12:00:00Z');
    const built = buildSummaryInput(
      {
        ageBand: '5-6',
        grade: 'K',
        weekStart: '2026-11-02',
        skillsMastered: ['CNT.01'],
        skillsInProgress: [],
        upcomingSkills: [],
        misconceptions: [],
        minutes: 12.4,
        accuracyBand: 'high',
        mathDensity: 0.66,
      } as never,
      now,
    );
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(Object.keys(built.value).sort()).toEqual(
      [
        'ageBand',
        'child',
        'firstTryAccuracy',
        'grade',
        'mathsShareOfPlay',
        'minutesPlayed',
        'patternsNoticed',
        'skillsComingNext',
        'skillsLearned',
        'skillsPractised',
      ].sort(),
    );
    expect(built.value.minutesPlayed).toBe(12);
    expect(built.value.mathsShareOfPlay).toBe(0.7);
    expect(JSON.stringify(built.value)).not.toMatch(/CNT\.01|2026/);
  });
});

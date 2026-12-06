import type { AiFeedbackRequest } from '@number-island/shared';

// 20 fixture feedback requests for `pnpm ai:smoke` (07 §9): K to G2, both delivery modes, first
// and second attempts. Anonymous math attempts only, like the real route sends.

const PHRASES = [
  'ph.lets-count-together',
  'ph.look-at-the-empty-boxes',
  'ph.count-on-from-the-bigger-number',
  'ph.use-your-fingers',
  'ph.try-again',
  'ph.look-at-the-tens',
  'ph.check-the-ones',
  'ph.which-is-bigger',
  'ph.start-at-the-number',
  'ph.count-the-jumps',
  'ph.look-at-the-short-hand',
  'ph.count-the-coins',
];

const LIBRARY = [
  { id: 'MC.off-by-one-counting', description: 'Counts one too many or one too few.' },
  { id: 'MC.count-all', description: 'Counts all objects from 1 instead of counting on.' },
  { id: 'MC.place-value-swap', description: 'Swaps the tens and ones digits.' },
  { id: 'MC.clock-hands-swap', description: 'Reads the long hand as the hour.' },
];

type Base = Omit<
  AiFeedbackRequest,
  'attemptNo' | 'phraseBank' | 'misconceptionLibrary' | 'recentPattern'
>;

const BASES: Base[] = [
  {
    ageBand: '5-6',
    grade: 'K',
    skill: { id: 'CPS.03', name: 'Partners of 10' },
    item: {
      format: 'tenframe-fill',
      tier: 'pictorial',
      promptText: '7 and how many make 10?',
      params: { a: 7 },
    },
    correctAnswer: '3',
    childResponse: '4',
    matchedMisconceptions: ['MC.off-by-one-counting'],
  },
  {
    ageBand: '5-6',
    grade: 'K',
    skill: { id: 'CNT.02', name: 'Count up to 10 objects' },
    item: {
      format: 'tenframe-fill',
      tier: 'concrete',
      promptText: 'How many dots?',
      params: { n: 8 },
    },
    correctAnswer: '8',
    childResponse: '9',
    matchedMisconceptions: ['MC.off-by-one-counting'],
  },
  {
    ageBand: '5-6',
    grade: 'K',
    skill: { id: 'ADD.01', name: 'Add within 5' },
    item: {
      format: 'number-bond',
      tier: 'pictorial',
      promptText: '2 and 3 make how many?',
      params: { a: 2, b: 3 },
    },
    correctAnswer: '5',
    childResponse: '6',
    matchedMisconceptions: [],
  },
  {
    ageBand: '5-6',
    grade: 'K',
    skill: { id: 'CMP.01', name: 'Compare numbers to 10' },
    item: {
      format: 'order',
      tier: 'abstract',
      promptText: 'Which is bigger, 6 or 9?',
      params: { a: 6, b: 9 },
    },
    correctAnswer: '9',
    childResponse: '6',
    matchedMisconceptions: [],
  },
  {
    ageBand: '7-8',
    grade: '1',
    skill: { id: 'ADD.08', name: 'Add within 20 by counting on' },
    item: {
      format: 'number-line-jump',
      tier: 'pictorial',
      promptText: '8 + 5 = ?',
      params: { a: 8, b: 5 },
    },
    correctAnswer: '13',
    childResponse: '12',
    matchedMisconceptions: ['MC.off-by-one-counting'],
  },
  {
    ageBand: '7-8',
    grade: '1',
    skill: { id: 'SUB.04', name: 'Subtract within 20' },
    item: {
      format: 'number-line-jump',
      tier: 'abstract',
      promptText: '15 - 7 = ?',
      params: { a: 15, b: 7 },
    },
    correctAnswer: '8',
    childResponse: '9',
    matchedMisconceptions: [],
  },
  {
    ageBand: '7-8',
    grade: '1',
    skill: { id: 'NBT.02', name: 'Tens and ones' },
    item: {
      format: 'base-ten-build',
      tier: 'pictorial',
      promptText: 'Build 47 with tens and ones.',
      params: { n: 47 },
    },
    correctAnswer: '47',
    childResponse: '74',
    matchedMisconceptions: ['MC.place-value-swap'],
  },
  {
    ageBand: '7-8',
    grade: '1',
    skill: { id: 'TIM.01', name: 'Tell time to the hour' },
    item: {
      format: 'clock-read',
      tier: 'pictorial',
      promptText: 'What time does the clock show?',
      params: { h: 3, m: 0 },
    },
    correctAnswer: '3:00',
    childResponse: '12:15',
    matchedMisconceptions: ['MC.clock-hands-swap'],
  },
  {
    ageBand: '7-8',
    grade: '2',
    skill: { id: 'ADD.14', name: 'Add two-digit numbers' },
    item: {
      format: 'base-ten-build',
      tier: 'abstract',
      promptText: '36 + 27 = ?',
      params: { a: 36, b: 27 },
    },
    correctAnswer: '63',
    childResponse: '53',
    matchedMisconceptions: [],
  },
  {
    ageBand: '7-8',
    grade: '2',
    skill: { id: 'MON.02', name: 'Count coins' },
    item: {
      format: 'coin-count',
      tier: 'pictorial',
      promptText: 'How many cents? 2 dimes and 3 pennies.',
      params: { dimes: 2, pennies: 3 },
    },
    correctAnswer: '23',
    childResponse: '5',
    matchedMisconceptions: ['MC.count-all'],
  },
];

/** 20 requests: each base on attempt 1, then each on attempt 2. Mode is the family's setting. */
export function smokeFixtures(): { request: AiFeedbackRequest; mode: 'phrases' | 'text' }[] {
  const out: { request: AiFeedbackRequest; mode: 'phrases' | 'text' }[] = [];
  for (const attemptNo of [1, 2]) {
    BASES.forEach((base, i) => {
      out.push({
        mode: i % 2 === 0 ? 'text' : 'phrases',
        request: {
          ...base,
          attemptNo,
          phraseBank: PHRASES,
          misconceptionLibrary: LIBRARY,
          recentPattern: { sameSkillWrongInRow: attemptNo },
        },
      });
    });
  }
  return out;
}

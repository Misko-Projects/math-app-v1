import type { ParentSummaryRequest } from '@number-island/shared';

// Ten varied weekly summary requests for `pnpm ai:smoke` (07 §5, §9): both grade bands, a week
// with no mistakes, a week with one skill, a quiet week, a busy one, several patterns. Ids only,
// as a tablet sends them; the smoke builds the provider input with the server's own builder.

/** A Monday; the smoke asks "as of" nine days later, as a parent opening the Overview would. */
export const SMOKE_WEEK_START = '2026-11-02';
export const SMOKE_NOW = Date.parse('2026-11-11T12:00:00Z');

type Fixture = Omit<ParentSummaryRequest, 'weekStart'>;

const FIXTURES: Fixture[] = [
  {
    ageBand: '5-6',
    grade: 'K',
    skillsMastered: ['CNT.01'],
    skillsInProgress: ['CNT.03', 'CMP.01'],
    upcomingSkills: ['CNT.04', 'ADD.01'],
    misconceptions: [{ id: 'MC.count-start-number', count: 3 }],
    minutes: 42,
    accuracyBand: 'medium',
    mathDensity: 0.84,
  },
  {
    ageBand: '5-6',
    grade: 'K',
    skillsMastered: [],
    skillsInProgress: ['CNT.02'],
    upcomingSkills: [],
    misconceptions: [],
    minutes: 9,
    accuracyBand: 'high',
    mathDensity: 0.7,
  },
  {
    ageBand: '5-6',
    grade: '1',
    skillsMastered: ['ADD.03', 'CPS.02'],
    skillsInProgress: ['ADD.05', 'CPS.04', 'TIM.01'],
    upcomingSkills: ['ADD.06', 'CPS.05'],
    misconceptions: [
      { id: 'MC.forgot-the-ten', count: 4 },
      { id: 'MC.count-all-instead', count: 2 },
    ],
    minutes: 75,
    accuracyBand: 'low',
    mathDensity: 0.62,
  },
  {
    ageBand: '5-6',
    grade: '1',
    skillsMastered: ['GEO.02'],
    skillsInProgress: [],
    upcomingSkills: ['GEO.03'],
    misconceptions: [],
    minutes: 18,
    accuracyBand: 'medium',
    mathDensity: 0.9,
  },
  {
    ageBand: '7-8',
    grade: '2',
    skillsMastered: ['PV.05', 'ADD.12'],
    skillsInProgress: ['PV.08', 'MDA.03'],
    upcomingSkills: ['MDA.04', 'PV.09', 'MON.02'],
    misconceptions: [{ id: 'MC.borrow-no-decrement', count: 5 }],
    minutes: 96,
    accuracyBand: 'medium',
    mathDensity: 0.78,
  },
  {
    ageBand: '7-8',
    grade: '2',
    skillsMastered: [],
    skillsInProgress: ['MUL.02', 'MUL.03'],
    upcomingSkills: ['MUL.04'],
    misconceptions: [
      { id: 'MC.double-once', count: 3 },
      { id: 'MC.add-instead-of-multiply', count: 2 },
    ],
    minutes: 51,
    accuracyBand: 'low',
    mathDensity: 0.81,
  },
  {
    ageBand: '7-8',
    grade: '2',
    skillsMastered: ['FRA.02', 'FRA.03', 'FRA.04'],
    skillsInProgress: ['FRA.06'],
    upcomingSkills: ['FRA.07'],
    misconceptions: [{ id: 'MC.fraction-bigger-denominator', count: 2 }],
    minutes: 130,
    accuracyBand: 'high',
    mathDensity: 0.88,
  },
  {
    ageBand: '7-8',
    grade: '2',
    skillsMastered: ['MON.01'],
    skillsInProgress: ['MON.03', 'TIM.04'],
    upcomingSkills: ['MON.04'],
    misconceptions: [
      { id: 'MC.coin-value-by-size', count: 3 },
      { id: 'MC.elapsed-hundred', count: 2 },
    ],
    minutes: 37,
    accuracyBand: 'medium',
    mathDensity: 0.55,
  },
  {
    ageBand: '5-6',
    grade: 'K',
    skillsMastered: ['CMP.02', 'CNT.05'],
    skillsInProgress: ['CNT.06'],
    upcomingSkills: ['CNT.07', 'CMP.03'],
    misconceptions: [{ id: 'MC.decade-transition', count: 2 }],
    minutes: 64,
    accuracyBand: 'high',
    mathDensity: 0.92,
  },
  {
    ageBand: '7-8',
    grade: '2',
    skillsMastered: [],
    skillsInProgress: ['MEA.04'],
    upcomingSkills: ['MEA.05', 'DAT.03'],
    misconceptions: [],
    minutes: 23,
    accuracyBand: 'medium',
    mathDensity: 0.4,
  },
];

export function summarySmokeFixtures(): ParentSummaryRequest[] {
  return FIXTURES.map((f) => ({ ...f, weekStart: SMOKE_WEEK_START }) as ParentSummaryRequest);
}

// The benchmark's scenarios (docs/BENCHMARK.md): who plays, how often, what the family starts with
// and which workshops it may use. Two runs compare only when all of this is the same, so a change
// here needs a new `SCENARIO_SET_VERSION`, and earlier reports then no longer compare.

import type { Recipe } from '@number-island/shared';
import type { ChildPolicyId } from './policy';

export const SCENARIO_SET_VERSION = '1';

/** Simulated days: two weeks, reported apart. */
export const DAYS = 14;
export const DAYS_PER_WEEK = 7;

export type BenchmarkGrade = 'K' | '2';
export type Level = 'on-level' | 'advanced';

/**
 * What the family may use.
 * - `evolving`: the app as it is. The two free workshops and the pier at first; the rest once the
 *   simulated family has unlocked, paid for and placed them.
 * - `fixed-starter`: never more than those free workshops. Nothing is built or spent.
 * - `fixed-full`: every workshop stands from the first plan. Nothing is built or spent.
 */
export type Access = 'evolving' | 'fixed-starter' | 'fixed-full';

/**
 * - `measured`: the child plays the placement adventure first, as a real child does. Its boxes pay
 *   for the first build.
 * - `skipped`: the profile skips it (as seeded test profiles do). The child starts from the grade
 *   prior and the family from the starting materials alone.
 */
export type Placement = 'measured' | 'skipped';

export interface ScenarioChild {
  role: 'primary' | 'sibling';
  grade: BenchmarkGrade;
  level: Level;
  /** The days of a week on which the child plays one session (0 is the first day). */
  days: readonly number[];
  /** The session's length; the app's default for the grade when absent. */
  sessionMinutes?: number;
  policy: ChildPolicyId;
}

export interface Scenario {
  id: string;
  path: 'solo' | 'sibling' | 'unequal' | 'casual' | 'saver' | 'solo-unplaced' | 'menus';
  access: Access;
  placement: Placement;
  /** In the Storehouse before the first session, beyond what the boxes pay. */
  startingMaterials: Recipe;
  /** In the order they play on a day they share. */
  children: readonly ScenarioChild[];
}

const SCHOOL_DAYS = [0, 1, 2, 3, 4] as const;
const GRADES: readonly BenchmarkGrade[] = ['K', '2'];
const LEVELS: readonly Level[] = ['on-level', 'advanced'];

const gradeName = (grade: BenchmarkGrade) => (grade === 'K' ? 'k' : 'g2');
const otherGrade = (grade: BenchmarkGrade): BenchmarkGrade => (grade === 'K' ? '2' : 'K');

function scenariosFor(grade: BenchmarkGrade, level: Level): Scenario[] {
  const name = `${gradeName(grade)}-${level}`;
  const primary: ScenarioChild = {
    role: 'primary',
    grade,
    level,
    days: SCHOOL_DAYS,
    policy: 'usual',
  };
  const sibling: ScenarioChild = {
    role: 'sibling',
    grade: otherGrade(grade),
    level: 'on-level',
    days: SCHOOL_DAYS,
    policy: 'usual',
  };
  const base = {
    access: 'evolving',
    placement: 'measured',
    startingMaterials: {},
  } as const;
  return [
    { ...base, id: `${name}/solo`, path: 'solo', children: [primary] },
    { ...base, id: `${name}/sibling`, path: 'sibling', children: [primary, sibling] },
    {
      ...base,
      id: `${name}/unequal`,
      path: 'unequal',
      children: [
        { ...primary, days: [0, 1, 2, 3, 4, 5] },
        { ...sibling, days: [2, 5] },
      ],
    },
    {
      ...base,
      id: `${name}/casual`,
      path: 'casual',
      children: [{ ...primary, days: [0, 2, 5], sessionMinutes: 5, policy: 'casual' }],
    },
    { ...base, id: `${name}/saver`, path: 'saver', children: [{ ...primary, policy: 'saver' }] },
    {
      ...base,
      id: `${name}/solo-unplaced`,
      path: 'solo-unplaced',
      placement: 'skipped',
      children: [primary],
    },
    {
      ...base,
      id: `${name}/menus-starter`,
      path: 'menus',
      access: 'fixed-starter',
      children: [primary],
    },
    {
      ...base,
      id: `${name}/menus-full`,
      path: 'menus',
      access: 'fixed-full',
      children: [primary],
    },
  ];
}

export const SCENARIOS: readonly Scenario[] = GRADES.flatMap((grade) =>
  LEVELS.flatMap((level) => scenariosFor(grade, level)),
);

export interface RunSet {
  id: 'full' | 'fast';
  scenarios: readonly string[];
  seeds: readonly number[];
  days: number;
}

export const RUN_SETS: Readonly<Record<RunSet['id'], RunSet>> = {
  /** The local command: every scenario. */
  full: {
    id: 'full',
    scenarios: SCENARIOS.map((s) => s.id),
    seeds: Array.from({ length: 20 }, (_, i) => i + 1),
    days: DAYS,
  },
  /** What CI plays: every path once, on few seeds. Too few to judge a change by. */
  fast: {
    id: 'fast',
    scenarios: [
      'k-on-level/solo',
      'k-on-level/casual',
      'k-on-level/menus-starter',
      'g2-on-level/sibling',
      'g2-on-level/solo-unplaced',
      'g2-advanced/saver',
      'k-advanced/unequal',
      'g2-on-level/menus-full',
    ],
    seeds: [1],
    days: DAYS,
  },
};

export function scenarioById(id: string): Scenario {
  const found = SCENARIOS.find((s) => s.id === id);
  if (!found) throw new Error(`unknown scenario ${id}`);
  return found;
}

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type {
  ChildId,
  CollectionState,
  LearnerState,
  SkillId,
  SkillState,
} from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { freshMastery, masteredSkills, settleBadges } from './badges';

const CHILD = '019a0000-0000-7000-8000-00000000c001' as ChildId;
const skill = (masteredAt: number | null, override: SkillState['override'] = null) =>
  ({ masteredAt, override }) as SkillState;
const learner = (skills: Record<string, SkillState>) => ({ skills }) as unknown as LearnerState;

/** A thin store: a learner state, and a collection that folds the badges appended. */
function fakeStore(state: LearnerState, badges: SkillId[] = []) {
  const have = [...badges];
  const appended: string[] = [];
  return {
    appended,
    store: {
      skillStates: async () => state,
      collection: async () =>
        ({
          residents: [],
          decorOwned: {},
          outfitsUnlocked: [],
          badges: { [CHILD.toLowerCase()]: have.map((skillId) => ({ skillId, ts: 1 })) },
        }) as unknown as CollectionState,
      append: async (type: string, payload: { kind: string; id: string }) => {
        expect(type).toBe('collection.unlocked');
        expect(payload.kind).toBe('badge');
        appended.push(payload.id);
        have.push(payload.id as SkillId);
        return {} as never;
      },
    } as unknown as Parameters<typeof settleBadges>[0],
  };
}

describe('settleBadges (#25)', () => {
  const state = learner({
    'ADD.01': skill(10),
    'CNT.04': skill(20),
    'ADD.02': skill(null),
  });

  it('writes a badge for every mastered skill without one, and nothing a second time', async () => {
    const { store, appended } = fakeStore(state, ['CNT.04' as SkillId]);
    expect(await settleBadges(store, CHILD)).toEqual(['ADD.01']);
    expect(await settleBadges(store, CHILD)).toEqual([]);
    expect(appended).toEqual(['ADD.01']);
  });

  it('back-fills every skill mastered before it shipped, in one pass', async () => {
    const many = learner(
      Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`CNT.${10 + i}`, skill(i + 1)])),
    );
    const { store, appended } = fakeStore(many);
    expect(await settleBadges(store, CHILD)).toHaveLength(12);
    expect(appended).toHaveLength(12);
  });

  it('two passes at once write each badge once', async () => {
    const { store, appended } = fakeStore(state);
    await Promise.all([settleBadges(store, CHILD), settleBadges(store, CHILD)]);
    expect(appended.sort()).toEqual(['ADD.01', 'CNT.04']);
  });

  it('a skill that now needs review keeps its badge (it was mastered once)', () => {
    expect(masteredSkills(state)).toEqual(['ADD.01', 'CNT.04']);
  });
});

describe('freshMastery: a moment only for the child’s own fresh work (#25)', () => {
  const request = { tasks: [{ skillId: 'ADD.01' }, { skillId: 'ADD.02' }] } as never;
  it('a skill of the request mastered during it has a moment', () => {
    const after = learner({ 'ADD.01': skill(5), 'ADD.02': skill(6) });
    expect(freshMastery(['ADD.01', 'ADD.02'] as SkillId[], request, new Set(), after)).toEqual([
      'ADD.01',
      'ADD.02',
    ]);
  });
  it('back-fill, another skill, one already mastered at the start, or an override: none', () => {
    const after = learner({
      'ADD.01': skill(5, 'mastered'),
      'ADD.02': skill(6),
      'CNT.04': skill(7),
    });
    expect(
      freshMastery(
        ['ADD.01', 'ADD.02', 'CNT.04'] as SkillId[],
        request,
        new Set(['ADD.02'] as SkillId[]),
        after,
      ),
    ).toEqual([]);
  });
});

// Source guards: one writer each, and no look-check trigger left in shipped code.
const SRC = join(__dirname, '..');
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$|test-support/.test(f) ? [p] : [];
  });
}
const sources = files(SRC).map((p) => ({ path: relative(SRC, p), text: readFileSync(p, 'utf8') }));

describe('source guards (#25)', () => {
  it('only island/badges.ts writes a badge', () => {
    const writers = sources.filter((s) => /kind:\s*'badge'/.test(s.text)).map((s) => s.path);
    expect(writers).toEqual(['island/badges.ts']);
  });
  it('only runner/weeklyGoal.ts writes goal.progress', () => {
    const writers = sources
      .filter((s) => /type:\s*'goal\.progress'|append\(\s*'goal\.progress'/.test(s.text))
      .map((s) => s.path);
    expect(writers).toEqual(['runner/weeklyGoal.ts']);
  });
  it('no look-check trigger is read anywhere', () => {
    const left = sources.filter((s) => /lookmoment|lookflag|lookjar|LOOKCHECK/i.test(s.text));
    expect(left.map((s) => s.path)).toEqual([]);
  });
});

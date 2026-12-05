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
import { CHILD_K, fixtureContent, profile, testEnv } from '@/data/store.test-support';
import { masteredSkills, settleBadges } from './badges';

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

  it('the real store: hundreds owed at once, two tabs at once, one badge per skill (#25 CI)', async () => {
    const env = testEnv();
    const one = await env.open('family');
    await one.putProfile(profile(CHILD_K, 'K'));
    const skills = Object.keys(fixtureContent().graph.skills).sort();
    for (const skillId of skills)
      await one.append('skill.override', { skillId, to: 'mastered' } as never, {
        childId: CHILD_K,
      });
    // A second tab on the same database: its own pass, not queued behind the first.
    const two = await env.open('family');
    const [a, b] = await Promise.all([settleBadges(one, CHILD_K), settleBadges(two, CHILD_K)]);
    const badges = (await one.events()).filter(
      (e) => e.type === 'collection.unlocked' && (e.payload as { kind: string }).kind === 'badge',
    );
    const ids = badges.map((e) => (e.payload as { id: string }).id).sort();
    expect(ids).toEqual(skills);
    expect([...a, ...b].sort()).toEqual(skills);
    // Written together: one transaction, so one timestamp for the pass that won.
    expect(new Set(badges.map((e) => e.ts)).size).toBe(1);
    expect(await settleBadges(two, CHILD_K)).toEqual([]);
  });

  it('a skill that now needs review keeps its badge (it was mastered once)', () => {
    expect(masteredSkills(state)).toEqual(['ADD.01', 'CNT.04']);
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
  it("goal.progress is written only beside its guard: a request's end and a mini-placement's payment", () => {
    const writers = sources
      .filter((s) => /type:\s*'goal\.progress'|append\(\s*'goal\.progress'/.test(s.text))
      .map((s) => s.path)
      .sort();
    expect(writers).toEqual([
      'placement/StrandPlacementPlay.tsx',
      'placement/strand.ts',
      'runner/weeklyGoal.ts',
    ]);
    // Each of them guards its shell with `shellGuard` in the same transaction.
    for (const path of writers)
      expect(sources.find((s) => s.path === path)?.text).toMatch(/shellGuard\(/);
  });
  it('no look-check trigger is read anywhere', () => {
    const left = sources.filter((s) => /lookmoment|lookflag|lookjar|LOOKCHECK/i.test(s.text));
    expect(left.map((s) => s.path)).toEqual([]);
  });
});

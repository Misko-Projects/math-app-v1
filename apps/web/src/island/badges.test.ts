import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { ChildId, LearnerState, SkillId, SkillState } from '@number-island/shared';
import { describe, expect, it, vi } from 'vitest';
import type { DataStore } from '@/data/store';
import { CHILD_K, fixtureContent, testEnv } from '@/data/store.test-support';
import { BADGE_CHUNK, masteredSkills, settleBadges } from './badges';

const CHILD = CHILD_K as ChildId;
const skill = (masteredAt: number | null, override: SkillState['override'] = null) =>
  ({ masteredAt, override }) as SkillState;
const learner = (skills: Record<string, SkillState>) => ({ skills }) as unknown as LearnerState;

/** A real store whose child has `mastered` skills (marked by a parent), and `badged` badges. */
async function marked(mastered: readonly string[], badged: readonly string[] = []) {
  const store = await testEnv().open();
  for (const skillId of mastered)
    await store.append('skill.override', { skillId, to: 'mastered' }, { childId: CHILD });
  for (const id of badged)
    await store.append('collection.unlocked', { kind: 'badge', id }, { childId: CHILD });
  const batches: number[] = [];
  const appendBatch = store.appendBatch.bind(store);
  store.appendBatch = (async (events, opts) => {
    batches.push(events.length);
    return appendBatch(events, opts);
  }) as DataStore['appendBatch'];
  /** Badge events per skill in the log (the fold keeps one, but none should be written twice). */
  const written = async () => {
    const out = new Map<string, number>();
    for (const e of await store.childEvents(CHILD))
      if (e.type === 'collection.unlocked') {
        const id = (e.payload as { id: string }).id;
        out.set(id, (out.get(id) ?? 0) + 1);
      }
    return out;
  };
  return { store, batches, written };
}

const pause = () => Promise.resolve();

describe('settleBadges (#25, #23)', () => {
  it('writes a badge for every mastered skill without one, and nothing a second time', async () => {
    const { store, written } = await marked(['ADD.01', 'CNT.04'], ['CNT.04']);
    expect(await settleBadges(store, CHILD, { pause })).toEqual(['ADD.01']);
    expect(await settleBadges(store, CHILD, { pause })).toEqual([]);
    expect([...(await written()).values()]).toEqual([1, 1]);
  });

  it('back-fills every skill of the graph in chunks of 12, yielding between chunks', async () => {
    const all = fixtureContent().graph.nodes;
    expect(all.length).toBeGreaterThan(200);
    const { store, batches, written } = await marked(all);
    const between = vi.fn(pause);
    const done = await settleBadges(store, CHILD, { pause: between });
    expect(done).toHaveLength(all.length);
    expect(Math.max(...batches)).toBeLessThanOrEqual(BADGE_CHUNK);
    expect(batches).toHaveLength(Math.ceil(all.length / BADGE_CHUNK));
    expect(between).toHaveBeenCalledTimes(batches.length - 1);
    const counts = await written();
    expect(counts.size).toBe(all.length);
    expect([...counts.values()].every((n) => n === 1)).toBe(true);
    // Over 200 skills written through the store on a fake IndexedDB: slower than vitest's 5 s
    // default on a loaded CI runner (as store.cursors.test.ts and floats.test.ts allow).
  }, 60_000);

  it('two passes at once, or a request’s own pass beside a back-fill, write each badge once', async () => {
    const ids = Array.from({ length: 30 }, (_, i) => `CNT.${String(i + 1).padStart(2, '0')}`);
    const { store, written } = await marked(
      ids.filter((id) => fixtureContent().graph.skills[id as SkillId]),
    );
    await Promise.all([
      settleBadges(store, CHILD),
      settleBadges(store, CHILD),
      // Not queued behind the back-fill: the transaction's guard keeps it apart.
      settleBadges(store, CHILD, { only: ['CNT.03' as SkillId, 'CNT.15' as SkillId] }),
    ]);
    const counts = await written();
    expect(counts.size).toBeGreaterThan(BADGE_CHUNK);
    expect([...counts.values()].every((n) => n === 1)).toBe(true);
  });

  it('a request’s own pass writes only its skills', async () => {
    const { store, written } = await marked(['ADD.01', 'CNT.04']);
    expect(await settleBadges(store, CHILD, { only: ['CNT.04' as SkillId] })).toEqual(['CNT.04']);
    expect([...(await written()).keys()]).toEqual(['CNT.04']);
  });

  it('a skill that now needs review keeps its badge (it was mastered once)', () => {
    const state = learner({ 'ADD.01': skill(10), 'CNT.04': skill(20), 'ADD.02': skill(null) });
    expect(masteredSkills(state)).toEqual(['ADD.01', 'CNT.04']);
  });

  it('a reset keeps the badge and writes no second one when the skill is learned again', async () => {
    const { store, written } = await marked(['CNT.04']);
    await settleBadges(store, CHILD, { pause });
    await store.append('skill.override', { skillId: 'CNT.04', to: 'reset' }, { childId: CHILD });
    expect(await settleBadges(store, CHILD, { pause })).toEqual([]);
    await store.append('skill.override', { skillId: 'CNT.04', to: 'mastered' }, { childId: CHILD });
    expect(await settleBadges(store, CHILD, { pause })).toEqual([]);
    expect(await written()).toEqual(new Map([['CNT.04', 1]]));
    const badges = (await store.collection()).badges[CHILD.toLowerCase() as ChildId] ?? [];
    expect(badges.map((b) => b.skillId)).toEqual(['CNT.04']);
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

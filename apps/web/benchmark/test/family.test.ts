// What a run reports at its end, against the store it ended with.

import * as engine from '@number-island/engine';
import { islandFacts } from '@number-island/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { familyFacts, loadFamilyLearners } from '@/island/building/familyFacts';
import { type BuildCard, buildCards } from '@/island/building/rules';
import { type BenchmarkContent, bindContent, loadBenchmarkContent } from '../content';
import { type FamilyRun, playFamily } from '../family';
import { NO_INTERVENTION } from '../intervention';
import { addCounts, emptyCounts, paysAny } from '../metrics';
import { scenarioById } from '../scenarios';

describe('the recipes a run leaves unfinished', () => {
  let content: BenchmarkContent;
  beforeAll(() => {
    content = loadBenchmarkContent();
    bindContent(content);
  });

  /** The final build sheet's unlocked cards, from the family's last state. */
  const unlockedAtEnd = async ({ store, profiles, events }: FamilyRun) => {
    const { gameData, graph } = content;
    const island = await store.island();
    const now = events.at(-1)?.ts ?? 0;
    const learners = await loadFamilyLearners(store, profiles);
    const facts = {
      ...familyFacts(engine, graph, island, learners, now),
      ...islandFacts(island),
    };
    return buildCards(gameData, island, await store.inventory(), facts)
      .filter((c) => c.state !== 'locked')
      .map((c) => `${c.building.id}@${c.level}`);
  };

  it('include what the last request unlocked, with no request waited', async () => {
    // Few runs end on such a request, so the first ones that do are looked for.
    let found = 0;
    for (let seed = 1; seed <= 30 && found < 2; seed += 1)
      for (const id of ['k-on-level/sibling', 'k-advanced/solo-unplaced']) {
        const run = await playFamily({
          content,
          scenario: scenarioById(id),
          seed,
          days: 8,
          intervention: NO_INTERVENTION,
        });
        const reported = run.facts.unfinished.map((u) => `${u.buildingId}@${u.level}`);
        expect(reported.sort(), `${id}, seed ${seed}`).toEqual((await unlockedAtEnd(run)).sort());
        if (run.facts.unfinished.some((u) => u.waited === 0)) found += 1;
      }
    expect(found, 'no run ended on a request that unlocks something').toBeGreaterThan(0);
  });

  it('leave out a recipe that locked again, and count it apart', async () => {
    let relocked = 0;
    for (let seed = 1; seed <= 30 && relocked === 0; seed += 1) {
      const run = await playFamily({
        content,
        scenario: scenarioById('k-advanced/solo-unplaced'),
        seed,
        days: 14,
        intervention: NO_INTERVENTION,
      });
      const open = await unlockedAtEnd(run);
      const key = (r: { buildingId: string; level: number }) => `${r.buildingId}@${r.level}`;
      expect(run.facts.unfinished.map(key).sort(), `seed ${seed}`).toEqual(open.sort());
      for (const r of run.facts.relocked) expect(open).not.toContain(key(r));
      relocked += run.facts.relocked.length;
    }
    expect(relocked, 'no run ended with a recipe locked again').toBeGreaterThan(0);
  });
});

describe('the materials an intervention starts with', () => {
  it('are what a fixed island plans with, as on an evolving one', async () => {
    const content = loadBenchmarkContent();
    bindContent(content);
    for (const id of ['g2-on-level/menus-full', 'g2-on-level/solo-unplaced']) {
      const seen: Partial<Record<string, number>>[] = [];
      await playFamily({
        content,
        scenario: scenarioById(id),
        seed: 1,
        days: 3,
        intervention: {
          ...NO_INTERVENTION,
          startingMaterials: () => ({ light: 7, stone: 2 }),
          plan: (app) => (e, planInput) => {
            seen.push({ ...planInput.inventory?.materials });
            return app(e, planInput);
          },
        },
      });
      expect(seen[0], id).toMatchObject({ light: 7, stone: 2 });
    }
  });
});

describe('a starter workshop that a change gives a price', () => {
  it('can be the target, and is never the next workshop or a new one', async () => {
    const shipped = loadBenchmarkContent();
    const content: BenchmarkContent = {
      ...shipped,
      gameData: {
        ...shipped.gameData,
        buildings: shipped.gameData.buildings.map((b) =>
          b.id === 'lantern-grove'
            ? {
                ...b,
                levels: b.levels.map((l) => (l.level === 1 ? { ...l, recipe: { stone: 1 } } : l)),
              }
            : b,
        ) as typeof shipped.gameData.buildings,
      },
    };
    bindContent(content);
    const starters = ['practice-pier', 'road-crew', 'lantern-grove'];
    const isNew = (c: Pick<BuildCard, 'building'>) =>
      c.building.workshopId !== undefined && !starters.includes(c.building.workshopId);
    const expected = { workshopMenus: 0, workshopMenusMatch: 0 };
    let groveFirst = 0;
    const { facts } = await playFamily({
      content,
      scenario: scenarioById('k-on-level/solo-unplaced'),
      seed: 1,
      days: 14,
      // Without the grove nothing makes light, and it only fits on a larger island.
      intervention: { ...NO_INTERVENTION, startingMaterials: () => ({ light: 60 }) },
      onMenu: ({ cards, plan }) => {
        const short = cards.filter((c) => c.state === 'short');
        const [target] = short;
        if (target?.building.id === 'lantern-grove') groveFirst += 1;
        const next = short.find((c) => c.instanceId === null && isNew(c));
        if (!next) return;
        const lacks = new Set(next.needs.filter((n) => n.missing > 0).map((n) => n.materialId));
        expected.workshopMenus += 1;
        if (plan.requests.some((r) => paysAny(r, lacks))) expected.workshopMenusMatch += 1;
      },
    });
    expect(groveFirst, 'the grove was never the closest recipe').toBeGreaterThan(0);
    const weeks = facts.children.primary?.weeks ?? [];
    expect(weeks.reduce(addCounts, emptyCounts())).toMatchObject(expected);
    // Its build is not a new workshop, although it is the first one that was paid for.
    const built = facts.builds
      .filter((b) => b.kind === 'workshop' && b.level === 1 && b.cost > 0)
      .map((b) => b.buildingId);
    expect(built[0]).toBe('lantern-grove');
    expect(built.length).toBeGreaterThan(1);
    expect(facts.firstWorkshop?.buildingId).toBe(built[1]);
  });
});

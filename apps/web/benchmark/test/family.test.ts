// What a run reports at its end, against the store it ended with.

import * as engine from '@number-island/engine';
import { initIsland, islandFacts, surveySites } from '@number-island/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { familyFacts, loadFamilyLearners } from '@/island/building/familyFacts';
import { helpersFor } from '@/island/building/helpFor';
import { buildCards } from '@/island/building/rules';
import { type BenchmarkContent, bindContent, loadBenchmarkContent } from '../content';
import { type FamilyRun, type MenuMoment, playFamily } from '../family';
import { type Intervention, loadIntervention, NO_INTERVENTION } from '../intervention';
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

  const key = (r: { buildingId: string; level: number }) => `${r.buildingId}@${r.level}`;

  // A run rarely ends on a request that unlocks something, or with a recipe locked again. Runs that do
  // are looked for, and not required: other recipes, plans or unlock rules may have none.
  // `leftAtEnd` is tested on cards of its own (metrics.test.ts).
  it('are the unlocked cards of its last build sheet, and those locked again are not', async () => {
    let unlockedLast = 0;
    let relocked = 0;
    for (let seed = 1; seed <= 15 && (unlockedLast === 0 || relocked === 0); seed += 1)
      for (const id of ['k-on-level/sibling', 'k-advanced/solo-unplaced']) {
        const run = await playFamily({
          content,
          scenario: scenarioById(id),
          seed,
          days: 14,
          intervention: NO_INTERVENTION,
        });
        const open = await unlockedAtEnd(run);
        const { unfinished } = run.facts;
        expect(unfinished.map(key).sort(), `${id}, seed ${seed}`).toEqual(open.sort());
        for (const r of run.facts.relocked) expect(open).not.toContain(key(r));
        unlockedLast += unfinished.filter((u) => u.waited === 0).length;
        relocked += run.facts.relocked.length;
      }
  });
});

describe('the materials an intervention starts with', () => {
  it('are what a fixed island plans with, as on an evolving one', async () => {
    const shipped = loadBenchmarkContent();
    // Whatever has a price costs more than that, so no family spends any of it before its first menu.
    const dear = (recipe: object) => (Object.keys(recipe).length > 0 ? { stone: 50 } : {});
    const content: BenchmarkContent = {
      ...shipped,
      gameData: {
        ...shipped.gameData,
        buildings: shipped.gameData.buildings.map((b) => ({
          ...b,
          levels: b.levels.map((l) => ({ ...l, recipe: dear(l.recipe) })),
        })) as typeof shipped.gameData.buildings,
      },
    };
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
    const starters = ['practice-pier', 'road-crew', 'lantern-grove'];
    // Nothing here depends on the shipped recipes. The grove costs one stone, of which the family has
    // none at first. The other starting buildings are free, their upgrades cost a lot, and nothing
    // else ever unlocks.
    const recipe = (id: string, level: number) => {
      if (level > 1) return { stone: 50 };
      return id === 'lantern-grove' ? { stone: 1 } : {};
    };
    const content: BenchmarkContent = {
      ...shipped,
      gameData: {
        ...shipped.gameData,
        buildings: shipped.gameData.buildings.map((b) => ({
          ...b,
          unlock:
            b.kind === 'storehouse' || starters.includes(b.id)
              ? { start: true }
              : { roadLength: 100_000 },
          levels: b.levels.map((l) => ({ ...l, recipe: recipe(b.id, l.level) })),
        })) as typeof shipped.gameData.buildings,
      },
    };
    bindContent(content);
    let groveFirst = 0;
    const { facts } = await playFamily({
      content,
      scenario: scenarioById('k-on-level/solo-unplaced'),
      seed: 1,
      days: 7,
      intervention: NO_INTERVENTION,
      onMenu: ({ cards }) => {
        const target = cards.find((c) => c.state === 'short');
        if (target?.building.id === 'lantern-grove' && target.instanceId === null) groveFirst += 1;
      },
    });
    expect(groveFirst, 'the grove was never the closest recipe').toBeGreaterThan(0);
    const week = facts.children.primary?.weeks[0];
    expect(week?.eligibleMenus).toBeGreaterThan(0);
    expect(week).toMatchObject({ workshopMenus: 0, workshopMenusMatch: 0, workshopCredit: 0 });
    expect(facts.firstWorkshop).toBeNull();
  });
});

describe('a first home without a place', () => {
  it('leaves the build sheet as a child can, plays on, and builds the home later', async () => {
    const shipped = loadBenchmarkContent();
    const [sandbar, ...shores] = shipped.gameData.island.rings;
    if (!sandbar) throw new Error('the island has no first ring');
    // The sandbar's one free plot is the only place for the one building that opens the shore, so
    // the island keeps it (05 §6) and the home the boxes paid for has to wait.
    const content: BenchmarkContent = {
      ...shipped,
      gameData: {
        ...shipped.gameData,
        buildings: shipped.gameData.buildings.map((b) =>
          b.id === 'road-crew' ? { ...b, footprint: [1, 1] as [number, number] } : b,
        ),
        island: {
          ...shipped.gameData.island,
          rings: [
            sandbar,
            { unlock: { building: 'road-crew' }, plots: shores.flatMap((r) => r.plots) },
          ],
        },
      },
    };
    const { gameData } = content;
    expect(surveySites(gameData, initIsland(gameData)).state('shell-cottage')).toBe('held');
    bindContent(content);
    const { facts } = await playFamily({
      content,
      scenario: scenarioById('k-on-level/solo'),
      seed: 3,
      days: 7,
      intervention: NO_INTERVENTION,
    });
    const built = facts.builds.filter((b) => b.level === 1).map((b) => b.buildingId);
    expect(built[0]).toBe('road-crew');
    expect(built).toContain('shell-cottage');
  });
});

describe('a friend who asks for what the family is short of (#362)', () => {
  it('plays as with the planner’s own menu up to the first menu where one card is asked for by another friend', async () => {
    const content = loadBenchmarkContent();
    bindContent(content);
    const menusWith = async (intervention: Intervention) => {
      const menus: MenuMoment[] = [];
      await playFamily({
        content,
        scenario: scenarioById('g2-on-level/saver'),
        seed: 1,
        days: 14,
        intervention,
        onMenu: (m) => menus.push(m),
      });
      return menus;
    };
    const offered = await menusWith(NO_INTERVENTION);
    const own = await menusWith(await loadIntervention('planners-own-menu'));
    const asks = (m: MenuMoment | undefined) => m?.plan.requests.map((r) => r.residentId);
    const at = offered.findIndex((m, i) => String(asks(m)) !== String(asks(own[i])));
    expect(at).toBeGreaterThanOrEqual(0);
    expect(offered.slice(0, at).map((m) => m.plan.requests)).toEqual(
      own.slice(0, at).map((m) => m.plan.requests),
    );
    const [here, was] = [offered[at], own[at]];
    expect(here?.plan.requests.map((r) => r.tasks)).toEqual(was?.plan.requests.map((r) => r.tasks));
    const goal = here?.cards.find((c) => c.state === 'short') ?? null;
    expect(helpersFor(goal, was?.plan.requests ?? null)).toEqual([]);
    expect(helpersFor(goal, here?.plan.requests ?? null)).toHaveLength(1);
  });
});

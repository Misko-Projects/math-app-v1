// The trials of issue #371: which recipes they change and by how much, and that a gift to the crew
// takes only what no open recipe asks for.

import { isEvent } from '@number-island/engine';
import type { BuildingDef, GameData, Recipe } from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type { BuildCard } from '@/island/building/rules';
import { type BenchmarkContent, bindContent, loadBenchmarkContent } from '../content';
import { CREW_REF, type FamilyRun, playFamily } from '../family';
import type { Intervention } from '../intervention';
import {
  CREW_GIFT,
  ceiling,
  festivalCrew,
  planksAll,
  planksLate,
  spareForCrew,
  starterPlanks,
  withRecipes,
} from '../recipeBalance';
import { scenarioById } from '../scenarios';

let content: BenchmarkContent;
beforeAll(() => {
  content = loadBenchmarkContent();
  bindContent(content);
});

type BuildingLevel = BuildingDef['levels'][number];
const levelsOf = (gameData: GameData) =>
  new Map(
    gameData.buildings.flatMap((b) =>
      b.levels.map((l): [string, BuildingLevel] => [`${b.id}@${l.level}`, l]),
    ),
  );
const units = (recipe: Recipe) => Object.values(recipe).reduce<number>((n, v) => n + (v ?? 0), 0);
/** The recipes a trial changes, before and after. */
function changed(trial: Intervention): Map<string, { was: Recipe; now: Recipe }> {
  const made = trial.content?.(content) ?? content;
  const [before, after] = [levelsOf(content.gameData), levelsOf(made.gameData)];
  expect([...after.keys()]).toEqual([...before.keys()]);
  const out = new Map<string, { was: Recipe; now: Recipe }>();
  for (const [key, l] of before) {
    const now = after.get(key) as BuildingLevel;
    expect({ ...now, recipe: null }, key).toEqual({ ...l, recipe: null });
    if (JSON.stringify(now.recipe) !== JSON.stringify(l.recipe))
      out.set(key, { was: l.recipe, now: now.recipe });
  }
  return out;
}

describe('other recipes', () => {
  it('planks take the place of stone and light one for one, at most ten of each', () => {
    const LATE = ['driftwood-hut@2', 'shell-cottage@3'];
    expect([...changed(planksLate).keys()].sort()).toEqual(LATE);
    expect([...changed(planksAll).keys()].sort()).toEqual(['driftwood-hut@1', ...LATE]);
    expect([...changed(starterPlanks).keys()].sort()).toEqual([
      'lantern-grove@3',
      'practice-pier@3',
      'road-crew@3',
      'storehouse@3',
    ]);
    for (const trial of [planksLate, planksAll, starterPlanks])
      for (const [key, { was, now }] of changed(trial)) {
        expect(units(now), key).toBe(units(was));
        expect(now.plank ?? 0, key).toBeGreaterThan(was.plank ?? 0);
        for (const n of Object.values(now)) expect(n, key).toBeLessThanOrEqual(10);
        for (const m of ['stone', 'light'])
          expect(now[m] ?? 0, key).toBeLessThanOrEqual(was[m] ?? 0);
      }
  });

  it('the ceiling takes stone and light out of every recipe that asks for something else', () => {
    const were = levelsOf(content.gameData);
    const now = changed(ceiling);
    expect(now.size).toBeGreaterThan(0);
    for (const [key, { recipe }] of were) {
      const others = Object.entries(recipe).filter(([m]) => m !== 'stone' && m !== 'light');
      const mixed = others.length > 0 && others.length < Object.keys(recipe).length;
      expect(now.has(key), key).toBe(mixed);
      if (mixed) expect(now.get(key)?.now, key).toEqual(Object.fromEntries(others));
    }
  });

  it('a recipe for a building level that is not there is an error', () => {
    expect(() => withRecipes(content.gameData, { 'no-such-building@1': { stone: 1 } })).toThrow(
      'no-such-building@1',
    );
  });
});

describe('a gift to the crew of the weekly event', () => {
  const card = (state: BuildCard['state'], recipe: Recipe) => ({ state, recipe }) as BuildCard;

  it('is ten of the largest pile once every open recipe has what it asks for', () => {
    const cards = [card('short', { plank: 8, stone: 4 }), card('ready', { plank: 6 })];
    expect(spareForCrew({ cards, materials: { plank: 24 } })).toEqual({ plank: CREW_GIFT });
    expect(spareForCrew({ cards, materials: { plank: 23 } })).toBeNull();
    expect(spareForCrew({ cards, materials: { plank: 30, gem: 17 } })).toEqual({ gem: CREW_GIFT });
    // a locked recipe is not open yet
    const locked = [...cards, card('locked', { plank: 50 })];
    expect(spareForCrew({ cards: locked, materials: { plank: 24 } })).toEqual({ plank: CREW_GIFT });
  });

  it('is never stone or light', () => {
    expect(spareForCrew({ cards: [], materials: { stone: 90, light: 90 } })).toBeNull();
  });

  it('falls on the seventh day of play, once, and leaves every open recipe as it was', async () => {
    const scenario = scenarioById('g2-on-level/sibling');
    const play = async (intervention: Intervention, seed: number) => {
      const menus: { ts: number; lacks: unknown }[] = [];
      const run: FamilyRun = await playFamily({
        content,
        scenario,
        seed,
        days: 9,
        intervention,
        onMenu: ({ ts, cards }) => {
          const lacks = cards
            .filter((c) => c.state !== 'locked')
            .map((c) => [`${c.building.id}@${c.level}`, c.state, c.needs.map((x) => x.missing)]);
          menus.push({ ts, lacks });
        },
      });
      return { ...run, menus };
    };
    // any content reseeds every plan, so no one family is sure to have something to spare
    let judged = 0;
    for (let seed = 1; seed <= 10 && judged < 2; seed += 1) {
      const given = await play(festivalCrew, seed);
      const gifts = given.events
        .filter((e) => isEvent(e, 'material.spent'))
        .filter((e) => e.payload.purpose.ref === CREW_REF);
      const [gift] = gifts;
      if (!gift) continue;
      expect(gifts).toHaveLength(1);
      expect(Object.values(gift.payload.materials)).toEqual([CREW_GIFT]);
      const days = new Set(
        given.events
          .filter((e) => e.type === 'session.started' && e.ts <= gift.ts)
          .map((e) => Math.floor(e.ts / 86_400_000)),
      );
      expect(days.size).toBe(7);
      const without = await play({ ...festivalCrew, crew: () => null }, seed);
      const before = given.menus.filter((m) => m.ts < gift.ts).length;
      // the same menus up to the gift, and the first one after it lacks nothing more
      expect(given.menus.slice(0, before + 1)).toEqual(without.menus.slice(0, before + 1));
      judged += 1;
    }
    expect(judged).toBe(2);
  });
});

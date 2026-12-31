// The trials of issue #371: which recipes they change and by how much, and that a gift to the crew
// takes only what no open recipe asks for.

import { isEvent } from '@number-island/engine';
import type { BuildingDef, GameData, Recipe } from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type { BuildCard } from '@/island/building/rules';
import { type BenchmarkContent, bindContent, loadBenchmarkContent } from '../content';
import { CREW_REF, type FamilyRun, playFamily } from '../family';
import { type Intervention, NO_INTERVENTION } from '../intervention';
import type { IslandView } from '../policy';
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

  const play = (intervention: Intervention, seed: number): Promise<FamilyRun> =>
    playFamily({
      content,
      scenario: scenarioById('g2-on-level/sibling'),
      seed,
      days: 9,
      intervention,
    });
  const giftsOf = ({ events }: FamilyRun) =>
    events
      .filter((e) => isEvent(e, 'material.spent'))
      .filter((e) => e.payload.purpose.ref === CREW_REF);
  const missing = (cards: readonly BuildCard[], materials: IslandView['materials']) =>
    cards
      .filter((c) => c.state !== 'locked')
      .map((c) =>
        Object.entries(c.recipe).map(([m, n]) => Math.max(0, (n ?? 0) - (materials[m] ?? 0))),
      );

  it('falls on the seventh day of play, once, and leaves every open recipe as it was', async () => {
    // any content reseeds every plan, so no one family is sure to have something to spare
    let judged = 0;
    for (let seed = 1; seed <= 10 && judged < 2; seed += 1) {
      const seen: IslandView[] = [];
      const crew = (view: IslandView) => {
        seen.push(view);
        return spareForCrew(view);
      };
      const given = await play({ ...festivalCrew, crew }, seed);
      const gifts = giftsOf(given);
      const [gift] = gifts;
      const view = seen.at(-1);
      if (!gift || !view) continue;
      expect(gifts).toHaveLength(1);
      const [[material, n] = ['', 0]] = Object.entries(gift.payload.materials);
      expect(n).toBe(CREW_GIFT);
      const left = { ...view.materials, [material]: (view.materials[material] ?? 0) - CREW_GIFT };
      expect(missing(view.cards, left)).toEqual(missing(view.cards, view.materials));
      const at = given.events.indexOf(gift);
      const days = new Set(
        given.events
          .slice(0, at)
          .filter((e) => e.type === 'session.started')
          .map((e) => Math.floor(e.ts / 86_400_000)),
      );
      expect(days.size).toBe(7);
      // nothing of the run differs from the app's before the gift
      const app = await play(NO_INTERVENTION, seed);
      expect(given.events.slice(0, at)).toEqual(app.events.slice(0, at));
      judged += 1;
    }
    expect(judged).toBe(2);
  });

  it('may be what the last request of the day brought, and takes no time', async () => {
    let asked = 0;
    const count = () => {
      asked += 1;
      return null;
    };
    await play({ ...festivalCrew, crew: count }, 1);
    const last = asked;
    expect(last).toBeGreaterThan(1);
    asked = 0;
    const crew = () => {
      asked += 1;
      return asked === last ? { stone: 1 } : null;
    };
    const given = await play({ ...festivalCrew, crew }, 1);
    const app = await play(NO_INTERVENTION, 1);
    const [gift] = giftsOf(given);
    if (!gift) throw new Error('no gift');
    const at = given.events.indexOf(gift);
    expect(given.events.slice(0, at)).toEqual(app.events.slice(0, at));
    const [ended, was] = [given.events[at + 1], app.events[at]];
    expect(ended?.type).toBe('session.ended');
    expect(was).toMatchObject({ type: 'session.ended', ts: ended?.ts, payload: ended?.payload });
  });
});

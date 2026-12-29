// What issue #371 tried against the shortage of stone and light and the planks left over: other
// recipes, and one use for what is spare. They are interventions (docs/BENCHMARK.md "Trying a
// change"); the app has none of them and keeps its recipes.
//
// On seeds 1-20 and 21-40 against main at 9130bb6c, planks for stone and light lowered the days on
// which a family is short of something and builds nothing by 0.4 points (`planksLate`) and 1.6 points
// (`planksAll`), where 3 were asked for. The two for information show why: without any stone and light
// in mixed recipes (`ceiling`) it is 4.4 points, but the menus offer light less often; and planks in
// the starting buildings (`starterPlanks`) are asked of families that cannot make any yet. The gift
// (`festivalCrew`) harms nothing, and takes 5% of what is spare. The limits, set before the first run,
// and the tables are in #371's pull request; 04 §6.3 has the summary.

import type { GameData, MaterialId, Recipe } from '@number-island/shared';
import type { Intervention } from './intervention';
import type { IslandView } from './policy';

const BASICS: readonly MaterialId[] = ['stone', 'light'];

/** `<building>@<level>` and the recipe it gets instead. */
export type Recipes = Readonly<Record<string, Recipe>>;

/** The game data with these recipes replaced, everything else as it is. */
export function withRecipes(gameData: GameData, recipes: Recipes): GameData {
  const left = new Set(Object.keys(recipes));
  const buildings = gameData.buildings.map((b) => ({
    ...b,
    levels: b.levels.map((l) => {
      const key = `${b.id}@${l.level}`;
      const recipe = recipes[key];
      left.delete(key);
      return recipe ? { ...l, recipe } : l;
    }),
  }));
  if (left.size > 0) throw new Error(`no such building level: ${[...left].join(', ')}`);
  return { ...gameData, buildings };
}

/** Planks for some of the stone and light, one for one, in two late levels of the first homes. */
export const PLANKS_LATE: Recipes = {
  'driftwood-hut@2': { plank: 10, light: 3 },
  'shell-cottage@3': { plank: 10, stone: 6, light: 4 },
};
/** The same, and the first driftwood hut of planks alone. */
export const PLANKS_ALL: Recipes = { ...PLANKS_LATE, 'driftwood-hut@1': { plank: 10 } };
/**
 * Planks for half of the stone and light in level 3 of the starting buildings. It breaks the rule that
 * a recipe takes only materials whose workshop is unlocked whenever the recipe is: these can be open
 * while the dock is locked.
 */
export const STARTER: Recipes = {
  'storehouse@3': { plank: 10, stone: 5, light: 5 },
  'road-crew@3': { plank: 8, stone: 5, light: 3 },
  'lantern-grove@3': { plank: 9, light: 5, stone: 4 },
  'practice-pier@3': { plank: 10, stone: 5, light: 5 },
};

/** Every recipe that takes another material as well, without its stone and light. */
export function withoutBasics(gameData: GameData): Recipes {
  const out: Record<string, Recipe> = {};
  for (const b of gameData.buildings)
    for (const { level, recipe } of b.levels) {
      const others = Object.entries(recipe).filter(([m]) => !BASICS.includes(m));
      if (others.length > 0 && others.length < Object.keys(recipe).length)
        out[`${b.id}@${level}`] = Object.fromEntries(others);
    }
  return out;
}

const recipes = (
  id: string,
  summary: string,
  of: (gameData: GameData) => Recipes,
): Intervention => ({
  id,
  version: '1',
  summary,
  content: (base) => ({ ...base, gameData: withRecipes(base.gameData, of(base.gameData)) }),
});

export const planksLate = recipes(
  'planks-late',
  'Two late levels of the first homes take planks for some of their stone and light.',
  () => PLANKS_LATE,
);
export const planksAll = recipes(
  'planks-all',
  'As planks-late, and the first driftwood hut is made of planks alone.',
  () => PLANKS_ALL,
);
export const ceiling = recipes(
  'recipes-ceiling',
  'Information, not a proposal: every recipe with another material takes no stone and no light.',
  withoutBasics,
);
export const starterPlanks = recipes(
  'starter-planks',
  'Information, not a proposal: level 3 of the starting buildings takes planks for half its stone and light.',
  () => STARTER,
);

/** What the festival's crew is given: ten of one thing, as one full ten-frame. */
export const CREW_GIFT = 10;

/**
 * What the family can spare for the crew: ten of the material with the largest pile left once every
 * open recipe has all it asks for, or null. Never stone or light, which the island is short of.
 */
export function spareForCrew({ cards, materials }: IslandView): Recipe | null {
  const open = cards.filter((c) => c.state !== 'locked');
  let best: { material: MaterialId; spare: number } | null = null;
  for (const [material, stock] of Object.entries(materials)) {
    if (BASICS.includes(material)) continue;
    const asked = open.reduce((n, c) => n + (c.recipe[material] ?? 0), 0);
    const spare = (stock ?? 0) - asked;
    if (spare >= CREW_GIFT && spare > (best?.spare ?? 0)) best = { material, spare };
  }
  return best && { [best.material]: CREW_GIFT };
}

export const festivalCrew: Intervention = {
  id: 'festival-crew',
  version: '1',
  summary:
    'On the day of a weekly event the family gives its crew ten of one material it has to spare.',
  crew: spareForCrew,
};

// Building, upgrades and the Numbered Road's next stone (05 §3, §4 rules 7–8, §6; #22 part 2):
// what the family may build now, what each recipe still needs, where a building fits, and how a
// locked building unlocks. Everything is read from GameData and the family's projections, and
// every rule is family-wide. Framework-free.
//
// - One building per `BuildingDef`: its instance id is the building's id, so two devices that
//   place the same building while apart end with one building (`foldIsland` keeps the first).
// - A new building needs its `UnlockRule` to hold, its level-1 recipe in the Storehouse, and a
//   place where its footprint fits: open land, off every plot the road will ever use, clear of
//   what stands. A built one buys its next level (to 3) with that level's recipe; a building that
//   stands never locks again.
// - Of the plots where a new one fits only those are offered that leave a place for every building
//   still to come (05 §6; #357): a building can be moved later (`../move`; #358), but a family
//   should never have to. The engine works that out (`surveySites`, in
//   its full entry, so it is no part of the shell); `buildCards` takes its answer as `sites`.
// - The road: the next stone costs `ROAD_STONE_COST` of `ROAD_MATERIAL` and must lie on open land.

import type { SiteState, SiteSurvey } from '@number-island/engine';
import {
  displacedPlacements,
  type EngineIslandState,
  evaluateUnlock,
  type UnlockFacts,
} from '@number-island/engine/shell';
import type {
  BuildingDef,
  BuildingId,
  GameData,
  InventoryState,
  IslandState,
  MaterialId,
  NarrationKey,
  Plot,
  Recipe,
  UnlockRule,
} from '@number-island/shared';

export const buildingName = (id: BuildingId) => `game.building.${id}` as NarrationKey;

/** The material a road stone is made of (05 §4: the Road Crew's product). */
export const ROAD_MATERIAL: MaterialId = 'stone';
/** What one road stone costs, in `ROAD_MATERIAL`. Not in game data yet: the one place it is set. */
export const ROAD_STONE_COST = 1;

/** One line of a recipe: what it asks for and how much of that the family has. */
export interface RecipeNeed {
  materialId: MaterialId;
  need: number;
  /** The part of `need` that is in the Storehouse (never more than `need`). */
  have: number;
  missing: number;
}

/** A recipe against the Storehouse, in GameData's material order; zero amounts are left out. */
export function recipeNeeds(
  gameData: Pick<GameData, 'materials'>,
  recipe: Recipe,
  inventory: Pick<InventoryState, 'materials'>,
): RecipeNeed[] {
  return gameData.materials.flatMap((m) => {
    const need = Math.max(0, Math.floor(recipe[m.id] ?? 0));
    if (need === 0) return [];
    const have = Math.min(need, Math.max(0, Math.floor(inventory.materials[m.id] ?? 0)));
    return [{ materialId: m.id, need, have, missing: need - have }];
  });
}

export const affordable = (needs: readonly RecipeNeed[]) => needs.every((n) => n.missing === 0);

/** What a locked building waits for, as something a picture can show. */
export type RuleHint =
  | { kind: 'building'; buildingId: BuildingId; level: 1 | 2 | 3 }
  | { kind: 'road'; length: number }
  | { kind: 'residents'; count: number }
  /** A learner rule (a skill, a grade, a number of mastered skills): more play opens it. */
  | { kind: 'practice' };

const hintKey = (h: RuleHint) => JSON.stringify(h);

/**
 * The parts of `rule` that do not hold yet. `all` lists every unmet part; `any` lists its
 * alternative with the fewest (the first of those), which is the shortest way in. With `planned`,
 * an alternative that asks for a building not among them is listed only when every one does.
 */
export function unmetHints(
  rule: UnlockRule,
  facts: UnlockFacts,
  planned?: readonly BuildingId[],
): RuleHint[] {
  if (evaluateUnlock(rule, facts)) return [];
  if ('all' in rule) {
    const seen = new Map<string, RuleHint>();
    for (const r of rule.all)
      for (const h of unmetHints(r, facts, planned)) seen.set(hintKey(h), h);
    return [...seen.values()];
  }
  if ('any' in rule) {
    const ways = rule.any.map((r) => unmetHints(r, facts, planned));
    const inPlan = ways.filter((hints) =>
      hints.every((h) => h.kind !== 'building' || !planned || planned.includes(h.buildingId)),
    );
    const [first = [], ...others] = inPlan.length > 0 ? inPlan : ways;
    return others.reduce((best, hints) => (hints.length < best.length ? hints : best), first);
  }
  if ('building' in rule)
    return [{ kind: 'building', buildingId: rule.building, level: rule.level ?? 1 }];
  if ('roadLength' in rule) return [{ kind: 'road', length: rule.roadLength }];
  if ('residentCount' in rule) return [{ kind: 'residents', count: rule.residentCount }];
  return [{ kind: 'practice' }];
}

const key = (p: Plot) => `${p[0]},${p[1]}`;

/** Every plot a footprint covers from its top-left plot. */
export function footprintPlots(plot: Plot, footprint: readonly [number, number]): Plot[] {
  const out: Plot[] = [];
  for (let dy = 0; dy < footprint[1]; dy++)
    for (let dx = 0; dx < footprint[0]; dx++) out.push([plot[0] + dx, plot[1] + dy]);
  return out;
}

/**
 * The top-left plots where `footprint` fits (05 §6 "tap a highlighted plot"): all of it on open
 * land, off every plot the road uses (laid or not), and clear of every building. Rows from the
 * back, west to east.
 */
export function freeAnchors(
  gameData: Pick<GameData, 'island' | 'buildings'>,
  island: Pick<IslandState, 'ringsUnlocked' | 'buildings'>,
  footprint: readonly [number, number],
): Plot[] {
  const land = gameData.island.rings.slice(0, island.ringsUnlocked).flatMap((r) => r.plots);
  const taken = new Set(gameData.island.road.map((s) => key(s.plot)));
  for (const b of Object.values(island.buildings)) {
    const def = gameData.buildings.find((d) => d.id === b.buildingId);
    for (const p of footprintPlots(b.plot, def?.footprint ?? [1, 1])) taken.add(key(p));
  }
  const free = new Set(land.map(key).filter((k) => !taken.has(k)));
  return land
    .filter((p) => footprintPlots(p, footprint).every((q) => free.has(key(q))))
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** A building as the island has it: its instance, or null when it does not stand. */
export function builtInstance(
  island: Pick<IslandState, 'buildings'>,
  buildingId: BuildingId,
): { instanceId: string; level: 1 | 2 | 3; plot: Plot } | null {
  let best: { instanceId: string; level: 1 | 2 | 3; plot: Plot } | null = null;
  for (const [instanceId, b] of Object.entries(island.buildings)) {
    if (b.buildingId !== buildingId) continue;
    if (best === null || b.level > best.level) best = { instanceId, level: b.level, plot: b.plot };
  }
  return best;
}

export type BuildCardState =
  /** Can be bought now. */
  | 'ready'
  /** Unlocked, but the Storehouse is short. */
  | 'short'
  /** Unlocked, but it has no place now (`noRoom` says why). */
  | 'no-room'
  /** Its rule does not hold yet. */
  | 'locked';

/** One thing the build sheet offers: a new building, or the next level of one that stands. */
export interface BuildCard {
  building: BuildingDef;
  /** The instance that stands, or null for a new building. */
  instanceId: string | null;
  /** The level this card buys. */
  level: 1 | 2 | 3;
  recipe: Recipe;
  state: BuildCardState;
  needs: RecipeNeed[];
  /** Why it is locked (empty unless `locked`). */
  hints: RuleHint[];
  /**
   * Where a new building fits: every legal plot (empty for an upgrade). The plots to offer are
   * the survey's `offers`: the ones that also leave a place for every building still to come.
   */
  anchors: Plot[];
  /** Why it has no place now (null unless `no-room`). */
  noRoom: Exclude<SiteState, 'open'> | null;
  /** Paid for, but it lost its place (`isPaidFor`): it asks for nothing. */
  paid: boolean;
}

/**
 * Whether the family has paid for this building and it stands nowhere: its plots went to an earlier
 * one from another tablet (02 §4.3). Whoever placed it, it is put up again for free (#358).
 */
export const isPaidFor = (
  island: Pick<EngineIslandState, 'buildings' | '_displaced'>,
  id: BuildingId,
) => displacedPlacements(island as EngineIslandState).some((d) => d.buildingId === id);

const ORDER: Record<BuildCardState, number> = { ready: 0, short: 1, 'no-room': 2, locked: 3 };

/**
 * The build sheet's cards: what can be bought first, then what is short (the least missing
 * first), then what has no room, then what is locked; otherwise in GameData order. A building at
 * level 3 has nothing left to buy and is left out.
 *
 * With `sites` (the engine's survey of this island) a building is ready only when it has a plot
 * to offer, and one that can never get a place says so, paid for or not: gathering more would not
 * help. Without it a building is ready when it fits anywhere.
 */
export function buildCards(
  gameData: Pick<GameData, 'buildings' | 'materials' | 'island'>,
  island: Pick<EngineIslandState, 'ringsUnlocked' | 'buildings' | '_displaced'>,
  inventory: Pick<InventoryState, 'materials'>,
  facts: UnlockFacts,
  sites?: Pick<SiteSurvey, 'state'>,
): BuildCard[] {
  const cards: BuildCard[] = [];
  for (const building of gameData.buildings) {
    const built = builtInstance(island, building.id);
    const level = built ? built.level + 1 : 1;
    const def = building.levels.find((l) => l.level === level);
    if (!def) continue;
    // Built before and paid for: no price, and no rule to meet again.
    const paid = !built && isPaidFor(island, building.id);
    const recipe = paid ? {} : def.recipe;
    const needs = recipeNeeds(gameData, recipe, inventory);
    const base = {
      building,
      instanceId: built?.instanceId ?? null,
      level: def.level,
      recipe,
      needs,
      noRoom: null,
      paid,
    };
    if (built) {
      cards.push({ ...base, state: affordable(needs) ? 'ready' : 'short', hints: [], anchors: [] });
      continue;
    }
    const hints = paid ? [] : unmetHints(building.unlock, facts);
    if (hints.length > 0) {
      cards.push({ ...base, state: 'locked', hints, anchors: [] });
      continue;
    }
    const anchors = freeAnchors(gameData, island, building.footprint);
    const site = sites?.state(building.id) ?? (anchors.length > 0 ? 'open' : 'later');
    if (site === 'blocked' || (site !== 'open' && affordable(needs)))
      cards.push({ ...base, state: 'no-room', noRoom: site, hints: [], anchors });
    else cards.push({ ...base, state: affordable(needs) ? 'ready' : 'short', hints: [], anchors });
  }
  // Among the short ones, the one closest to being paid for comes first.
  const left = (card: BuildCard) =>
    card.state === 'short' ? card.needs.reduce((sum, n) => sum + n.missing, 0) : 0;
  return cards
    .map((card, i) => ({ card, i }))
    .sort(
      (a, b) =>
        ORDER[a.card.state] - ORDER[b.card.state] || left(a.card) - left(b.card) || a.i - b.i,
    )
    .map(({ card }) => card);
}

/**
 * What makes the island bigger next, as a picture can show it: the first thing its next ring still
 * waits for (one step at a time); null when every ring is open. Where the ring's rule offers
 * alternatives, `sites` (the survey of this island) names the one its plan has room for; without a
 * plan, one that fits on the land there is. So a building that has no place is never the step
 * while there is another way (#417).
 */
export function growthHint(
  gameData: Pick<GameData, 'island' | 'buildings'>,
  island: Pick<IslandState, 'ringsUnlocked'>,
  facts: UnlockFacts,
  sites?: Pick<SiteSurvey, 'opensNext' | 'legal'>,
): RuleHint | null {
  const ring = gameData.island.rings[island.ringsUnlocked];
  if (!ring) return null;
  const able =
    sites &&
    (sites.opensNext ??
      gameData.buildings.map((b) => b.id).filter((id) => sites.legal(id).length > 0));
  return unmetHints(ring.unlock, facts, able)[0] ?? null;
}

/** The road's next stone, when it can be laid at all: the first one past the road, on open land. */
export function nextStone(
  gameData: Pick<GameData, 'island'>,
  island: Pick<IslandState, 'ringsUnlocked' | 'roadLength'>,
): { n: number; plot: Plot } | null {
  const next = gameData.island.road.find((s) => s.n > island.roadLength);
  if (!next) return null;
  const land = new Set(
    gameData.island.rings
      .slice(0, island.ringsUnlocked)
      .flatMap((r) => r.plots)
      .map(key),
  );
  return land.has(key(next.plot)) ? next : null;
}

/** How many stones the walk along the road counts: the new stone and the few before it. */
export const COUNT_ON = 5;

/** The stones counted aloud when the road reaches `to`: counting on, ending on the new stone. */
export function countingWalk(gameData: Pick<GameData, 'island'>, to: number): number[] {
  const laid = gameData.island.road.map((s) => s.n).filter((n) => n <= to);
  return laid.slice(-COUNT_ON);
}

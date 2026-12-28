// What a benchmark counts, and what each number means. Every rate is a count over another count,
// and both are defined here once: `METRICS` is written into every report, and `compare` refuses
// two reports whose definitions differ. docs/BENCHMARK.md explains them in prose.

import type {
  BuildingId,
  GameData,
  IslandState,
  MaterialId,
  PlannedRequest,
} from '@number-island/shared';
import type { BuildCard } from '@/island/building/rules';
import { requestPlace } from '@/island/requestCards';

/** The planner's generic host, which has every format and no material of its own (05 §4). */
export const PIER = 'practice-pier';
/**
 * The workshops that the game as shipped lets a family use from the first day. The list says how the
 * reports count, not what the app does: a change may give one of them a price, and "a new workshop"
 * must still mean the same in both reports. A family then has to build Road Crew or Lantern Grove
 * before it works; the pier always works, because the planner needs it (`practicePier`).
 */
export const STARTER_WORKSHOPS: readonly string[] = [PIER, 'road-crew', 'lantern-grove'];
const STONE: MaterialId = 'stone';
const LIGHT: MaterialId = 'light';

/** A run stalled when the family played this many requests in a row short and built nothing. */
export const STALL_REQUESTS = 12;
/** Eligible menus in a row without a match that count as a long streak. */
export const LONG_STREAK = 3;

/** One child's counts in one week. */
export const COUNTS = {
  sessions: 'sessions played, one that held only the boxes included',
  activeMs: 'simulated session time',
  menus: 'menus a card was picked from',
  menusAllPier: 'menus on which every card is played on the pier, a strand check included',
  menusNoStone: 'menus on which no card pays stone',
  menusNoLight: 'menus on which no card pays light',
  menusNoStoneNoLight: 'menus on which no card pays stone and none pays light',
  cards: 'cards on those menus',
  cardsPier: 'cards played on the pier, a strand check included',
  buildMenus: 'menus on an island the family builds on (none on a fixed island)',
  eligibleMenus:
    'of those, menus shown while an unlocked building or level lacks materials (something to help with)',
  eligibleMenusMatch: 'eligible menus with a card that pays a material the target recipe lacks',
  eligibleMenusAnyRecipe:
    'eligible menus with a card that pays a material any unlocked recipe lacks',
  picksMatch: 'picks, on eligible menus, of a card that pays a material the target recipe lacks',
  creditMatch:
    'requests picked on eligible menus that really brought a material the target recipe lacked',
  workshopMenus: 'menus shown while an unlocked new workshop lacks materials',
  workshopMenusMatch: 'of those, menus with a card that pays a material the next workshop lacks',
  workshopCredit:
    'requests picked on those menus that really brought a material the next workshop lacked',
  requests: 'requests played, strand checks included',
  requestsPier: 'requests played on the pier, strand checks included',
  requestsThemed: 'requests played in a workshop other than the pier',
  strandChecks: 'of those on the pier, the ones played as a short check of a new strand',
  units:
    'materials requests brought to the Storehouse (without the stone a Road Crew request lays on the road)',
  paradeStones: 'stones Road Crew requests laid on the road',
  eligibleUnits: 'materials brought by requests picked on eligible menus',
  unitsMatch: 'of those, the ones the target recipe lacked when the card was picked',
  probes: 'boxes and strand-check items answered, which are in none of the item counts below',
  firstTries: 'items of requests answered (first tries)',
  firstTriesRight: 'items right on the first try',
  sameTemplate: 'items on a template the child already met in the same session',
  sameItem: 'items with a template and numbers the child already met in the run',
  lessons: 'lessons opened',
  itemMs: 'simulated time on items, from the question to the end of its feedback',
  reviewsDue: 'skills due for review when a session started',
  reviewsDone: 'of those, the ones no longer due when it ended, answered right or wrong',
} as const;

export type Count = keyof typeof COUNTS;
export type Counts = Record<Count, number>;

export const emptyCounts = (): Counts =>
  Object.fromEntries(Object.keys(COUNTS).map((k) => [k, 0])) as Counts;

export interface MetricDef {
  label: string;
  numerator: Count;
  denominator: Count;
  /** `share`: 0 to 1. `mean`: a number per denominator; `minutes` and `seconds` are times. */
  unit: 'share' | 'mean' | 'minutes' | 'seconds';
  /** Set when the number only stands in for what it is about. */
  proxy?: string;
}

const PROXY_ANY_RECIPE =
  'Any-recipe proxy: a card that helps some recipe need not help the one the family is closest to.';
const MODELLED = 'Modelled time (fixed costs per step), not measured on children.';

/** Every rate of the report. */
export const METRICS = {
  menusAllPier: {
    label: 'All-pier menus',
    numerator: 'menusAllPier',
    denominator: 'menus',
    unit: 'share',
  },
  menusNoStone: {
    label: 'Menus without stone',
    numerator: 'menusNoStone',
    denominator: 'menus',
    unit: 'share',
  },
  menusNoLight: {
    label: 'Menus without light',
    numerator: 'menusNoLight',
    denominator: 'menus',
    unit: 'share',
  },
  menusNoStoneNoLight: {
    label: 'Menus without stone and light',
    numerator: 'menusNoStoneNoLight',
    denominator: 'menus',
    unit: 'share',
  },
  cardsPier: {
    label: 'Cards on the pier',
    numerator: 'cardsPier',
    denominator: 'cards',
    unit: 'share',
  },
  eligible: {
    label: 'Eligible menus',
    numerator: 'eligibleMenus',
    denominator: 'buildMenus',
    unit: 'share',
  },
  offeredMatch: {
    label: 'Eligible menus with a match',
    numerator: 'eligibleMenusMatch',
    denominator: 'eligibleMenus',
    unit: 'share',
  },
  offeredAnyRecipe: {
    label: 'Eligible menus helping any recipe (proxy)',
    numerator: 'eligibleMenusAnyRecipe',
    denominator: 'eligibleMenus',
    unit: 'share',
    proxy: PROXY_ANY_RECIPE,
  },
  pickedMatch: {
    label: 'Picks that match',
    numerator: 'picksMatch',
    denominator: 'eligibleMenus',
    unit: 'share',
  },
  creditMatch: {
    label: 'Requests with matching credit',
    numerator: 'creditMatch',
    denominator: 'eligibleMenus',
    unit: 'share',
  },
  workshopEligible: {
    label: 'Menus while saving for a workshop',
    numerator: 'workshopMenus',
    denominator: 'buildMenus',
    unit: 'share',
  },
  workshopOffered: {
    label: 'Menus with a card for the next workshop',
    numerator: 'workshopMenusMatch',
    denominator: 'workshopMenus',
    unit: 'share',
  },
  workshopCredit: {
    label: 'Requests with credit for the next workshop',
    numerator: 'workshopCredit',
    denominator: 'workshopMenus',
    unit: 'share',
  },
  unitsMatch: {
    label: 'Materials that match, on eligible menus',
    numerator: 'unitsMatch',
    denominator: 'eligibleUnits',
    unit: 'share',
  },
  playedPier: {
    label: 'Requests played on the pier',
    numerator: 'requestsPier',
    denominator: 'requests',
    unit: 'share',
  },
  unitsPerRequest: {
    label: 'Materials per request',
    numerator: 'units',
    denominator: 'requests',
    unit: 'mean',
  },
  requestsPerSession: {
    label: 'Requests per session',
    numerator: 'requests',
    denominator: 'sessions',
    unit: 'mean',
  },
  firstTry: {
    label: 'Right on the first try',
    numerator: 'firstTriesRight',
    denominator: 'firstTries',
    unit: 'share',
  },
  sameTemplate: {
    label: 'Same template again in a session',
    numerator: 'sameTemplate',
    denominator: 'firstTries',
    unit: 'share',
  },
  sameItem: {
    label: 'Same item again in the run',
    numerator: 'sameItem',
    denominator: 'firstTries',
    unit: 'share',
  },
  reviewsDue: {
    label: 'Skills due at the start of a session',
    numerator: 'reviewsDue',
    denominator: 'sessions',
    unit: 'mean',
  },
  reviewCoverage: {
    label: 'Due reviews done in the session',
    numerator: 'reviewsDone',
    denominator: 'reviewsDue',
    unit: 'share',
  },
  itemTime: {
    label: 'Time per item',
    numerator: 'itemMs',
    denominator: 'firstTries',
    unit: 'seconds',
    proxy: MODELLED,
  },
  sessionTime: {
    label: 'Time per session',
    numerator: 'activeMs',
    denominator: 'sessions',
    unit: 'minutes',
    proxy: MODELLED,
  },
} as const satisfies Record<string, MetricDef>;

export type MetricId = keyof typeof METRICS;

/** What the numbers of a whole run mean (`RunFacts`), written into every report. */
export const RUN_DEFINITIONS = {
  target:
    'The first card of the build sheet that is unlocked and short: the recipe with the least missing. Its missing materials are what a "match" brings.',
  workshopTarget:
    'The next workshop: the unlocked new workshop with the least missing. New is every workshop but `starterWorkshops`, a fixed list that says how this report counts: the game as shipped lets a family use those before they are placed. When a change gives one of them a price, it still does not count as new, though the family has to build Road Crew or Lantern Grove before it works; the pier always works. Counted beside the target because upgrades are nearly always the closest recipe.',
  pick: 'One card picked from one menu. Menus are planned again after every request and every build; only the menu a card was picked from counts.',
  builds:
    'Every building and level built, with the day, the family requests and the active minutes played before it. `cost` is the materials it took. `waited` is the requests the family played between first seeing the recipe unlocked and building it; the mean wait leaves out what costs nothing.',
  unfinished:
    'Recipes unlocked but not built when the run ended, with the requests waited so far. They are left out of the mean wait, so read the two together.',
  relocked:
    'Recipes that were unlocked once, were not built, and were locked again when the run ended: a child no longer has the skill they need. They are not among the unfinished ones.',
  firstWorkshop:
    'The first new workshop built; `workshopTarget` says what is new. Building one of the `starterWorkshops` never counts, whatever it costs.',
  firstSuitable:
    'For each child, the first time a menu holds a card played in such a workshop once it stands: the first one that suits what this child is learning. A strand check is played on the pier, whatever its workshop.',
  noMatchStreak: 'Eligible menus in a row, for one child, on which no card matches the target.',
  noCreditStreak:
    'Requests in a row, for one child, picked on eligible menus, that brought nothing the target lacked.',
  stall: `The longest row of family requests played while something unlocked was short and nothing was built. A run is stalled at ${STALL_REQUESTS} or more.`,
  stock: 'The Storehouse and the road at the end of each week.',
} as const;

export interface BuildFact {
  buildingId: BuildingId;
  level: 1 | 2 | 3;
  kind: string;
  /** Materials its recipe took; 0 for what is free. */
  cost: number;
  day: number;
  week: number;
  /** Family requests played before it. */
  requests: number;
  /** Family active minutes before it (one decimal). */
  minutes: number;
  /** Family requests between first seeing the recipe unlocked and building it. */
  waited: number;
}

export interface FirstFact {
  buildingId: BuildingId;
  day: number;
  requests: number;
  minutes: number;
}

export interface ChildFacts {
  weeks: Counts[];
  longestNoMatchStreak: number;
  /** Streaks of `LONG_STREAK` or more. */
  longNoMatchStreaks: number;
  longestNoCreditStreak: number;
  firstSuitable: FirstFact | null;
}

/** A recipe the family saw unlocked and did not build. */
export interface OpenRecipe {
  buildingId: BuildingId;
  level: 1 | 2 | 3;
  /** Family requests since it was first seen unlocked. */
  waited: number;
}

export interface RunFacts {
  scenario: string;
  seed: number;
  children: Partial<Record<'primary' | 'sibling', ChildFacts>>;
  builds: BuildFact[];
  unfinished: OpenRecipe[];
  relocked: OpenRecipe[];
  firstWorkshop: FirstFact | null;
  longestStall: number;
  /** At the end of each week. */
  stock: { materials: Partial<Record<MaterialId, number>>; road: number; residents: number }[];
}

/** Whether a building is a workshop the family does not have from the first day. */
export const newWorkshops =
  (gameData: Pick<GameData, 'buildings'>) =>
  (buildingId: BuildingId): boolean => {
    const workshopId = gameData.buildings.find((d) => d.id === buildingId)?.workshopId;
    return workshopId !== undefined && !STARTER_WORKSHOPS.includes(workshopId);
  };

/** The first new workshop among a run's builds, whatever it cost. */
export function firstNewWorkshop(
  builds: readonly BuildFact[],
  isNewWorkshop: (buildingId: BuildingId) => boolean,
): FirstFact | null {
  const found = builds.find((b) => b.level === 1 && isNewWorkshop(b.buildingId));
  if (!found) return null;
  const { buildingId, day, requests, minutes } = found;
  return { buildingId, day, requests, minutes };
}

/**
 * The recipes a family saw unlocked and did not build, by what the last build sheet says of them:
 * still unlocked, or locked again. A recipe that only the last sheet shows unlocked waited for nothing.
 */
export function leftAtEnd(
  seen: readonly { card: Pick<BuildCard, 'building' | 'level'>; since: number }[],
  cards: readonly BuildCard[],
  requests: number,
): Pick<RunFacts, 'unfinished' | 'relocked'> {
  const left: Pick<RunFacts, 'unfinished' | 'relocked'> = { unfinished: [], relocked: [] };
  const same = (a: Pick<BuildCard, 'building' | 'level'>, b: typeof a) =>
    a.building.id === b.building.id && a.level === b.level;
  const last = cards
    .filter((c) => c.state !== 'locked' && !seen.some((s) => same(s.card, c)))
    .map((card) => ({ card, since: requests }));
  for (const { card, since } of [...seen, ...last]) {
    const now = cards.find((c) => same(c, card));
    const into = now?.state === 'locked' ? left.relocked : left.unfinished;
    into.push({ buildingId: card.building.id, level: card.level, waited: requests - since });
  }
  return left;
}

const pays = (request: PlannedRequest, material: MaterialId) =>
  (request.reward.materials[material] ?? 0) > 0;

export type OnPier = (request: Pick<PlannedRequest, 'id' | 'workshopId'>) => boolean;

/**
 * Whether a card is played on the pier, as the card itself shows it (`requestPlace`): the pier's own
 * requests, and the menu's strand check whatever its workshop.
 */
export function pierCards(
  gameData: Pick<GameData, 'buildings'>,
  mini: { requestId: string } | null,
): OnPier {
  const pier = requestPlace({ workshopId: PIER }, gameData, undefined)?.name;
  if (pier === undefined) throw new Error('the game data has no building for the pier');
  return (r) => requestPlace(r, gameData, undefined, mini?.requestId === r.id)?.name === pier;
}

/** The first of these standing workshops that a card of the menu is played in. */
export function suitableWorkshop(
  menu: readonly Pick<PlannedRequest, 'id' | 'workshopId'>[],
  island: Pick<IslandState, 'buildings'>,
  gameData: Pick<GameData, 'buildings'>,
  isNewWorkshop: (buildingId: BuildingId) => boolean,
  onPier: OnPier,
): BuildingId | null {
  const themed = new Set(menu.filter((r) => !onPier(r)).map((r) => r.workshopId));
  const found = Object.values(island.buildings).find(({ buildingId }) => {
    const workshopId = gameData.buildings.find((d) => d.id === buildingId)?.workshopId;
    return workshopId !== undefined && isNewWorkshop(buildingId) && themed.has(workshopId);
  });
  return found?.buildingId ?? null;
}

/** Counts of the menu itself: what is on it, whatever the family needs. */
export function countMenu(
  counts: Counts,
  requests: readonly PlannedRequest[],
  onPier: OnPier,
): void {
  const stone = requests.some((r) => pays(r, STONE));
  const light = requests.some((r) => pays(r, LIGHT));
  const pier = requests.filter(onPier).length;
  counts.menus += 1;
  counts.cards += requests.length;
  counts.cardsPier += pier;
  if (pier === requests.length) counts.menusAllPier += 1;
  if (!stone) counts.menusNoStone += 1;
  if (!light) counts.menusNoLight += 1;
  if (!stone && !light) counts.menusNoStoneNoLight += 1;
}

export type Missing = ReadonlyMap<MaterialId, number>;

const missingOf = (card: BuildCard): Missing =>
  new Map(card.needs.filter((n) => n.missing > 0).map((n) => [n.materialId, n.missing]));

export interface Needed {
  /** What the target recipe lacks. */
  target: Missing;
  /** What the next workshop lacks, or null when none is unlocked and short. */
  workshop: Missing | null;
  /** What any unlocked recipe lacks. */
  any: ReadonlySet<MaterialId>;
}

/** What the family lacks now (`RUN_DEFINITIONS`), or null when nothing unlocked is short. */
export function neededNow(
  cards: readonly BuildCard[],
  isNewWorkshop: (buildingId: BuildingId) => boolean,
): Needed | null {
  // The build sheet lists the short cards by how little they lack.
  const short = cards.filter((c) => c.state === 'short');
  const [target] = short;
  if (!target) return null;
  const workshop = short.find((c) => c.instanceId === null && isNewWorkshop(c.building.id));
  return {
    target: missingOf(target),
    workshop: workshop ? missingOf(workshop) : null,
    any: new Set(short.flatMap((c) => [...missingOf(c).keys()])),
  };
}

/** How many of a request's materials the recipe lacked. */
export const matching = (
  brought: Readonly<Record<string, number | undefined>>,
  lacked: Missing,
): number => [...lacked].reduce((n, [m, short]) => n + Math.min(short, brought[m] ?? 0), 0);

export const paysAny = (
  request: PlannedRequest,
  wanted: { has(material: MaterialId): boolean },
): boolean =>
  Object.entries(request.reward.materials).some(([m, n]) => (n ?? 0) > 0 && wanted.has(m));

export const addCounts = (into: Counts, from: Counts): Counts => {
  for (const key of Object.keys(COUNTS) as Count[]) into[key] += from[key];
  return into;
};

/** A metric's value, or null when its denominator is 0 (nothing to measure). */
export function rate(metric: MetricId, counts: Counts): number | null {
  const def: MetricDef = METRICS[metric];
  const below = counts[def.denominator];
  if (below === 0) return null;
  const value = counts[def.numerator] / below;
  if (def.unit === 'seconds') return value / 1000;
  if (def.unit === 'minutes') return value / 60_000;
  return value;
}

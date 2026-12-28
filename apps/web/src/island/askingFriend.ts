// Which friend asks at the Practice Pier when nothing on a new menu makes what the family is short
// of (04 §6.3; #362). It runs once, on the finished plan, before the menu is shown. Pure, but for
// the facts it is handed.
//
// - The tasks are the planner's and stay as they are: every request keeps its place, id, skills,
//   items, length, challenges with their decor, and workshop. At most one request planned for the
//   pier gets another friend, and with the friend the material that friend asks for (the engine's
//   `requestProducts`), as many units as before, and the words that name both.
// - What is short is the Build sheet's own answer (`buildCards`): the first short card first, as
//   #284's hint has it, then what the other short ones lack. Whether a request helps is
//   `helpersFor`, the hint's own rule, so the menu and the hint cannot disagree.
// - The friend is one who asks for something short and is not on this menu yet. When several are,
//   they take turns by the plan's own number (`turnOf`), so each comes up as often. No draw is made.
// - A menu that helps already, or that nobody on the island can make help, stays as it is. So do
//   the card of a remediation, that of a strand check, and every card planned for a workshop.
//
// Loaded on demand with the plan, off the shell's path (02 §6a): the island hands in the engine.

import type * as EngineModule from '@number-island/engine';
import type { UnlockFacts } from '@number-island/engine/shell';
import type {
  GameData,
  InventoryState,
  IslandState,
  MaterialId,
  PlannedRequest,
  SkillGraph,
  WorkshopCapability,
} from '@number-island/shared';
import type { DataStore } from '@/data/store';
import { workshopCapabilities } from '@/workshops/registry';
import { familyFacts, loadFamilyLearners } from './building/familyFacts';
import { helpersFor, lackedBy } from './building/helpFor';
import { type BuildCard, buildCards } from './building/rules';
import { type IslandPlan, isRemediation } from './planRequests';

/** The short cards, read as far as they are needed. */
export interface Shortages {
  /** The `i`th one, or null when there are no more. */
  at(i: number): BuildCard | null;
}

interface Family {
  gameData: Pick<GameData, 'buildings' | 'materials' | 'island' | 'residents'>;
  island: IslandState;
  inventory: Pick<InventoryState, 'materials'>;
}

/**
 * The Build sheet's short cards in the sheet's order. A place only ever takes a card away from the
 * short ones (`buildCards`: a building that can never stand), so the order is known without the
 * survey, and each building's place is looked up when its turn comes.
 */
export function shortCards(
  engine: Pick<typeof EngineModule, 'surveySites'>,
  { gameData, island, inventory, facts }: Family & { facts: UnlockFacts },
): Shortages {
  const waiting = buildCards(gameData, island, inventory, facts).filter((c) => c.state === 'short');
  const kept: BuildCard[] = [];
  let survey: Pick<EngineModule.SiteSurvey, 'state'> | null = null;
  const canStand = (card: BuildCard) => {
    if (card.instanceId !== null) return true;
    survey ??= engine.surveySites(gameData, island);
    return survey.state(card.building.id) !== 'blocked';
  };
  return {
    at(i) {
      while (kept.length <= i) {
        const card = waiting.shift();
        if (!card) return null;
        if (canStand(card)) kept.push(card);
      }
      return kept[i] ?? null;
    },
  };
}

type PierEngine = Pick<
  typeof EngineModule,
  'practicePier' | 'residentPool' | 'requestProducts' | 'turnOf'
>;

const productOf = (request: PlannedRequest) =>
  (Object.keys(request.reward.materials) as MaterialId[]).find(
    (m) => (request.reward.materials[m] ?? 0) > 0,
  );

/** The requests with at most one of `free` asked for by another friend; else `requests` itself. */
export function askForShortage(
  engine: PierEngine,
  {
    requests,
    free,
    shorts,
    caps,
    island,
  }: {
    requests: PlannedRequest[];
    /** The ids of the requests whose friend may change. */
    free: readonly string[];
    shorts: Shortages;
    caps: readonly WorkshopCapability[];
    island: IslandState;
  },
): PlannedRequest[] {
  const cards = requests.filter((r) => free.includes(r.id) && productOf(r) !== undefined);
  const goal = shorts.at(0);
  if (cards.length === 0 || !goal || helpersFor(goal, requests).length > 0) return requests;

  const others: BuildCard[] = [];
  for (let card = shorts.at(1); card; card = shorts.at(others.length + 1)) others.push(card);
  // The card that changes: the first whose material is no loss, else the first.
  const lacked = new Set([goal, ...others].flatMap(lackedBy));
  const noLoss = (r: PlannedRequest) => {
    const product = productOf(r) as MaterialId;
    return (
      !lacked.has(product) ||
      requests.some((o) => o !== r && (o.reward.materials[product] ?? 0) > 0)
    );
  };
  const card = cards.find(noLoss) ?? (cards[0] as PlannedRequest);

  const pier = engine.practicePier(caps);
  const pool = engine.residentPool(pier, caps, island);
  // The turn number within the pool says who the plan asked. Those who ask for what is short stand
  // anywhere in the pool, so they go by its whole rounds, which do not depend on where it stopped.
  const round = Math.floor(engine.turnOf(card) / pool.length);
  const shown = new Set(requests.map((r) => r.residentId));
  const askFor = (wanted: readonly MaterialId[]): PlannedRequest[] | null => {
    const friends = pool.flatMap((who) => {
      const [material] = engine.requestProducts(pier, who, caps);
      return shown.has(who) || material === undefined || !wanted.includes(material)
        ? []
        : [{ who, material }];
    });
    const friend = friends[round % friends.length];
    if (!friend) return null;
    const { who, material } = friend;
    const units = card.reward.materials[productOf(card) as MaterialId] as number;
    const asked: PlannedRequest = {
      ...card,
      residentId: who,
      reward: { ...card.reward, materials: { [material]: units } },
      vars: { ...card.vars, who, material },
    };
    return requests.map((r) => (r === card ? asked : r));
  };

  const forGoal = askFor(lackedBy(goal));
  if (forGoal) return forGoal;
  if (others.some((c) => helpersFor(c, requests).length > 0)) return requests;
  for (const other of others) {
    const asked = askFor(lackedBy(other));
    if (asked) return asked;
  }
  return requests;
}

/** What the unlock rules read, now: every living child's learner state (`familyFacts`). */
export async function familyFactsNow(
  engine: Pick<typeof EngineModule, 'learnerModelFor'>,
  store: Pick<DataStore, 'allProfiles' | 'skillStates' | 'everSkillStates' | 'now'>,
  graph: SkillGraph,
  island: IslandState,
): Promise<UnlockFacts> {
  const family = (await store.allProfiles()).filter((p) => p.deletedAt === undefined);
  return familyFacts(engine, graph, island, await loadFamilyLearners(store, family), store.now());
}

/**
 * The plan as the island shows it. With no pier card that may change, nothing is worked out and
 * `facts` is not asked for.
 */
export async function offerHelpful(
  engine: PierEngine & Pick<typeof EngineModule, 'surveySites'>,
  plan: IslandPlan,
  family: Family & {
    /** What the unlock rules read, as the Build sheet has it (`familyFacts`). */
    facts: () => Promise<UnlockFacts>;
    /** The request that opens a strand check, or null: its friend stays. */
    check: string | null;
  },
): Promise<IslandPlan> {
  const { gameData, island, inventory, check } = family;
  const free = plan.requests
    .filter((r) => plan.pier?.includes(r.id) && !isRemediation(r) && r.id !== check)
    .filter((r) => productOf(r) !== undefined)
    .map((r) => r.id);
  if (free.length === 0) return plan;
  const facts = await family.facts();
  const requests = askForShortage(engine, {
    requests: plan.requests,
    free,
    shorts: shortCards(engine, { gameData, island, inventory, facts }),
    caps: workshopCapabilities(gameData, island, inventory),
    island,
  });
  return requests === plan.requests ? plan : { ...plan, requests };
}

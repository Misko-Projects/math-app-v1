// What issue #366 tried: three last steps of a menu that bring a family sooner to a workshop that fits
// what the child is learning, or keep stone and light on offer. They are interventions
// (docs/BENCHMARK.md "Trying a change"); the app does none of it. Nothing here draws a random number,
// writes an event or grants a building.
//
// What became of them (2026-12-28, seeds 1-20 and 21-40 against the app, 480 growing families each, the
// limits fixed before the first run; 04 §6.3): none held, and the app kept its menu.
// - Suggest a workshop: less at the pier, but more menus without light and fewer builds that take it.
// - Keep stone and light on offer: far fewer menus that help nobody, but a longer wait for coins, past
//   the limit in both sets, and no earlier access. Seeds 41-60 were not looked at: they are kept for a
//   fresh judgement of this one, with limits written down before it runs.
// - Both: the same builds that take light come later.
// - A guest visit: least at the pier in week one, and light builds as rare as with the suggestion.

import type * as EngineModule from '@number-island/engine';
import { islandFacts } from '@number-island/engine/shell';
import type { BuildingId, IslandState, MaterialId, PlannedRequest } from '@number-island/shared';
import { askForShortage, type Shortages, shortCards } from '@/island/askingFriend';
import { helpersFor, lackedBy } from '@/island/building/helpFor';
import { type BuildCard, buildCards } from '@/island/building/rules';
import { type IslandPlan, isRemediation, planIslandRequests } from '@/island/planRequests';
import { recommendedRequest } from '@/island/requestCards';
import { workshopCapabilities } from '@/workshops/registry';
import type { FinishedMenu, FinishMenu, Intervention, MenuInput } from './intervention';

const PIER = 'practice-pier';
/** Optional, never nudged and without a material of its own (05 §4 W13). */
const TOWER = 'puzzle-tower';
const BASICS: readonly MaterialId[] = ['stone', 'light'];
/** "Payable or nearly so": what is missing is no more than this many requests of the menu pay. */
export const REQUESTS_AWAY = 3;

const unitsOf = (r: PlannedRequest) =>
  Object.values(r.reward.materials).reduce<number>((n, v) => n + (v ?? 0), 0);
const missingOf = (c: BuildCard) => c.needs.reduce((n, x) => n + x.missing, 0);

/** A test-out draws its items before the lesson of the same skill (04 §7b). */
const testsOut = (r: PlannedRequest) =>
  r.tasks.some(
    (t, i) =>
      t.mode === 'lesson' &&
      r.tasks.slice(0, i).some((o) => o.mode === 'item' && o.skillId === t.skillId),
  );
const onlyReviews = (r: PlannedRequest) =>
  !r.tasks.some((t) => t.context === 'lesson' || t.context === 'practice');

/** The island as if this building stood on it. Only the planner's workshops are read from it. */
const withBuilding = (island: IslandState, buildingId: BuildingId): IslandState => ({
  ...island,
  buildings: {
    ...island.buildings,
    [buildingId]: { buildingId, plot: [0, 0], level: 1, placedBy: null, ts: 0 },
  },
});

/**
 * The workshop to suggest while the pier dominates (more than half of the cards are played there),
 * or null: a new workshop that is unlocked, has a place, is paid for or nearly so, and would play a
 * card the pier has now. Whether it would is the planner's own answer: the same plan with that
 * workshop standing. The one that lacks least comes first, in the Build sheet's order.
 */
export function fittingWorkshop(
  { engine, planInput, planned, family }: MenuInput,
  cards: readonly BuildCard[],
): BuildCard | null {
  const { gameData, island, inventory, check } = family;
  const onPier = planned.requests.filter((r) => r.workshopId === PIER || r.id === check);
  if (onPier.length * 2 <= planned.requests.length) return null;
  const movable = new Set(onPier.filter((r) => r.id !== check).map((r) => r.id));
  const pays = planned.requests.map(unitsOf).filter((n) => n > 0);
  const near = REQUESTS_AWAY * Math.min(...pays);
  const usable = new Set(
    workshopCapabilities(gameData, island, inventory)
      .filter((c) => c.available)
      .map((c) => c.workshopId),
  );
  let sites: Pick<EngineModule.SiteSurvey, 'state'> | null = null;
  for (const card of cards) {
    const { workshopId, id } = card.building;
    if (workshopId === undefined || usable.has(workshopId) || workshopId === TOWER) continue;
    if (card.instanceId !== null || (card.state !== 'ready' && card.state !== 'short')) continue;
    if (missingOf(card) > near) continue;
    sites ??= engine.surveySites(gameData, island);
    if (sites.state(id) !== 'open') continue;
    const then = planIslandRequests(engine, { ...planInput, island: withBuilding(island, id) });
    if (then.requests.some((r) => r.workshopId === workshopId && movable.has(r.id))) return card;
  }
  return null;
}

/** The short cards with the suggested one first, so the pier's friend asks for what it lacks. */
function startingWith(first: BuildCard | null, shorts: Shortages): Shortages {
  if (first?.state !== 'short') return shorts;
  const rest: BuildCard[] = [];
  let read = 0;
  return {
    at(i) {
      if (i === 0) return first;
      while (rest.length < i) {
        const card = shorts.at(read);
        read += 1;
        if (!card) return null;
        if (card.building.id !== first.building.id) rest.push(card);
      }
      return rest[i - 1] ?? null;
    },
  };
}

/** The card played on the pier. A friend asks for one material, so two products count as one. */
const atPier = (r: PlannedRequest): PlannedRequest => {
  const [first] = Object.keys(r.reward.materials) as MaterialId[];
  const materials = first === undefined ? {} : { [first]: unitsOf(r) };
  return { ...r, workshopId: PIER, reward: { ...r.reward, materials } };
};

/**
 * An equivalent offer for stone and light: when the first short card lacks one of them and no card of
 * the menu makes any of what it lacks, one card planned for a workshop is played on the pier instead,
 * by a friend who asks for it. The practice is the same, because the pier plays every format. At most
 * one card moves, and never the last one played in a workshop. A card the pier plays already goes
 * first, then the last on the menu, the recommended one at the end. These stay where they are: a
 * remediation, a strand check, a test-out, a request of due reviews alone, and what the Puzzle Tower
 * plays.
 */
export function keepBasics(
  { engine, planned, family }: Pick<MenuInput, 'engine' | 'planned' | 'family'>,
  requests: PlannedRequest[],
  shorts: Shortages,
): PlannedRequest[] {
  const goal = shorts.at(0);
  if (!goal || helpersFor(goal, requests).length > 0) return requests;
  const basic = { ...goal, needs: goal.needs.filter((n) => BASICS.includes(n.materialId)) };
  if (lackedBy(basic).length === 0) return requests;
  const { gameData, island, inventory, check } = family;
  const caps = workshopCapabilities(gameData, island, inventory);
  const recommended = requests[recommendedRequest(requests)];
  const themed = requests.filter((r) => r.workshopId !== PIER && r.id !== check);
  const rank = (r: PlannedRequest) => (r.workshopId === PIER ? 0 : r === recommended ? 2 : 1);
  const movable = requests
    .filter((r) => !planned.pier?.includes(r.id) && r.id !== check && !isRemediation(r))
    .filter((r) => r.workshopId !== TOWER && !testsOut(r) && !onlyReviews(r))
    .filter((r) => r.workshopId === PIER || themed.length > 1)
    .reverse()
    .sort((a, b) => rank(a) - rank(b));
  for (const r of movable) {
    const asked = askForShortage(engine, {
      requests: requests.map((o) => (o === r ? atPier(r) : o)),
      free: [r.id],
      shorts: { at: (i) => (i === 0 ? basic : null) },
      caps,
      island,
    });
    if (helpersFor(basic, asked).length > 0) return asked;
  }
  return requests;
}

/** What a visit keeps: the lesson and the practice, and where reviews and challenges stand. */
const shapeOf = (r: PlannedRequest) =>
  JSON.stringify(
    r.tasks.map(({ context, mode, skillId }) =>
      context === 'lesson' || context === 'practice' ? [context, mode, skillId] : [context, mode],
    ),
  );

/**
 * A guest visit: while the pier dominates, one card planned for it is played in a workshop that is
 * unlocked and does not stand yet, and pays what that workshop makes. The card is the planner's own,
 * from the same plan with the workshop standing: the same lesson and practice, in the same order and
 * number, with reviews and challenges that workshop can show mixed in. What a visit would need on the
 * screen (a way in, a way out) is not simulated.
 */
export function guestVisit(
  { engine, planInput, planned, family }: MenuInput,
  cards: readonly BuildCard[],
): PlannedRequest | null {
  const { check, island } = family;
  const onPier = planned.requests.filter((r) => r.workshopId === PIER || r.id === check);
  if (onPier.length * 2 <= planned.requests.length) return null;
  const movable = planned.requests.filter(
    (r) => planned.pier?.includes(r.id) && r.id !== check && !isRemediation(r),
  );
  for (const { building, instanceId, state } of cards) {
    const { workshopId, id } = building;
    if (workshopId === undefined || workshopId === TOWER || instanceId !== null) continue;
    if (state === 'locked') continue;
    const then = planIslandRequests(engine, { ...planInput, island: withBuilding(island, id) });
    for (const r of movable) {
      const guest = then.requests.find((o) => o.id === r.id && o.workshopId === workshopId);
      if (guest && shapeOf(guest) === shapeOf(r)) return guest;
    }
  }
  return null;
}

/** The last step of a menu with any of them. */
const finish =
  ({ suggest = false, keep = false, visit = false }) =>
  (_app: FinishMenu): FinishMenu =>
  async (menu): Promise<FinishedMenu> => {
    const { engine, planned, family } = menu;
    const { gameData, island, inventory, check } = family;
    const facts = { ...(await family.facts()), ...islandFacts(island) };
    const cards = buildCards(gameData, island, inventory, facts);
    const first = suggest ? fittingWorkshop(menu, cards) : null;
    const guest = visit ? guestVisit(menu, cards) : null;
    const shorts = startingWith(first, shortCards(engine, { gameData, island, inventory, facts }));
    // As `offerHelpful` does, but for the order of the short cards.
    const free = planned.requests
      .filter((r) => planned.pier?.includes(r.id) && !isRemediation(r) && r.id !== check)
      .map((r) => r.id)
      .filter((id) => id !== guest?.id);
    const caps = workshopCapabilities(gameData, island, inventory);
    const asked = askForShortage(engine, {
      requests: guest
        ? planned.requests.map((r) => (r.id === guest.id ? guest : r))
        : planned.requests,
      free,
      shorts,
      caps,
      island,
    });
    const requests = keep ? keepBasics(menu, asked, shorts) : asked;
    const plan: IslandPlan = requests === planned.requests ? planned : { ...planned, requests };
    return { plan, suggested: first?.building.id ?? null };
  };

/** How often a family goes by the suggestion: one that always does, half the time, or never. */
export const FOLLOWS = { always: 1, half: 0.5, never: 0 } as const;

const SUGGESTS = 'While the pier dominates, a workshop that fits the menu is the first short card';
const KEEPS = 'a card goes to the pier when nothing makes the stone or light that is short';

export const suggestWorkshop = (
  who: keyof typeof FOLLOWS,
  { keep }: { keep: boolean },
): Intervention => ({
  id: `suggest-${keep ? 'and-keep-' : ''}${who}`,
  version: keep ? '2' : '1',
  summary: `${SUGGESTS}${keep ? `, and ${KEEPS}` : ''}. The family goes by it: ${who}.`,
  menu: finish({ suggest: true, keep }),
  follows: FOLLOWS[who],
});

export const keepOnly: Intervention = {
  id: 'keep-basics',
  version: '2',
  summary: `No workshop is suggested; ${KEEPS}.`,
  menu: finish({ keep: true }),
};

export const visitOnly: Intervention = {
  id: 'guest-visit',
  version: '2',
  summary:
    'While the pier dominates, one of its cards is played as a guest in a workshop not built yet.',
  menu: finish({ visit: true }),
};

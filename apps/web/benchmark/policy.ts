// How a simulated child behaves on the island: which card they pick and what they build. These are
// assumptions about children, not rules of the app: what a card holds and what a build costs comes
// from the app. Two runs compare only under the same `POLICY_VERSION`.

import type { Rng } from '@number-island/engine';
import type { BuildingId, MaterialId, PlannedRequest } from '@number-island/shared';
import type { BuildCard } from '@/island/building/rules';
import { recommendedRequest } from '@/island/requestCards';

export const POLICY_VERSION = '1';

export type ChildPolicyId = 'usual' | 'casual' | 'saver';

/** What the family can see when a card is picked or a build is chosen. */
export interface IslandView {
  cards: readonly BuildCard[];
  materials: Readonly<Partial<Record<MaterialId, number>>>;
}

export interface ChildPolicy {
  /** The index of the request the child picks. */
  pick(requests: readonly PlannedRequest[], view: IslandView, rng: Rng): number;
  /** The card the child buys next, or null to leave the build sheet. */
  build(view: IslandView, rng: Rng): BuildCard | null;
  /** Whether the child lays the road's next stone with the button on the island. */
  layStone(view: IslandView, rng: Rng): boolean;
}

/**
 * Every number the simulated family is made of, besides the engine's simulated learner. A report
 * holds a digest of them, so two runs with other assumptions never compare.
 */
export const ASSUMPTIONS = {
  /** How often a child who follows the guide takes the recommended card (as in the engine's sim). */
  followsGuide: 0.6,
  /** How often a casual child bothers with something they could build. */
  casualBuilds: 0.5,
  /** Simulated time on the island outside requests. */
  buildMs: 15_000,
  stoneMs: 4_000,
  nameMs: 15_000,
  /** One step of a lesson's demo: its line and its move. */
  lessonStepMs: 8_000,
} as const;

const ready = (view: IslandView) => view.cards.find((c) => c.state === 'ready') ?? null;

/** What every unlocked recipe on the sheet asks for of a material, at most. */
const mostNeeded = (view: IslandView, material: MaterialId) =>
  Math.max(
    0,
    ...view.cards.filter((c) => c.state !== 'locked').map((c) => c.recipe[material] ?? 0),
  );

/** More stones than any one recipe on the sheet asks for. */
const stoneToSpare = (view: IslandView) => (view.materials.stone ?? 0) > mostNeeded(view, 'stone');

const missing = (card: BuildCard) => card.needs.reduce((sum, n) => sum + n.missing, 0);

/**
 * What a saver saves for: the unlocked new workshop with the least missing; with none unlocked, the
 * new building with the least missing; with nothing new, nothing.
 */
export function savingFor(cards: readonly BuildCard[]): BuildCard | null {
  const open = cards.filter(
    (c) => c.instanceId === null && (c.state === 'ready' || c.state === 'short'),
  );
  const workshops = open.filter((c) => c.building.kind === 'workshop');
  const among = workshops.length > 0 ? workshops : open;
  return among.reduce<BuildCard | null>(
    (best, c) => (best === null || missing(c) < missing(best) ? c : best),
    null,
  );
}

/**
 * The build sheet to a child who goes by a suggestion: the suggested building is the first card, and
 * what would take materials it needs is not bought before it stands. To a saver, no other new
 * building is one to save for. The rest of what they do stays their own policy's.
 */
export function following(
  view: IslandView,
  suggested: BuildingId | null,
  policy: ChildPolicyId,
): IslandView {
  const goal = view.cards.find(
    (c) =>
      c.building.id === suggested &&
      c.instanceId === null &&
      (c.state === 'ready' || c.state === 'short'),
  );
  if (!goal) return view;
  const leavesEnough = (card: BuildCard) =>
    card.needs.every(({ materialId: m, need }) => {
      const wanted = goal.recipe[m] ?? 0;
      return wanted === 0 || (view.materials[m] ?? 0) - need >= wanted;
    });
  const kept = (card: BuildCard) =>
    card !== goal &&
    (card.state !== 'ready' || leavesEnough(card)) &&
    (policy !== 'saver' || card.instanceId !== null);
  return { ...view, cards: [goal, ...view.cards.filter(kept)] };
}

const pickUsual = (requests: readonly PlannedRequest[], rng: Rng): number => {
  const first = recommendedRequest(requests);
  if (requests.length === 1 || rng.bool(ASSUMPTIONS.followsGuide)) return first;
  return rng.pick(requests.map((_, i) => i).filter((i) => i !== first));
};

export const POLICIES: Readonly<Record<ChildPolicyId, ChildPolicy>> = {
  // Follows the guide more often than not and buys whatever can be bought.
  usual: {
    pick: (requests, _view, rng) => pickUsual(requests, rng),
    build: (view) => ready(view),
    layStone: (view) => stoneToSpare(view),
  },
  // Picks any card, and builds about half the time something could be built.
  casual: {
    pick: (requests, _view, rng) => rng.int(0, requests.length - 1),
    build: (view, rng) => {
      const card = ready(view);
      return card && rng.bool(ASSUMPTIONS.casualBuilds) ? card : null;
    },
    layStone: (view, rng) => stoneToSpare(view) && rng.bool(ASSUMPTIONS.casualBuilds),
  },
  // Saves for one thing, a new workshop first: picks a card that brings what it still misses when
  // there is one, and spends on nothing else.
  saver: {
    pick: (requests, view, rng) => {
      const target = savingFor(view.cards);
      const wanted = new Set(
        (target?.needs ?? []).filter((n) => n.missing > 0).map((n) => n.materialId),
      );
      const helps = requests.findIndex((r) =>
        Object.entries(r.reward.materials).some(([m, n]) => (n ?? 0) > 0 && wanted.has(m)),
      );
      return helps >= 0 ? helps : pickUsual(requests, rng);
    },
    build: (view) => {
      const target = savingFor(view.cards);
      return target?.state === 'ready' ? target : null;
    },
    layStone: () => false,
  },
};

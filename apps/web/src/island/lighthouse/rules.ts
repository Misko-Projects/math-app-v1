// What the family's help does for the Lighthouse (05 §6; #369, a pilot for its first level only):
// why a friend asks, and what a delivery changed. Pure: it reads the projections as they are, so
// what a sibling spends or brings changes the answer, and it writes nothing.
//
// - It speaks of the Lighthouse only while that is open to the family, not built and not paid for,
//   and could still get a place (`openPlan`). Everything else keeps the general words.
// - Stock is not construction: `stages` says what lies in the Storehouse for it now, and goes back
//   when somebody spends it on something else.
// - The makers are the engine's `makersFor`: those the Lighthouse would carry if it were paid now.

import { makersFor, surveySites, unitsLeft } from '@number-island/engine';
import { islandFacts, type UnlockFacts } from '@number-island/engine/shell';
import type {
  ChildId,
  GameData,
  InventoryState,
  IslandState,
  MaterialId,
  NarrationKey,
  PlannedRequest,
  Recipe,
} from '@number-island/shared';
import type { ActivityCue } from '../activityCue';
import { helpersFor, lackedBy } from '../building/helpFor';
import { type BuildCard, buildCards } from '../building/rules';
import { isRemediation } from '../planRequests';

export const LIGHTHOUSE = 'lighthouse';

/** What a request says when its own product is what the Lighthouse still misses. */
const REASONS: Readonly<Record<MaterialId, string>> = {
  stone: 'req.lighthouse.stone',
  light: 'req.lighthouse.light',
  plank: 'req.lighthouse.plank',
};

export interface Family {
  gameData: Pick<GameData, 'buildings' | 'materials' | 'island' | 'residents'>;
  island: IslandState;
  inventory: InventoryState;
  /** What the unlock rules read of the children: the Build sheet's own reading. */
  learners: UnlockFacts;
}

/** The Lighthouse's first card while it is open, unbuilt and unpaid, and can stand; else null. */
export function openPlan({ gameData, island, inventory, learners }: Family): BuildCard | null {
  const facts = { ...learners, ...islandFacts(island) };
  const card = buildCards(gameData, island, inventory, facts).find(
    (c) => c.building.id === LIGHTHOUSE,
  );
  if (card?.level !== 1 || card.paid || card.state === 'locked') return null;
  return surveySites(gameData, island).state(LIGHTHOUSE) === 'blocked' ? null : card;
}

/** One card of a menu that says why: its request, and the words instead of the general ones. */
export interface Reason {
  requestId: string;
  line: NarrationKey;
}

/**
 * The one card that gives the Lighthouse as its reason, or null: one that makes what is missing
 * there, the recommended one first. Never a remediation, a strand's check, or one of two cards
 * that are said to be the same (#363).
 */
export function reasonFor(
  card: BuildCard | null,
  requests: readonly PlannedRequest[],
  cues: ReadonlyMap<string, ActivityCue>,
  recommended: number,
): Reason | null {
  for (const id of helpersFor(card, requests, recommended)) {
    const request = requests.find((r) => r.id === id);
    if (!request || isRemediation(request) || cues.get(id)?.same !== false) continue;
    const product = lackedBy(card).find((m) => (request.reward.materials[m] ?? 0) > 0);
    const line = product && REASONS[product];
    if (line) return { requestId: id, line: line as NarrationKey };
  }
  return null;
}

/** How much of a material is there for the Lighthouse: nothing yet, some of it, or all. */
export type Stage = 'waiting' | 'begun' | 'here';

export interface Delivery {
  stages: { materialId: MaterialId; stage: Stage }[];
  /** Who made what is there for it, each once. */
  makers: ChildId[];
  line: NarrationKey;
}

/**
 * What `by`'s delivery did for the Lighthouse, by what is in the Storehouse now: null when `brought`
 * (what really arrived) is no part of what lies there for it. What is left of it: the oldest units
 * go first, so of what this child still has in stock, all but what it made `since`. Nothing that was
 * spent and made again meanwhile is it, whoever made it.
 */
export function deliveryOf(
  card: BuildCard | null,
  inventory: InventoryState,
  brought: Recipe,
  by: ChildId,
  since: Recipe = {},
): Delivery | null {
  if (!card) return null;
  const helped = card.needs.some(({ materialId, have, need }) => {
    const mine = unitsLeft(inventory, by, materialId) - (since[materialId] ?? 0);
    const left = Math.min(brought[materialId] ?? 0, Math.max(0, mine));
    return have > Math.min(need, (inventory.materials[materialId] ?? 0) - left);
  });
  if (!helped) return null;
  return {
    stages: card.needs.map(({ materialId, have, missing }) => ({
      materialId,
      stage: missing === 0 ? 'here' : have > 0 ? 'begun' : 'waiting',
    })),
    makers: makersFor(inventory, card.recipe),
    line: (card.needs.every((n) => n.missing === 0)
      ? 'ui.project.lighthouse.all'
      : 'ui.project.lighthouse.more') as NarrationKey,
  };
}

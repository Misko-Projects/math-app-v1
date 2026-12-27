// From a card that is short of things to a request that makes them (05 §6; #284). Pure: it reads
// the plan as it stands and never changes it, reorders it or asks for another one.

import type { PlannedRequest } from '@number-island/shared';
import type { BuildCard } from './rules';

/**
 * The ids of the offered requests that make something `card` is still short of: the recommended
 * one first when it is among them, then the planner's order. Empty for a card that is not short.
 */
export function helpersFor(
  card: BuildCard | null,
  requests: readonly Pick<PlannedRequest, 'id' | 'reward'>[] | null,
  recommended = 0,
): string[] {
  if (card?.state !== 'short' || !requests) return [];
  const short = card.needs.filter((n) => n.missing > 0).map((n) => n.materialId);
  const helps = requests.filter((r) => short.some((id) => (r.reward.materials[id] ?? 0) > 0));
  const first = requests[recommended];
  return [...helps.filter((r) => r === first), ...helps.filter((r) => r !== first)].map(
    (r) => r.id,
  );
}

/**
 * The short card the child has in mind as the sheet closes: the one they last asked about (its
 * picture or its speaker) in this opening, else the first short one on the page that was showing.
 */
export function cardInQuestion(
  cards: readonly BuildCard[],
  shown: readonly BuildCard[],
  asked: string | null,
): BuildCard | null {
  const short = (c: BuildCard) => c.state === 'short';
  return cards.find((c) => c.building.id === asked && short(c)) ?? shown.find(short) ?? null;
}

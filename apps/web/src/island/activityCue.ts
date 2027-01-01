// What a request has the child do (#363; 05 §2), read from the planned request itself: the format
// of the items it holds, never a guess. Two cards can show the same friend, thing, count and place
// and still be different work; this is what tells them apart, by ear and by picture.
//
// - The cue is the format most of the request's own items play in: those of its focus skill (its
//   first task's), the most used one, or of two used as often the one played first. A lesson is no
//   item: it is passed over after a passed test-out, so a card never promises it.
// - Cards that look alike and would say the same thing each take a format only they hold, when
//   they have one: still an item of that request, so still true. Where that leaves two different
//   offers saying the same, their formats are shared out so that as few as possible do; two that
//   really are the same share one first.
// - Look-alikes that still say the same can't be told apart by what they hold. Both stay (the
//   practice is needed), and each says that another card is the same.
//
// Loaded with the island's plan, not in the first script (the pictures come with it).

import type {
  GameData,
  ItemFormat,
  ItemTemplate,
  NarrationKey,
  PlannedRequest,
} from '@number-island/shared';
import { requestPictures } from './requestCards';

export { ActivityPicture } from '@number-island/ui/activity-art';

/** What a card says and draws of a request's work. */
export interface ActivityCue {
  format: ItemFormat;
  /** Another offered card looks the same and says the same. */
  same: boolean;
}

/** Said after the place by a card that has a twin. */
export const SAME_CARD = 'ui.activity.same-card' as NarrationKey;

/** The activity's words: its caption, its part of the card's name and its spoken line. */
export function activityName(format: ItemFormat): NarrationKey {
  return `ui.activity.${format}` as NarrationKey;
}

type Templates = Readonly<Record<string, Pick<ItemTemplate, 'format'> | undefined>>;

/** A request's formats, its cue first: the focus skill's by use, then the others as played. */
export function requestFormats(
  request: Pick<PlannedRequest, 'tasks'>,
  templates: Templates,
): ItemFormat[] {
  const focus = request.tasks[0]?.skillId;
  const uses = new Map<ItemFormat, number>();
  const others = new Set<ItemFormat>();
  for (const task of request.tasks) {
    if (task.mode !== 'item') continue;
    const format = templates[task.templateId]?.format;
    if (!format) continue;
    if (task.skillId === focus) uses.set(format, (uses.get(format) ?? 0) + 1);
    else others.add(format);
  }
  // A stable sort: formats used as often keep the order they are played in.
  const own = [...uses].sort((a, b) => b[1] - a[1]).map(([format]) => format);
  return [...own, ...[...others].filter((format) => !uses.has(format))];
}

/** What an offer holds, whatever the order: two that hold the same are the same offer to a child. */
const holding = (formats: readonly ItemFormat[]) => [...formats].sort().join(' ');

/**
 * One format for each of a group of look-alikes, given their formats (main first): the choice with
 * the fewest pairs of different offers that say the same, then the fewest pairs alike at all, then
 * the one nearest to every card's main format. So two offers that really are the same share a cue
 * before either shares one with other work. The planner offers a handful of cards of a few formats
 * each, so every choice is looked at.
 */
function shareOut(group: readonly (readonly ItemFormat[])[]): ItemFormat[] {
  let least = Number.POSITIVE_INFINITY;
  let best: ItemFormat[] = [];
  const look = (choice: ItemFormat[], cost: number) => {
    if (cost >= least) return;
    const formats = group[choice.length];
    if (!formats) {
      least = cost;
      best = choice;
      return;
    }
    formats.forEach((format, rank) => {
      const alike = group.filter((_, i) => choice[i] === format);
      const wrong = alike.filter((other) => holding(other) !== holding(formats)).length;
      look([...choice, format], cost + wrong * 1e6 + alike.length * 1000 + rank);
    });
  };
  look([], 0);
  return best;
}

/**
 * Every offered request's cue by its id. `placement` is the request that opens a strand's
 * mini-placement, if any: it plays the placement's items, not its own, so it has no cue.
 */
export function activityCues(
  requests: readonly PlannedRequest[],
  templates: Templates,
  gameData: Pick<GameData, 'materials' | 'decor'>,
  placement?: string,
): ReadonlyMap<string, ActivityCue> {
  const cards = requests
    .filter((request) => request.id !== placement)
    .map((request) => ({
      id: request.id,
      looks: [
        request.residentId,
        request.workshopId,
        ...requestPictures(request.reward, gameData),
      ].join(' '),
      formats: requestFormats(request, templates),
    }))
    .filter((card) => card.formats.length > 0);
  type Card = (typeof cards)[number];
  const twinsOf = (card: Card) => cards.filter((c) => c !== card && c.looks === card.looks);
  const cue = new Map(
    cards.map((card) => {
      const main = card.formats[0] as ItemFormat;
      const twins = twinsOf(card);
      const only = twins.some((t) => t.formats[0] === main)
        ? card.formats.find((format) => twins.every((t) => !t.formats.includes(format)))
        : undefined;
      return [card, only ?? main] as const;
    }),
  );
  // Different offers still saying the same: no format was one card's alone, so share them out.
  for (const card of cards) {
    const twins = twinsOf(card);
    if (
      !twins.some(
        (t) => cue.get(t) === cue.get(card) && holding(t.formats) !== holding(card.formats),
      )
    )
      continue;
    const group = cards.filter((c) => c === card || twins.includes(c));
    shareOut(group.map((c) => c.formats)).forEach((format, i) => {
      cue.set(group[i] as Card, format);
    });
  }
  return new Map(
    cards.map((card) => {
      const format = cue.get(card) as ItemFormat;
      return [card.id, { format, same: twinsOf(card).some((t) => cue.get(t) === format) }];
    }),
  );
}

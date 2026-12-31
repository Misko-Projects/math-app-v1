// The friend who asked says thank you on the summary (#365; 02 §5.6 "The friend's thanks"): only
// for real help, which is a request played to its end that brought something. It is read from the
// request's committed end, never from what its card promised. `RequestPlay` says the line once,
// after the summary's own; here is what is said, and the friend with their words.

import type { NarrationKey, PlannedRequest, ResidentDef, WorkshopId } from '@number-island/shared';
import { Pebbling, pebblingFromResident, SpeechBubble } from '@number-island/ui';
import type { RequestSummary } from '@/runner/TaskRunner';

/**
 * What `friend` says for how the request ended; null when there is nothing to thank for. Their own
 * line, unless it claims a result that is not true of every request played here (`thanksAt`).
 */
export function thanksLine(
  friend: Pick<ResidentDef, 'id' | 'thanksAt'> | undefined,
  /** Where the request was played. */
  workshop: WorkshopId | undefined,
  summary: Pick<RequestSummary, 'reason' | 'materials'>,
  /** The decor the request offered: granted when it ends `complete` (`../decorGrant`). */
  decor: PlannedRequest['reward']['decor'],
): NarrationKey | null {
  if (!friend || summary.reason !== 'complete') return null;
  const brought = decor?.length || Object.values(summary.materials).some((n) => n && n > 0);
  if (!brought) return null;
  const own = !friend.thanksAt || friend.thanksAt.some((w) => w === workshop);
  return own ? `res.${friend.id}.thanks` : 'req.thanks';
}

/**
 * The friend beside their words, where the question's bubble was. A tap says the words (again).
 * On the pier (`pier`) they stop short of the felt sun, which only its sky has (`ShoreSky`: 150 px,
 * 8 px in from the row's end), and stand alone, for room: the parade below shows the friend. The
 * words are written in kindergarten too, as the summary's own are: a voice may be off or missing.
 * The gap holds the bubble's tail, which reaches 27 px out of it, clear of the friend's cheer. The
 * padding is 1 px under the bubble's own: two lines are 94.4 px high and fit the row's 96.
 */
export function FriendThanks({
  friend,
  say,
  pier,
}: {
  friend: ResidentDef;
  say: NarrationKey;
  pier: boolean;
}) {
  return (
    <div
      className={`flex min-w-0 flex-1 items-center gap-10 ${pier ? 'pr-[170px]' : ''}`}
      data-testid="friend-thanks"
      data-resident={friend.id}
    >
      {!pier && (
        <span role="img" aria-label={friend.name} className="flex-none leading-[0]">
          <Pebbling {...pebblingFromResident(friend)} size={88} pose="cheer" />
        </span>
      )}
      <SpeechBubble say={say} tail={pier ? 'none' : 'left'} showText className="py-[13px]!" />
    </div>
  );
}

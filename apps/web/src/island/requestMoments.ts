// What a finished request brings to the home's moments (#25). Both are decided where they happen,
// never read back later: the skills this request's own answers mastered (the runner saw its attempt
// set `masteredAt`), and whether its shell filled the week's jar (decided in the shell's write).
// The badges are written here too (`settleBadges`), but which pass writes them does not matter:
// the island's own pass may write a badge first and the card still shows.

import type { ChildId, PlannedRequest } from '@number-island/shared';
import type { DataStore } from '@/data/store';
import type { RequestSummary } from '@/runner/TaskRunner';
import { settleBadges } from './badges';
import type { RequestMoments } from './hub';

type Store = Pick<DataStore, 'skillStates' | 'collection' | 'append'>;

export async function requestMoments(
  store: Store,
  childId: ChildId,
  request: Pick<PlannedRequest, 'workshopId'>,
  summary: Pick<RequestSummary, 'mastered' | 'jarFilled'>,
): Promise<RequestMoments> {
  // The badges first, so the card's badge is in the collection when it shows.
  await settleBadges(store, childId);
  const mastered = summary.mastered ?? [];
  return {
    workshopId: request.workshopId,
    ...(mastered.length > 0 ? { mastered } : {}),
    ...(summary.jarFilled ? { jarFilled: summary.jarFilled } : {}),
  };
}

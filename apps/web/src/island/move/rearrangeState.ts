// What the screen that offers a rearrangement does next (05 §6 "Rearranging the island"; #359), as
// one pure function: presses, the end of a search (`room.ts`), a sync that changes the island and
// the answer of the write can come in any order. The screen draws this state and sends it events; it
// decides nothing itself.
//
// - What was found holds for the island it was found on. When the island changes, it is let go at
//   once and the search begins again; the answer of an older search is not listened to. So the tick
//   is on only while the plan on the map is one for the island on the map. While a plan is being
//   written the search waits for the answer: the change may be this rearrangement itself.
// - The tick writes the whole plan or nothing. Refused, the search begins again on the island as the
//   store has it. Should that end with the very plan that was refused, it is not offered again.
// - What the child has been told is not said twice: only an answer that differs from the last one.
// - Leaving works at once at every step. A write that has begun goes on without the screen.
// - The time limit (05 §8) is no event here: a rearrangement is always a required repair.

import type { BuildingMove, IslandState, NarrationKey } from '@number-island/shared';
import { type Found, sameMoves } from './room';
import { samePlot } from './rules';
import { surveyKey } from './survey';

export interface RearrangeState {
  /** The island as it is now. */
  island: IslandState;
  /** Counts the searches: which one is running, or ended last. */
  search: number;
  /** What the search found on this island; null while it is running. */
  found: Found | null;
  /** This search has taken a while, and the guide has said so. */
  waited: boolean;
  /** The last answer the child was told. */
  told: Found | null;
  /** The plan the write refused last, on this island. */
  refused: readonly BuildingMove[] | null;
  /** The moves that are being written. */
  writing: readonly BuildingMove[] | null;
  /** The moves that were made, with the decorations they sent back to the tray. */
  done: { moves: readonly BuildingMove[]; away: readonly string[] } | null;
  /** The screen is over: the child left, or moving one building is enough now (`one`). */
  left: 'home' | 'one' | null;
  /** What the guide says now, and a number that grows whenever it is to be said. */
  say: readonly NarrationKey[];
  said: number;
}

export type RearrangeEvent =
  /** The island changed: a sync, or this rearrangement itself. */
  | { type: 'island'; island: IslandState }
  /** The search of this number has ended. */
  | { type: 'found'; search: number; found: Found }
  /** The search of this number takes a while. */
  | { type: 'wait'; search: number }
  | { type: 'write' }
  /** Written: the island after it, and the decorations that are back in the tray. */
  | { type: 'wrote'; island: IslandState; away: readonly string[] }
  /** Nothing was written: the island as the store has it. */
  | { type: 'refused'; island: IslandState }
  /** The write failed (it is reported elsewhere): nothing was written. */
  | { type: 'failed' }
  | { type: 'home' };

export const openRearrange = (island: IslandState): RearrangeState => ({
  island,
  search: 1,
  found: null,
  waited: false,
  told: null,
  refused: null,
  writing: null,
  done: null,
  left: null,
  say: [],
  said: 0,
});

/** Whether a search is to run. */
export const searching = (s: RearrangeState) =>
  s.found === null && !s.writing && !s.done && !s.left;

/** The moves on the map; none while there is no plan. */
export const planOf = (s: RearrangeState): readonly BuildingMove[] =>
  s.found?.kind === 'plan' ? s.found.moves : [];

export const canRearrange = (s: RearrangeState) =>
  planOf(s).length > 0 && !s.writing && !s.done && !s.left;

/** The guide's words for the state: what the bubble shows and its speaker says again. */
export function rearrangeLines(s: RearrangeState): readonly NarrationKey[] {
  if (s.done) {
    const n = s.done.away.length;
    if (n === 0) return ['ui.build.done'];
    return ['ui.build.done', n === 1 ? 'ui.move.away' : 'ui.move.away.more'];
  }
  switch (s.found?.kind) {
    case 'plan':
      return ['ui.move.all', 'ui.move.all.room'];
    case 'place':
      return ['ui.move.all.place'];
    case 'none':
      return ['ui.move.all.none'];
    default:
      return ['ui.move.all.search'];
  }
}

/** The buildings have made these moves on this island. */
const made = (island: IslandState, moves: readonly BuildingMove[]) =>
  moves.every(({ instanceId, to }) => {
    const b = island.buildings[instanceId];
    return b !== undefined && samePlot(b.plot, to);
  });

const saying = (s: RearrangeState, first: readonly NarrationKey[] = []): RearrangeState => ({
  ...s,
  say: [...first, ...rearrangeLines(s)],
  said: s.said + 1,
});

const searchAgain = (
  s: RearrangeState,
  island: IslandState,
  refused: readonly BuildingMove[] | null = null,
): RearrangeState => ({
  ...s,
  island,
  search: s.search + 1,
  found: null,
  waited: false,
  writing: null,
  refused,
});

const sameAnswer = (a: Found | null, b: Found) =>
  a?.kind === 'plan' && b.kind === 'plan' ? sameMoves(a.moves, b.moves) : a?.kind === b.kind;

function onFound(s: RearrangeState, answer: Found): RearrangeState {
  if (answer.kind === 'one') return { ...s, left: 'one' };
  const again = answer.kind === 'plan' && s.refused && sameMoves(answer.moves, s.refused);
  const found: Found = again ? { kind: 'none' } : answer;
  const next: RearrangeState = { ...s, found, told: found };
  if (sameAnswer(s.told, found)) return s.waited ? saying(next) : next;
  const other = s.told?.kind === 'plan' && found.kind === 'plan';
  return saying(next, other ? ['ui.move.all.again'] : []);
}

export function rearrangeReducer(s: RearrangeState, e: RearrangeEvent): RearrangeState {
  if (s.left) return s;
  switch (e.type) {
    case 'home':
      return { ...s, left: 'home' };
    case 'island':
      if (s.done || surveyKey(e.island) === surveyKey(s.island)) return { ...s, island: e.island };
      if (!s.writing) return searchAgain(s, e.island);
      return { ...s, island: e.island, found: made(e.island, s.writing) ? s.found : null };
    case 'found':
      return searching(s) && e.search === s.search ? onFound(s, e.found) : s;
    case 'wait':
      return searching(s) && e.search === s.search ? saying({ ...s, waited: true }) : s;
    case 'write':
      return canRearrange(s) ? { ...s, writing: planOf(s) } : s;
    case 'wrote':
      return s.writing
        ? saying({
            ...s,
            // A sync may have brought a newer one than the write left.
            island: made(s.island, s.writing) ? s.island : e.island,
            writing: null,
            done: { moves: s.writing, away: e.away },
          })
        : s;
    case 'refused':
      return s.writing ? searchAgain(s, e.island, s.writing) : s;
    case 'failed':
      return s.writing ? searchAgain(s, s.island) : s;
  }
}

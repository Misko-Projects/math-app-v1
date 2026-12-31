// What the Move screen does next (05 §6 "Moving a building"; #358), as one pure function: presses,
// what the survey finds out (`rules.ts`), a sync that changes the island, the time limit (05 §8) and
// the answer of a write can come in any order, at any step. The screen draws this state and sends
// it events; it decides nothing itself.
//
// - `choosing` a building, `looking` at places for it, `done`. A building tapped before its places
//   are known waits in `choosing` until they are.
// - The keys keep the order they are first shown in, and stay where they are: a building that has
//   gone leaves its key empty, one that came later goes last.
// - Nothing puts another place under the child's finger: a place that is no longer free is let go
//   (`to` is null, the key that moves it is off) and the child looks for another one.
// - The limit closes the screen, unless the place looked at is a required repair: that one stays
//   until it is moved or left, also when a sync takes the reason for it away. Opened after the
//   limit, the screen offers repairs only; without any it does not open. When a sync came just
//   before the limit and the survey has not said yet whether the place is still a repair, the limit
//   is `due`: it waits for that answer with the tick off, then ends the screen or lets it stay.
// - Opened from the card of a blocked building, it offers only what makes room for that building.
//   When no single move does that any more, the screen that moves several at once takes over (#359).
//   That repair is ended by the child, not by a sync past the limit: it goes on as if the screen had
//   been opened after the limit, and the survey says what is left to do.
// - Where only repairs are offered, a place is put before the child only when the survey says it is
//   one on the island as it is now: after a sync the choice waits for the new answer.
// - The cross goes back at once at every step. A move that is being written is not stopped by it:
//   the screen says so when it was made, and says nothing when it was not.

import type { BuildingId, NarrationKey, Plot } from '@number-island/shared';
import { buildingName } from '../building/rules';
import {
  freePlaces,
  isRepair,
  type MoveData,
  type MoveFact,
  type MoveIsland,
  type MovePlace,
  samePlot,
  standing,
} from './rules';

export interface MoveState {
  /** The island as it is now. */
  island: MoveIsland;
  /** What is known of it: where each building may go. None: not known yet. */
  places: Readonly<Record<string, readonly MovePlace[]>>;
  /** The buildings whose places are known from before the last change of the island only. */
  old: readonly string[];
  /** The buildings that have no place on it, now or later; null while that is not known. */
  blocked: readonly BuildingId[] | null;
  /** Every building's places are known. */
  settled: boolean;
  /** The keys have waited long enough for the survey: they show what is known. */
  waited: boolean;
  /** The keys in the order they are shown (instance ids); null while they are not shown yet. */
  keys: readonly string[] | null;
  /** The blocked building the child came from: only what makes room for it is offered. */
  forBuilding: BuildingId | null;
  /** The time limit: reached before the screen opened, or while it is open (`due`: see above). */
  limit: 'no' | 'before' | 'due' | 'during';
  /** The building in hand and where it stood when the child took it. */
  chosen: { instanceId: string; from: Plot } | null;
  /** The place looked at; null while there is none. */
  to: Plot | null;
  /** The place looked at was lost: the child is asked to look for another one. */
  lost: boolean;
  /** The move that is being written: also after the child has gone back to the buildings. */
  writing: { instanceId: string; to: Plot } | null;
  /** The move that was made, with the decorations it sent back to the tray. */
  done: { instanceId: string; to: Plot; away: readonly string[] } | null;
  /**
   * The screen is over: the child left, the limit ended it, or moving one building is not enough
   * for the building of the card (`all`: a rearrangement is looked for, `RearrangeScreen`).
   */
  left: 'home' | 'limit' | 'all' | null;
  /** What the guide says now, and a number that grows whenever it is to be said. */
  say: readonly NarrationKey[];
  said: number;
}

export type MoveEvent =
  /** The island changed: a sync, or this move itself. */
  | { type: 'island'; island: MoveIsland }
  /** The survey of the island as it is now found something out, or is over. */
  | { type: 'fact'; fact: MoveFact }
  | { type: 'settled' }
  /** The keys have waited long enough for the survey (`KEYS_WAIT_MS`). */
  | { type: 'show' }
  | { type: 'limit' }
  | { type: 'choose'; instanceId: string }
  | { type: 'look'; by: 1 | -1 }
  /** The cross: another building. */
  | { type: 'back' }
  | { type: 'write' }
  | { type: 'wrote'; refusal: 'stale' | 'taken' | 'held' | null; away: readonly string[] }
  /** The write failed (it is reported elsewhere): nothing was written. */
  | { type: 'failed' }
  | { type: 'home' };

export function openMove(
  island: MoveIsland,
  opts: { forBuilding: BuildingId | null; limited: boolean },
): MoveState {
  return {
    island,
    places: {},
    old: [],
    blocked: null,
    settled: false,
    waited: false,
    keys: null,
    forBuilding: opts.forBuilding,
    limit: opts.limited ? 'before' : 'no',
    chosen: null,
    to: null,
    lost: false,
    writing: null,
    done: null,
    left: null,
    say: [],
    said: 0,
  };
}

/** Whether only what repairs the island is offered. */
const repairsOnly = (s: MoveState) => s.forBuilding !== null || s.limit !== 'no';

/** Whether a place repairs what this opening is about: the island, or the building of the card. */
const mends = ({ forBuilding }: MoveState, p: MovePlace) =>
  forBuilding === null ? isRepair(p) : p.helps.includes(forBuilding);

/** Whether a building does. */
export const wanted = (s: MoveState, id: string) => s.places[id]?.some((p) => mends(s, p)) === true;

/**
 * The places the arrows step through: all of them, or where only repairs are offered those the
 * survey knows of on the island as it is now, and the one looked at.
 */
export function offered(s: MoveState): readonly MovePlace[] {
  if (!s.chosen) return [];
  const { to } = s;
  const { instanceId } = s.chosen;
  const all = s.places[instanceId] ?? [];
  if (!repairsOnly(s)) return all;
  const known = !s.old.includes(instanceId);
  return all.filter((p) => (known && mends(s, p)) || (to !== null && samePlot(p.plot, to)));
}

/** The place looked at, with what it repairs. */
export const lookedAt = (s: MoveState): MovePlace | null =>
  s.to === null ? null : (offered(s).find((p) => samePlot(p.plot, s.to as Plot)) ?? null);

/** The building that gets a place by the move looked at: the one the panel shows. */
export function madeRoomFor(s: MoveState): BuildingId | null {
  const place = lookedAt(s);
  return place && mends(s, place) ? (s.forBuilding ?? place.helps[0] ?? null) : null;
}

/** Whether the arrows have another place to show. */
export const canLook = (s: MoveState) =>
  !s.writing && offered(s).some((p) => s.to === null || !samePlot(p.plot, s.to));

export const canMove = (s: MoveState) =>
  s.chosen !== null &&
  s.to !== null &&
  !s.writing &&
  s.done === null &&
  s.left === null &&
  s.limit !== 'due';

/** The guide's words for the state. */
export function linesOf(s: MoveState): readonly NarrationKey[] {
  if (s.done) {
    const n = s.done.away.length;
    return n === 0
      ? ['ui.build.done']
      : ['ui.build.done', n === 1 ? 'ui.move.away' : 'ui.move.away.more'];
  }
  if (s.chosen && s.lost) return ['ui.move.look'];
  if (s.chosen && s.to)
    return madeRoomFor(s) ? ['ui.move.here', 'ui.move.room'] : ['ui.move.place'];
  return ['ui.move.pick'];
}

/** What the bubble shows and its speaker says again: at the buildings, why one of them cannot go. */
export const shownLines = (s: MoveState): readonly NarrationKey[] =>
  s.chosen || s.done || s.say.length === 0 ? linesOf(s) : s.say;

const saying = (s: MoveState, say: readonly NarrationKey[] = linesOf(s)): MoveState => ({
  ...s,
  say,
  said: s.said + 1,
});
const leave = (s: MoveState, left: 'home' | 'limit' | 'all'): MoveState => ({ ...s, left });
const none = { chosen: null, to: null, lost: false } as const;

/** Only repairs are offered, and all that is known holds none. */
const noneWanted = (s: MoveState) =>
  repairsOnly(s) && !Object.keys(s.places).some((id) => wanted(s, id));

/**
 * Back to the buildings; past the limit that ended the choosing, the screen is over. `there`: the
 * child is at the buildings already, and nothing is said again.
 */
function choosing(s: MoveState, data: MoveData, there = false): MoveState {
  if (s.limit === 'during' || s.limit === 'due') return leave(s, 'limit');
  const next = { ...s, ...none };
  if (s.settled && noneWanted(next)) return nothingToOffer(next, data);
  return there ? next : saying(next);
}

/**
 * The keys, once they may be shown: the best repairs first, else in the order of the game data.
 * Keys that are shown already stay first, as they are.
 */
function withKeys(s: MoveState, data: MoveData): MoveState {
  const rank = (id: string) => {
    if (!wanted(s, id)) return 2;
    return s.places[id]?.some((p) => isRepair(p) && p.whole) ? 0 : 1;
  };
  const ids = standing(data, s.island).map((b) => b.instanceId);
  const old = s.keys ?? [];
  const more = ids.filter((id) => !old.includes(id) && (!repairsOnly(s) || wanted(s, id)));
  return saying({ ...s, keys: [...old, ...more.sort((a, b) => rank(a) - rank(b))] });
}

/** The survey says that no move does what this opening is about. */
function nothingToOffer(s: MoveState, data: MoveData): MoveState {
  // Still blocked, so it takes more than one move: a repair too, whatever the limit.
  if (s.forBuilding !== null && s.blocked?.includes(s.forBuilding)) return leave(s, 'all');
  if (s.limit !== 'no') return leave(s, 'limit');
  // The place was made meanwhile: moving is as free as at any other time.
  return withKeys({ ...s, forBuilding: null }, data);
}

/** The guide's answer when the building in hand has nothing to offer here. */
function whyNone(s: MoveState): NarrationKey {
  if (!s.places[s.chosen?.instanceId ?? '']?.length) return 'ui.build.noroom';
  // It has places, but they are no repair: they come back with the next request, or it is
  // another building that makes room for the one of the card.
  return s.limit === 'no' || s.forBuilding !== null ? 'ui.move.pick' : 'ui.move.closed';
}

/** The building in hand has no place left to look at. */
function exhausted(s: MoveState, data: MoveData): MoveState {
  const next = { ...goingOn(s), ...none };
  if (s.settled && noneWanted(next)) return nothingToOffer(next, data);
  if (s.limit !== 'no' && s.forBuilding === null) return leave(s, 'limit');
  return saying(next, [whyNone(s)]);
}

/** Past the limit something other than the child ended the choosing: a card's repair goes on. */
const goingOn = (s: MoveState): MoveState =>
  s.forBuilding !== null && s.limit !== 'no' ? { ...s, limit: 'before' } : s;

/**
 * The place looked at went away. `fresh`: what is known of the building's places is of the island
 * as it is now. If not, a place may have become free too, and only the survey says there is none.
 */
function losing(s: MoveState, fresh: boolean, data: MoveData): MoveState {
  const due = s.limit === 'due';
  if (due && s.forBuilding === null) return leave(s, 'limit');
  // A card's repair goes on, and the child's cross still ends it.
  const lost: MoveState = { ...s, limit: due ? 'during' : s.limit, to: null, lost: true };
  return fresh && offered(lost).length === 0 ? exhausted(lost, data) : saying(lost);
}

/** The building in hand stands where the child took it. */
function standsStill({ chosen, island }: MoveState): boolean {
  const b = chosen && island.buildings[chosen.instanceId];
  return !!b && samePlot(b.plot, chosen.from);
}

function onIsland(s: MoveState, island: MoveIsland, data: MoveData): MoveState {
  // What was known holds until it is asked again, but for the places that are not free any more.
  const places: Record<string, readonly MovePlace[]> = {};
  for (const [id, known] of Object.entries(s.places)) {
    const [was, is] = [s.island.buildings[id], island.buildings[id]];
    if (!was || !is || !samePlot(was.plot, is.plot)) continue;
    const free = freePlaces(data, island, id);
    places[id] = known.filter((p) => free.some((f) => samePlot(f, p.plot)));
  }
  const keys =
    s.keys && !repairsOnly(s)
      ? [
          ...s.keys,
          ...standing(data, island)
            .map((b) => b.instanceId)
            .filter((id) => !s.keys?.includes(id)),
        ]
      : s.keys;
  const old = Object.keys(places);
  const next: MoveState = { ...s, island, places, old, keys, settled: false };
  // This move itself may be what changed it: the answer of the write says so.
  if (s.done || s.writing || !s.chosen) return next;
  if (!standsStill(next)) return choosing(goingOn(next), data);
  const { to } = s;
  if (!to || freePlaces(data, island, s.chosen.instanceId).some((p) => samePlot(p, to)))
    return next;
  return losing(next, false, data);
}

function onFact(s: MoveState, fact: MoveFact, data: MoveData): MoveState {
  if (fact.kind === 'island') {
    const next = { ...s, blocked: fact.blocked };
    if (next.keys !== null || fact.blocked.length > 0) return next;
    // Without repairs there is nothing to put first, and the keys need not wait.
    return repairsOnly(next) ? nothingToOffer(next, data) : withKeys(next, data);
  }
  const { instanceId } = fact;
  const next: MoveState = {
    ...s,
    places: { ...s.places, [instanceId]: fact.places },
    old: s.old.filter((id) => id !== instanceId),
  };
  if (repairsOnly(next) && wanted(next, instanceId)) {
    // The keys are shown already, or are late: this one goes last.
    if (next.keys === null) return next.waited ? withKeys(next, data) : next;
    if (!next.keys.includes(instanceId)) return { ...next, keys: [...next.keys, instanceId] };
  }
  if (s.done || s.writing || s.chosen?.instanceId !== instanceId) return next;
  const { to } = s;
  if (to) {
    const place = fact.places.find((p) => samePlot(p.plot, to));
    if (!place) return losing(next, true, data);
    if (s.limit === 'due' && !isRepair(place))
      return s.forBuilding === null ? leave(next, 'limit') : losing(next, true, data);
    const now: MoveState = s.limit === 'due' ? { ...next, limit: 'during' } : next;
    // What the move does for another building is new: the words on screen are said.
    return linesOf(now).join() === linesOf(s).join() ? now : saying(now);
  }
  if (s.lost) return offered(next).length === 0 ? exhausted(next, data) : next;
  return looking(next, data);
}

/** The places of the building in hand are known: the first one is shown. */
function looking(s: MoveState, data: MoveData): MoveState {
  const [first] = offered(s);
  const b = s.chosen && s.island.buildings[s.chosen.instanceId];
  if (!b) return choosing(s, data);
  if (!first) return saying({ ...s, ...none }, [whyNone(s)]);
  const next = { ...s, to: first.plot };
  return saying(next, [buildingName(b.buildingId), ...linesOf(next)]);
}

export function moveReducer(data: MoveData) {
  return (s: MoveState, e: MoveEvent): MoveState => {
    if (s.left) return s;
    switch (e.type) {
      case 'home':
        return leave(s, 'home');
      case 'island':
        return onIsland(s, e.island, data);
      case 'fact':
        return onFact(s, e.fact, data);
      case 'settled': {
        const next = { ...s, settled: true };
        if (s.done || s.writing) return next;
        if (s.limit === 'due') return leave(next, 'limit');
        if (s.chosen) return s.lost && offered(next).length === 0 ? exhausted(next, data) : next;
        if (noneWanted(next)) return nothingToOffer(next, data);
        return next.keys === null ? withKeys(next, data) : next;
      }
      case 'show': {
        const next = { ...s, waited: true };
        return s.keys !== null || noneWanted(next) ? next : withKeys(next, data);
      }
      case 'limit': {
        if (s.limit !== 'no') return s;
        // Nothing is shown yet: as if it had been opened after the limit.
        if (s.keys === null) return { ...s, limit: 'before' };
        const over: MoveState = { ...s, limit: 'during' };
        if (s.done || s.writing) return over;
        const place = lookedAt(s);
        if (!place || !isRepair(place)) return leave(over, 'limit');
        return s.old.includes(s.chosen?.instanceId ?? '') ? { ...s, limit: 'due' } : over;
      }
      case 'choose': {
        const b = s.island.buildings[e.instanceId];
        if (s.done || s.writing || s.to || s.lost || !b) return s;
        const next = { ...s, ...none, chosen: { instanceId: e.instanceId, from: b.plot } };
        const known = s.places[e.instanceId] && !(repairsOnly(s) && s.old.includes(e.instanceId));
        return known ? looking(next, data) : next;
      }
      case 'look': {
        const places = offered(s);
        if (!canLook(s) || s.done) return s;
        const at = places.findIndex((p) => s.to !== null && samePlot(p.plot, s.to));
        const n = places.length;
        const place = places[at < 0 ? (e.by > 0 ? 0 : n - 1) : (at + e.by + n) % n];
        const next = { ...s, to: place?.plot ?? null, lost: false };
        // The same words are not said again at every place: the speaker says them.
        return linesOf(next).join() === linesOf(s).join() ? next : saying(next);
      }
      case 'back':
        return s.done || !s.chosen ? s : choosing(s, data);
      case 'write':
        return canMove(s) && s.chosen && s.to
          ? { ...s, writing: { instanceId: s.chosen.instanceId, to: s.to } }
          : s;
      case 'failed':
        return s.writing ? choosing({ ...s, writing: null }, data, !s.chosen) : s;
      case 'wrote': {
        const { chosen, writing } = s;
        if (!writing) return s;
        const next = { ...s, writing: null };
        if (e.refusal === null)
          return saying({ ...next, ...none, done: { ...writing, away: e.away } });
        // The child has gone back meanwhile: there is nothing to explain.
        if (!chosen) return choosing(next, data, true);
        const { to } = writing;
        // Also when a sync has moved the building between the refusal and its answer.
        if (e.refusal === 'stale' || !standsStill(next)) return choosing(goingOn(next), data);
        // Not free any more: not offered again, whether the island is read again yet or not.
        const left = (s.places[chosen.instanceId] ?? []).filter((p) => !samePlot(p.plot, to));
        const places = { ...s.places, [chosen.instanceId]: left };
        return losing({ ...next, places }, s.settled, data);
      }
    }
  };
}

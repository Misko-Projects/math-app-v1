// foldIsland (02 §4.3): the shared island. A standing building is never un-built and its level
// never goes down; it moves for free (`moves.ts`). Two buildings never share a plot: a
// `building.placed` whose footprint overlaps a standing building does not apply, unless that one
// stands there only because it was moved and can go back. So of two placements made offline on the
// same plots the first by ts then id stands and the other is kept as displaced
// (`displacedPlacements`) for the app to tell its child, until that instance is placed again on
// free plots. Nobody lives in a displaced home: its residents leave, and none arrives, until it is
// built again. Decor positions are last-writer-wins by ts then id; the road keeps its maximum; rings unlock as their rules hold and never re-lock. Readings fixed by E02 are listed
// in 02 §4.3.

import type {
  AnyEventEnvelope,
  BuildingId,
  ChildId,
  GameData,
  IslandState,
  Recipe,
  UnlockRule,
} from '@number-island/shared';
import {
  FESTIVAL_ITEMS,
  type FestivalTrack,
  festivalCompleteStep,
  festivalStartStep,
  stepFestival,
} from './festival';
import {
  awaited,
  covered,
  foldMoves,
  type MovedBuilding,
  makeRoom,
  movesOf,
  settleWaiting,
  standsClear,
  type UnappliedMove,
  type WaitingMove,
} from './moves';
import { eventTime, isEvent, sameId, sortEvents } from './order';
import { own } from './records';
import { childKey, fromDeletedChild } from './tombstones';
import { evaluateUnlock, type UnlockFacts } from './unlock';

/** Private bookkeeping (02 §5.8 allows `_`-prefixed fields): events that arrived before their target. */
export type EngineIslandState = IslandState & {
  _upgrades?: Record<string, 2 | 3>;
  _giftsOpened?: string[];
  /** Pending gifts left for one child: gift id → that child's key (a tombstone takes them away). */
  _giftTo?: Record<string, string>;
  _reached?: Record<string, number>;
  /** The definition a milestone was first reached under, when its reach names one (#25 review). */
  _reachedAs?: Record<string, { ts: number; label: string; trigger: UnlockRule }>;
  /** Milestones the parent took down: a later `milestone.defined` or `.reached` never revives one. */
  _milestonesRemoved?: string[];
  _lastPlayDay?: string | null;
  /** The weekly event's item ids counted for the active occurrence (each once). */
  _festivalItems?: string[];
  /** A start of the next occurrence that sorted before the active one ended (`festival.ts`). */
  _festivalNext?: { festivalId: string; startedTs: number; occurrence: number };
  /**
   * Items of an occurrence whose start has not been folded yet (a tablet whose clock is behind
   * the one that started it): they count when that start arrives (festival.ts).
   */
  _festivalEarly?: { occurrence: number; itemId: string; childId: ChildId | null }[];
  /** Lower-case ids of tombstoned children (08 §4). */
  _deleted?: string[];
  /** Placements that lost their plots to an earlier one, by instance id. */
  _displaced?: Record<string, DisplacedPlacement>;
  /** The buildings a move put where they stand, by instance id (`moves.ts`). */
  _moved?: Record<string, MovedBuilding>;
  /** Clamped moves that wait for a building's placement, in fold order (`moves.ts`). */
  _waiting?: WaitingMove[];
  /** The moves that do not hold, by instance and device id (`unappliedMoves`). */
  _unapplied?: Record<string, UnappliedMove>;
};

/** A `building.placed` that did not apply because its plots were already built on. */
export interface DisplacedPlacement {
  buildingId: BuildingId;
  plot: [number, number];
  placedBy: ChildId | null;
  ts: number;
}

/** The placements that lost their plots, oldest first (ts, then instance id). */
export function displacedPlacements(
  state: EngineIslandState,
): (DisplacedPlacement & { instanceId: string })[] {
  return Object.entries(state._displaced ?? {})
    .map(([instanceId, d]) => ({ instanceId, ...d }))
    .sort((a, b) => a.ts - b.ts || (a.instanceId < b.instanceId ? -1 : 1));
}

export function initIsland(gameData: GameData): EngineIslandState {
  const state: EngineIslandState = {
    name: null,
    ringsUnlocked: 0,
    roadLength: 0,
    buildings: {},
    decor: {},
    residents: {},
    projects: {},
    festival: { active: null, completed: 0, daysOfPlaySinceLast: 0 },
    giftsPending: [],
    milestones: {},
  };
  return withRings(state, gameData);
}

/** The island facts unlock rules read (02 §5.8 UnlockRule), from an island state. */
export function islandFacts(state: IslandState): UnlockFacts {
  const buildings: Record<BuildingId, number> = {};
  for (const b of Object.values(state.buildings)) {
    buildings[b.buildingId] = Math.max(own(buildings, b.buildingId) ?? 0, b.level);
  }
  return {
    buildings,
    roadLength: state.roadLength,
    residentCount: Object.keys(state.residents).length,
  };
}

function withRings(state: EngineIslandState, gameData: GameData): EngineIslandState {
  const facts = islandFacts(state);
  let n = 0;
  for (const ring of gameData.island.rings) {
    if (!evaluateUnlock(ring.unlock, facts)) break;
    n += 1;
  }
  return n > state.ringsUnlocked ? { ...state, ringsUnlocked: n } : state;
}

const trackOf = (state: EngineIslandState): FestivalTrack => ({
  completed: state.festival.completed,
  active: state.festival.active?.occurrence ?? null,
  next: state._festivalNext?.occurrence ?? null,
});

const utcDay = (ts: number) => new Date(ts).toISOString().slice(0, 10);

const total = (r: Recipe) =>
  Object.values(r).reduce<number>((s, n) => s + (typeof n === 'number' && n > 0 ? n : 0), 0);

export function applyIslandEvent(
  state: EngineIslandState,
  e: AnyEventEnvelope,
  gameData: GameData,
): EngineIslandState {
  if (fromDeletedChild(state._deleted, e)) return state;
  const next = applyRaw(state, e, gameData);
  return next === state ? state : withRings(next, gameData);
}

function applyRaw(
  state: EngineIslandState,
  e: AnyEventEnvelope,
  gameData: GameData,
): EngineIslandState {
  if (isEvent(e, 'island.named')) return { ...state, name: e.payload.name };
  if (isEvent(e, 'road.extended')) {
    return e.payload.to > state.roadLength ? { ...state, roadLength: e.payload.to } : state;
  }
  if (isEvent(e, 'building.placed')) {
    const { instanceId, buildingId, plot } = e.payload;
    if (own(state.buildings, instanceId)) return state; // placed once
    const level = own(state._upgrades, instanceId) ?? 1;
    // Placed again on free plots (the app's instance id is the building's): no longer displaced.
    const { [instanceId]: _stood, ...displaced } = state._displaced ?? {};
    const standing = (on: EngineIslandState): EngineIslandState => ({
      ...on,
      ...(state._displaced ? { _displaced: displaced } : {}),
      buildings: {
        ...on.buildings,
        [instanceId]: {
          buildingId,
          plot: [plot[0], plot[1]],
          level,
          placedBy: e.childId,
          ts: eventTime(e),
        },
      },
    });
    if (awaited(state, instanceId)) {
      // A move the server put before this placement may take it to free plots at once: then it
      // does not matter what was built on these since.
      const moved = settleWaiting(standing(state), gameData);
      if (standsClear(moved, instanceId, gameData)) return moved;
    }
    const room = makeRoom(state, covered(gameData, buildingId, plot), gameData);
    if (room === null) {
      // Its plots are built on: the earlier placement stands (events fold in ts, then id order).
      // A resident whose arrival sorted before this placement (another device's clock) does not
      // stay in a home that does not stand.
      const residents = Object.fromEntries(
        Object.entries(state.residents).filter(([, r]) => r.homeInstanceId !== instanceId),
      );
      const lost: EngineIslandState = {
        ...state,
        residents,
        _displaced: {
          ...state._displaced,
          [instanceId]: {
            buildingId,
            plot: [plot[0], plot[1]],
            placedBy: e.childId,
            ts: eventTime(e),
          },
        },
      };
      return settleWaiting(lost, gameData);
    }
    return settleWaiting(standing(room), gameData);
  }
  const moves = movesOf(e);
  if (moves) return foldMoves(state, e, moves, gameData);
  if (isEvent(e, 'building.upgraded')) {
    const { instanceId, level } = e.payload;
    const b = own(state.buildings, instanceId);
    if (!b) {
      // The upgrade's clock ran ahead of the placement: keep it until the placement arrives.
      const prev = own(state._upgrades, instanceId) ?? 1;
      return level > prev
        ? { ...state, _upgrades: { ...state._upgrades, [instanceId]: level } }
        : state;
    }
    if (level <= b.level) return state;
    return { ...state, buildings: { ...state.buildings, [instanceId]: { ...b, level } } };
  }
  if (isEvent(e, 'decor.placed')) {
    const { instanceId, decorId, pos } = e.payload;
    return {
      ...state,
      decor: {
        ...state.decor,
        [instanceId]: { decorId, pos: [pos[0], pos[1]], placedBy: e.childId, ts: eventTime(e) },
      },
    };
  }
  if (isEvent(e, 'decor.moved')) {
    const d = own(state.decor, e.payload.instanceId);
    if (!d) return state;
    const pos = e.payload.pos;
    return {
      ...state,
      decor: {
        ...state.decor,
        [e.payload.instanceId]: { ...d, pos: [pos[0], pos[1]], ts: eventTime(e) },
      },
    };
  }
  if (isEvent(e, 'decor.removed')) {
    if (!own(state.decor, e.payload.instanceId)) return state;
    const { [e.payload.instanceId]: _gone, ...decor } = state.decor;
    return { ...state, decor };
  }
  if (isEvent(e, 'resident.arrived')) {
    if (own(state.residents, e.payload.residentId)) return state;
    // Nobody moves into a home that lost its plots: they arrive when it is built again.
    const home = e.payload.homeInstanceId;
    if (home !== null && own(state._displaced, home)) return state;
    return {
      ...state,
      residents: {
        ...state.residents,
        [e.payload.residentId]: {
          arrivedTs: eventTime(e),
          homeInstanceId: e.payload.homeInstanceId,
        },
      },
    };
  }
  if (isEvent(e, 'material.spent') && e.payload.purpose.kind === 'project') {
    const ref = e.payload.purpose.ref;
    const prev = own(state.projects, ref) ?? { contributed: {}, byChild: {} };
    const contributed: Recipe = { ...prev.contributed };
    for (const [m, n] of Object.entries(e.payload.materials)) {
      if (typeof n === 'number' && n > 0) contributed[m] = (own(contributed, m) ?? 0) + n;
    }
    const byChild = { ...prev.byChild };
    if (e.childId !== null) {
      const key = childKey(e.childId);
      byChild[key] = (own(byChild, key) ?? 0) + total(e.payload.materials);
    }
    return { ...state, projects: { ...state.projects, [ref]: { contributed, byChild } } };
  }
  if (isEvent(e, 'session.started')) {
    // Days of play (05 §7 festivals): distinct UTC days with a session, family-wide.
    const day = utcDay(eventTime(e));
    if (state._lastPlayDay === day) return state;
    return {
      ...state,
      _lastPlayDay: day,
      festival: { ...state.festival, daysOfPlaySinceLast: state.festival.daysOfPlaySinceLast + 1 },
    };
  }
  if (isEvent(e, 'festival.started')) {
    const occ = e.payload.occurrence;
    const step = festivalStartStep(trackOf(state), occ);
    if (step === 'start') {
      const occurrence = occ ?? state.festival.completed + 1;
      const active = { festivalId: e.payload.festivalId, startedTs: eventTime(e), occurrence };
      return takeEarly({
        ...state,
        _festivalItems: [],
        festival: { ...state.festival, active: { ...active, done: [] } },
      });
    }
    if (step === 'wait' && occ !== undefined) {
      return {
        ...state,
        _festivalNext: {
          festivalId: e.payload.festivalId,
          startedTs: eventTime(e),
          occurrence: occ,
        },
      };
    }
    return state;
  }
  if (isEvent(e, 'festival.item')) {
    // Each item once, for the active occurrence only, up to the event's total (festival.ts).
    const active = state.festival.active;
    const items = state._festivalItems ?? [];
    const early = state._festivalEarly ?? [];
    // An item of an occurrence still to start (its start sorts later: a tablet whose clock is
    // behind, by minutes or by whole events): it waits for it. Ten per occurrence are enough, and
    // only occurrences within a year of weekly events are kept (the buffer stays bounded).
    const current = active === null ? state.festival.completed : active.occurrence;
    if (e.payload.occurrence > current) {
      const occ = e.payload.occurrence;
      if (
        occ > current + EARLY_OCCURRENCES ||
        early.some((x) => x.itemId === e.payload.itemId) ||
        early.filter((x) => x.occurrence === occ).length >= FESTIVAL_ITEMS
      )
        return state;
      return {
        ...state,
        _festivalEarly: [
          ...early,
          { occurrence: e.payload.occurrence, itemId: e.payload.itemId, childId: e.childId },
        ],
      };
    }
    if (
      active === null ||
      e.payload.occurrence !== active.occurrence ||
      active.done.length >= FESTIVAL_ITEMS ||
      items.includes(e.payload.itemId)
    ) {
      return state;
    }
    return {
      ...state,
      _festivalItems: [...items, e.payload.itemId],
      festival: { ...state.festival, active: { ...active, done: [...active.done, e.childId] } },
    };
  }
  if (isEvent(e, 'festival.completed')) {
    const t = trackOf(state);
    const step = festivalCompleteStep(t, e.payload.occurrence);
    if (step !== 'complete') return state;
    const after = stepFestival(t, step, e.payload.occurrence);
    const next = state._festivalNext;
    const { _festivalNext: _n, ...rest } = state;
    // Days of play restart: a session later on the same day counts as the first day since.
    return takeEarly({
      ...rest,
      _lastPlayDay: null,
      _festivalItems: [],
      festival: {
        active:
          after.active !== null && next !== undefined
            ? {
                festivalId: next.festivalId,
                startedTs: next.startedTs,
                occurrence: next.occurrence,
                done: [],
              }
            : null,
        completed: after.completed,
        daysOfPlaySinceLast: 0,
      },
    });
  }
  if (isEvent(e, 'gift.left')) {
    const id = e.payload.giftId;
    if (state.giftsPending.includes(id) || state._giftsOpened?.includes(id)) return state;
    const to = e.payload.toChildId === null ? null : childKey(e.payload.toChildId);
    // A gift for a child who was removed waits for no one (in either order: see forgetChild).
    if (to !== null && state._deleted?.includes(to)) return state;
    return {
      ...state,
      giftsPending: [...state.giftsPending, id],
      ...(to !== null ? { _giftTo: { ...state._giftTo, [id]: to } } : {}),
    };
  }
  if (isEvent(e, 'gift.opened')) {
    const id = e.payload.giftId;
    if (state._giftsOpened?.includes(id)) return state;
    return withoutGiftTo(
      {
        ...state,
        giftsPending: state.giftsPending.filter((g) => g !== id),
        _giftsOpened: [...(state._giftsOpened ?? []), id],
      },
      (gift) => gift === id,
    );
  }
  if (isEvent(e, 'milestone.removed')) {
    const id = e.payload.milestoneId;
    if (state._milestonesRemoved?.includes(id)) return state;
    const milestones = { ...state.milestones };
    delete milestones[id];
    return {
      ...state,
      milestones,
      _milestonesRemoved: [...(state._milestonesRemoved ?? []), id],
    };
  }
  if (
    (isEvent(e, 'milestone.defined') || isEvent(e, 'milestone.reached')) &&
    state._milestonesRemoved?.includes(e.payload.milestoneId)
  ) {
    return state;
  }
  if (isEvent(e, 'milestone.defined')) {
    const { milestoneId } = e.payload;
    const reachedTs =
      own(state.milestones, milestoneId)?.reachedTs ?? own(state._reached, milestoneId) ?? null;
    // Reached under a definition it names: an edit made where the reach was not yet known never
    // renames what the child earned.
    const as = own(state._reachedAs, milestoneId);
    const { label, trigger } = as ?? e.payload;
    return {
      ...state,
      milestones: { ...state.milestones, [milestoneId]: { label, trigger, reachedTs } },
    };
  }
  if (isEvent(e, 'milestone.reached')) {
    const id = e.payload.milestoneId;
    const ts = eventTime(e);
    // The earliest reach that names its definition decides the label and trigger, in any order.
    let next = state;
    const { label, trigger } = e.payload;
    const had = own(state._reachedAs, id);
    if (label !== undefined && trigger !== undefined && (had === undefined || ts < had.ts)) {
      const m = own(state.milestones, id);
      next = {
        ...state,
        _reachedAs: { ...state._reachedAs, [id]: { ts, label, trigger } },
        ...(m ? { milestones: { ...state.milestones, [id]: { ...m, label, trigger } } } : {}),
      };
    }
    const m = own(next.milestones, id);
    // The earliest reach is kept whatever order two tablets' reaches arrive in.
    if (m) {
      if (m.reachedTs !== null && m.reachedTs <= ts) return next;
      return {
        ...next,
        milestones: { ...next.milestones, [id]: { ...m, reachedTs: ts } },
      };
    }
    const seen = own(next._reached, id);
    if (seen !== undefined && seen <= ts) return next;
    return { ...next, _reached: { ...next._reached, [id]: ts } };
  }
  if (isEvent(e, 'child.deleted'))
    return settleWaiting(forgetChild(state, e.payload.childId), gameData, true);
  return state;
}

/** How many occurrences ahead an early item may be and still wait for its start. */
const EARLY_OCCURRENCES = 52;

/**
 * After a start (or a completion that promoted a waiting start): the early items of the occurrence
 * now active count, in their order, once each, up to the total; those of finished occurrences go.
 */
function takeEarly(state: EngineIslandState): EngineIslandState {
  const early = state._festivalEarly;
  if (!early || early.length === 0) return state;
  const active = state.festival.active;
  const now = active?.occurrence ?? state.festival.completed + 1;
  let items = state._festivalItems ?? [];
  let done = active?.done ?? [];
  if (active) {
    for (const x of early) {
      if (x.occurrence !== active.occurrence || done.length >= FESTIVAL_ITEMS) continue;
      if (items.includes(x.itemId)) continue;
      items = [...items, x.itemId];
      done = [...done, x.childId];
    }
  }
  const keep = early.filter((x) => x.occurrence > (active ? active.occurrence : now - 1));
  const { _festivalEarly: _e, ...rest } = state;
  return {
    ...rest,
    ...(keep.length > 0 ? { _festivalEarly: keep } : {}),
    _festivalItems: items,
    festival: { ...state.festival, active: active ? { ...active, done } : null },
  };
}

/** A tombstone keeps the shared island but drops the deleted child's attributions (08 §4). */
/** The state with the named gifts that `drop` matches forgotten (no `_giftTo` key once empty). */
function withoutGiftTo(
  state: EngineIslandState,
  drop: (giftId: string) => boolean,
): EngineIslandState {
  if (!state._giftTo) return state;
  const kept = Object.entries(state._giftTo).filter(([id]) => !drop(id));
  if (kept.length === Object.keys(state._giftTo).length) return state;
  const { _giftTo: _all, ...rest } = state;
  return kept.length > 0 ? { ...rest, _giftTo: Object.fromEntries(kept) } : rest;
}

function forgetChild(state: EngineIslandState, childId: ChildId): EngineIslandState {
  const key = childKey(childId);
  if (state._deleted?.includes(key)) return state;
  const buildings = Object.fromEntries(
    Object.entries(state.buildings).map(([k, b]) => [
      k,
      sameId(b.placedBy, childId) ? { ...b, placedBy: null } : b,
    ]),
  );
  const decor = Object.fromEntries(
    Object.entries(state.decor).map(([k, d]) => [
      k,
      sameId(d.placedBy, childId) ? { ...d, placedBy: null } : d,
    ]),
  );
  const projects = Object.fromEntries(
    Object.entries(state.projects).map(([k, p]) => {
      const { [key]: _gone, ...byChild } = p.byChild;
      return [k, { ...p, byChild }];
    }),
  );
  const deleted = [...(state._deleted ?? []), key].sort();
  const active = state.festival.active;
  const festival = active
    ? {
        ...state.festival,
        active: {
          ...active,
          done: active.done.map((c) => (c !== null && sameId(c, childId) ? null : c)),
        },
      }
    : state.festival;
  const next: EngineIslandState = {
    ...state,
    buildings,
    decor,
    projects,
    festival,
    _deleted: deleted,
  };
  if (state._festivalEarly) {
    next._festivalEarly = state._festivalEarly.map((x) =>
      x.childId !== null && sameId(x.childId, childId) ? { ...x, childId: null } : x,
    );
  }
  if (state._giftTo) {
    // A gift waiting for this child alone waits for no one now.
    const gone = new Set(
      Object.entries(state._giftTo)
        .filter(([, to]) => to === key)
        .map(([id]) => id),
    );
    if (gone.size > 0) {
      next.giftsPending = state.giftsPending.filter((g) => !gone.has(g));
      const kept = withoutGiftTo(next, (gift) => gone.has(gift))._giftTo;
      if (kept) next._giftTo = kept;
      else delete next._giftTo;
    }
  }
  if (state._displaced) {
    // A displaced placement is only a message for its child: it goes with the child.
    next._displaced = Object.fromEntries(
      Object.entries(state._displaced).filter(([, d]) => !sameId(d.placedBy, childId)),
    );
  }
  return next;
}

export function foldIsland(
  events: readonly AnyEventEnvelope[],
  gameData: GameData,
): EngineIslandState {
  let state = initIsland(gameData);
  for (const e of sortEvents(events)) state = applyIslandEvent(state, e, gameData);
  return state;
}

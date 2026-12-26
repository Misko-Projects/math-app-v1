// Moving buildings (02 §4.3 "Moving a building"; #358): how `building.moved` applies to the island
// fold, and how a moved building makes room for one that is placed.
//
// - One event moves one building or several, all of them or none. What counts is that their plots
//   are clear once all of them have moved, so two buildings may swap plots.
// - The last move wins.
// - A move is free and a placement is paid for, so a placement beats a move: a building that
//   stands on its plots only because it was moved there goes back. A tablet that does not know
//   moves (an older version) sees that building there anyway.
// - A tablet whose clock was more than a day ahead gets the server's time (08 §4), so its move can
//   sort before the placement it follows. Such a move waits for the placement.

import {
  type AnyEventEnvelope,
  type BuildingId,
  type BuildingMove,
  eventSchemas,
  type GameData,
  type Plot,
} from '@number-island/shared';
import type { EngineIslandState } from './island';
import { eventTime, writtenAt } from './order';
import { own } from './records';

interface MoveOrigin {
  eventId: string;
  deviceId: string;
  ts: number;
}

/** A standing building and the move that put it there. */
export interface MovedBuilding extends MoveOrigin {
  /** Where it was placed: where a tablet that does not know moves shows it. */
  placed: Plot;
  /** Where it stood before that move. */
  last: Plot;
}

/** A clamped move whose building is not placed yet in fold order. */
export interface EarlyMove extends MoveOrigin {
  to: Plot;
  /** When its tablet wrote it. */
  written: number;
}

/** The building an early move put on its plots, from where it was placed. */
export const movedBy = (
  { eventId, deviceId, ts }: EarlyMove,
  [x, y]: readonly [number, number],
): MovedBuilding => ({ eventId, deviceId, ts, placed: [x, y], last: [x, y] });

/** A move that does not hold, for the tablet that wrote it to explain. */
export interface UnappliedMove extends MoveOrigin {
  instanceId: string;
  /** `taken`: another building has the plots. `moved`: another tablet moved it, unaware of this. */
  why: 'taken' | 'moved';
}

const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The moves that do not hold, oldest first: at most one for each building and device. */
export function unappliedMoves(state: EngineIslandState): UnappliedMove[] {
  return Object.values(state._unapplied ?? {}).sort(
    (a, b) => a.ts - b.ts || byId(a.eventId, b.eventId) || byId(a.instanceId, b.instanceId),
  );
}

/** Every plot a building covers from its top-left plot; a building the data lacks covers one. */
export function covered(
  gameData: GameData,
  buildingId: BuildingId,
  plot: readonly number[],
): string[] {
  const [w, h] = gameData.buildings.find((b) => b.id === buildingId)?.footprint ?? [1, 1];
  const [x = 0, y = 0] = plot;
  const out: string[] = [];
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) out.push(`${x + dx},${y + dy}`);
  return out;
}

/** The plots of every building but the `lifted` ones. */
const takenBy = (
  { buildings }: EngineIslandState,
  gameData: GameData,
  lifted: readonly string[],
): Set<string> =>
  new Set(
    Object.entries(buildings).flatMap(([id, b]) =>
      lifted.includes(id) ? [] : covered(gameData, b.buildingId, b.plot),
    ),
  );

const samePlot = (a: Plot, b: Plot) => a[0] === b[0] && a[1] === b[1];
const noteKey = (instanceId: string, deviceId: string) => `${instanceId}|${deviceId}`;
const noteOf = (
  instanceId: string,
  { eventId, deviceId, ts }: MoveOrigin,
  why: UnappliedMove['why'],
) => ({ [noteKey(instanceId, deviceId)]: { instanceId, eventId, deviceId, ts, why } });

/**
 * The moves of a `building.moved`; null for any other event, and for one that breaks the schema: a
 * version that did not know the type took any payload, and a stored log is not validated again.
 */
export function movesOf(e: AnyEventEnvelope): BuildingMove[] | null {
  if (e.type !== 'building.moved' || e.childId !== null) return null;
  return eventSchemas['building.moved'].safeParse(e.payload).data?.moves ?? null;
}

export function applyMoves(
  state: EngineIslandState,
  e: AnyEventEnvelope,
  all: readonly BuildingMove[],
  gameData: GameData,
): EngineIslandState {
  // A building without a placement so far (its child was removed, and the log purged: 08 §4) is
  // left out and the others move. One that lost its plots waits for new ones: nothing moves.
  const lost = (id: string) => own(state._displaced, id) !== undefined;
  const moves = all.filter((m) => own(state.buildings, m.instanceId) || lost(m.instanceId));
  const origin: MoveOrigin = { eventId: e.id, deviceId: e.deviceId, ts: eventTime(e) };
  if (e.clientTs !== undefined) {
    const _early = { ...state._early };
    for (const m of all)
      if (!moves.includes(m))
        _early[m.instanceId] = { ...origin, to: [m.to[0], m.to[1]], written: writtenAt(e) };
    if (moves.length < all.length) state = { ...state, _early };
  }
  if (moves.length === 0) return state;
  const ids = moves.map((m) => m.instanceId);

  const taken = takenBy(state, gameData, ids);
  let clear = true;
  for (const { instanceId, to } of moves) {
    const b = own(state.buildings, instanceId);
    if (!b) clear = false;
    else {
      for (const plot of covered(gameData, b.buildingId, to)) {
        if (taken.has(plot)) clear = false;
        taken.add(plot);
      }
    }
  }
  if (!clear) {
    const notes = ids.map((id) => noteOf(id, origin, 'taken'));
    return { ...state, _unapplied: Object.assign({}, state._unapplied, ...notes) };
  }

  let { buildings, _moved } = state;
  const _unapplied = { ...state._unapplied };
  for (const { instanceId, from, to } of moves) {
    const b = own(state.buildings, instanceId);
    if (!b) continue;
    delete _unapplied[noteKey(instanceId, e.deviceId)];
    if (samePlot(b.plot, to)) continue;
    const before = own(_moved, instanceId);
    if (before && before.deviceId !== e.deviceId && !samePlot(from, b.plot))
      Object.assign(_unapplied, noteOf(instanceId, before, 'moved'));
    buildings = { ...buildings, [instanceId]: { ...b, plot: [to[0], to[1]] } };
    const placed = before?.placed ?? b.plot;
    _moved = { ..._moved, [instanceId]: { ...origin, placed, last: b.plot } };
  }
  return { ...state, buildings, ...(_moved ? { _moved } : {}), _unapplied };
}

/**
 * For a placement: the state without the move that waited for this building, and that move when it
 * was written after the placement and its plots are free. When they are not, it is noted.
 */
export function takeEarlyMove(
  state: EngineIslandState,
  e: AnyEventEnvelope,
  { instanceId, buildingId }: { instanceId: string; buildingId: BuildingId },
  gameData: GameData,
): { state: EngineIslandState; early: EarlyMove | null } {
  const early = own(state._early, instanceId);
  if (!early) return { state, early: null };
  const { [instanceId]: _taken, ..._early } = state._early ?? {};
  const rest = { ...state, _early };
  // One of a building that was here before (its child was removed, and the log purged).
  if (early.written < writtenAt(e)) return { state: rest, early: null };
  const taken = takenBy(state, gameData, []);
  if (covered(gameData, buildingId, early.to).some((p) => taken.has(p))) {
    const _unapplied = { ...state._unapplied, ...noteOf(instanceId, early, 'taken') };
    return { state: { ...rest, _unapplied }, early: null };
  }
  return { state: rest, early };
}

/**
 * The island with the `wanted` plots clear for a building that is placed there: whatever stands on
 * them only because it was moved goes back to the plot it left last or, when that is taken, to the
 * one it was placed on. Of several, the first by id gets its last plot if the others then still
 * have one. Null when a building there was not moved, or they cannot all go back.
 */
export function makeRoom(
  state: EngineIslandState,
  wanted: readonly string[],
  gameData: GameData,
): EngineIslandState | null {
  const inTheWay = Object.entries(state.buildings)
    .filter(([, b]) => covered(gameData, b.buildingId, b.plot).some((p) => wanted.includes(p)))
    .sort(([a], [b]) => byId(a, b));
  if (inTheWay.length === 0) return state;
  const lifted = inTheWay.map(([id]) => id);
  const taken = takenBy(state, gameData, lifted);
  for (const p of wanted) taken.add(p);

  /** A plot to go back to for each building from the `i`th on, none on another's. */
  const backs = (i: number, used: ReadonlySet<string>): Plot[] | null => {
    const [id, b] = inTheWay[i] ?? [];
    if (id === undefined || !b) return [];
    const move = own(state._moved, id);
    // Moved back to where it was placed: it stands there by its placement.
    if (!move || samePlot(b.plot, move.placed)) return null;
    for (const plot of [move.last, move.placed]) {
      const plots = covered(gameData, b.buildingId, plot);
      if (plots.some((p) => used.has(p))) continue;
      const rest = backs(i + 1, new Set([...used, ...plots]));
      if (rest) return [plot, ...rest];
    }
    return null;
  };
  const found = backs(0, taken);
  if (!found) return null;

  let { buildings } = state;
  let _moved = state._moved ?? {};
  const _unapplied = { ...state._unapplied };
  inTheWay.forEach(([id, b], i) => {
    const [move, plot] = [own(state._moved, id), found[i]];
    if (!move || !plot) return;
    buildings = { ...buildings, [id]: { ...b, plot } };
    const { [id]: _back, ...others } = _moved;
    const home = samePlot(plot, move.placed);
    _moved = home ? others : { ...others, [id]: { ...move, last: move.placed } };
    Object.assign(_unapplied, noteOf(id, move, 'taken'));
  });
  return { ...state, buildings, _moved, _unapplied };
}

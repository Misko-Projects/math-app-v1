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
import { eventTime } from './order';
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

/** A clamped move that names a building which is not placed yet in fold order. */
export interface WaitingMove extends MoveOrigin {
  moves: BuildingMove[];
}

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

/** Neither standing nor displaced: the log has no placement of it so far. */
const absent = (state: EngineIslandState, instanceId: string) =>
  !own(state.buildings, instanceId) && !own(state._displaced, instanceId);

/**
 * A `building.moved` in the fold. One the server clamped waits for every building it names: the
 * whole of it, so that it applies by the same rules as any other. Not once a child was removed:
 * then the placement may be gone for good (the log is purged, 08 §4), and another child's
 * building with the same id is not the one that was moved.
 */
export function foldMoves(
  state: EngineIslandState,
  e: AnyEventEnvelope,
  moves: BuildingMove[],
  gameData: GameData,
): EngineIslandState {
  const move = { eventId: e.id, deviceId: e.deviceId, ts: eventTime(e), moves };
  if (
    e.clientTs !== undefined &&
    !state._deleted?.length &&
    moves.some((m) => absent(state, m.instanceId))
  )
    return { ...state, _waiting: [...(state._waiting ?? []), move] };
  return applyMoves(state, move, gameData);
}

/** Whether a move waits for this building. */
export const awaited = (state: EngineIslandState, instanceId: string): boolean =>
  !!state._waiting?.some((w) => w.moves.some((m) => m.instanceId === instanceId));

/**
 * Applies, in fold order, the waiting moves whose buildings are all placed now; `all` applies the
 * others too, without the buildings that never came. One that names a building which was moved
 * after it in the meantime is noted: the last move wins.
 */
export function settleWaiting(
  start: EngineIslandState,
  gameData: GameData,
  all = false,
): EngineIslandState {
  let state = start;
  const still: WaitingMove[] = [];
  for (const w of start._waiting ?? []) {
    if (!all && w.moves.some((m) => absent(state, m.instanceId))) {
      still.push(w);
      continue;
    }
    const later = w.moves.some(({ instanceId }) => {
      const last = own(state._moved, instanceId);
      return last && (last.ts - w.ts || byId(last.eventId, w.eventId)) > 0;
    });
    if (later) {
      const notes = w.moves.map((m) => noteOf(m.instanceId, w, 'moved'));
      state = { ...state, _unapplied: Object.assign({}, state._unapplied, ...notes) };
    } else state = applyMoves(state, w, gameData);
  }
  return start._waiting ? { ...state, _waiting: still } : state;
}

function applyMoves(
  state: EngineIslandState,
  { moves: all, eventId, deviceId, ts }: WaitingMove,
  gameData: GameData,
): EngineIslandState {
  // A building without a placement so far (its child was removed, and the log purged: 08 §4) is
  // left out and the others move. One that lost its plots waits for new ones: nothing moves.
  const moves = all.filter((m) => !absent(state, m.instanceId));
  if (moves.length === 0) return state;
  const origin: MoveOrigin = { eventId, deviceId, ts };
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
    delete _unapplied[noteKey(instanceId, deviceId)];
    if (samePlot(b.plot, to)) continue;
    const before = own(_moved, instanceId);
    if (before && before.deviceId !== deviceId && !samePlot(from, b.plot))
      Object.assign(_unapplied, noteOf(instanceId, before, 'moved'));
    buildings = { ...buildings, [instanceId]: { ...b, plot: [to[0], to[1]] } };
    const placed = before?.placed ?? b.plot;
    _moved = { ..._moved, [instanceId]: { ...origin, placed, last: b.plot } };
  }
  return { ...state, buildings, ...(_moved ? { _moved } : {}), _unapplied };
}

/** Whether no other building stands on this one's plots. */
export function standsClear(
  state: EngineIslandState,
  instanceId: string,
  gameData: GameData,
): boolean {
  const b = own(state.buildings, instanceId);
  if (!b) return false;
  const taken = takenBy(state, gameData, [instanceId]);
  return !covered(gameData, b.buildingId, b.plot).some((p) => taken.has(p));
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

// One order for the home's moments (#25; 05 §5, §7): the arrival card, the mastery moment and the
// full-jar moment, the end of the weekly event, a grown-up's gift and treasure chest. Never two at
// once, and never while the home is not free (a sheet, placing, construction, the stone walk, the
// book, a first-run moment). Each card is spoken once; the timed ones last 4 s at most or one tap.
//
// The gift and the chest (#25 slice 4) are KEPT: a gift opens on the child's own tap (rank 0, so it
// comes before anything waiting), and a chest that opened waits for the next free home. Neither is
// dropped or counted by the per-request limit below: they are the grown-up's, not the request's.
//
// After one request a child sees at most MAX_AFTER_REQUEST cards: from the moment the request's
// result is back until the queue first runs empty, the best-ranked are shown and the rest are
// dropped silently (they are already in their place: the book, the jar). A dropped card
// never comes back. Outside that window (a building the child places on the home) cards simply
// wait their turn. What another request brings late (`handover.ts`) while the window is open shares
// it: the same two cards, and no second mastery or full-jar card. The window stays open while such
// a result waits or its cards are being read. A mastery is never dropped: it ranks first among a
// request's own cards, and one that comes late shows even after two others, for a child sees it
// nowhere else (its badge is on the grown-ups' page).

import type { ResidentId, SkillId } from '@number-island/shared';
import { useCallback, useEffect, useState } from 'react';

export type HomeMoment =
  | { kind: 'mastery'; skills: SkillId[]; workshopId: string }
  | { kind: 'jar-full'; places: number; shells: number }
  | { kind: 'arrival'; ids: ResidentId[] }
  /** The family finished its weekly event (#25 slice 3): its `occurrence`, shown once per child. */
  | { kind: 'festival-done'; occurrence: number }
  /** The child tapped a waiting gift (#25 slice 4). */
  | { kind: 'gift'; giftId: string }
  /** A grown-up's milestone was reached: its chest opens (#25 slice 4). */
  | { kind: 'milestone'; milestoneId: string };

export type MomentKind = HomeMoment['kind'];

/**
 * The order moments are shown in. Lower goes first. A gift the child taps opens before anything
 * waiting; then the child's own learning; then a grown-up's treat; then the week and the island.
 */
export const MOMENT_RANK: Record<MomentKind, number> = {
  gift: 0,
  mastery: 1,
  milestone: 2,
  'jar-full': 3,
  'festival-done': 4,
  arrival: 5,
};

/** Moments the per-request limit does not count. */
const TREAT = (m: HomeMoment) => m.kind === 'gift' || m.kind === 'milestone';
/** Moments it never drops. */
const KEPT = (m: HomeMoment) => TREAT(m) || m.kind === 'mastery';

export const MAX_AFTER_REQUEST = 2;

/** Puts `m` into `queue` by rank (a stable sort: equal ranks keep their order). */
export function enqueue(queue: readonly HomeMoment[], m: HomeMoment): HomeMoment[] {
  const at = queue.findIndex((q) => MOMENT_RANK[q.kind] > MOMENT_RANK[m.kind]);
  return at === -1 ? [...queue, m] : [...queue.slice(0, at), m, ...queue.slice(at)];
}

export interface MomentQueueState {
  queue: HomeMoment[];
  current: HomeMoment | null;
  /** Cards shown since a request's result came back; null outside that window. */
  shownAfterRequest: number | null;
  /** The kinds of card brought in that window. */
  brought: readonly MomentKind[];
}

export const initialMoments: MomentQueueState = {
  queue: [],
  current: null,
  shownAfterRequest: null,
  brought: [],
};

/** A request's result is back: its window opens with the moments it brought, or it joins the open one. */
export function requestReturned(
  s: MomentQueueState,
  brought: readonly HomeMoment[],
): MomentQueueState {
  const kinds = new Set(s.shownAfterRequest === null ? [] : s.brought);
  // One card of a kind (each treat is its own).
  const news = brought.filter((m) => {
    const again = !TREAT(m) && kinds.has(m.kind);
    kinds.add(m.kind);
    return !again;
  });
  return {
    ...s,
    queue: news.reduce(enqueue, s.queue),
    shownAfterRequest: s.shownAfterRequest ?? 0,
    brought: [...kinds],
  };
}

/**
 * A moment joins the queue, unless the same one (kind and what it shows) already shows or waits:
 * never shown twice.
 */
export function added(s: MomentQueueState, m: HomeMoment): MomentQueueState {
  const k = JSON.stringify(m);
  if (JSON.stringify(s.current) === k || s.queue.some((q) => JSON.stringify(q) === k)) return s;
  return { ...s, queue: enqueue(s.queue, m) };
}

/**
 * The home is free and nothing shows: the next card, or the window closes, unless something late
 * is still `expected` in it.
 */
export function next(s: MomentQueueState, expected = false): MomentQueueState {
  if (s.current !== null) return s;
  const limited = s.shownAfterRequest !== null && s.shownAfterRequest >= MAX_AFTER_REQUEST;
  // Past the limit, what the request brought is dropped: it is already in its place.
  const queue = limited ? s.queue.filter(KEPT) : s.queue;
  const [first, ...rest] = queue;
  if (!first) {
    if (!expected) return { ...s, queue: [], shownAfterRequest: null };
    return s.queue.length === 0 ? s : { ...s, queue: [] };
  }
  return {
    ...s,
    queue: rest,
    current: first,
    shownAfterRequest:
      s.shownAfterRequest === null || TREAT(first) ? s.shownAfterRequest : s.shownAfterRequest + 1,
  };
}

export function closed(s: MomentQueueState): MomentQueueState {
  return { ...s, current: null };
}

/** What a request's result brought, and what it was read `from`: it joins the queue once. */
export interface Returned<From> {
  from: From;
  moments: HomeMoment[];
}

/**
 * The queue on the home. `free` says whether a card may show now; `returned` is the result of the
 * request the child just finished (its moments, once for what they were read from), or null.
 */
export function useHomeMoments<From>(
  free: boolean,
  returned: Returned<From> | null,
  /** True the first time these moments are taken (the hub remembers it across visits). */
  claim: (from: From) => boolean,
  /** Another result waits, or its cards are being read: an open window stays open for them. */
  expected = false,
): {
  current: HomeMoment | null;
  pending: boolean;
  /** A card shows, waits, or may still come (a result whose cards are not in the queue yet). */
  due: boolean;
  add: (m: HomeMoment) => void;
  close: () => void;
} {
  const [s, setS] = useState<MomentQueueState>(initialMoments);
  /** The last result whose cards joined the queue (if it brought any). */
  const [joined, setJoined] = useState<Returned<From> | null>(null);
  useEffect(() => {
    setJoined(returned);
    if (!returned || !claim(returned.from)) return;
    setS((x) => requestReturned(x, returned.moments));
  }, [returned, claim]);
  useEffect(() => {
    if (free && s.current === null && (s.queue.length > 0 || s.shownAfterRequest !== null))
      setS((x) => next(x, expected));
  }, [free, s, expected]);
  const pending = s.current !== null || s.queue.length > 0;
  return {
    current: s.current,
    pending,
    due: pending || expected || joined !== returned,
    add: useCallback((m: HomeMoment) => setS((x) => added(x, m)), []),
    close: useCallback(() => setS(closed), []),
  };
}

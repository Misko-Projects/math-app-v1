// Asking for AI's wording of last week's summary (07 §5), from the parent area only. It is asked
// when a parent opens the Overview for a child, the switch is on, last week had play and this
// tablet has no reply saved for the same numbers. Never in the background, never for the current
// week. The reply is kept on this tablet (localStorage, the parent chunk's own store) per child and
// week; a `null` answer is kept for an hour so a failing server is not asked on every visit.

import {
  type ChildId,
  type Grade,
  type ParentSummary,
  type ParentSummaryRequest,
  parentSummarySchema,
} from '@number-island/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  forgetSavedSummaries,
  savedSummaryKey as keyOf,
  SAVED_SUMMARY_PREFIX as PREFIX,
} from '../../data/savedSummaries';
import { AGE_BAND } from '../../runner/childContext';
import type { ParentApi } from '../api';
import type { WeekStats } from './week';

/** How long a "no AI version" answer is kept before the server is asked again. */
export const NULL_KEEP_MS = 60 * 60 * 1000;
/** Saved replies kept on this tablet, newest first. */
export const SAVED_MAX = 24;

/** The request for a week: numbers and content ids only (no name, no id of the child). */
export function summaryRequest(stats: WeekStats, grade: Grade): ParentSummaryRequest {
  return {
    ageBand: AGE_BAND[grade],
    grade,
    weekStart: stats.weekStart,
    skillsMastered: stats.mastered.slice(0, 100),
    skillsInProgress: stats.inProgress.slice(0, 100),
    upcomingSkills: stats.upcoming.slice(0, 100),
    misconceptions: stats.misconceptions
      .slice(0, 32)
      .map((m) => ({ id: m.id, count: Math.min(500, m.count) })),
    minutes: Math.min(1440, Math.max(0, Math.round(stats.minutes))),
    accuracyBand: stats.accuracy ?? 'medium',
    mathDensity: Math.min(1, Math.max(0, Math.round(stats.mathDensity * 100) / 100)),
  };
}

interface Saved {
  request: string;
  summary: ParentSummary | null;
  at: number;
  /** For a "no AI version" answer: this tablet's last sync when the request was sent (`syncState.lastSyncAt`). */
  syncAt?: number | null;
  /** For a "no AI version" answer: how many times it was asked again after a new sync. */
  retries?: number;
}

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readSaved(childId: ChildId, weekStart: string): Saved | null {
  try {
    const raw = storage()?.getItem(keyOf(childId, weekStart));
    if (!raw) return null;
    const v = JSON.parse(raw) as Saved;
    if (typeof v.request !== 'string' || typeof v.at !== 'number') return null;
    if (v.summary !== null && !parentSummarySchema.safeParse(v.summary).success) return null;
    return v;
  } catch {
    return null;
  }
}

export function writeSaved(childId: ChildId, weekStart: string, saved: Saved): void {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(keyOf(childId, weekStart), JSON.stringify(saved));
    // Keep the newest few: old weeks are never shown again.
    const keys: { key: string; at: number }[] = [];
    for (let i = 0; i < s.length; i++) {
      const key = s.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      try {
        keys.push({ key, at: (JSON.parse(s.getItem(key) ?? '{}') as Saved).at ?? 0 });
      } catch {
        keys.push({ key, at: 0 });
      }
    }
    keys.sort((a, b) => b.at - a.at);
    for (const old of keys.slice(SAVED_MAX)) s.removeItem(old.key);
  } catch {
    // A full or refused storage only means asking again next time.
  }
}

/** Forgets every saved reply (the switch turned off). */
export function clearSaved(): void {
  forgetSavedSummaries();
}

export type AiSummaryState =
  | { kind: 'off' }
  | { kind: 'asking' }
  | { kind: 'none' }
  | { kind: 'ai'; summary: ParentSummary };

/**
 * How many new syncs a "no AI version" answer is asked again after. The switch is written before
 * the request is sent, and syncs run one at a time: the first to finish after the request was sent
 * may have started before the switch, and the second started after the first finished, so it
 * carries the switch.
 */
export const NULL_RETRIES = 2;

/**
 * A saved reply still good for these numbers at `now`, or undefined to ask. A "no AI version"
 * answer is asked again after each new sync, up to NULL_RETRIES times: a switch just turned on may
 * not have reached the server when the Overview first asked.
 */
export function savedFor(
  saved: Saved | null,
  request: string,
  now: number,
  syncedAt: number | null = null,
): AiSummaryState | undefined {
  if (!saved || saved.request !== request) return undefined;
  if (saved.summary) return { kind: 'ai', summary: saved.summary };
  const retries = saved.retries ?? 0;
  if (retries < NULL_RETRIES && syncedAt !== null && syncedAt !== (saved.syncAt ?? null)) {
    return undefined;
  }
  return now - saved.at < NULL_KEEP_MS ? { kind: 'none' } : undefined;
}

export function useWeeklySummary(args: {
  api: ParentApi;
  childId: ChildId | null;
  grade: Grade | null;
  stats: WeekStats | null;
  /** `ai.parentSummary`, the family's synced switch. */
  enabled: boolean;
  now: () => number;
  /** This tablet's last successful sync (`syncState.lastSyncAt`). */
  syncedAt?: number | null;
}): AiSummaryState {
  const { api, childId, grade, stats, enabled, now } = args;
  const syncedAt = args.syncedAt ?? null;
  const syncedRef = useRef(syncedAt);
  syncedRef.current = syncedAt;
  // The request as text: the effect runs again only when the numbers change.
  const requestJson = useMemo(
    () =>
      stats && grade && !stats.empty && stats.minutes > 0
        ? JSON.stringify(summaryRequest(stats, grade))
        : null,
    [stats, grade],
  );
  const [state, setState] = useState<AiSummaryState>({ kind: 'off' });
  // A sync matters only to a saved "no AI version" answer; it never interrupts a request on its way
  // (the key holds still while one is asked for), and a request that failed waits for the next visit.
  const retryRef = useRef<number | null>(null);
  const failedRef = useRef(false);
  if (state.kind === 'none' && !failedRef.current) retryRef.current = syncedAt;
  const retryKey = retryRef.current;

  useEffect(() => {
    if (!enabled || !childId || !requestJson) {
      setState({ kind: 'off' });
      return;
    }
    failedRef.current = false;
    const request = JSON.parse(requestJson) as ParentSummaryRequest;
    const before = readSaved(childId, request.weekStart);
    // retryKey is the last sync while a "no AI version" answer shows: a new one asks again.
    const saved = savedFor(before, requestJson, now(), retryKey ?? syncedRef.current);
    if (saved) {
      setState(saved);
      return;
    }
    const retries =
      before?.request === requestJson && before.summary === null ? (before.retries ?? 0) + 1 : 0;
    // The sync this request was sent after: a sync that finishes while it is on its way may carry
    // the switch, so a "no AI version" reply counts against the sync before it, not the one after.
    const askedAfter = syncedRef.current;
    const ctl = new AbortController();
    setState({ kind: 'asking' });
    api.parentSummary(request, ctl.signal).then(
      (res) => {
        if (ctl.signal.aborted) return;
        writeSaved(childId, request.weekStart, {
          request: requestJson,
          summary: res.summary,
          at: now(),
          syncAt: askedAfter,
          retries,
        });
        setState(res.summary ? { kind: 'ai', summary: res.summary } : { kind: 'none' });
      },
      () => {
        // Offline, a lapsed parent session, a server error: the template, and ask on the next visit.
        if (ctl.signal.aborted) return;
        failedRef.current = true;
        setState({ kind: 'none' });
      },
    );
    return () => ctl.abort();
  }, [api, childId, requestJson, enabled, now, retryKey]);

  return state;
}

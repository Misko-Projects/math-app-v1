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
import { useEffect, useMemo, useState } from 'react';
import { AGE_BAND } from '../../runner/childContext';
import type { ParentApi } from '../api';
import type { WeekStats } from './week';

/** How long a "no AI version" answer is kept before the server is asked again. */
export const NULL_KEEP_MS = 60 * 60 * 1000;
/** Saved replies kept on this tablet, newest first. */
export const SAVED_MAX = 24;
const PREFIX = 'ni.parentSummary.v1:';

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
}

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function keyOf(childId: ChildId, weekStart: string): string {
  return `${PREFIX}${childId.toLowerCase()}:${weekStart}`;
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
  const s = storage();
  if (!s) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const key = s.key(i);
      if (key?.startsWith(PREFIX)) keys.push(key);
    }
    for (const k of keys) s.removeItem(k);
  } catch {
    // nothing to do
  }
}

export type AiSummaryState =
  | { kind: 'off' }
  | { kind: 'asking' }
  | { kind: 'none' }
  | { kind: 'ai'; summary: ParentSummary };

/** A saved reply still good for these numbers at `now`, or undefined to ask. */
export function savedFor(
  saved: Saved | null,
  request: string,
  now: number,
): AiSummaryState | undefined {
  if (!saved || saved.request !== request) return undefined;
  if (saved.summary) return { kind: 'ai', summary: saved.summary };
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
}): AiSummaryState {
  const { api, childId, grade, stats, enabled, now } = args;
  // The request as text: the effect runs again only when the numbers change.
  const requestJson = useMemo(
    () =>
      stats && grade && !stats.empty && stats.minutes > 0
        ? JSON.stringify(summaryRequest(stats, grade))
        : null,
    [stats, grade],
  );
  const [state, setState] = useState<AiSummaryState>({ kind: 'off' });

  useEffect(() => {
    if (!enabled || !childId || !requestJson) {
      setState({ kind: 'off' });
      return;
    }
    const request = JSON.parse(requestJson) as ParentSummaryRequest;
    const saved = savedFor(readSaved(childId, request.weekStart), requestJson, now());
    if (saved) {
      setState(saved);
      return;
    }
    const ctl = new AbortController();
    setState({ kind: 'asking' });
    api.parentSummary(request, ctl.signal).then(
      (res) => {
        if (ctl.signal.aborted) return;
        writeSaved(childId, request.weekStart, {
          request: requestJson,
          summary: res.summary,
          at: now(),
        });
        setState(res.summary ? { kind: 'ai', summary: res.summary } : { kind: 'none' });
      },
      () => {
        // Offline, a lapsed parent session, a server error: the template, and ask on the next visit.
        if (!ctl.signal.aborted) setState({ kind: 'none' });
      },
    );
    return () => ctl.abort();
  }, [api, childId, requestJson, enabled, now]);

  return state;
}

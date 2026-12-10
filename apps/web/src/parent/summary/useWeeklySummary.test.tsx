// Asking for the AI version of last week's summary: ids and numbers only, once per week and
// numbers, never with the switch off, and every failure leaves the template.

import type { ChildId, MisconceptionId, ParentSummary, SkillId } from '@number-island/shared';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { savedSummaryKey } from '@/data/savedSummaries';
import type { ParentApi } from '../api';
import {
  clearSaved,
  NULL_KEEP_MS,
  readSaved,
  SAVED_MAX,
  summaryRequest,
  useWeeklySummary,
  writeSaved,
} from './useWeeklySummary';
import type { WeekStats } from './week';

const ADA = '019c0000-0000-7000-8000-00000000A0A1' as ChildId;
const WEEK = '2026-11-02';
const NOW = Date.parse('2026-11-11T17:00:00Z');

const stats = (over: Partial<WeekStats> = {}): WeekStats => ({
  weekStart: WEEK,
  minutes: 42,
  sessions: 4,
  days: 3,
  mastered: ['ADD.03' as SkillId],
  inProgress: ['ADD.04' as SkillId],
  upcoming: ['ADD.05' as SkillId],
  misconceptions: [{ id: 'MC.count-start-number' as MisconceptionId, count: 3 }],
  accuracy: 'medium',
  mathDensity: 0.8349,
  empty: false,
  ...over,
});

const SUMMARY: ParentSummary = {
  headline: 'A steady week of maths for your child.',
  highlights: ['One.', 'Two.', 'Three.'],
  watchFor: [],
  tryAtHome: ['Count spoons.', 'Count steps.'],
};

const STATS = stats();
const NOW_FN = () => NOW;

function api(reply: () => Promise<{ summary: ParentSummary | null }>) {
  return { parentSummary: vi.fn(reply) } as unknown as ParentApi & {
    parentSummary: ReturnType<typeof vi.fn>;
  };
}

function hook(
  a: ParentApi,
  over: { enabled?: boolean; stats?: WeekStats | null; now?: number } = {},
) {
  // Stable, as the Overview's `useCallback` is: a new function would ask again.
  const t = over.now ?? NOW;
  const now = () => t;
  return renderHook(() =>
    useWeeklySummary({
      api: a,
      childId: ADA,
      grade: '1',
      stats: over.stats === undefined ? stats() : over.stats,
      enabled: over.enabled ?? true,
      now,
    }),
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('summaryRequest', () => {
  it('carries ids and numbers only: no name, no child id, rounded and clamped', () => {
    const req = summaryRequest(stats({ minutes: 5000, mathDensity: 1.7 }), '1');
    expect(req).toStrictEqual({
      ageBand: '5-6',
      grade: '1',
      weekStart: WEEK,
      skillsMastered: ['ADD.03'],
      skillsInProgress: ['ADD.04'],
      upcomingSkills: ['ADD.05'],
      misconceptions: [{ id: 'MC.count-start-number', count: 3 }],
      minutes: 1440,
      accuracyBand: 'medium',
      mathDensity: 1,
    });
    expect(JSON.stringify(req)).not.toMatch(/019c/i);
    expect(summaryRequest(stats({ mathDensity: 0.8349 }), 'K').mathDensity).toBe(0.83);
  });
});

describe('useWeeklySummary', () => {
  it('off: never asks with the switch off, for an empty week or with no minutes', async () => {
    for (const over of [
      { enabled: false },
      { stats: stats({ empty: true }) },
      { stats: stats({ minutes: 0 }) },
      { stats: null },
    ]) {
      const a = api(async () => ({ summary: SUMMARY }));
      const { result } = hook(a, over);
      await act(async () => {});
      expect(result.current).toEqual({ kind: 'off' });
      expect(a.parentSummary).not.toHaveBeenCalled();
      cleanup();
    }
  });

  it('asks once, shows the AI version, and does not ask again for the same numbers', async () => {
    const a = api(async () => ({ summary: SUMMARY }));
    const first = hook(a);
    expect(first.result.current).toEqual({ kind: 'asking' });
    await waitFor(() => expect(first.result.current).toEqual({ kind: 'ai', summary: SUMMARY }));
    expect(a.parentSummary).toHaveBeenCalledTimes(1);
    expect(a.parentSummary.mock.calls[0]?.[0]).toStrictEqual(summaryRequest(stats(), '1'));
    first.unmount();

    const again = hook(a);
    await act(async () => {});
    expect(again.result.current).toEqual({ kind: 'ai', summary: SUMMARY });
    expect(a.parentSummary).toHaveBeenCalledTimes(1);
  });

  it('different numbers for the same week ask again', async () => {
    const a = api(async () => ({ summary: SUMMARY }));
    hook(a).unmount();
    await act(async () => {});
    const { result } = hook(a, { stats: stats({ minutes: 50 }) });
    await waitFor(() => expect(result.current.kind).toBe('ai'));
    expect(a.parentSummary).toHaveBeenCalledTimes(2);
  });

  it('no AI version: kept for an hour, then asked again', async () => {
    const a = api(async () => ({ summary: null }));
    const { result, unmount } = hook(a);
    await waitFor(() => expect(result.current).toEqual({ kind: 'none' }));
    unmount();
    hook(a, { now: NOW + NULL_KEEP_MS - 1 }).unmount();
    await act(async () => {});
    expect(a.parentSummary).toHaveBeenCalledTimes(1);
    const later = hook(a, { now: NOW + NULL_KEEP_MS + 1 });
    await waitFor(() => expect(later.result.current).toEqual({ kind: 'none' }));
    expect(a.parentSummary).toHaveBeenCalledTimes(2);
  });

  it('no AI version: asked again after each of the next two syncs (a switch just turned on), then not within the hour', async () => {
    // The server says "no AI version" until the switch reaches it: here only with the second sync.
    let serverOn = false;
    const a = api(async () => ({ summary: serverOn ? SUMMARY : null }));
    let syncedAt: number | null = 100;
    const { result, rerender } = renderHook(() =>
      useWeeklySummary({
        api: a,
        childId: ADA,
        grade: '1',
        stats: STATS,
        enabled: true,
        now: NOW_FN,
        syncedAt,
      }),
    );
    await waitFor(() => expect(result.current).toEqual({ kind: 'none' }));
    expect(a.parentSummary).toHaveBeenCalledTimes(1);
    // The same sync seen again: nothing new.
    rerender();
    await act(async () => {});
    expect(a.parentSummary).toHaveBeenCalledTimes(1);
    // A sync that started before the switch was turned on finishes: asked again, still none.
    syncedAt = 200;
    rerender();
    await waitFor(() => expect(a.parentSummary).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current).toEqual({ kind: 'none' }));
    // The queued sync carrying the switch finishes: asked again, and the AI wording shows.
    serverOn = true;
    syncedAt = 300;
    rerender();
    await waitFor(() => expect(result.current).toEqual({ kind: 'ai', summary: SUMMARY }));
    expect(a.parentSummary).toHaveBeenCalledTimes(3);
  });

  it('no AI version after two syncs: later syncs do not ask again within the hour', async () => {
    const a = api(async () => ({ summary: null }));
    let syncedAt: number | null = 100;
    const { result, rerender } = renderHook(() =>
      useWeeklySummary({
        api: a,
        childId: ADA,
        grade: '1',
        stats: STATS,
        enabled: true,
        now: NOW_FN,
        syncedAt,
      }),
    );
    await waitFor(() => expect(result.current).toEqual({ kind: 'none' }));
    for (const [at, calls] of [
      [200, 2],
      [300, 3],
    ] as const) {
      syncedAt = at;
      rerender();
      await waitFor(() => expect(a.parentSummary).toHaveBeenCalledTimes(calls));
      await waitFor(() => expect(result.current).toEqual({ kind: 'none' }));
    }
    syncedAt = 400;
    rerender();
    await act(async () => {});
    syncedAt = 500;
    rerender();
    await act(async () => {});
    expect(a.parentSummary).toHaveBeenCalledTimes(3);
  });

  it('a sync while a request is on its way does not interrupt it', async () => {
    let answer: (v: { summary: ParentSummary | null }) => void = () => {};
    const a = api(() => new Promise((r) => (answer = r)));
    let syncedAt: number | null = 100;
    const { result, rerender } = renderHook(() =>
      useWeeklySummary({
        api: a,
        childId: ADA,
        grade: '1',
        stats: STATS,
        enabled: true,
        now: NOW_FN,
        syncedAt,
      }),
    );
    await act(async () => {});
    syncedAt = 200;
    rerender();
    await act(async () => answer({ summary: SUMMARY }));
    expect(result.current).toEqual({ kind: 'ai', summary: SUMMARY });
    expect(a.parentSummary).toHaveBeenCalledTimes(1);
  });

  it('no AI version from a request sent before a sync that finished while it was on its way: asked again', async () => {
    let answer: (v: { summary: ParentSummary | null }) => void = () => {};
    const a = api(
      vi
        .fn()
        .mockImplementationOnce(() => new Promise((r) => (answer = r)))
        .mockImplementation(async () => ({ summary: SUMMARY })),
    );
    let syncedAt: number | null = 100;
    const { result, rerender } = renderHook(() =>
      useWeeklySummary({
        api: a,
        childId: ADA,
        grade: '1',
        stats: STATS,
        enabled: true,
        now: NOW_FN,
        syncedAt,
      }),
    );
    await act(async () => {});
    expect(result.current).toEqual({ kind: 'asking' });
    // The sync carrying the switch finishes while the first request (switch off) is on its way.
    syncedAt = 200;
    rerender();
    await act(async () => answer({ summary: null }));
    await waitFor(() => expect(result.current).toEqual({ kind: 'ai', summary: SUMMARY }));
    expect(a.parentSummary).toHaveBeenCalledTimes(2);
  });

  it('a failed request (offline, server error) shows the template and is not saved', async () => {
    const a = api(async () => {
      throw new Error('offline');
    });
    const { result } = hook(a);
    await waitFor(() => expect(result.current).toEqual({ kind: 'none' }));
    expect(readSaved(ADA, WEEK)).toBeNull();
  });

  it('a failed request is not asked again on later syncs, only on the next visit', async () => {
    const a = api(async () => {
      throw new Error('server error');
    });
    let syncedAt: number | null = 100;
    const { result, rerender } = renderHook(() =>
      useWeeklySummary({
        api: a,
        childId: ADA,
        grade: '1',
        stats: STATS,
        enabled: true,
        now: NOW_FN,
        syncedAt,
      }),
    );
    await waitFor(() => expect(result.current).toEqual({ kind: 'none' }));
    await act(async () => {});
    for (const at of [200, 300]) {
      syncedAt = at;
      rerender();
      await act(async () => {});
      expect(result.current).toEqual({ kind: 'none' });
    }
    expect(a.parentSummary).toHaveBeenCalledTimes(1);
  });

  it('a reply that never comes stays "asking" and is dropped when the parent leaves', async () => {
    let signal: AbortSignal | undefined;
    const a = {
      parentSummary: vi.fn((_b: unknown, s?: AbortSignal) => {
        signal = s;
        return new Promise(() => {});
      }),
    } as unknown as ParentApi;
    const { result, unmount } = hook(a);
    await act(async () => {});
    expect(result.current).toEqual({ kind: 'asking' });
    unmount();
    expect(signal?.aborted).toBe(true);
    expect(readSaved(ADA, WEEK)).toBeNull();
  });
});

describe('saved summaries on this tablet', () => {
  it('key by the child id in lower case and the week; a damaged entry reads as none', () => {
    writeSaved(ADA, WEEK, { request: '{}', summary: null, at: 1 });
    expect(localStorage.getItem(savedSummaryKey(ADA.toLowerCase(), WEEK))).not.toBeNull();
    expect(readSaved(ADA, WEEK)).toEqual({ request: '{}', summary: null, at: 1 });
    localStorage.setItem(savedSummaryKey(ADA, WEEK), '{"request":1}');
    expect(readSaved(ADA, WEEK)).toBeNull();
    localStorage.setItem(
      savedSummaryKey(ADA, WEEK),
      '{"request":"x","at":1,"summary":{"headline":7}}',
    );
    expect(readSaved(ADA, WEEK)).toBeNull();
  });

  it(`keeps the newest ${SAVED_MAX}`, () => {
    for (let i = 0; i < SAVED_MAX + 3; i++) {
      writeSaved(ADA, `2026-01-${String(i + 1).padStart(2, '0')}`, {
        request: '{}',
        summary: null,
        at: i,
      });
    }
    expect(
      Object.keys(localStorage).filter((k) => k.startsWith('ni.parentSummary.v1:')),
    ).toHaveLength(SAVED_MAX);
    expect(readSaved(ADA, '2026-01-01')).toBeNull();
    expect(readSaved(ADA, `2026-01-${SAVED_MAX + 3}`)).not.toBeNull();
  });

  it('clearSaved (the switch turned off) forgets every saved summary and nothing else', () => {
    writeSaved(ADA, WEEK, { request: '{}', summary: null, at: 1 });
    localStorage.setItem('ni.dev', '1');
    clearSaved();
    expect(readSaved(ADA, WEEK)).toBeNull();
    expect(localStorage.getItem('ni.dev')).toBe('1');
  });
});

// The sync line's clock moves on while the Overview stays open (review round 1): an offline
// tablet writes nothing, so without a tick the caution would never appear.

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { STALE_SYNC_MS, syncLine, useNow } from './ParentOverview';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it('an open page crosses the hour and shows the caution, with no sync and no click', () => {
  let t = Date.parse('2026-11-18T16:00:00Z');
  const clock = { now: () => t };
  const lastSyncAt = t - (STALE_SYNC_MS - 60_000); // 59 minutes ago
  const { result } = renderHook(() => useNow(clock));
  expect(syncLine(true, lastSyncAt, result.current)).not.toMatch(/may not be here yet/);
  act(() => {
    t += 2 * 60_000;
    vi.advanceTimersByTime(2 * 60_000);
  });
  expect(syncLine(true, lastSyncAt, result.current)).toMatch(
    /^Numbers from this device\. Last synced 1 hour ago, so newer play on another tablet may not be here yet\.$/,
  );
});

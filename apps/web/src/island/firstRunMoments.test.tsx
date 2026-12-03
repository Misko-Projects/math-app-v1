// The first resident's moment and the wait for quiet (Refs #26 slice 26b; review round 1).

import type { AudioManager } from '@number-island/shared';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { buildClock, manualClock } from './building/clock';
import { firstBuildTarget } from './firstRun';
import { AT_DOOR_MS } from './firstRunMoments';
import { loadMoments, type Moments, useMoments, useMovedIn } from './movedIn';
import { QUIET_POLL_MS, whenQuiet } from './quiet';

const { gameData } = fixtureContent();
const real = buildClock.current;
afterEach(() => {
  buildClock.current = real;
  vi.useRealTimers();
});

/**
 * A manager whose lines take a moment to say (each ends on a later turn of the event loop); the
 * closing line is held until `release()`.
 */
function slowAudio() {
  const said: string[] = [];
  let release = () => {};
  const audio = {
    say: vi.fn(
      (key: string) =>
        new Promise<void>((resolve) => {
          said.push(key);
          if (key === 'ui.firstrun.day-done') release = resolve;
          else setTimeout(resolve, 0);
        }),
    ),
  } as unknown as AudioManager;
  return { audio, said, release: () => release() };
}

const flush = () =>
  act(async () => {
    for (let i = 0; i < 10; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe('useMovedIn', () => {
  it('tells the whole moment and then winds the day down, the closing line included', async () => {
    const clock = manualClock();
    buildClock.current = clock;
    const { audio, said, release } = slowAudio();
    const onDone = vi.fn();
    const target = firstBuildTarget(gameData, { buildings: {} });
    const { result, rerender } = renderHook(
      ({ construction }: { construction: { instanceId: string } | null }) =>
        // A fresh target object every render, as the child's home computes it.
        useMovedIn({
          target: target && { ...target },
          construction,
          audio,
          onDone,
          onError: vi.fn(),
        }),
      {
        initialProps: {
          construction: { instanceId: 'shell-cottage' } as { instanceId: string } | null,
        },
      },
    );
    expect(result.current).toBeNull();
    rerender({ construction: null });
    await flush();
    expect(result.current).toBe('door');
    expect(said).toEqual(['ui.firstrun.moved-in', 'res.hobb.hello']);
    // The resident stands at the door for AT_DOOR_MS before anything else moves.
    expect(onDone).not.toHaveBeenCalled();
    act(() => clock.advance(AT_DOOR_MS));
    await flush();
    // The closing line is being said, `done` has rendered, and nothing has wound down yet.
    expect(result.current).toBe('done');
    expect(said.at(-1)).toBe('ui.firstrun.day-done');
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => release());
    await flush();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('winds the day down without the moment when its chunk cannot be fetched (review round 1)', async () => {
    const { audio, said } = slowAudio();
    const onDone = vi.fn();
    const onError = vi.fn();
    const target = firstBuildTarget(gameData, { buildings: {} });
    const load = () => Promise.reject(new Error('offline'));
    const { rerender } = renderHook(
      ({ construction }: { construction: { instanceId: string } | null }) =>
        useMovedIn({ target, construction, audio, onDone, onError, load }),
      {
        initialProps: {
          construction: { instanceId: 'shell-cottage' } as { instanceId: string } | null,
        },
      },
    );
    rerender({ construction: null });
    await flush();
    expect(said).toEqual([]);
    expect(onError).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('does nothing for a building that is not the first home', async () => {
    const { audio, said } = slowAudio();
    const target = firstBuildTarget(gameData, { buildings: {} });
    const { result, rerender } = renderHook(
      ({ construction }: { construction: { instanceId: string } | null }) =>
        useMovedIn({ target, construction, audio, onDone: vi.fn(), onError: vi.fn() }),
      {
        initialProps: {
          construction: { instanceId: 'road-crew' } as { instanceId: string } | null,
        },
      },
    );
    rerender({ construction: null });
    await flush();
    expect(result.current).toBeNull();
    expect(said).toEqual([]);
  });
});

describe('useMoments', () => {
  it("fetches the moment's chunk only once the first build is ahead (Refs #35)", async () => {
    const load = vi.fn(loadMoments);
    const { result, rerender } = renderHook(({ wanted }) => useMoments(wanted, null, load), {
      initialProps: { wanted: false },
    });
    await flush();
    expect(load).not.toHaveBeenCalled();
    expect(result.current).toBeNull();
    rerender({ wanted: true });
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    expect(result.current).toBe(await loadMoments());
    expect(typeof result.current?.MovedInCard).toBe('function');
  });

  it('a failed fetch throws nothing and is tried again when the moment starts (review round 1)', async () => {
    const module = await loadMoments();
    const load = vi
      .fn<() => Promise<Moments>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(module);
    const { result, rerender } = renderHook(({ again }) => useMoments(true, again, load), {
      initialProps: { again: null as string | null },
    });
    await flush();
    expect(result.current).toBeNull();
    rerender({ again: 'door' });
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    expect(result.current).toBe(module);
  });
});

describe('whenQuiet', () => {
  it('goes on when a line is cancelled before it started, with no event of its own', async () => {
    vi.useFakeTimers();
    const state = { speaking: true };
    const audio = {
      subscribe: () => () => {},
      get speaking() {
        return state.speaking;
      },
    } as unknown as AudioManager;
    let quiet = false;
    void whenQuiet(audio).then(() => {
      quiet = true;
    });
    await vi.advanceTimersByTimeAsync(QUIET_POLL_MS * 2);
    expect(quiet).toBe(false);
    // The app went to the background: the line being prepared is dropped, silently.
    state.speaking = false;
    await vi.advanceTimersByTimeAsync(QUIET_POLL_MS);
    expect(quiet).toBe(true);
  });
});

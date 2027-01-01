import type { AudioManager, PlannedRequest } from '@number-island/shared';
import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import type { BuildCard } from './rules';
import { anyFriend, type Hint, useHelp } from './useHelp';

// When the hint after the Build sheet shows, waits and ends (05 §6; #284): `over` says something
// else has the home, `wait` that a moment's card may still come.

const card = (missing: number) =>
  ({
    building: { id: 'shell-cottage' },
    level: 1,
    state: missing > 0 ? 'short' : 'ready',
    needs: [{ materialId: 'stone', need: 5, have: 5 - missing, missing }],
  }) as unknown as BuildCard;
const requests = [{ id: 'r0', reward: { materials: { stone: 1 } } }] as unknown as PlannedRequest[];

type Props = { over?: boolean; wait?: boolean; missing?: number };

function setup(initialProps: Props, speaking = false) {
  const heard = new Set<() => void>();
  const audio = {
    speaking,
    say: vi.fn(async () => {}),
    subscribe: (f: () => void) => {
      heard.add(f);
      return () => heard.delete(f);
    },
  };
  const { result, rerender } = renderHook(
    ({ over = false, wait = false, missing = 3 }: Props) => {
      const hint = useState<Hint | null>(null);
      const manager = audio as unknown as AudioManager;
      return useHelp(manager, hint, [card(missing)], requests, 0, over, wait);
    },
    { initialProps },
  );
  const settle = () => act(async () => void (await new Promise((done) => setTimeout(done, 0))));
  return {
    audio,
    point: async () => {
      act(() => result.current.point(card(3)));
      await settle();
    },
    set: async (props: Props) => {
      rerender(props);
      await settle();
    },
    quiet: async () => {
      audio.speaking = false;
      for (const f of heard) f();
      await settle();
    },
    /** What shows: the hand (and the line), the line alone, or nothing. */
    shows: () => (result.current.hand ? 'hand' : result.current.line ? 'line' : 'nothing'),
  };
}
const touch = () => act(() => void document.body.dispatchEvent(new Event('pointerdown')));

it('shows at once when nothing may come, and says its line once', async () => {
  const h = setup({});
  await h.point();
  expect(h.shows()).toBe('hand');
  touch();
  expect(h.shows()).toBe('line');
  expect(h.audio.say).toHaveBeenCalledTimes(1);
});

it.each(['hand', 'line'])(
  'is held up while a card may come, then back as it was: %s',
  async (as) => {
    const h = setup({});
    await h.point();
    if (as === 'line') touch();
    await h.set({ wait: true });
    expect(h.shows()).toBe('nothing');
    await h.set({});
    expect(h.shows()).toBe(as);
    expect(h.audio.say).toHaveBeenCalledTimes(1);
  },
);

it.each([true, false])(
  'is over when a card shows, or when a touch comes while it is held up (shown before: %s)',
  async (before) => {
    for (const end of ['card', 'touch']) {
      const h = setup({ wait: !before });
      await h.point();
      await h.set({ wait: true });
      if (end === 'card') await h.set({ over: true, wait: true });
      else touch();
      await h.set({});
      expect(h.shows()).toBe('nothing');
      expect(h.audio.say).toHaveBeenCalledTimes(before ? 1 : 0);
    }
  },
);

it('held up before its turn to speak came: not said meanwhile, and said once after', async () => {
  const h = setup({}, true);
  await h.point();
  expect(h.shows()).toBe('hand');
  await h.set({ wait: true });
  await h.quiet();
  expect(h.audio.say).not.toHaveBeenCalled();
  await h.set({});
  expect(h.shows()).toBe('hand');
  expect(h.audio.say).toHaveBeenCalledTimes(1);
});

it.each([true, false])(
  'is over once the last stone came while it is held up, even if one is spent again (shown before: %s)',
  async (before) => {
    const h = setup({ wait: !before });
    await h.point();
    await h.set({ wait: true });
    await h.set({ wait: true, missing: 0 });
    await h.set({ wait: true, missing: 3 });
    await h.set({});
    expect(h.shows()).toBe('nothing');
    expect(h.audio.say).toHaveBeenCalledTimes(before ? 1 : 0);
  },
);

// The way back when the time for decorating is up (#285): no card, any friend who asks.
it.each([
  ['friends ask', requests, true, 'hand', []],
  ['the plan of who asks comes later', null, false, 'hand', ['ui.decor.closed']],
  ['nobody asks', [], false, 'nothing', []],
] as const)('any friend will do: %s', async (_, now, said, shows, lines) => {
  const say = vi.fn(async () => {});
  const audio = { speaking: false, say, subscribe: () => () => {} } as unknown as AudioManager;
  const { result, rerender } = renderHook(
    ({ asks }: { asks: readonly PlannedRequest[] | null }) =>
      useHelp(audio, useState<Hint | null>(anyFriend(said)), [], asks, 0, false, false),
    { initialProps: { asks: now as readonly PlannedRequest[] | null } },
  );
  expect(result.current.hand === null).toBe(now !== requests);
  if (!now) rerender({ asks: requests });
  await act(async () => void (await new Promise((done) => setTimeout(done, 0))));
  expect(result.current.hand).toEqual(shows === 'hand' ? ['r0'] : null);
  // The guide's line stays the one about decorating, not the one about a building.
  expect(result.current.line).toBe(false);
  expect(say.mock.calls.flat()).toEqual(lines);
});

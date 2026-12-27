import type { IslandState } from '@number-island/shared';
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { ArrivalCard, useArrivals } from './ArrivalCard';

// When a newcomer gets an arrival card (#25): whoever lives here when the island opens is not news;
// a Pebbling this tablet's own write brought waits for the write and for the home to be free, then
// shows; one that came another way (sync, the island opening) shows only if the home is free at
// that instant, even when it lands during a write of this tablet's; two at once are one card.

type Residents = IslandState['residents'];
const island = (...ids: string[]): Pick<IslandState, 'residents'> => ({
  residents: Object.fromEntries(
    ids.map((id) => [id, { arrivedTs: 1, homeInstanceId: null }]),
  ) as Residents,
});

type Props = { isl: Pick<IslandState, 'residents'>; writing: boolean; free: boolean };

function setup(brought: readonly string[], free: boolean) {
  const here = new Set(brought);
  return renderHook(
    ({ isl, writing, free: f }: Props) => useArrivals(isl, (id) => here.has(id), writing, f),
    { initialProps: { isl: island('hobb'), writing: false, free } },
  );
}

describe('useArrivals', () => {
  it('shows nobody who already lived here when the island opened', () => {
    const { result } = setup([], true);
    expect(result.current.ids).toBeNull();
  });

  it('holds a newcomer this tablet built until the home is free, then shows it once', () => {
    const { result, rerender } = setup(['lark'], false);
    expect(result.current.due).toBe(false);
    rerender({ isl: island('hobb', 'lark'), writing: false, free: false });
    expect(result.current.ids).toBeNull();
    // It waits already: nothing else starts as the home gets free (#284).
    expect(result.current.due).toBe(true);
    rerender({ isl: island('hobb', 'lark'), writing: false, free: true });
    expect(result.current.ids).toEqual(['lark']);
    expect(result.current.due).toBe(true);
    act(() => result.current.close());
    expect(result.current.ids).toBeNull();
    expect(result.current.due).toBe(false);
    rerender({ isl: island('hobb', 'lark'), writing: false, free: true });
    expect(result.current.ids).toBeNull();
  });

  it('shows nothing while the write that brings them runs, then both in one card', () => {
    // The Market's level 2 brings Nell and Dimi in two appends: the first is seen mid-write, while
    // the home still looks free (the sheet closed, construction not begun).
    const { result, rerender } = setup(['nell', 'dimi'], true);
    rerender({ isl: island('hobb'), writing: true, free: true });
    rerender({ isl: island('hobb', 'nell'), writing: true, free: true });
    expect(result.current.ids).toBeNull();
    rerender({ isl: island('hobb', 'nell', 'dimi'), writing: true, free: true });
    expect(result.current.ids).toBeNull();
    // The write ends and construction begins: still nothing.
    rerender({ isl: island('hobb', 'nell', 'dimi'), writing: false, free: false });
    expect(result.current.ids).toBeNull();
    rerender({ isl: island('hobb', 'nell', 'dimi'), writing: false, free: true });
    expect(result.current.ids).toEqual(['nell', 'dimi']);
  });

  it('gives a newcomer from elsewhere a card only if the home is free at that instant', () => {
    const busy = setup([], false);
    busy.rerender({ isl: island('hobb', 'tenley'), writing: false, free: false });
    busy.rerender({ isl: island('hobb', 'tenley'), writing: false, free: true });
    expect(busy.result.current.ids).toBeNull();

    const idle = setup([], true);
    idle.rerender({ isl: island('hobb', 'tenley'), writing: false, free: true });
    expect(idle.result.current.ids).toEqual(['tenley']);
  });

  it('shows one card for arrivals from elsewhere written one by one, never a row of cards', () => {
    // The island-open settle writes Tenley, then Halvie, then Minna, each its own append.
    const { result, rerender } = setup([], true);
    rerender({ isl: island('hobb', 'tenley'), writing: false, free: true });
    rerender({ isl: island('hobb', 'tenley', 'halvie'), writing: false, free: true });
    rerender({ isl: island('hobb', 'tenley', 'halvie', 'minna'), writing: false, free: true });
    expect(result.current.ids).toEqual(['tenley']);
    act(() => result.current.close());
    rerender({ isl: island('hobb', 'tenley', 'halvie', 'minna'), writing: false, free: true });
    expect(result.current.ids).toBeNull();
  });

  it('never takes a synced newcomer for one this tablet brought during its own write', () => {
    // A stone that brings nobody is being written when a sibling's Shell Cottage brings Hobb.
    const { result, rerender } = setup([], true);
    rerender({ isl: island('nib'), writing: true, free: false });
    rerender({ isl: island('nib', 'lark'), writing: true, free: false });
    rerender({ isl: island('nib', 'lark'), writing: false, free: false });
    rerender({ isl: island('nib', 'lark'), writing: false, free: true });
    expect(result.current.ids).toBeNull();
  });
});

describe('<ArrivalCard>', () => {
  it('opens as a modal on the frame after it mounts, not in the commit that mounts it (#34)', () => {
    const { gameData } = fixtureContent();
    const resident = gameData.residents[0];
    if (!resident) throw new Error('the fixture has no resident');
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb);
      return frames.length;
    });
    const opened: boolean[] = [];
    // jsdom has no showModal: record when it is called and mark the dialog open.
    const proto = HTMLDialogElement.prototype as { showModal?: () => void };
    const had = proto.showModal;
    proto.showModal = function (this: HTMLDialogElement) {
      opened.push(true);
      this.setAttribute('open', '');
    };
    try {
      render(
        <ArrivalCard
          gameData={gameData}
          ids={[resident.id]}
          onClose={() => {}}
          bookButton={() => null}
        />,
      );
      const dialog = document.querySelector('dialog') as HTMLDialogElement;
      expect(opened).toHaveLength(0);
      expect(dialog.open).toBe(false);
      act(() => {
        for (const cb of frames.splice(0)) cb(0);
      });
      expect(opened).toHaveLength(1);
      expect(dialog.open).toBe(true);
    } finally {
      if (had) proto.showModal = had;
      else delete proto.showModal;
      cleanup();
      vi.restoreAllMocks();
    }
  });
});

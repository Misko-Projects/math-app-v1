// Putting a decoration or a building on the map (#285): the preview, a drag with a second finger or
// Escape in the middle, tap-only mode and the keyboard. The layer alone, over the mode's real state
// (`decorate/state.ts`) and tray; the whole home is in `decorateHome.test.tsx`.

import type { BuildingDef, Plot } from '@number-island/shared';
import { plotBox, UiProvider } from '@number-island/ui';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { BuildCard } from '../building/rules';
import type { SceneMap } from '../building/sceneMap';
import DecorTray from '../decorate/DecorTray';
import type { DecorDef, DecorItem } from '../decorate/rules';
import { CLOSED, type DecorEvent, type DecorState, decorNext } from '../decorate/state';
import PlaceLayer from './PlaceLayer';

afterEach(cleanup);

const LAND = { x: 0, y: 0, w: 1000, h: 700 };
const MAP: SceneMap = { scale: 1, point: (x, y) => ({ left: x, top: y }) };
const piece = (id: string, pos: Plot | null, footprint: [number, number] = [1, 1]): DecorItem => ({
  instanceId: `${id}-1`,
  def: { id, art: `decor/${id}`, footprint } as unknown as DecorDef,
  pos,
});
const BENCH = piece('shell-bench', [1, 1]);
const POT = piece('flower-pot', [1, 6]);
const STRING = piece('lantern-string', null, [2, 1]);
const PLOTS: Plot[] = [
  [3, 1],
  [6, 1],
  [6, 5],
];

/** The last state and what was to be written. */
let state: DecorState;
let wrote: unknown[] = [];
let send: (e: DecorEvent) => void;
/** A sync: these plots are free now. */
let free: (plots: Plot[]) => void;
/** A sync: the bench stands there now, or is no longer the family's. */
let bench: (pos: Plot | 'gone') => void;
/** The tablet is turned: the island is drawn somewhere else, at another size. */
let turn: (map: SceneMap) => void;

function Decorating({ tapOnly = false }: { tapOnly?: boolean }) {
  const home = useRef<HTMLDivElement>(null);
  const [s, setS] = useState<DecorState>(() => decorNext(CLOSED, { type: 'open', left: true }));
  const now = useRef(s);
  const [plots, setPlots] = useState(PLOTS);
  const [at, setAt] = useState<Plot | 'gone'>([1, 1]);
  const [map, setMap] = useState(MAP);
  free = setPlots;
  bench = setAt;
  turn = setMap;
  state = s;
  send = (e) => {
    const next = decorNext(now.current, e);
    if (next.job && !now.current.job) wrote.push(next.job);
    now.current = next;
    setS(next);
  };
  const items = [...(at === 'gone' ? [] : [{ ...BENCH, pos: at }]), POT, STRING];
  const selected = items.find((i) => i.instanceId === s.hand) ?? null;
  return (
    <UiProvider ageMode="k" tapOnly={tapOnly} snapRadiusPx={48}>
      <div ref={home}>
        <svg aria-hidden="true">
          <g data-place="under" />
          <g data-place="road" />
          <g data-place="over" />
        </svg>
        <PlaceLayer
          home={home}
          map={map}
          land={LAND}
          terrain={new Map()}
          build={{ placing: null, refused: null, place: () => {}, cancelPlacing: () => {} }}
          decorate={{
            open: s.open,
            items,
            selected,
            anchors: selected ? plots : [],
            refused: s.refused,
            select: (instanceId, onMap) =>
              send({ type: 'take', instanceId, ...(onMap ? { at: performance.now() } : {}) }),
            place: (plot) => send({ type: 'put', plot }),
          }}
        />
        <DecorTray
          items={items}
          selected={selected}
          width={800}
          canUndo={s.last !== null}
          onSelect={(instanceId) => send({ type: 'take', instanceId })}
          onPutAway={() => send({ type: 'away' })}
          onUndo={() => send({ type: 'undo' })}
          onDone={() => send({ type: 'close' })}
        />
      </div>
    </UiProvider>
  );
}
const BAKERY = {
  id: 'bakery',
  art: 'building/bakery',
  footprint: [2, 1],
} as unknown as BuildingDef;
let cancelled: string[] = [];

function Building() {
  const home = useRef<HTMLDivElement>(null);
  return (
    <UiProvider ageMode="k">
      <div ref={home}>
        <svg aria-hidden="true">
          <g data-place="under" />
          <g data-place="road" />
          <g data-place="over" />
        </svg>
        <PlaceLayer
          home={home}
          map={MAP}
          land={LAND}
          terrain={new Map()}
          build={{
            placing: { building: BAKERY, anchors: PLOTS } as unknown as BuildCard & {
              anchors: Plot[];
            },
            refused: [6, 1],
            place: () => {},
            cancelPlacing: () => cancelled.push('back'),
          }}
          decorate={{
            open: false,
            items: [],
            selected: null,
            anchors: [],
            refused: null,
            select: () => {},
            place: () => {},
          }}
        />
      </div>
    </UiProvider>
  );
}
const show = (tapOnly = false) => {
  wrote = [];
  return render(<Decorating tapOnly={tapOnly} />).container;
};
/** The answer came long ago: no tap that follows is the second half of a double tap. */
const LONG_AGO = -1000;
const answer = () =>
  act(() =>
    send({
      type: 'answer',
      answer: {
        ok: true,
        change: { instanceId: BENCH.instanceId, from: null, to: [3, 1], eventId: 'e' },
      },
      at: LONG_AGO,
    }),
  );
const tray = (item: DecorItem) =>
  document.querySelector<HTMLElement>(`[data-decor-item="${item.instanceId}"]`) as HTMLElement;
const preview = () => screen.queryByTestId('placing')?.getAttribute('data-preview');
const button = (plot: string) =>
  document.querySelector<HTMLElement>(
    `[data-testid="plot-targets"] [data-plot="${plot}"]`,
  ) as HTMLElement;
const middle = ([x, y]: Plot) => {
  const b = plotBox([x, y]);
  return { clientX: b.x + b.w / 2, clientY: b.y + b.h / 2 };
};
const layer = () => screen.getByTestId('decor-drag');

describe('the preview', () => {
  it('stands on the nearest plot at once, a copy; the piece stays, and nothing is written', () => {
    const page = show();
    fireEvent.click(tray(BENCH));
    expect(preview()).toBe('3,1');
    expect(page.querySelector('[data-copy] [data-decor-instance="shell-bench-1"]')).toBeTruthy();
    // The piece's own place, dashed, under everything; an arrow to the copy; the other plots.
    expect(
      page.querySelector('[data-place="under"] [data-move-plot="from"]')?.getAttribute('data-plot'),
    ).toBe('1,1');
    expect(page.querySelector('[data-place="road"] [data-move-arrow]')).toBeTruthy();
    expect(page.querySelectorAll('[data-plot-marker="available"]')).toHaveLength(2);
    expect(page.querySelector('[data-covers]')).toBeNull();
    expect(wrote).toEqual([]);
    // One tap on another plot puts it there; a second one writes nothing more.
    fireEvent.click(button('6,5'));
    fireEvent.click(button('6,5'));
    expect(wrote).toEqual([{ act: 'put', instanceId: 'shell-bench-1', plot: [6, 5] }]);
  });

  it('a wide piece from the tray shows its ends and no arrow', () => {
    const page = show();
    fireEvent.click(tray(STRING));
    expect(page.querySelector('[data-covers="2x1"]')?.querySelectorAll('circle')).toHaveLength(2);
    expect(page.querySelector('[data-move-arrow]')).toBeNull();
    expect(page.querySelector('[data-move-plot="from"]')).toBeNull();
  });

  it('shows a new building the same way, and Escape goes back', () => {
    cancelled = [];
    const page = render(<Building />).container;
    expect(page.querySelector('[data-copy] [data-building="bakery"]')).toBeTruthy();
    // Nothing of a drag lies over the map: a new building is put down with a tap.
    expect(screen.queryByTestId('decor-drag')).toBeNull();
    // Not on the plot that was refused.
    expect(preview()).not.toBe('6,1');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(cancelled).toEqual(['back']);
  });
});

describe('a drag', () => {
  const press = (plot: Plot, pointerId = 1) =>
    fireEvent.pointerDown(layer(), { ...middle(plot), pointerId });
  const move = (to: { clientX: number; clientY: number }, pointerId = 1) =>
    fireEvent.pointerMove(layer(), { ...to, pointerId });
  const lift = (to: { clientX: number; clientY: number }, pointerId = 1) =>
    fireEvent.pointerUp(layer(), { ...to, pointerId });
  const FAR = { clientX: 950, clientY: 640 };

  it('shows where the piece would land, and nothing out of reach; let go there, nothing is written', () => {
    show();
    press([1, 1]);
    expect(preview()).toBe('3,1');
    move(middle([6, 5]));
    expect(preview()).toBe('6,5');
    move(FAR);
    expect(screen.getByTestId('placing').hasAttribute('data-preview')).toBe(false);
    lift(FAR);
    expect(wrote).toEqual([]);
    expect(state.hand).toBe('shell-bench-1');
    expect(preview()).toBe('3,1');
    press([1, 1]);
    move(middle([6, 5]));
    lift(middle([6, 5]));
    expect(wrote).toEqual([{ act: 'put', instanceId: 'shell-bench-1', plot: [6, 5] }]);
  });

  it('a second finger changes nothing: not on the map, and another piece taken ends the drag', () => {
    show();
    press([1, 1]);
    move(middle([3, 1]));
    press([1, 6], 2);
    expect(state.hand).toBe('shell-bench-1');
    lift(middle([6, 5]), 2);
    expect(wrote).toEqual([]);
    fireEvent.click(tray(POT));
    lift(middle([6, 5]));
    expect(wrote).toEqual([]);
    expect(state.hand).toBe('flower-pot-1');
  });

  // Every way a drag can end, or its ground can change, while the finger is down. The bench is
  // dragged onto the plot on its right; the nearest plot is the one below it.
  const RIGHT: Plot = [2, 1];
  const BELOW: Plot = [1, 2];
  const key = (testId: string) => fireEvent.click(screen.getByTestId(testId));
  const done = (to: Plot | null) =>
    act(() =>
      send({
        type: 'answer',
        answer: {
          ok: true,
          change: { instanceId: 'shell-bench-1', from: [1, 1], to, eventId: 'e' },
        },
        at: LONG_AGO,
      }),
    );
  /** The finger is lifted where it was, on the layer it pressed. */
  type Lift = () => void;
  /** `writes`: the act that is written, when that is what the child did; else nothing is. */
  const ENDS: Record<string, { end: (up: Lift) => void; writes?: string }> = {
    'let go on the plot': { end: (up) => [up(), done(RIGHT)], writes: 'put' },
    'let go on the plot, which is refused': {
      end: (up) => {
        up();
        act(() => send({ type: 'answer', answer: { ok: false, why: 'taken' }, at: 0 }));
        act(() => send({ type: 'take', instanceId: null }));
      },
      writes: 'put',
    },
    'let go out of reach': { end: () => [move(FAR), lift(FAR)] },
    'a pointercancel': { end: () => fireEvent.pointerCancel(layer(), { pointerId: 1 }) },
    Escape: { end: (up) => [fireEvent.keyDown(document.body, { key: 'Escape' }), up()] },
    'a second finger on the map': {
      end: () => [press([1, 6], 2), lift(middle([1, 6]), 2), move(FAR), lift(FAR)],
    },
    'a second finger on Okay': { end: (up) => [key('decor-done'), up()] },
    'a second finger on Put it away': {
      end: (up) => [key('decor-away'), done(null), up()],
      writes: 'away',
    },
    'a second finger on a plot': {
      end: (up) => [fireEvent.click(button('1,2')), done(BELOW), up()],
      writes: 'put',
    },
    'another piece taken': { end: (up) => [fireEvent.click(tray(POT)), up()] },
    'the piece taken anew': {
      end: (up) => [
        fireEvent.keyDown(document.body, { key: 'Escape' }),
        fireEvent.click(tray(BENCH)),
        up(),
      ],
    },
    'the time cap': { end: (up) => [act(() => send({ type: 'cap' })), up()] },
    'leaving the island': {
      end: () => {
        cleanup();
        show();
        act(() => free([RIGHT, BELOW]));
      },
    },
    'the tablet turned': {
      end: (up) => {
        act(() => turn({ scale: 1, point: (x, y) => ({ left: x + 400, top: y + 300 }) }));
        up();
        act(() => turn(MAP));
      },
    },
    'the plot gone and back by a sync': {
      end: () => {
        act(() => free([BELOW]));
        act(() => free([RIGHT, BELOW]));
        move(FAR);
        lift(FAR);
      },
    },
    'the piece moved by another tablet and back': {
      end: () => {
        act(() => bench([6, 5]));
        move(FAR);
        lift(FAR);
        act(() => bench([1, 1]));
      },
    },
    'the piece taken by a sync': {
      end: (up) => {
        act(() => bench('gone'));
        act(() => send({ type: 'owned', ids: [POT.instanceId] }));
        up();
        act(() => bench([1, 1]));
      },
    },
  };
  it.each(Object.entries(ENDS))('leaves nothing behind: %s', (_, { end, writes }) => {
    show();
    act(() => free([RIGHT, BELOW]));
    press([1, 1]);
    move(middle(RIGHT));
    expect(preview()).toBe('2,1');
    const on = layer();
    end(() => fireEvent.pointerUp(on, { ...middle(RIGHT), pointerId: 1 }));
    expect(wrote.map((w) => (w as { act: string }).act)).toEqual(writes ? [writes] : []);
    expect(screen.queryByTestId('decor-ghost')).toBeNull();
    // While the mode is closed nothing of the drag is in the page.
    if (!state.open) {
      expect(screen.queryByTestId('decor-drag')).toBeNull();
      act(() => send({ type: 'open', left: true }));
    }
    // A plain tap on the standing piece, at the edge beside that plot, only takes it in hand.
    wrote = [];
    const b = plotBox([1, 1]);
    const edge = { clientX: b.x + b.w - 6, clientY: b.y + b.h / 2, pointerId: 3 };
    fireEvent.pointerDown(layer(), edge);
    fireEvent.pointerUp(layer(), edge);
    expect(wrote).toEqual([]);
    expect(state.hand).toBe('shell-bench-1');
    expect(preview()).toBe('1,2');
  });

  it('ends when tap-only is turned on meanwhile', () => {
    wrote = [];
    const page = render(<Decorating />);
    press([1, 1]);
    move(middle([6, 5]));
    expect(preview()).toBe('6,5');
    page.rerender(<Decorating tapOnly />);
    expect(screen.queryByTestId('decor-ghost')).toBeNull();
    expect(preview()).toBe('3,1');
    lift(middle([6, 5]));
    expect(wrote).toEqual([]);
  });

  it('a flick onto the plot where the copy stands already puts the piece there', () => {
    show();
    fireEvent.click(tray(BENCH));
    expect(preview()).toBe('3,1');
    press([1, 1]);
    act(() => {
      move(middle([3, 1]));
      lift(middle([3, 1]));
    });
    expect(wrote).toEqual([{ act: 'put', instanceId: 'shell-bench-1', plot: [3, 1] }]);
  });

  it('ends when the piece is let go, also when the same one is taken again before the release', () => {
    show();
    const taken = [
      () => fireEvent.click(tray(BENCH)),
      () => fireEvent.click(tray(BENCH), { detail: 0 }),
    ];
    for (const take of taken) {
      press([1, 1]);
      move(middle([6, 5]));
      fireEvent.keyDown(document.body, { key: 'Escape' });
      take();
      expect(screen.queryByTestId('decor-ghost')).toBeNull();
      expect(preview()).toBe('3,1');
      move(middle([6, 5]));
      lift(middle([6, 5]));
      expect(wrote).toEqual([]);
      expect(state.hand).toBe('shell-bench-1');
      expect(preview()).toBe('3,1');
      fireEvent.keyDown(document.body, { key: 'Escape' });
    }
  });

  it('writes only where the preview stood: nothing when that plot goes under a still finger', () => {
    show();
    act(() =>
      free([
        [3, 1],
        [4, 1],
        [6, 5],
      ]),
    );
    press([1, 1]);
    const b = plotBox([3, 1]);
    const edge = { clientX: b.x + b.w - 4, clientY: b.y + b.h / 2 };
    move(edge);
    expect(preview()).toBe('3,1');
    act(() =>
      free([
        [4, 1],
        [6, 5],
      ]),
    );
    expect(screen.getByTestId('placing').hasAttribute('data-preview')).toBe(false);
    lift(edge);
    expect(wrote).toEqual([]);
    expect(state.hand).toBe('shell-bench-1');
    // The next drag shows the neighbour first, and goes there.
    press([1, 1]);
    move(edge);
    expect(preview()).toBe('4,1');
    lift(edge);
    expect(wrote).toEqual([{ act: 'put', instanceId: 'shell-bench-1', plot: [4, 1] }]);
  });

  it('lands only on the copy as it is drawn, however fast the release follows the move', () => {
    show();
    press([1, 1]);
    move(middle([3, 1]));
    expect(preview()).toBe('3,1');
    // Both in one go, before React would draw by itself: the move has drawn the copy already.
    let drawn: string | null | undefined;
    act(() => {
      move(middle([6, 5]));
      drawn = preview();
      lift(middle([6, 5]));
    });
    const at = (wrote[0] as { plot?: Plot } | undefined)?.plot?.join();
    expect({ drawn, at }).toEqual({ drawn: '6,5', at: '6,5' });
    // A move that leaves the copy where it is does not draw at once.
    answer();
    press([1, 6]);
    move(middle([3, 1]));
    const ghost = () => screen.getByTestId('decor-ghost').style.left;
    const { clientX, clientY } = middle([3, 1]);
    act(() => {
      move({ clientX: clientX + 5, clientY });
      expect(ghost()).toBe(`${clientX}px`);
    });
    expect(ghost()).toBe(`${clientX + 5}px`);
    act(() => {
      move(FAR);
      expect(screen.getByTestId('placing').hasAttribute('data-preview')).toBe(false);
    });
    lift(FAR);
    // A release beside the copy, with no move before it, writes nothing.
    wrote = [];
    press([1, 6]);
    move(middle([3, 1]));
    lift(middle([6, 5]));
    expect(wrote).toEqual([]);
  });

  it('begins nowhere in tap-only mode: the press takes the piece, a tap puts it down', () => {
    show(true);
    press([1, 1]);
    move(middle([6, 5]));
    expect(preview()).toBe('3,1');
    expect(screen.queryByTestId('decor-ghost')).toBeNull();
    lift(middle([6, 5]));
    expect(wrote).toEqual([]);
    fireEvent.click(button('6,1'));
    expect(wrote).toEqual([{ act: 'put', instanceId: 'shell-bench-1', plot: [6, 1] }]);
  });
});

describe('the keyboard', () => {
  it('goes from the tray to the preview, moves it, puts the piece down and comes back', () => {
    show();
    tray(BENCH).focus();
    fireEvent.click(tray(BENCH), { detail: 0 });
    expect(document.activeElement).toBe(button('3,1'));
    fireEvent.keyDown(button('3,1'), { key: 'ArrowRight' });
    expect(preview()).toBe('6,1');
    expect(document.activeElement).toBe(button('6,1'));
    fireEvent.keyDown(button('6,1'), { key: 'ArrowDown' });
    expect(preview()).toBe('6,5');
    expect(wrote).toEqual([]);
    fireEvent.click(button('6,5'), { detail: 0 });
    answer();
    expect(document.activeElement).toBe(tray(BENCH));
    // Escape lets a piece go, and comes back too.
    fireEvent.click(tray(BENCH), { detail: 0 });
    fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });
    expect(state.hand).toBeNull();
    expect(document.activeElement).toBe(tray(BENCH));
    expect(wrote).toHaveLength(1);
  });

  it('follows the preview when a sync takes the plot it was on', () => {
    show();
    tray(BENCH).focus();
    fireEvent.click(tray(BENCH), { detail: 0 });
    expect(document.activeElement).toBe(button('3,1'));
    act(() =>
      free([
        [6, 1],
        [6, 5],
      ]),
    );
    expect(preview()).toBe('6,1');
    expect(document.activeElement).toBe(button('6,1'));
    // Focus that is somewhere else stays there.
    tray(POT).focus();
    act(() => free([[6, 5]]));
    expect(document.activeElement).toBe(tray(POT));
    button('6,5').focus();
    fireEvent.click(document.activeElement as Element, { detail: 0 });
    expect(wrote).toEqual([{ act: 'put', instanceId: 'shell-bench-1', plot: [6, 5] }]);
  });

  it('goes on from the next key when the one it pressed goes off', () => {
    show();
    act(() => send({ type: 'take', instanceId: BENCH.instanceId }));
    fireEvent.click(button('3,1'));
    answer();
    const undo = screen.getByTestId('decor-undo');
    undo.focus();
    fireEvent.click(undo);
    answer();
    expect(document.activeElement).toBe(screen.getByTestId('decor-done'));
  });
});

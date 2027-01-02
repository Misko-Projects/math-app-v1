// base-ten-build in the Practice Pier's play screen (#331). Where the usual side panel leaves the mat
// too little room (kindergarten at 960 × 600 and 1024 × 640, both modes at 800 × 1280), the panel
// takes another shape (shapes.ts). These cases play the items that needed it, from the empty or
// prebuilt mat to the answer, and measure on the screen: every control at its minimum target and
// 12 px from every other, the mat clear of the panel, each piece whole in its own column, as many
// pieces as the child put there, and one piece size from the first tap to the right-answer screen.
// Then the order of events (resizes, turns, locks, a move still playing) and the keyboard focus.
// The sweeps (`pierFit`, `pierPortraitFit`) play every template as it starts.
// CI runs this file in `stories (fit A)` (ci.yml FIT_SPLIT), and its first cases, from the start to
// the right answer, on seeds 2 to 9 in the `stories (seeds …)` entries (`VITE_FIT_SEEDS`).
// `VITE_BTB_ORDERS=200` plays that many random orders.
import type { GeneratedItem } from '@number-island/shared';
import type { AgeMode } from '@number-island/ui';
import { flushSync } from 'react-dom';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  CONTROLS,
  type FeedbackState,
  findings,
  fitState,
  frame,
  host,
  itemOf,
  measureScreen,
  misfits,
  pressPadKey,
  SEEDS,
  settle as settleOnce,
  setupFitHarness,
  setViewport,
  show,
  stageEl,
} from './pierFitHarness';

setupFitHarness();

const GAP = 12;
const TARGET = { k: 80, 'g1-up': 64 } as const;
/** The smallest disk and the smallest unit of a block (layout.ts DISK_FLOOR, U_FLOOR). */
const FLOOR = { disks: 26, blocks: 18 } as const;
const VALUE = { thousands: 1000, hundreds: 100, tens: 10, ones: 1 } as const;
type Kind = keyof typeof VALUE;
const KINDS = Object.keys(VALUE) as Kind[];
/** The items whose records #331 retired. */
const TEMPLATES = ['CPS.10.t1', 'PV.01.t2', 'PV.04.t1', 'PV.14.t1', 'PV.15.t1', 'PV.16.t1'];

const root = () => stageEl()?.querySelector<HTMLElement>('.ni-btb') as HTMLElement;
const all = (sel: string) =>
  [...root().querySelectorAll<HTMLElement>(sel)].filter((e) => !e.closest('.ni-btb__measure'));
const one = (sel: string) => {
  const el = all(sel)[0];
  if (!el) throw new Error(`no ${sel}`);
  return el;
};

/** A move an order plays (`move`) until its `end`. */
let playing: Animation | null = null;

/**
 * Settled, with every colour change over (the widget takes up a new room only once nothing on it
 * moves, the keys' change after a lock included), and two frames on: a turn can still be drawn
 * after the harness saw a still layout.
 */
async function settle(item: GeneratedItem) {
  await settleOnce(item.templateId);
  const moving = () =>
    root()
      .getAnimations({ subtree: true })
      .some(
        (a) =>
          a !== playing &&
          a.playState === 'running' &&
          a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY,
      );
  for (let i = 0; i < 120 && moving(); i += 1) await frame();
  for (let i = 0; i < 3; i += 1) await frame();
  await settleOnce(item.templateId);
}
async function put(item: GeneratedItem, mode: AgeMode, feedback: FeedbackState = {}, again = true) {
  show(item, mode, feedback, undefined, again);
  await settle(item);
}
async function resize(item: GeneratedItem, viewport: string) {
  await setViewport(viewport);
  await settle(item);
}

const unit = () => one('.ni-btb__work').style.getPropertyValue('--u');
const countOf = (k: Kind) => all(`.ni-btb__col .ni-btb__piece[data-kind="${k}"]`).length;
const counts = () => KINDS.map(countOf).join('/');
/** Where everything is: the panel's arrangement, the pieces' size and every control's place. */
const layout = () => {
  const side = one('.ni-btb__side');
  return JSON.stringify({
    panel: { ...side.dataset },
    unit: unit(),
    pieces: all('.ni-btb__piece > .ni-btb__art').map((e) => {
      const r = e.getBoundingClientRect();
      return `${r.width.toFixed(1)} × ${r.height.toFixed(1)}`;
    }),
    controls: all(CONTROLS).map((e) => {
      const r = e.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height].map((x) => Math.round(x)).join();
    }),
  });
};
/** The sizes alone: what a right answer's taller header must not change. */
const sizesOf = (of: string) => {
  const { panel, unit: u, pieces } = JSON.parse(of);
  return { panel, u, pieces };
};
const sizes = () => JSON.stringify(sizesOf(layout()));

type Widget = {
  mode: string;
  target: number;
  prebuilt?: Partial<Record<Kind, number>>;
  exact?: Partial<Record<Kind, number>>;
  pieces: Record<Kind, boolean>;
};
const widgetOf = (item: GeneratedItem) => item.widget as unknown as Widget;

const name = (el: HTMLElement) =>
  el.dataset.placeItem ?? el.dataset.trade ?? el.dataset.key ?? el.getAttribute('aria-label') ?? '';

/** Every rule of the issue on the screen now: an empty list when they hold. */
function rules(at: string, item: GeneratedItem, mode: AgeMode): string[] {
  const bad = findings(measureScreen(stageEl(), item, mode)).map((f) => `${at}: ${f}`);
  bad.push(...misfits(stageEl() as HTMLElement).map((f) => `${at}: ${f}`));
  const disks = root().dataset.pieces === 'disks';
  const px = Number.parseFloat(unit());
  const floor = disks ? FLOOR.disks : FLOOR.blocks;
  if (!(px >= floor)) bad.push(`${at}: pieces ${px} px, the floor ${floor}`);

  // Controls: the board and the tray's pad lie under their contents, and are measured below.
  const controls = all(CONTROLS).filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && !el.matches('.ni-btb__board, .ni-btb__traypad');
  });
  for (const [i, el] of controls.entries()) {
    const a = el.getBoundingClientRect();
    const side = Math.min(a.width, a.height);
    if (side < TARGET[mode] - 0.5) bad.push(`${at}: ${name(el)} ${side.toFixed(1)} px`);
    for (const other of controls.slice(i + 1)) {
      const b = other.getBoundingClientRect();
      const gap = Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
      if (gap < GAP - 0.5) bad.push(`${at}: ${name(el)} ${gap.toFixed(1)} px from ${name(other)}`);
    }
  }
  // The mat clear of the whole panel.
  const board = one('.ni-btb__board').getBoundingClientRect();
  for (const part of all('.ni-btb__goal, .ni-btb__exact, .ni-btb__traypad, .ni-btb__side button')) {
    const b = part.getBoundingClientRect();
    const gap = Math.max(b.left - board.right, b.top - board.bottom);
    if (gap < GAP - 0.5) bad.push(`${at}: the mat ${gap.toFixed(1)} px from ${name(part)}`);
  }
  // Each piece whole in its own column and clear of its neighbours; one size a kind (disks: one
  // size for all), a ten ten ones tall.
  for (const kind of KINDS) {
    const pieces = all(`.ni-btb__col .ni-btb__piece[data-kind="${kind}"] > .ni-btb__art`);
    const col = pieces[0]?.closest('.ni-btb__col')?.getBoundingClientRect();
    if (!col) continue;
    const boxes = pieces.map((p) => p.getBoundingClientRect());
    for (const [i, r] of boxes.entries()) {
      if (
        r.left < col.left - 0.5 ||
        r.right > col.right + 0.5 ||
        r.top < col.top - 0.5 ||
        r.bottom > col.bottom + 0.5
      )
        bad.push(`${at}: ${kind} ${i} outside its column`);
      const tall = disks || kind === 'ones' ? px : px * 10;
      if (Math.abs(r.height - tall) > 0.5)
        bad.push(`${at}: ${kind} ${i} ${r.height} px tall, not ${tall}`);
      for (const s of boxes.slice(i + 1)) {
        const apart = Math.max(
          s.left - r.right,
          r.left - s.right,
          s.top - r.bottom,
          r.top - s.bottom,
        );
        if (apart < 2 - 0.1) bad.push(`${at}: two ${kind} ${apart.toFixed(1)} px apart`);
      }
    }
  }
  return bad;
}

/** What the item asks the child to put on the mat, tapped from the tray piece by piece. */
async function fill(item: GeneratedItem, each: () => void): Promise<void> {
  const w = widgetOf(item);
  const have = { thousands: 0, hundreds: 0, tens: 0, ones: 0, ...w.prebuilt };
  let rest = w.target - KINDS.reduce((a, k) => a + have[k] * VALUE[k], 0);
  for (const k of KINDS) {
    if (!w.pieces[k]) continue;
    for (; rest >= VALUE[k]; rest -= VALUE[k]) {
      const before = countOf(k);
      one(`[data-place-item="tray-${k}"]`).click();
      await frame();
      one('.ni-btb__board').click();
      await frame();
      await frame();
      if (countOf(k) !== before + 1) throw new Error(`${item.templateId}: no ${k} came`);
      each();
    }
  }
}

/** Every ten the mat can make, made (the play screen here has reduced motion: at once). */
async function fuseAll(item: GeneratedItem, each: () => void): Promise<number> {
  let n = 0;
  for (; n < 5; n += 1) {
    const fuse = all('[data-trade^="fuse-"]:not(:disabled)')[0];
    if (!fuse) break;
    fuse.click();
    await settle(item);
    each();
  }
  return n;
}

const check = () => one('.ni-btb__checkslot .ni-btn, .ni-btb__side--pad > .ni-btn');
const sent = () => JSON.stringify(fitState.responses.at(-1));

describe('base-ten-build keeps its blocks readable and its controls apart at 960x600, 1280x800 and 800x1280 (#331)', () => {
  for (const viewport of ['960x600', '1024x640', '1280x800', '800x1280']) {
    it(`${viewport}: from the start to the right-answer screen, one piece size`, {
      timeout: 600_000,
    }, async () => {
      await setViewport(viewport);
      const bad: string[] = [];
      for (const template of TEMPLATES) {
        for (const mode of ['k', 'g1-up'] as const) {
          for (const seed of SEEDS) {
            const item = itemOf({ template, seed });
            const at = `${template} seed ${seed} ${mode}`;
            await put(item, mode, {}, false);
            const first = unit();
            const same = (when: string) => {
              if (unit() !== first) bad.push(`${at}, ${when}: pieces ${unit()}, first ${first}`);
            };
            bad.push(...rules(`${at}, first`, item, mode));
            const panel = JSON.stringify({ ...one('.ni-btb__side').dataset });
            const w = widgetOf(item);
            if (w.mode === 'read') {
              for (const digit of String(w.target)) await pressPadKey(digit);
              await settle(item);
              bad.push(...rules(`${at}, typed`, item, mode));
            } else {
              await fill(item, () => same('filling'));
              await settle(item);
              bad.push(...rules(`${at}, filled`, item, mode));
              if ((await fuseAll(item, () => same('a ten made'))) > 0)
                bad.push(...rules(`${at}, tens made`, item, mode));
              const value = KINDS.reduce((a, k) => a + countOf(k) * VALUE[k], 0);
              if (value !== w.target) bad.push(`${at}: the mat shows ${value}, not ${w.target}`);
            }
            if (JSON.stringify({ ...one('.ni-btb__side').dataset }) !== panel)
              bad.push(`${at}: the panel changed from ${panel}`);
            // The feedback phase: the item locked, and in kindergarten 6 px less room.
            const before = sizes();
            await put(item, mode, { right: true });
            bad.push(...rules(`${at}, right`, item, mode));
            if (sizes() !== before) bad.push(`${at}, right: ${sizes()}, was ${before}`);
            await put(item, mode);
            await put(item, mode, { line: { say: 'fb.retry' } });
            bad.push(...rules(`${at}, try again`, item, mode));
            if (sizes() !== before) bad.push(`${at}, try again: ${sizes()}, was ${before}`);
          }
        }
      }
      expect(bad).toEqual([]);
    });
  }
});

describe('base-ten-build keeps its blocks readable: played by touch and by keyboard at 960x600 (#331)', () => {
  /** Drags with the pointer, in steps, as a finger does. */
  const drag = async (from: HTMLElement, to: HTMLElement) => {
    await userEvent.dragAndDrop(from, to);
    await frame();
    await frame();
  };

  it('CPS.10.t1: a ten dragged on, one put back by a tap and one by a drag, the tens made, Check', {
    timeout: 120_000,
  }, async () => {
    await setViewport('960x600');
    const item = itemOf({ template: 'CPS.10.t1', seed: 1 }); // 8 tens and 2 ones, make 100
    await put(item, 'k', {}, false);
    const size = unit();
    expect(counts()).toBe('0/0/8/2');
    await drag(one('[data-place-item="tray-tens"]'), one('.ni-btb__board'));
    expect(counts()).toBe('0/0/9/2');
    // One too many: put back by tapping the column, then the tray's head (a pile gives a new one).
    await userEvent.click(one('[data-place-item="tray-tens"]'));
    await userEvent.click(one('.ni-btb__col[data-col="ones"] .ni-btb__grab'));
    expect(counts()).toBe('0/0/10/2');
    await userEvent.click(one('.ni-btb__col[data-col="tens"] .ni-btb__grab'));
    await userEvent.click(one('.ni-btb__traypad'), { position: { x: 50, y: 24 } });
    expect(counts()).toBe('0/0/9/2');
    await drag(one('.ni-btb__col[data-col="ones"] .ni-btb__grab'), one('.ni-btb__traypad'));
    expect(counts()).toBe('0/0/9/1');
    for (let i = 0; i < 9; i += 1) {
      one('[data-place-item="tray-ones"]').focus();
      await userEvent.keyboard('{Enter}');
      one('.ni-btb__board').focus();
      await userEvent.keyboard('{Enter}');
    }
    await settle(item);
    expect(counts()).toBe('0/0/9/10');
    expect(unit()).toBe(size);
    expect(rules('full', item, 'k')).toEqual([]);
    one('[data-trade="fuse-ones"]').focus();
    await userEvent.keyboard('{Enter}');
    await settle(item);
    expect(counts()).toBe('0/0/10/0');
    await userEvent.click(one('[data-trade="fuse-tens"]'));
    await settle(item);
    expect(counts()).toBe('0/1/0/0');
    expect(unit()).toBe(size);
    expect(rules('100', item, 'k')).toEqual([]);
    const n = fitState.responses.length;
    await userEvent.click(check());
    expect(fitState.responses.length).toBe(n + 1);
    expect(sent()).toContain('"hundreds":1');
  });

  it('PV.01.t2: 92 read from the mat, a wrong digit taken back, Check', {
    timeout: 60_000,
  }, async () => {
    await setViewport('960x600');
    const item = itemOf({ template: 'PV.01.t2', seed: 9 });
    expect(widgetOf(item).target).toBe(92);
    await put(item, 'k', {}, false);
    await pressPadKey('9');
    await pressPadKey('3');
    expect(one('.ni-btb__blank').textContent).toBe('93');
    await pressPadKey('back');
    await userEvent.keyboard('2');
    expect(one('.ni-btb__blank').textContent).toBe('92');
    expect(rules('typed', item, 'k')).toEqual([]);
    const n = fitState.responses.length;
    await userEvent.click(check());
    expect(fitState.responses.length).toBe(n + 1);
    expect(sent()).toContain('92');
  });
});

// ---------- the order of events ----------

/**
 * One step of an order: a window size, a lock or an unlock, or a move that plays until `end`.
 * `960x616+right`: answered right as the window changes, before the new room is measured.
 */
type Step = string;
const LOCK: FeedbackState = { picture: { kind: 'none' } as FeedbackState['picture'] };

async function step(item: GeneratedItem, mode: AgeMode, s: Step) {
  if (/^\d+x\d+$/.test(s)) await resize(item, s);
  else if (/^\d+x\d+\+right$/.test(s)) {
    const size = s.split('+')[0] as string;
    if (size === `${window.innerWidth}x${window.innerHeight}`) return step(item, mode, 'right');
    const answer = () => flushSync(() => show(item, mode, { right: true }, undefined, true));
    window.addEventListener('resize', answer, { once: true });
    await resize(item, size);
  } else if (s === 'lock') await put(item, mode, LOCK);
  else if (s === 'unlock') await put(item, mode);
  else if (s === 'right') await put(item, mode, { right: true });
  else if (s === 'move') {
    // A move on its way (03 §6.3), as a fuse's is: it ends at `end`.
    playing ??= one('.ni-btb__board').animate(
      [{ transform: 'translate(0px, 0px)' }, { transform: 'translate(0px, 0px)' }],
      60_000,
    );
  } else if (s === 'end') {
    playing?.finish();
    playing = null;
    await settle(item);
  } else if (s === 'hide') {
    host.style.display = 'none';
    await frame();
    await frame();
  } else if (s === 'show') {
    host.style.display = '';
    await settle(item);
  } else throw new Error(`no step ${s}`);
}

/**
 * The layout the rule gives after these window sizes: a new item's in the last one. A room that
 * grew without a turn keeps the panel of the smallest since the turn (the kit's rule,
 * useSmallestRoom), so the new item is opened in that one first.
 */
async function ruled(item: GeneratedItem, mode: AgeMode, viewports: string[]) {
  const rooms = viewports.map((v) => v.split('x').map(Number) as [number, number]);
  const last = rooms.at(-1) as [number, number];
  let [w, h] = last;
  for (const [x, y] of rooms.reverse()) {
    if (x > y !== last[0] > last[1]) break;
    w = Math.min(w, x);
    h = Math.min(h, y);
  }
  await setViewport(`${w}x${h}`);
  await put(item, mode, {}, false);
  if (w !== last[0] || h !== last[1]) await resize(item, last.join('x'));
  return layout();
}

/**
 * Plays the steps and holds them to the widget's rule (shapes.ts plannedRoom):
 * - after every step each control and piece is whole and apart (`rules`);
 * - a right answer changes no piece, unless the window was resized while the item was locked;
 * - unless it was, the layout is the one of a new item, once the child can answer.
 * After a right answer `unlock` is "next": a new item.
 */
async function playOrder(item: GeneratedItem, mode: AgeMode, steps: Step[]): Promise<string[]> {
  const bad: string[] = [];
  const order = `${item.templateId} ${mode}: ${steps.join(' ')}`;
  let now = steps[0] as string;
  // The sizes the widget took up since the item opened: of those that came while a move played,
  // the last one, when it ended.
  let seen = [now];
  let late: string | null = null;
  let phase = 'open' as 'open' | 'locked' | 'right';
  // The window resized in this lock, and in any lock of this item.
  let inLock = false;
  let ever = false;
  const visible = () => host.style.display !== 'none';
  const play = async (s: Step) => {
    if (phase === 'right' && (s === 'lock' || s.endsWith('right'))) return;
    const was = sizes();
    if (phase === 'right' && s === 'unlock') {
      if (playing) await step(item, mode, 'end');
      await put(item, mode, {}, false);
      [seen, late, phase, inLock, ever] = [[now], null, 'open', false, false];
    } else {
      await step(item, mode, s);
      const size = s.match(/^\d+x\d+/)?.[0];
      if (size) {
        now = size;
        if (playing) late = size;
        else seen.push(size);
      }
      if (s === 'end' && late) {
        seen.push(late);
        late = null;
      }
      if (s === 'unlock') [phase, inLock] = ['open', false];
      else if (s === 'lock') phase = 'locked';
      else if (s.endsWith('right')) phase = 'right';
      if (phase !== 'open' && size) inLock = ever = true;
      if (s === 'right' && !inLock && sizes() !== was)
        bad.push(`${order}: right ${sizes()}, was ${was}`);
    }
    if (visible() && !playing) bad.push(...rules(`${order}, after ${s}`, item, mode));
  };
  await setViewport(now);
  await put(item, mode, {}, false);
  for (const s of steps.slice(1)) await play(s);
  if (!visible()) await play('show');
  if (playing) await play('end');
  if (phase === 'right') return bad;
  await play('unlock');
  const end = layout();
  const [same, windows] = [!ever, seen];
  await play('right');
  if (same) {
    const want = await ruled(item, mode, windows);
    if (end !== want) bad.push(`${order}: ${end}, the rule ${want}`);
  }
  return bad;
}

describe('base-ten-build keeps its blocks readable in any order of events (#331)', () => {
  const ORDERS: Step[][] = [
    ['960x601', '960x600'],
    ['960x606', 'lock', '960x600', 'unlock'],
    ['960x600', 'lock', 'unlock', 'lock'],
    ['960x600', 'right', '960x601', 'unlock'],
    ['960x600', '800x1280'],
    ['960x600', '800x1280', '960x600'],
    ['800x1280', 'lock', '960x600', 'unlock'],
    ['800x1280', 'right', '960x600', '800x1280'],
    ['1024x640', '800x1280', '1024x640'],
    ['960x600', 'move', '800x1280', 'end'],
    ['800x1280', 'move', '960x600', 'lock', 'end'],
    ['960x600', 'move', '960x604', 'right', 'end', 'unlock'],
    ['960x600', 'hide', 'show'],
    ['800x1280', 'hide', '960x600', 'show'],
    // The window resized on the right-answer screen, whose header already has its 6 px.
    ['960x640', 'right', '960x616'],
    ['960x640', 'right', '960x616', '960x640'],
    ['960x640', 'right', '800x1280', '960x616'],
    ['960x640', '960x616+right'],
    ['960x640', '960x616+right', '960x640'],
    // The widget is at its widest: a wider window leaves its room as it is.
    ['1360x608', '1400x608', 'right'],
    ['1360x608', 'right', '1400x608', '1400x616'],
    // The window turns there and leaves the room as it is.
    ['800x840', '1360x1400', '1440x1400', 'right'],
    ['800x840', '1360x1400', 'move', '1440x1400', 'end'],
    // Made lower while a move plays, then locked: taken up with the height kept free.
    ['960x640', 'move', '960x616', 'lock', 'end', 'right'],
    ['1280x608', 'move', '1280x604', 'lock', 'end', 'right'],
  ];
  it('the table of orders: resizes, turns, locks, a move still playing, a hidden page', {
    timeout: 600_000,
  }, async () => {
    const bad: string[] = [];
    for (const [template, seed] of [
      ['CPS.10.t1', 1],
      ['PV.15.t1', 1],
      ['PV.16.t1', 1],
      ['PV.01.t2', 9],
    ] as const) {
      const item = itemOf({ template, seed });
      for (const steps of ORDERS) bad.push(...(await playOrder(item, 'k', steps)));
    }
    expect(bad).toEqual([]);
  });

  it('a window made lower on the right-answer screen: the layout of a new item answered there', {
    timeout: 120_000,
  }, async () => {
    for (const [template, seed] of [
      ['CPS.10.t1', 1],
      ['PV.15.t1', 1],
      ['PV.16.t1', 1],
      ['PV.01.t2', 9],
    ] as const) {
      const item = itemOf({ template, seed });
      const answered = async (...windows: string[]) => {
        await setViewport(windows[0] as string);
        await put(item, 'k', {}, false);
        await put(item, 'k', { right: true });
        for (const size of windows.slice(1)) await resize(item, size);
        return layout();
      };
      const want = await answered('960x616');
      expect(await answered('960x640', '960x616'), template).toBe(want);
      expect(await answered('960x640', '800x1280', '960x616'), template).toBe(want);
    }
  });

  it('a window that grows without turning keeps the keys where they are, one that turns does not', {
    timeout: 60_000,
  }, async () => {
    const item = itemOf({ template: 'PV.01.t2', seed: 9 });
    const beside = () => one('.ni-btb__side').dataset.beside;
    // At 800 x 840 the widget's own room is wider than tall, at 800 x 1280 it is not.
    await setViewport('800x840');
    await put(item, 'k', {}, false);
    const was = beside();
    await resize(item, '800x1280');
    expect(beside()).toBe(was);
    await put(item, 'k', {}, false);
    const portrait = beside();
    expect(portrait).not.toBe(was);
    await setViewport('960x600');
    await put(item, 'k', {}, false);
    await resize(item, '800x1280');
    expect(beside()).toBe(portrait);
    // At the widget's widest a turn leaves its room as it is: taken up at once all the same.
    await setViewport('1440x1400');
    await put(item, 'k', {}, false);
    const wide = layout();
    await setViewport('800x840');
    await put(item, 'k', {}, false);
    await resize(item, '1360x1400');
    await resize(item, '1440x1400');
    expect(layout()).toBe(wide);
    await put(item, 'k', { right: true });
    expect(sizes()).toBe(JSON.stringify(sizesOf(wide)));
  });

  it('sizes a window had while a move played in a locked item leave no trace', {
    timeout: 240_000,
  }, async () => {
    for (const [template, seed] of [
      ['CPS.10.t1', 1],
      ['PV.15.t1', 1],
      ['PV.16.t1', 1],
      ['PV.01.t2', 9],
    ] as const) {
      const item = itemOf({ template, seed });
      // Opened in the first window and locked; then the others, all while a move plays.
      const after = async (...windows: string[]) => {
        await setViewport(windows[0] as string);
        await put(item, 'k', {}, false);
        for (const s of ['lock', 'move', ...windows.slice(1), 'end']) await step(item, 'k', s);
        return layout();
      };
      for (const [first, between, last] of [
        ['800x1280', '800x840', '800x1280'],
        ['960x640', '960x616', '960x640'],
        ['960x640', '800x1280', '960x640'],
        ['1280x640', '1280x600', '1280x620'],
        ['960x640', '960x600', '960x616'],
        ['800x1280', '960x600', '800x1100'],
      ] as const) {
        const straight = first === last ? await after(first) : await after(first, last);
        expect(await after(first, between, last), `${template}: ${first} ${between} ${last}`).toBe(
          straight,
        );
      }
    }
  });

  it('random orders of the same steps, the same ones each run', { timeout: 840_000 }, async () => {
    let state = 331;
    const pick = <T,>(of: readonly T[]): T => {
      state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
      return of[Math.floor((state / 0x80000000) * of.length)] as T;
    };
    const VIEWPORTS = [
      '960x600',
      '1024x640',
      '1024x768',
      '1280x800',
      '1366x1024',
      '800x1280',
      '768x1024',
    ];
    const bad: string[] = [];
    for (let n = 0; n < Number(import.meta.env.VITE_BTB_ORDERS ?? 12); n += 1) {
      const item = itemOf({ template: pick(TEMPLATES), seed: pick([1, 4, 9]) });
      let [w, h] = pick(VIEWPORTS).split('x').map(Number) as [number, number];
      const steps: Step[] = [`${w}x${h}`];
      for (let i = pick([3, 4, 5, 6]); i > 0; i -= 1) {
        const s = pick([
          'size',
          'size',
          'nudge',
          'nudge',
          'lock',
          'unlock',
          'right',
          'answer',
          'move',
          'end',
        ]);
        if (s === 'size' || s === 'answer')
          [w, h] = pick(VIEWPORTS).split('x').map(Number) as [number, number];
        if (s === 'nudge') h += pick([-7, -6, -1, 1, 5, 6, 12]);
        const size = `${w}x${Math.max(600, h)}`;
        steps.push(s === 'answer' ? `${size}+right` : /size|nudge/.test(s) ? size : s);
      }
      bad.push(...(await playOrder(item, pick(['k', 'k', 'g1-up'] as const), steps)));
    }
    expect(bad).toEqual([]);
  });
});

describe('base-ten-build keeps its blocks readable and the focus where it is when the window turns (#331)', () => {
  it('each pile, column, trade, key, the answer, the goal, a chip and Check, from 1024x640 to 800x1280 and back', {
    timeout: 300_000,
  }, async () => {
    const bad: string[] = [];
    for (const [template, seed] of [
      ['CPS.10.t1', 1],
      ['PV.16.t1', 1],
      ['PV.14.t1', 1],
      ['PV.01.t2', 9],
    ] as const) {
      const item = itemOf({ template, seed });
      await setViewport('1024x640');
      await put(item, 'k', {}, false);
      if (template === 'PV.01.t2') {
        await pressPadKey('9');
      } else {
        // Something on the mat to hold, and Check free.
        await fill(item, () => undefined);
      }
      await settle(item);
      const was = counts();
      const parts = all(CONTROLS).filter(
        (e) => !(e as HTMLButtonElement).disabled && e.getAttribute('aria-disabled') !== 'true',
      );
      if (parts.length < 4) bad.push(`${template}: only ${parts.length} parts to focus`);
      for (const part of parts) {
        part.focus();
        if (document.activeElement !== part) {
          bad.push(`${template}: ${name(part)} takes no focus`);
          continue;
        }
        for (const viewport of ['800x1280', '1024x640']) {
          await resize(item, viewport);
          const now = document.activeElement as HTMLElement | null;
          if (now !== part)
            bad.push(
              `${template}: ${name(part)} gave the focus to ${now?.className} at ${viewport}`,
            );
        }
      }
      if (counts() !== was) bad.push(`${template}: the mat ${counts()}, was ${was}`);
      if (template === 'PV.01.t2' && one('.ni-btb__blank').textContent !== '9')
        bad.push(`${template}: typed ${one('.ni-btb__blank').textContent}`);
    }
    expect(bad).toEqual([]);
  });
});

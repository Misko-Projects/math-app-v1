// Each child's motor settings (06 §7, #270) reach play, in Chromium with the real app booted (its
// own IndexedDB, no network, no audio). A synthetic family of two: Ada (K) plays tap-only, Ben
// (grade 2) drags with a 72 px snap distance. Under each child's `ChildUi`:
// - a shared-primitive widget (the ten-frame, `useDragToTarget`), and
// - the custom decoration handler (`DecorDrag` over the island's plot buttons, `PlotTargets`).
// Tap-only: a drag moves nothing on either, and tap, then tap still completes the move. Dragging:
// a drop just inside the radius lands, one just outside it does not (the piece goes back), a
// cancelled move does nothing, and tapping source then destination settles exactly as a drop.
// The children are switched A, B, A, B, each keeping their own values every time.

import {
  type ChildProfile,
  type DecorDef,
  defaultChildSettings,
  type InteractionEvent,
  type Plot,
  settingsKey,
  type WidgetConfig,
} from '@number-island/shared';
import { createAudioManager, DECOR_IDS, plotBox, WidgetHost } from '@number-island/ui';
import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { type PlotTarget, PlotTargets } from '@/island/building/PlotTargets';
import type { SceneMap } from '@/island/building/sceneMap';
import { DecorDrag } from '@/island/decorate/DecorTray';
import type { DecorItem } from '@/island/decorate/rules';
import '@/styles.css';
import { AppProviders, ChildUi } from './AppServices';
import { type AppServices, bootApp } from './boot/boot';

const ADA = '019c0000-0000-7000-8000-000000270a10';
const BEN = '019c0000-0000-7000-8000-000000270b20';
const RADIUS = 72;

function profile(id: string, familyId: string, grade: ChildProfile['grade'], name: string) {
  return {
    id,
    familyId,
    name,
    birthYear: 2019,
    grade,
    advanced: false,
    avatar: {
      skinTone: 's03',
      faceShape: 'round',
      hairStyle: 'short',
      hairColor: 'brown',
      eyeShape: 'round',
      eyeColor: 'brown',
      eyebrows: 'soft',
      glasses: null,
      freckles: false,
      beautyMark: false,
      top: 'tee',
      topColor: 'blue',
      bottom: 'shorts',
      bottomColor: 'green',
      shoes: 'sneakers',
      shoesColor: 'red',
      hat: null,
      accessory: null,
      buddy: 'nib',
    },
    picturePasswordHash: null,
    guide: 'shelly',
    avatarMade: true,
    skipPlacement: true,
    createdAt: 1,
    updatedAt: 1,
  } as ChildProfile;
}

/** Show 5 on one ten-frame: counters in a pile, ten cells as targets. */
const TENFRAME = {
  format: 'tenframe-fill',
  frames: 1,
  size: 10,
  prefilled: [],
  requireStandardFill: false,
  thenAsk: null,
  skin: 'frame',
  goal: 'show-n',
  n: 5,
} as unknown as WidgetConfig;

/** Place 3/4 on a line from 0 to 1 by dragging the dot (a custom pointer surface). */
const FRACTION_LINE = {
  format: 'fraction-line',
  max: 1,
  ticksShown: true,
  labels: 'ends',
  skin: 'line',
  decimalLabels: false,
  denominator: 4,
  mode: 'place',
  target: { a: 3, b: 4 },
} as unknown as WidgetConfig;

// ---------- the decoration harness: one piece on the map, one offered plot ----------

const MAP: SceneMap = { scale: 1, point: (x, y) => ({ left: x, top: y }) };
const PIECE_AT: Plot = [1, 1];
const PLOT: Plot = [6, 1];
const DECOR_ID = DECOR_IDS[0] as string;
const PIECE: DecorItem = {
  instanceId: `${DECOR_ID}-1`,
  def: { id: DECOR_ID, art: `decor/${DECOR_ID}`, footprint: [1, 1] } as unknown as DecorDef,
  pos: PIECE_AT,
};
/** The offered plot's button, in the layer's px, far right of the piece. */
const TARGET: PlotTarget = { plot: PLOT, left: 560, top: 60, width: 80, height: 80 };

const decorLog: string[] = [];

function DecorHarness() {
  const [selected, setSelected] = useState<DecorItem | null>(null);
  const [over, setOver] = useState<Plot | null | undefined>(undefined);
  return (
    <div className="relative" style={{ width: 720, height: 240 }} data-testid="decor-harness">
      <DecorDrag
        open
        map={MAP}
        items={[PIECE]}
        selected={selected}
        targets={selected ? [TARGET] : []}
        shown={over ?? null}
        onOver={setOver}
        onSelect={(id) => {
          decorLog.push(`select:${id}`);
          setSelected(PIECE);
        }}
        onDrop={(plot) => {
          decorLog.push(`drop:${plot.join(',')}`);
          setSelected(null);
        }}
      />
      {selected ? (
        <PlotTargets
          targets={[TARGET]}
          onPick={(plot) => {
            decorLog.push(`tap:${plot.join(',')}`);
            setSelected(null);
          }}
        />
      ) : null}
    </div>
  );
}

// ---------- the page ----------

let root: Root | null = null;
let app: AppServices | null = null;
let host: HTMLElement;
let trace: InteractionEvent[] = [];
let showing = 0;

function render(childId: string) {
  showing += 1;
  trace = [];
  decorLog.length = 0;
  const grade = childId === ADA ? 'k' : 'g1-up';
  root?.render(
    <AppProviders services={app as AppServices}>
      <ChildUi ageMode={grade} childId={childId}>
        <div data-testid="child" data-child={childId}>
          <WidgetHost
            config={TENFRAME}
            tier="concrete"
            itemKey={`${childId}-${showing}`}
            onResponse={() => {}}
            onInteract={(e) => trace.push(e)}
          />
          <DecorHarness />
          <div data-testid="fraction-line">
            <WidgetHost
              config={FRACTION_LINE}
              tier="concrete"
              itemKey={`${childId}-${showing}-line`}
              onResponse={() => {}}
              onInteract={() => {}}
            />
          </div>
        </div>
      </ChildUi>
    </AppProviders>,
  );
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const frames = async (n = 4) => {
  for (let i = 0; i < n; i += 1) await frame();
};
async function until(test: () => boolean, what: string, ms = 10_000) {
  const end = performance.now() + ms;
  while (!test()) {
    if (performance.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 25));
  }
}

/** Shows a child and waits until their own settings are on the screen (`data-tap-only`). */
async function showChild(childId: string) {
  render(childId);
  const tapOnly = childId === ADA;
  await until(
    () =>
      document.querySelector(`[data-child="${childId}"]`) !== null &&
      document.querySelector('[data-place-item]') !== null &&
      (document.querySelector('.ni-root[data-tap-only="true"]') !== null) === tapOnly,
    `${childId} with tap-only ${tapOnly}`,
  );
  await frames(6);
}

const center = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

let pointerSeq = 10;
function pointer(type: string, el: Element, x: number, y: number, id: number, buttons: number) {
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: id,
      pointerType: 'touch',
      isPrimary: true,
      clientX: x,
      clientY: y,
      button: 0,
      buttons,
      width: 24,
      height: 24,
      pressure: buttons ? 0.5 : 0,
    }),
  );
}

/** A touch drag from `el`'s centre to `to`, let go there (or cancelled by the system). */
async function touchDrag(el: Element, to: { x: number; y: number }, end: 'up' | 'cancel' = 'up') {
  const from = center(el);
  const id = ++pointerSeq;
  pointer('pointerdown', el, from.x, from.y, id, 1);
  const steps = 10;
  for (let i = 1; i <= steps; i++) {
    const x = from.x + ((to.x - from.x) * i) / steps;
    const y = from.y + ((to.y - from.y) * i) / steps;
    pointer('pointermove', document.elementFromPoint(x, y) ?? el, x, y, id, 1);
    await frame();
  }
  const over = document.elementFromPoint(to.x, to.y) ?? el;
  pointer(end === 'up' ? 'pointerup' : 'pointercancel', over, to.x, to.y, id, 0);
  await frames(2);
}

/** The ten-frame's cells, each a drop target (`data-place-target`) while it is empty. */
const cells = () => [...document.querySelectorAll<HTMLElement>('[data-cell]')];
/** Which cells hold a counter: the settled result of a move. */
const filled = () =>
  cells()
    .filter((c) => c.getAttribute('data-filled') === 'true')
    .map((c) => c.getAttribute('data-cell') as string)
    .sort();
const kinds = () => trace.map((e) => `${e.t}:${e.target}`);
/** A counter still in the pile (not in a cell). */
const pileCounter = () => {
  const c = [...document.querySelectorAll<HTMLElement>('[data-counter]')].find(
    (el) => el.closest('[data-cell]') === null,
  );
  if (!c) throw new Error('no counter in the pile');
  return c;
};
/** The open cells' drop targets (the pad inside each empty cell). */
const pads = () => [...document.querySelectorAll<HTMLElement>('[data-cell] [data-place-target]')];
/** The cell with this id. */
const cell = (id: string) => document.querySelector(`[data-cell="${id}"]`) as HTMLElement;

/**
 * A point at `distance` px from the cells' common box, level with the cell nearest that side: the
 * nearest cell is exactly `distance` away and every other cell farther. The side is the one facing
 * the pile, so the point is on the screen and on the way.
 */
function besideCells(distance: number) {
  const rects = pads().map((c) => c.getBoundingClientRect());
  const box = {
    left: Math.min(...rects.map((r) => r.left)),
    right: Math.max(...rects.map((r) => r.right)),
    top: Math.min(...rects.map((r) => r.top)),
    bottom: Math.max(...rects.map((r) => r.bottom)),
  };
  const pile = center(pileCounter());
  const first = rects[0] as DOMRect;
  if (pile.y >= box.bottom) return { x: first.left + first.width / 2, y: box.bottom + distance };
  if (pile.y <= box.top) return { x: first.left + first.width / 2, y: box.top - distance };
  if (pile.x <= box.left) return { x: box.left - distance, y: first.top + first.height / 2 };
  return { x: box.right + distance, y: first.top + first.height / 2 };
}

/** The decoration layer's point for a layer-px position. */
function layerPoint(left: number, top: number) {
  const box = (
    document.querySelector('[data-testid="decor-drag"]') as HTMLElement
  ).getBoundingClientRect();
  return { x: box.left + left, y: box.top + top };
}
/** The piece on the map: the middle of its plot's box. */
function pieceCenter() {
  const b = plotBox(PIECE_AT, [1, 1]);
  return layerPoint(b.x + b.w / 2, b.y + b.h / 2);
}
/** Presses the piece on the map and drags it to `to`. */
async function dragPiece(to: { x: number; y: number }, end: 'up' | 'cancel' = 'up') {
  const layer = document.querySelector('[data-testid="decor-drag"]') as HTMLElement;
  const from = pieceCenter();
  const id = ++pointerSeq;
  pointer('pointerdown', layer, from.x, from.y, id, 1);
  await frames(2);
  let ghost = false;
  for (let i = 1; i <= 10; i++) {
    const x = from.x + ((to.x - from.x) * i) / 10;
    const y = from.y + ((to.y - from.y) * i) / 10;
    pointer('pointermove', layer, x, y, id, 1);
    await frame();
    ghost ||= document.querySelector('[data-testid="decor-ghost"]') !== null;
  }
  pointer(end === 'up' ? 'pointerup' : 'pointercancel', layer, to.x, to.y, id, 0);
  await frames(2);
  return { ghost };
}

beforeAll(async () => {
  await page.viewport(1280, 800);
  document.body.style.margin = '0';
  host = document.createElement('div');
  document.body.append(host);
  await new Promise<void>((resolve) => {
    const del = indexedDB.deleteDatabase('number-island');
    del.onsuccess = del.onerror = del.onblocked = () => resolve();
  });
  app = await bootApp({
    createAudio: (content) => createAudioManager({ narration: content.narration, manifest: null }),
    sync: { online: () => false, setTimer: () => 0, clearTimer: () => {} },
  });
  const { familyId } = await app.store.device();
  await app.store.putProfiles([
    profile(ADA, familyId, 'K', 'Ada'),
    profile(BEN, familyId, '2', 'Ben'),
  ]);
  await app.store.putSettings({
    key: settingsKey(ADA),
    value: { ...defaultChildSettings('K'), tapOnly: true },
  });
  await app.store.putSettings({
    key: settingsKey(BEN),
    value: { ...defaultChildSettings('2'), snapRadiusPx: RADIUS },
  });
  root = createRoot(host);
});
afterAll(() => {
  root?.unmount();
  app?.dispose();
});

async function tapOnlyChecks() {
  // The shared primitive: a drag onto a cell moves nothing and starts no drag.
  const before = filled();
  const counter = pileCounter();
  const home = counter.getBoundingClientRect();
  await touchDrag(counter, center(pads()[0] as HTMLElement));
  await frames(4);
  expect(kinds().filter((k) => k.startsWith('drag') || k.startsWith('drop'))).toEqual([]);
  expect(filled()).toEqual(before);
  expect(counter.getBoundingClientRect().left).toBeCloseTo(home.left, 0);
  expect(counter.hasAttribute('data-dragging')).toBe(false);
  // Tap, then tap: the counter goes in.
  const target = pads()[0] as HTMLElement;
  pileCounter().click();
  await frames(2);
  target.click();
  await until(() => filled().length === before.length + 1, 'a counter placed by two taps');

  // The decoration handler: a press takes the piece in hand, a drag shows no ghost and drops
  // nothing; a tap on the offered plot puts it there.
  const { ghost } = await dragPiece(center(document.body));
  expect(ghost).toBe(false);
  expect(decorLog).toEqual([`select:${PIECE.instanceId}`]);
  const plotButton = await until(
    () => document.querySelector('[data-plot="6,1"]') !== null,
    'the offered plot',
  ).then(() => document.querySelector('[data-plot="6,1"]') as HTMLElement);
  plotButton.click();
  expect(decorLog).toEqual([`select:${PIECE.instanceId}`, 'tap:6,1']);
}

async function draggingChecks() {
  // Just inside the radius: the counter lands in the nearest cell.
  const before = filled();
  await touchDrag(pileCounter(), besideCells(RADIUS - 3));
  await until(() => filled().length === before.length + 1, 'a drop just inside the radius');
  expect(kinds().filter((k) => k.startsWith('drop'))).toHaveLength(1);
  expect(kinds().at(-1)).not.toBe('drop:none');
  const afterDrop = filled();

  // Just outside it: nothing moves and the counter goes back (gently; no sound penalty).
  const counter = pileCounter();
  const home = counter.getBoundingClientRect();
  await touchDrag(counter, besideCells(RADIUS + 3));
  expect(kinds().at(-1)).toBe('drop:none');
  await until(
    () => Math.abs(counter.getBoundingClientRect().left - home.left) < 1,
    'the counter back home',
  );
  expect(filled()).toEqual(afterDrop);

  // A cancelled move: nothing happens.
  const n = trace.length;
  await touchDrag(
    pileCounter(),
    center(
      cells().find((c) => !afterDrop.includes(c.getAttribute('data-cell') ?? '')) as HTMLElement,
    ),
    'cancel',
  );
  expect(
    kinds()
      .slice(n)
      .filter((k) => k.startsWith('drop') && k !== 'drop:none'),
  ).toEqual([]);
  expect(filled()).toEqual(afterDrop);

  // The decoration handler: just inside the radius of the plot's button lands, just outside does
  // not, and a cancelled move does nothing.
  const outside = layerPoint(TARGET.left - (RADIUS + 3), TARGET.top + TARGET.height / 2);
  expect((await dragPiece(outside)).ghost).toBe(true);
  expect(decorLog.filter((l) => l.startsWith('drop'))).toEqual([]);
  await dragPiece(layerPoint(TARGET.left - 20, TARGET.top + 40), 'cancel');
  expect(decorLog.filter((l) => l.startsWith('drop'))).toEqual([]);
  await dragPiece(layerPoint(TARGET.left - (RADIUS - 3), TARGET.top + TARGET.height / 2));
  expect(decorLog.filter((l) => l.startsWith('drop'))).toEqual(['drop:6,1']);
}

describe('each child’s motor settings in play (06 §7, #270)', () => {
  it('tap-only Ada and dragging Ben, switched A, B, A, B', async () => {
    for (const id of [ADA, BEN, ADA, BEN]) {
      await showChild(id);
      if (id === ADA) await tapOnlyChecks();
      else await draggingChecks();
    }
  });

  it('tapping source then destination settles exactly as a drop', async () => {
    await showChild(BEN);
    const target = cells()[2] as HTMLElement;
    const id = target.getAttribute('data-cell') as string;
    await touchDrag(pileCounter(), center(target));
    await until(() => filled().includes(id), 'the dropped counter');
    const dropped = filled();
    const droppedTrace = kinds().filter((k) => k.startsWith('drop'));
    expect(droppedTrace).toEqual([`drop:${id}`]);
    await showChild(BEN);
    expect(filled()).toEqual([]);
    pileCounter().click();
    await frames(2);
    (cell(id).querySelector('[data-place-target]') as HTMLElement).click();
    await until(() => filled().includes(id), 'the tapped counter');
    expect(filled()).toEqual(dropped);
  });

  /** Ben's settings changed underneath the screen (as a sync would), then seen by it. */
  const setBen = async (tapOnly: boolean) => {
    await app?.store.putSettings({
      key: settingsKey(BEN),
      value: { ...defaultChildSettings('2'), snapRadiusPx: RADIUS, tapOnly },
    });
    await until(
      () => (document.querySelector('.ni-root[data-tap-only="true"]') !== null) === tapOnly,
      `Ben with tap-only ${tapOnly}`,
    );
    await frames(4);
  };

  it('a press held while tap-only arrives by sync becomes no drag (decorating, a custom widget)', async () => {
    try {
      await showChild(BEN);

      // Decorating: the piece is pressed with dragging on; tap-only arrives; then the finger moves
      // onto the plot and lifts. No ghost, no drop.
      const layer = document.querySelector('[data-testid="decor-drag"]') as HTMLElement;
      const from = pieceCenter();
      const to = layerPoint(TARGET.left + TARGET.width / 2, TARGET.top + TARGET.height / 2);
      const id = ++pointerSeq;
      pointer('pointerdown', layer, from.x, from.y, id, 1);
      await frames(2);
      await setBen(true);
      let ghost = false;
      for (let i = 1; i <= 10; i++) {
        const x = from.x + ((to.x - from.x) * i) / 10;
        const y = from.y + ((to.y - from.y) * i) / 10;
        pointer('pointermove', layer, x, y, id, 1);
        await frame();
        ghost ||= document.querySelector('[data-testid="decor-ghost"]') !== null;
      }
      pointer('pointerup', layer, to.x, to.y, id, 0);
      await frames(4);
      expect(ghost).toBe(false);
      expect(decorLog.filter((l) => l.startsWith('drop'))).toEqual([]);

      // The fraction line: the dot is pressed with dragging on; tap-only arrives; the finger moves
      // to 3/4 on the line and lifts. The dot stays home.
      await setBen(false);
      const line = document.querySelector('[data-testid="fraction-line"]') as HTMLElement;
      const dot = line.querySelector('[data-dot]') as HTMLElement;
      const stage = (line.querySelector('.ni-fline__stage') as HTMLElement).getBoundingClientRect();
      const at = { x: stage.left + stage.width * 0.75, y: stage.top + stage.height / 2 };
      const d0 = center(dot);
      const id2 = ++pointerSeq;
      pointer('pointerdown', dot, d0.x, d0.y, id2, 1);
      await frames(2);
      await setBen(true);
      for (let i = 1; i <= 10; i++) {
        const x = d0.x + ((at.x - d0.x) * i) / 10;
        const y = d0.y + ((at.y - d0.y) * i) / 10;
        pointer('pointermove', dot, x, y, id2, 1);
        await frame();
      }
      pointer('pointerup', dot, at.x, at.y, id2, 0);
      await frames(4);
      expect(line.querySelector('.ni-fline__dot--on')).toBeNull();
    } finally {
      await setBen(false);
    }
  });

  it('a press begun in tap-only stays a tap when dragging returns mid-press (review round 2)', async () => {
    try {
      await showChild(BEN);
      await setBen(true);
      const line = document.querySelector('[data-testid="fraction-line"]') as HTMLElement;
      const stage = (line.querySelector('.ni-fline__stage') as HTMLElement).getBoundingClientRect();
      const at = { x: stage.left + stage.width * 0.75, y: stage.top + stage.height / 2 };
      const drag = async (beforeMove?: () => Promise<void>) => {
        const dot = line.querySelector('[data-dot]') as HTMLElement;
        const d0 = center(dot);
        const id = ++pointerSeq;
        pointer('pointerdown', dot, d0.x, d0.y, id, 1);
        await frames(2);
        await beforeMove?.();
        for (let i = 1; i <= 10; i++) {
          const x = d0.x + ((at.x - d0.x) * i) / 10;
          const y = d0.y + ((at.y - d0.y) * i) / 10;
          pointer('pointermove', dot, x, y, id, 1);
          await frame();
        }
        pointer('pointerup', dot, at.x, at.y, id, 0);
        await frames(4);
      };
      // Pressed with tap-only on; dragging comes back before the finger moves. The dot stays home.
      await drag(() => setBen(false));
      expect(line.querySelector('.ni-fline__dot--on')).toBeNull();
      // A fresh press, now that dragging is on, drags the dot onto the line.
      await drag();
      await until(
        () => line.querySelector('.ni-fline__dot--on') !== null,
        'the dot dragged onto the line',
      );
    } finally {
      await setBen(false);
    }
  });
});

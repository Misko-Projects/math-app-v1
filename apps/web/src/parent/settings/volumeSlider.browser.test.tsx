// The volume sliders in Parent Settings under real input in Chromium (#374). React attaches effects
// a moment after the page shows a control, and a grown-up's first key or press can land in that
// moment. It must be kept: an effect that ran then once put the old value back, so the browser
// reported the old value (an arrow key) or no change at all (a press), and nothing was saved.
// React's queue is held here to make that moment as long as the test needs; nothing sleeps.

import type { ChildProfile } from '@number-island/shared';
import { createAudioManager } from '@number-island/ui';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { AppProviders } from '@/app/AppServices';
import { type AppServices, bootApp } from '@/app/boot/boot';
import '@/styles.css';
import type { ParentApi } from '../api';
import { ParentContextForTests } from '../ParentContext';
import { ParentSettings } from './ParentSettings';

/** React's scheduler runs from a MessagePort: while `on`, its messages wait. */
const queue = vi.hoisted(() => {
  const q = { on: false, waiting: [] as (() => void)[] };
  const own = Object.getOwnPropertyDescriptor(MessagePort.prototype, 'onmessage');
  Object.defineProperty(MessagePort.prototype, 'onmessage', {
    ...own,
    set(this: MessagePort, handler: ((e: MessageEvent) => void) | null) {
      const run = (e: MessageEvent) => {
        if (q.on) q.waiting.push(() => run(e));
        else handler?.call(this, e);
      };
      own?.set?.call(this, handler ? run : null);
    },
  });
  return q;
});
function runQueue() {
  queue.on = false;
  for (const run of queue.waiting.splice(0)) run();
}

/** An invented kindergarten child (`store.test-support` reads files, so it cannot load here). */
const ADA = {
  id: '019a0000-0000-7000-8000-00000000c001',
  name: 'Ada',
  birthYear: 2020,
  grade: 'K',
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
  createdAt: 1,
  updatedAt: 1,
};
let root: Root | null = null;
let host: HTMLDivElement | null = null;
let app: AppServices | null = null;

beforeAll(async () => {
  await page.viewport(1180, 820);
});

afterEach(async () => {
  runQueue();
  root?.unmount();
  host?.remove();
  app?.dispose();
  root = null;
  host = null;
  app = null;
  await new Promise<void>((resolve) => {
    const del = indexedDB.deleteDatabase('number-island');
    del.onsuccess = del.onerror = del.onblocked = () => resolve();
  });
});

const slider = () =>
  document.querySelectorAll<HTMLInputElement>('input[type="range"]')[2] as HTMLInputElement;

/** Opens Settings with React's queue held from the moment the sliders are on the page. */
async function open() {
  const services = await bootApp({
    createAudio: (content) => createAudioManager({ narration: content.narration, manifest: null }),
    sync: { online: () => false, setTimer: () => 0, clearTimer: () => {} },
  });
  app = services;
  const { familyId } = await services.store.device();
  await services.store.putProfile({ ...ADA, familyId } as ChildProfile);
  const write = services.store.putSettings.bind(services.store);
  const put = vi.spyOn(services.store, 'putSettings');
  const api = { health: () => Promise.reject(new Error('offline')) } as unknown as ParentApi;
  const router = createMemoryRouter([{ path: '/parent/settings', element: <ParentSettings /> }], {
    initialEntries: ['/parent/settings'],
  });
  host = document.createElement('div');
  document.body.append(host);
  const shown = new Promise<void>((resolve) => {
    const seen = new MutationObserver(() => {
      if (!slider()) return;
      seen.disconnect();
      queue.on = true;
      resolve();
    });
    seen.observe(document.body, { childList: true, subtree: true });
  });
  root = createRoot(host);
  root.render(
    <AppProviders services={services}>
      <ParentContextForTests api={api}>
        <RouterProvider router={router} />
      </ParentContextForTests>
    </AppProviders>,
  );
  await shown;
  expect(slider().value).toBe('5');
  slider().scrollIntoView({ block: 'center' });
  const saved = () =>
    put.mock.calls.map(([doc]) => (doc.value as { volumes: { music: number } }).volumes.music);
  return { services, put, write, saved };
}

const stored = async () => (await app?.store.familySettings())?.volumes.music;

/** Where on the slider a value sits, from its left edge. */
const spot = (value: number) => {
  const r = slider().getBoundingClientRect();
  return { x: 10 + ((r.width - 20) * value) / 10, y: r.height / 2 };
};

/** A real mouse through DevTools, in the test frame's own coordinates. */
async function mouse(
  type: 'mousePressed' | 'mouseMoved' | 'mouseReleased',
  value: number,
  below = 0,
) {
  const session = cdp() as unknown as {
    send(method: string, params: Record<string, unknown>): Promise<unknown>;
  };
  const frame = (window.frameElement as HTMLElement).getBoundingClientRect();
  const zoom = frame.width / window.innerWidth;
  const r = slider().getBoundingClientRect();
  const at = spot(value);
  await session.send('Input.dispatchMouseEvent', {
    type,
    x: frame.left + (r.left + at.x) * zoom,
    y: frame.top + (r.top + at.y + below) * zoom,
    button: 'left',
    buttons: type === 'mouseReleased' ? 0 : 1,
    clickCount: 1,
  });
}

describe('the first change of a volume slider, before React’s effects have run', () => {
  it('an arrow key moves one step and saves it once', async () => {
    const { saved } = await open();
    slider().focus();
    await userEvent.keyboard('{ArrowRight}');
    runQueue();
    await vi.waitFor(async () => expect(await stored()).toBe(0.6));
    expect(saved()).toEqual([0.6]);
    expect(slider().value).toBe('6');
  });

  it('one press on the track saves where it was pressed, once', async () => {
    const { saved } = await open();
    await userEvent.click(slider(), { position: spot(8) });
    runQueue();
    await vi.waitFor(async () => expect(await stored()).toBe(0.8));
    expect(saved()).toEqual([0.8]);
    expect(slider().value).toBe('8');
  });

  it('a drag of many steps saves once, when it is let go', async () => {
    const { saved } = await open();
    const steps: string[] = [];
    slider().addEventListener('input', () => steps.push(slider().value));
    await mouse('mousePressed', 5);
    for (const v of [6, 7, 8, 9]) await mouse('mouseMoved', v);
    runQueue();
    expect(steps).toEqual(['6', '7', '8', '9']);
    expect(saved()).toEqual([]);
    await mouse('mouseReleased', 9);
    await vi.waitFor(async () => expect(await stored()).toBe(0.9));
    expect(saved()).toEqual([0.9]);
  });
});

describe('a volume slider while an earlier save is still on its way', () => {
  it('stays under the finger when that save lands, and saves the drag too', async () => {
    const { services, put, write, saved } = await open();
    runQueue();
    const { store } = services;
    let land = () => {};
    const held = new Promise<void>((resolve) => {
      land = resolve;
    });
    put.mockImplementationOnce(async (doc) => {
      await held;
      return write(doc);
    });
    slider().focus();
    await userEvent.keyboard('{ArrowRight}');
    await mouse('mousePressed', 6);
    for (const v of [7, 8]) await mouse('mouseMoved', v);
    land();
    await vi.waitFor(async () => expect(await stored()).toBe(0.6));
    // Then another tablet turns the music off. Once the switch shows that, the page has also had
    // the volume saved before it.
    await store.mergeSettings(
      [
        {
          key: 'family',
          value: { ...(await store.familySettings()), music: false },
          updatedAt: Date.now() + 1000,
        },
      ],
      { source: 'server' },
    );
    await expect
      .element(page.getByRole('switch', { name: 'Music', exact: true }))
      .toHaveAttribute('aria-checked', 'false');
    expect(slider().value).toBe('8');
    await mouse('mouseReleased', 8);
    await vi.waitFor(async () => expect(await stored()).toBe(0.8));
    expect(saved()).toEqual([0.6, 0.8]);
  });
});

describe('a drag let go where it began', () => {
  it.each([
    ['on the slider', 0],
    ['away from it', 150],
  ])(
    'sends no change and saves nothing; then the slider follows another device: %s',
    async (_, below) => {
      const { services, put } = await open();
      runQueue();
      const { store } = services;
      /** Another tablet's change; the Music switch shows when the page has it. */
      const sync = async (volume: number, music: boolean) => {
        const family = await store.familySettings();
        const value = { ...family, music, volumes: { ...family.volumes, music: volume } };
        await store.mergeSettings([{ key: 'family', value, updatedAt: Date.now() + 60_000 }], {
          source: 'server',
        });
        await expect
          .element(page.getByRole('switch', { name: 'Music', exact: true }))
          .toHaveAttribute('aria-checked', String(music));
      };
      const sent: string[] = [];
      for (const type of ['input', 'change'])
        slider().addEventListener(type, () => sent.push(`${type} ${slider().value}`));
      await mouse('mousePressed', 5);
      await mouse('mouseMoved', 8);
      await sync(0.2, false);
      expect(slider().value).toBe('8');
      await mouse('mouseMoved', 5, below);
      await vi.waitFor(() => expect(sent).toEqual(['input 8', 'input 5']));
      // Still under the finger.
      expect(slider().value).toBe('5');
      await mouse('mouseReleased', 5, below);
      await vi.waitFor(() => expect(slider().value).toBe('2'));
      expect(sent).toEqual(['input 8', 'input 5']);
      await sync(0.3, true);
      expect(slider().value).toBe('3');
      expect(put).not.toHaveBeenCalled();
    },
  );
});

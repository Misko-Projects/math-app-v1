import { type ChildId, defaultChildSettings, settingsKey } from '@number-island/shared';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { CHILD_G2, CHILD_K, profile } from '@/data/store.test-support';
import type { ParentApi } from '../api';
import { CHOSEN_CHILD_KEY } from '../childChoice';
import { createParentGate } from '../gate';
import { ParentContextForTests } from '../ParentContext';
import { ParentSettings } from './ParentSettings';

const booted: AppServices[] = [];
let restore = () => {};
afterEach(() => {
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
  localStorage.clear();
});

async function renderSettings(chosen: string = CHILD_K) {
  const device = testDevice();
  restore = device.enableLiveQueries();
  const app = await device.boot();
  booted.push(app);
  await app.store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await app.store.putProfile(profile(CHILD_G2, '2', 'Ben'));
  localStorage.setItem(CHOSEN_CHILD_KEY, chosen);
  // The server out of reach: the AI help group says so and offers no switch.
  const api = { health: () => Promise.reject(new Error('offline')) } as unknown as ParentApi;
  const router = createMemoryRouter(
    [
      { path: '/parent/settings', element: <ParentSettings /> },
      { path: '/parent/family', element: <p>family</p> },
    ],
    { initialEntries: ['/parent/settings'] },
  );
  render(
    <AppProviders services={app}>
      <ParentContextForTests api={api} gate={createParentGate({ store: app.store, api })}>
        <RouterProvider router={router} />
      </ParentContextForTests>
    </AppProviders>,
  );
  await screen.findByRole('heading', { name: chosen === CHILD_K ? 'For Ada' : 'For Ben' });
  return app;
}

const status = () => document.querySelector('[role="status"].sr-only')?.textContent ?? '';
const child = (app: AppServices, id: string) => app.store.childSettings(id as ChildId);

describe('<ParentSettings>: every control saves at once, and says so', () => {
  it('the child’s play time, weekly goal and switches', async () => {
    const app = await renderSettings(CHILD_G2);
    fireEvent.change(screen.getByLabelText('Session length'), { target: { value: '25' } });
    await waitFor(async () => expect((await child(app, CHILD_G2)).sessionMinutes).toBe(25));
    await waitFor(() => expect(status()).toBe('Saved: session length.'));

    fireEvent.change(screen.getByLabelText('Daily limit'), { target: { value: '45' } });
    await waitFor(async () => expect((await child(app, CHILD_G2)).dailyCapMinutes).toBe(45));
    fireEvent.change(screen.getByLabelText('Daily limit'), { target: { value: 'null' } });
    await waitFor(async () => expect((await child(app, CHILD_G2)).dailyCapMinutes).toBeNull());

    fireEvent.change(screen.getByLabelText('Shells in the jar each week'), {
      target: { value: '9' },
    });
    await waitFor(async () => expect((await child(app, CHILD_G2)).weeklyGoal).toBe(9));

    fireEvent.click(screen.getByRole('switch', { name: 'Race your best run' }));
    await waitFor(async () => expect((await child(app, CHILD_G2)).timedChallenges).toBe(true));
    fireEvent.click(screen.getByRole('switch', { name: 'Say numbers when tapped' }));
    await waitFor(async () => expect((await child(app, CHILD_G2)).speakOnTap).toBe(true));
    expect(
      screen.getByRole('switch', { name: 'Say numbers when tapped' }).getAttribute('aria-checked'),
    ).toBe('true');
    // Everything saved so far is still there: each save starts from the newest document.
    expect(await child(app, CHILD_G2)).toMatchObject({
      sessionMinutes: 25,
      dailyCapMinutes: null,
      weeklyGoal: 9,
      timedChallenges: true,
    });
    // Ada's settings are untouched.
    expect((await child(app, CHILD_K)).sessionMinutes).toBe(10);
  });

  it('quiet hours: on with a default, then a time; two equal times are refused', async () => {
    const app = await renderSettings();
    fireEvent.click(screen.getByRole('switch', { name: 'Quiet hours' }));
    await waitFor(async () =>
      expect((await child(app, CHILD_K)).quietHours).toEqual({ start: '19:30', end: '07:00' }),
    );
    fireEvent.change(await screen.findByLabelText('From'), { target: { value: '20:15' } });
    await waitFor(async () =>
      expect((await child(app, CHILD_K)).quietHours).toEqual({ start: '20:15', end: '07:00' }),
    );
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '20:15' } });
    expect(await screen.findByText('Choose two different times.')).toBeTruthy();
    expect((await child(app, CHILD_K)).quietHours).toEqual({ start: '20:15', end: '07:00' });
    fireEvent.click(screen.getByRole('switch', { name: 'Quiet hours' }));
    await waitFor(async () => expect((await child(app, CHILD_K)).quietHours).toBeNull());
  });

  it('in kindergarten the race switch is off and cannot be turned on', async () => {
    await renderSettings();
    const race = screen.getByRole('switch', { name: 'Race your best run' });
    expect(race.getAttribute('aria-checked')).toBe('false');
    expect((race as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Always off in kindergarten\.$/)).toBeTruthy();
  });

  it('the family’s sound: music, a volume by keyboard, voice speed', async () => {
    const app = await renderSettings();
    fireEvent.click(screen.getByRole('switch', { name: 'Music' }));
    await waitFor(async () => expect((await app.store.familySettings()).music).toBe(false));

    const music = screen.getByRole('slider', { name: 'Music volume' });
    expect(music.getAttribute('aria-valuetext')).toBe('50 percent');
    // A drag's steps (`input`) only move it; the browser's `change` saves it: at the drag's end, on
    // each arrow key, and on a VoiceOver or TalkBack adjustment, which sends no key or pointer event.
    fireEvent.input(music, { target: { value: '3' } });
    await new Promise((r) => setTimeout(r, 20));
    expect((await app.store.familySettings()).volumes.music).toBe(0.5);
    fireEvent.change(music, { target: { value: '7' } });
    await waitFor(async () =>
      expect((await app.store.familySettings()).volumes).toEqual({
        voice: 1,
        sfx: 0.8,
        music: 0.7,
      }),
    );
    await waitFor(() => expect(status()).toBe('Saved: music volume.'));

    fireEvent.change(screen.getByLabelText('Voice speed'), { target: { value: '0.9' } });
    await waitFor(async () => expect((await app.store.familySettings()).voiceRate).toBe(0.9));
  });

  it('a quick step and a step back while the first save is slow end at the step back (#23 review)', async () => {
    const app = await renderSettings();
    const put = app.store.putSettings.bind(app.store);
    let release = () => {};
    const held = new Promise<void>((r) => {
      release = r;
    });
    const spy = vi
      .spyOn(app.store, 'putSettings')
      .mockImplementationOnce(async (doc) => {
        await held;
        return put(doc);
      })
      .mockImplementation(put);
    const music = screen.getByRole('slider', { name: 'Music volume' });
    fireEvent.change(music, { target: { value: '6' } });
    fireEvent.change(music, { target: { value: '5' } });
    await new Promise((r) => setTimeout(r, 20));
    release();
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
    await waitFor(async () => expect((await app.store.familySettings()).volumes.music).toBe(0.5));
    await waitFor(() =>
      expect(screen.getByRole('slider', { name: 'Music volume' })).toHaveProperty('value', '5'),
    );
  });

  it('the family part links to picture passwords; with the server out of reach, no hints switch', async () => {
    await renderSettings();
    const family = screen
      .getByRole('heading', { name: 'For the family' })
      .closest('section') as HTMLElement;
    expect(within(family).getByRole('link', { name: 'Family and this device' })).toBeTruthy();
    expect(
      await within(family).findByText(/Couldn’t reach your Number Island server, so the hints/),
    ).toBeTruthy();
    expect(within(family).queryByRole('switch', { name: /Hints from/ })).toBeNull();
  });

  it('a failed save says so', async () => {
    const app = await renderSettings();
    vi.spyOn(app.store, 'putSettings').mockRejectedValueOnce(new Error('disk full'));
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Session length'), { target: { value: '15' } });
    });
    await waitFor(() => expect(status()).toBe('Couldn’t save session length. Try again.'));
  });
});

describe('<ParentSettings>: a volume’s first change, and exactly one save for each (#374)', () => {
  const music = () => screen.getByRole('slider', { name: 'Music volume' }) as HTMLInputElement;
  /** What the browser does: the value moves, then the event, with nothing of React's in between. */
  const send = (el: HTMLInputElement, type: 'input' | 'change', value?: string) => {
    if (value !== undefined)
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event(type, { bubbles: true }));
  };
  /** Runs `act` as soon as the sliders are on the page, before React runs its waiting effects. */
  async function atFirstSight(act: (el: HTMLInputElement) => void) {
    const seen = new MutationObserver(() => {
      const el = document.querySelectorAll<HTMLInputElement>('input[type="range"]')[2];
      if (!el) return;
      seen.disconnect();
      act(el);
    });
    seen.observe(document.body, { childList: true, subtree: true });
    const app = await renderSettings();
    await waitFor(() => expect(music()).toBeTruthy());
    return app;
  }
  const volume = async (app: AppServices) => (await app.store.familySettings()).volumes.music;

  it('a change sent the moment the slider appears is saved', async () => {
    const app = await atFirstSight((el) => send(el, 'change', '7'));
    await waitFor(async () => expect(await volume(app)).toBe(0.7));
    await waitFor(() => expect(status()).toBe('Saved: music volume.'));
  });

  it('a drag begun the moment the slider appears stays where it was moved, and is saved', async () => {
    const app = await atFirstSight((el) => send(el, 'input', '7'));
    const put = vi.spyOn(app.store, 'putSettings');
    // Another control's save has come and gone: every effect of the first page has run.
    fireEvent.click(screen.getByRole('switch', { name: 'Music' }));
    await waitFor(() => expect(status()).toBe('Saved: music.'));
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: 'Music' }).getAttribute('aria-checked')).toBe(
        'false',
      ),
    );
    expect(music().value).toBe('7');
    send(music(), 'change');
    await waitFor(async () => expect(await volume(app)).toBe(0.7));
    expect(put).toHaveBeenCalledTimes(2);
  });

  it('a drag saves once and a key step once, each to its own document, across a switch of child', async () => {
    const app = await renderSettings(CHILD_K);
    const put = vi.spyOn(app.store, 'putSettings');
    const saved = () =>
      put.mock.calls.map(([d]) => [
        d.key,
        'volumes' in d.value
          ? d.value.volumes.music
          : 'weeklyGoal' in d.value && d.value.weeklyGoal,
      ]);
    const goal = (n: string) =>
      fireEvent.change(screen.getByLabelText('Shells in the jar each week'), {
        target: { value: n },
      });
    for (const v of ['6', '7', '8', '9']) fireEvent.input(music(), { target: { value: v } });
    fireEvent.change(music());
    goal('2');
    fireEvent.click(screen.getByRole('radio', { name: 'Ben' }));
    await screen.findByRole('heading', { name: 'For Ben' });
    fireEvent.input(music(), { target: { value: '8' } });
    fireEvent.change(music());
    goal('9');
    await waitFor(async () => expect((await child(app, CHILD_G2)).weeklyGoal).toBe(9));
    expect(saved()).toEqual([
      ['family', 0.9],
      [settingsKey(CHILD_K), 2],
      ['family', 0.8],
      [settingsKey(CHILD_G2), 9],
    ]);
    expect((await child(app, CHILD_K)).weeklyGoal).toBe(2);
    expect(await volume(app)).toBe(0.8);
  });

  it.each([
    ['after a save', false],
    ['after a save that failed', true],
  ])('a change from another device moves a slider nobody is using, %s', async (_, fails) => {
    const app = await renderSettings();
    if (fails) vi.spyOn(app.store, 'putSettings').mockRejectedValueOnce(new Error('disk full'));
    fireEvent.input(music(), { target: { value: '7' } });
    fireEvent.change(music());
    await waitFor(() =>
      expect(status()).toBe(
        fails ? 'Couldn’t save music volume. Try again.' : 'Saved: music volume.',
      ),
    );
    expect(music().value).toBe('7');
    const family = await app.store.familySettings();
    await app.store.mergeSettings(
      [
        {
          key: 'family',
          value: { ...family, volumes: { ...family.volumes, music: 0.2 } },
          updatedAt: Date.now() + 60_000,
        },
      ],
      { source: 'server' },
    );
    await waitFor(() => expect(music().value).toBe('2'));
  });

  /** Another device's family settings arrive; the Music switch shows when the page has them. */
  async function sync(app: AppServices, volume: number, on: boolean) {
    const family = await app.store.familySettings();
    const value = { ...family, music: on, volumes: { ...family.volumes, music: volume } };
    await app.store.mergeSettings([{ key: 'family', value, updatedAt: Date.now() + 60_000 }], {
      source: 'server',
    });
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: 'Music' }).getAttribute('aria-checked')).toBe(
        String(on),
      ),
    );
  }
  /** Holds the next save until it is told to go on, or to fail. */
  function holdNextSave(app: AppServices) {
    const write = app.store.putSettings.bind(app.store);
    let go = () => {};
    let fail = () => {};
    const gate = new Promise<void>((resolve, reject) => {
      go = resolve;
      fail = () => reject(new Error('disk full'));
    });
    const put = vi.spyOn(app.store, 'putSettings').mockImplementationOnce(async (doc) => {
      await gate;
      return write(doc);
    });
    return { put, go: () => go(), fail: () => fail() };
  }

  it('a change from another device that came during a save shows once that save has failed', async () => {
    const app = await renderSettings();
    const { put, fail } = holdNextSave(app);
    fireEvent.input(music(), { target: { value: '7' } });
    fireEvent.change(music());
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    await sync(app, 0.2, false);
    expect(music().value).toBe('7');
    fail();
    await waitFor(() => expect(status()).toBe('Couldn’t save music volume. Try again.'));
    expect(music().value).toBe('2');
    expect(await volume(app)).toBe(0.2);
  });

  it('a drag let go where it began (no change event) leaves the slider following other devices', async () => {
    const app = await renderSettings();
    const put = vi.spyOn(app.store, 'putSettings');
    fireEvent.pointerDown(music(), { pointerId: 1 });
    fireEvent.input(music(), { target: { value: '8' } });
    await sync(app, 0.2, false);
    expect(music().value).toBe('8');
    fireEvent.input(music(), { target: { value: '5' } });
    // Not under the finger: only when it is let go, wherever that is.
    expect(music().value).toBe('5');
    fireEvent.pointerUp(document.body, { pointerId: 2 });
    expect(music().value).toBe('5');
    fireEvent.pointerUp(document.body, { pointerId: 1 });
    expect(music().value).toBe('2');
    await sync(app, 0.3, true);
    expect(music().value).toBe('3');
    expect(put).not.toHaveBeenCalled();
  });

  it('a slider pressed but not moved stays put, and follows another device once let go', async () => {
    const app = await renderSettings();
    fireEvent.pointerDown(music(), { pointerId: 1 });
    await sync(app, 0.2, false);
    expect(music().value).toBe('5');
    fireEvent.pointerUp(music(), { pointerId: 1 });
    expect(music().value).toBe('2');
  });

  it.each([
    ['the second lifts first', [2, 1]],
    ['the first lifts first', [1, 2]],
  ])('two fingers on one slider hold it until both have let go: %s', async (_, order) => {
    const app = await renderSettings();
    fireEvent.pointerDown(music(), { pointerId: 1 });
    fireEvent.input(music(), { target: { value: '8' } });
    await sync(app, 0.2, false);
    fireEvent.input(music(), { target: { value: '5' } });
    fireEvent.pointerDown(music(), { pointerId: 2 });
    fireEvent.pointerUp(music(), { pointerId: order[0] });
    expect(music().value).toBe('5');
    fireEvent.pointerUp(music(), { pointerId: order[1] });
    expect(music().value).toBe('2');
  });

  it('a second finger taken away leaves the first one’s drag alone; the first one’s ends it', async () => {
    const app = await renderSettings();
    const put = vi.spyOn(app.store, 'putSettings');
    fireEvent.pointerDown(music(), { pointerId: 1 });
    fireEvent.input(music(), { target: { value: '8' } });
    fireEvent.pointerDown(music(), { pointerId: 2 });
    fireEvent.pointerCancel(music(), { pointerId: 2 });
    expect(music().value).toBe('8');
    fireEvent.pointerDown(music(), { pointerId: 3 });
    fireEvent.pointerCancel(music(), { pointerId: 1 });
    expect(music().value).toBe('5');
    await sync(app, 0.2, false);
    expect(music().value).toBe('5');
    fireEvent.pointerUp(music(), { pointerId: 3 });
    expect(music().value).toBe('2');
    expect(put).not.toHaveBeenCalled();
  });

  it('a mouse whose release never came lets go when it next moves with no button down', async () => {
    const app = await renderSettings();
    const put = vi.spyOn(app.store, 'putSettings');
    const mouse = { pointerId: 1, pointerType: 'mouse' };
    fireEvent.pointerDown(music(), { ...mouse, buttons: 1 });
    fireEvent.input(music(), { target: { value: '8' } });
    await sync(app, 0.2, false);
    fireEvent.pointerMove(document.body, { ...mouse, buttons: 1 });
    expect(music().value).toBe('8');
    fireEvent.pointerMove(document.body, { ...mouse, buttons: 0 });
    expect(music().value).toBe('2');
    expect(put).not.toHaveBeenCalled();
  });

  it.each([
    ['the right button', { button: 2, buttons: 2 }],
    ['Ctrl and a click', { button: 0, buttons: 1, ctrlKey: true }],
  ])('a press that opens a menu does not hold the slider: %s', async (_, press) => {
    const app = await renderSettings();
    fireEvent.pointerDown(music(), { pointerId: 1, pointerType: 'mouse', ...press });
    // The menu keeps the release: neither `pointerup` nor a move comes.
    await sync(app, 0.2, false);
    expect(music().value).toBe('2');
  });

  it('a finger on another slider neither holds this one nor lets it go', async () => {
    const app = await renderSettings();
    const voice = screen.getByRole('slider', { name: 'Voice volume' });
    fireEvent.pointerDown(voice, { pointerId: 2 });
    await sync(app, 0.2, false);
    expect(music().value).toBe('2');
    fireEvent.pointerDown(music(), { pointerId: 1 });
    await sync(app, 0.3, true);
    fireEvent.pointerUp(voice, { pointerId: 2 });
    expect(music().value).toBe('2');
    fireEvent.pointerUp(music(), { pointerId: 1 });
    expect(music().value).toBe('3');
  });

  it('a save that works replaces what another device stored while it was on its way', async () => {
    const app = await renderSettings();
    const { put, go } = holdNextSave(app);
    fireEvent.input(music(), { target: { value: '7' } });
    fireEvent.change(music());
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    await sync(app, 0.2, false);
    expect(music().value).toBe('7');
    go();
    await waitFor(() => expect(status()).toBe('Saved: music volume.'));
    expect(music().value).toBe('7');
    expect(await volume(app)).toBe(0.7);
    await sync(app, 0.3, false);
    await waitFor(() => expect(music().value).toBe('3'));
  });

  it('a save that lands while a finger is still on the slider does not end the hold', async () => {
    const app = await renderSettings();
    const { go } = holdNextSave(app);
    fireEvent.input(music(), { target: { value: '6' } });
    fireEvent.change(music());
    fireEvent.pointerDown(music(), { pointerId: 1 });
    go();
    await waitFor(() => expect(status()).toBe('Saved: music volume.'));
    await sync(app, 0.2, false);
    expect(music().value).toBe('6');
    fireEvent.pointerUp(music(), { pointerId: 1 });
    expect(music().value).toBe('2');
  });

  it('leaving the page with a finger down and a save on its way keeps that save', async () => {
    const app = await renderSettings();
    const { put, go } = holdNextSave(app);
    fireEvent.input(music(), { target: { value: '7' } });
    fireEvent.change(music());
    fireEvent.pointerDown(music(), { pointerId: 1 });
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    cleanup();
    fireEvent.pointerUp(document.body, { pointerId: 1 });
    go();
    await waitFor(async () => expect(await volume(app)).toBe(0.7));
    expect(put).toHaveBeenCalledTimes(1);
  });

  it('a touch the browser takes away puts the slider back and saves nothing', async () => {
    const app = await renderSettings();
    const put = vi.spyOn(app.store, 'putSettings');
    fireEvent.pointerDown(music(), { pointerId: 1 });
    fireEvent.input(music(), { target: { value: '8' } });
    fireEvent.pointerCancel(music(), { pointerId: 1 });
    expect(music().value).toBe('5');
    await sync(app, 0.2, false);
    expect(music().value).toBe('2');
    expect(put).not.toHaveBeenCalled();
  });

  it('the same with an earlier save still on its way: that save lands, then the slider follows', async () => {
    const app = await renderSettings();
    const { put, go } = holdNextSave(app);
    fireEvent.input(music(), { target: { value: '6' } });
    fireEvent.change(music());
    fireEvent.input(music(), { target: { value: '8' } });
    fireEvent.input(music(), { target: { value: '6' } });
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    go();
    await waitFor(() => expect(status()).toBe('Saved: music volume.'));
    expect(music().value).toBe('6');
    await sync(app, 0.2, false);
    expect(music().value).toBe('2');
    expect(put).toHaveBeenCalledTimes(1);
  });

  it('quick steps never go back to an earlier one while its save lands', async () => {
    const app = await renderSettings();
    const seen: string[] = [];
    new MutationObserver(() => seen.push(music().getAttribute('aria-valuetext') ?? '')).observe(
      music(),
      { attributes: true, attributeFilter: ['aria-valuetext'] },
    );
    for (const v of ['6', '7', '8']) {
      fireEvent.input(music(), { target: { value: v } });
      fireEvent.change(music());
    }
    await waitFor(async () => expect(await volume(app)).toBe(0.8));
    await waitFor(() => expect(status()).toBe('Saved: music volume.'));
    await sync(app, 0.8, false);
    expect(new Set(seen)).toEqual(new Set(['80 percent']));
  });
});

describe('<ParentSettings>: moving pieces, each child’s own (06 §7, #270)', () => {
  const tapOnly = () => screen.getByRole('switch', { name: 'Tap only, no dragging' });
  const snap = () => screen.getByLabelText('Snap distance') as HTMLSelectElement;
  const choose = async (name: 'Ada' | 'Ben') => {
    fireEvent.click(screen.getByRole('radio', { name }));
    await screen.findByRole('heading', { name: `For ${name}` });
  };

  it('starts on the defaults: dragging on, standard 48 px, with every distance offered', async () => {
    await renderSettings(CHILD_K);
    expect(tapOnly().getAttribute('aria-checked')).toBe('false');
    expect(snap().value).toBe('48');
    expect([...snap().options].map((o) => o.textContent)).toEqual([
      'Near (24 px)',
      'Standard (48 px)',
      'Far (72 px)',
      'Farther (96 px)',
      'Farthest (120 px)',
    ]);
    // Both are described by their help line.
    expect(tapOnly().getAttribute('aria-describedby')).toBeTruthy();
    expect(snap().getAttribute('aria-describedby')).toBeTruthy();
  });

  it('saves each child’s own values, kept through switching A, B, A, B and a reload', async () => {
    const app = await renderSettings(CHILD_K);
    fireEvent.click(tapOnly());
    await waitFor(async () => expect((await child(app, CHILD_K)).tapOnly).toBe(true));
    await waitFor(() => expect(status()).toBe('Saved: tap only.'));
    await choose('Ben');
    expect(tapOnly().getAttribute('aria-checked')).toBe('false');
    fireEvent.change(snap(), { target: { value: '96' } });
    await waitFor(async () => expect((await child(app, CHILD_G2)).snapRadiusPx).toBe(96));
    await waitFor(() => expect(status()).toBe('Saved: snap distance.'));
    const want = {
      Ada: { tap: 'true', snap: '48' },
      Ben: { tap: 'false', snap: '96' },
    } as const;
    for (const name of ['Ada', 'Ben', 'Ada', 'Ben'] as const) {
      await choose(name);
      expect({ tap: tapOnly().getAttribute('aria-checked'), snap: snap().value }).toEqual(
        want[name],
      );
    }
    // The stored documents: each child's own, nothing else changed.
    expect(await child(app, CHILD_K)).toMatchObject({ tapOnly: true, snapRadiusPx: 48 });
    expect(await child(app, CHILD_G2)).toMatchObject({ tapOnly: false, snapRadiusPx: 96 });
    // A reload (a fresh page on the same device) shows the same values.
    cleanup();
    localStorage.setItem(CHOSEN_CHILD_KEY, CHILD_K);
    const router = createMemoryRouter([{ path: '/parent/settings', element: <ParentSettings /> }], {
      initialEntries: ['/parent/settings'],
    });
    const api = { health: () => Promise.reject(new Error('offline')) } as unknown as ParentApi;
    render(
      <AppProviders services={app}>
        <ParentContextForTests api={api} gate={createParentGate({ store: app.store, api })}>
          <RouterProvider router={router} />
        </ParentContextForTests>
      </AppProviders>,
    );
    await screen.findByRole('heading', { name: 'For Ada' });
    expect(tapOnly().getAttribute('aria-checked')).toBe('true');
    await choose('Ben');
    expect(snap().value).toBe('96');
  });

  it('shows the distance play uses for a radius another device stored outside the list or range', async () => {
    const app = await renderSettings(CHILD_G2);
    const t = Date.now() + 60_000;
    const doc = (snapRadiusPx: number, updatedAt: number) => ({
      key: settingsKey(CHILD_G2),
      value: { ...defaultChildSettings('2'), snapRadiusPx },
      updatedAt,
    });
    await act(async () => {
      await app.store.mergeSettings([doc(64, t)], { source: 'server' });
    });
    await waitFor(() => expect(snap().value).toBe('64'));
    expect(snap().selectedOptions[0]?.textContent).toBe('64 px');
    await act(async () => {
      await app.store.mergeSettings([doc(900, t + 1)], { source: 'server' });
    });
    await waitFor(() => expect(snap().value).toBe('120'));
    expect(snap().options).toHaveLength(5);
  });

  it('the try-it area moves a pebble with the chosen values and saves nothing', async () => {
    const app = await renderSettings(CHILD_G2);
    const preview = screen.getByTestId('motor-preview');
    expect(within(preview).getByText(/Drag the pebble to the ring/)).toBeTruthy();
    // The snap distance is drawn around the ring: its box grown by the distance on every side.
    const reach = () => within(preview).getByTestId('motor-preview-reach') as HTMLElement;
    expect(reach().style.width).toBe(`${80 + 2 * 48}px`);
    fireEvent.change(snap(), { target: { value: '72' } });
    await waitFor(() => expect(reach().style.width).toBe(`${80 + 2 * 72}px`));
    // Two taps (or Enter, Enter) put the pebble in the ring.
    fireEvent.click(within(preview).getByRole('button', { name: 'Pebble' }));
    fireEvent.click(within(preview).getByRole('button', { name: 'Ring' }));
    expect(within(preview).getByRole('status').textContent).toBe('The pebble went to the ring.');
    fireEvent.click(within(preview).getByRole('button', { name: 'Put the pebble back' }));
    expect(within(preview).getByRole('button', { name: 'Pebble' })).toBeTruthy();
    // Tap only: no dashed reach, the two-tap words.
    fireEvent.click(tapOnly());
    await waitFor(() => expect(within(preview).queryByTestId('motor-preview-reach')).toBeNull());
    expect(within(preview).getByText(/Tap the pebble, then tap the ring/)).toBeTruthy();
    // Only the switch and the distance were saved, never the pebble.
    await waitFor(async () =>
      expect(await child(app, CHILD_G2)).toEqual({
        ...defaultChildSettings('2'),
        tapOnly: true,
        snapRadiusPx: 72,
      }),
    );
  });
});

describe('<ParentSettings>: start placement again (#23 slice 5)', () => {
  const resets = async (app: AppServices) => app.store.eventsOfType(['placement.reset']);
  const row = () => screen.getByTestId('placement-row').textContent;

  it('says the game started from the grade; the dialog tells what starts again and what stays', async () => {
    const app = await renderSettings(CHILD_K);
    await waitFor(() =>
      expect(row()).toBe(
        'Ada has not done the placement adventure yet. The game started from kindergarten.',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start placement again' }));
    const dialog = await screen.findByRole('dialog', { name: 'Start placement again for Ada?' });
    const text = dialog.textContent ?? '';
    expect(text).toContain('starts again from Ada’s grade');
    expect(text).toContain('the short placement adventure comes first');
    expect(text).toContain(
      'Everything on the island stays: buildings, decorations, friends, shells, the jar, badges, gifts and treats.',
    );
    expect(text).toContain('a skill you marked as learned stays learned');
    expect(text).toContain('This cannot be undone.');
    expect(text).not.toMatch(/[–—-]/);
    expect(document.activeElement?.textContent).toBe('Cancel');
    // Cancel writes nothing and gives the focus back to the button.
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement?.textContent).toBe('Start placement again');
    expect(await resets(app)).toHaveLength(0);
  });

  it('one confirm, even tapped twice, writes one event; then the row waits and offers no button', async () => {
    const app = await renderSettings(CHILD_K);
    fireEvent.click(await screen.findByRole('button', { name: 'Start placement again' }));
    const confirm = within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Start again',
    });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(row()).toBe('Placement starts again the next time Ada plays.'));
    expect(screen.queryByRole('button', { name: 'Start placement again' })).toBeNull();
    const written = await resets(app);
    expect(written).toHaveLength(1);
    expect(written[0]?.childId?.toLowerCase()).toBe(CHILD_K.toLowerCase());
    await waitFor(() => expect(status()).toBe('Saved: placement starts again.'));
  });

  it('after the adventure the row gives its day, and the button is offered again', async () => {
    const app = await renderSettings(CHILD_K);
    await app.store.append(
      'placement.completed',
      {
        placementId: `adventure:${CHILD_K.toLowerCase()}`,
        strand: null,
        posterior: {},
        assumed: [],
        items: 4,
        reason: 'converged',
      },
      { childId: CHILD_K },
    );
    await waitFor(() => expect(row()).toMatch(/^Ada did the placement adventure on \w+day, /));
    expect(screen.getByRole('button', { name: 'Start placement again' })).toBeTruthy();
  });
});

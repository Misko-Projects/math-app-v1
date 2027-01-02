// The save line (06 §3 Settings, #296): a local save, a finished sync and a retry are told apart, and
// "sent" is only said of a change that a sync which began after the save has carried.

import type { ChildId, SyncRequest, SyncResponse } from '@number-island/shared';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { CHILD_G2, CHILD_K, FAMILY, profile } from '@/data/store.test-support';
import type { ParentApi } from '../api';
import { createParentGate } from '../gate';
import { ParentContextForTests } from '../ParentContext';
import { ParentSettings } from './ParentSettings';
import { sentAfter } from './saveLine';

let app: AppServices | null = null;
let restore = () => {};
afterEach(() => {
  cleanup();
  app?.dispose();
  app = null;
  restore();
  localStorage.clear();
});

type Answer = 'ok' | 'down' | 'revoked' | Promise<unknown>;

/** Settings on a device that is paired (or not), before a server whose answers the test gives. */
async function open({ paired = true }: { paired?: boolean } = {}) {
  /** What the server got, and how it answers each request in turn (then as `later` says). */
  const server = { got: [] as SyncRequest[], next: [] as Answer[], later: 'ok' as Answer };
  const device = testDevice();
  device.net.api['/api/sync'] = async (init) => {
    const body = JSON.parse(String(init?.body)) as SyncRequest;
    server.got.push(body);
    const answer = server.next.shift() ?? server.later;
    if (answer instanceof Promise) await answer;
    if (answer === 'down') throw new TypeError('Failed to fetch');
    if (answer === 'revoked')
      return Response.json(
        { error: { code: 'device_revoked', message: 'This device was removed.' } },
        { status: 401 },
      );
    const ok: SyncResponse = {
      accepted: body.events.map((e) => e.id),
      rejected: [],
      clamped: [],
      events: [],
      cursor: 'c1',
      more: false,
      settings: body.settings,
      profiles: body.profiles,
    };
    return Response.json(ok);
  };
  restore = device.enableLiveQueries();
  const timers: (() => void)[] = [];
  const booted = await device.boot({
    sync: {
      online: () => state.online,
      setTimer: (fn) => timers.push(fn),
      clearTimer: () => {},
    },
  });
  const state = { online: true };
  app = booted;
  if (paired) {
    await booted.sync.adopt({
      familyId: FAMILY,
      deviceId: (await booted.store.device()).deviceId,
      deviceToken: 'token',
    });
    await waitFor(async () => expect((await booted.store.syncState()).lastSyncAt).not.toBeNull());
  }
  await booted.store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await booted.store.putProfile(profile(CHILD_G2, '2', 'Ben'));
  const api = { health: () => Promise.reject(new Error('offline')) } as unknown as ParentApi;
  const router = createMemoryRouter([{ path: '/parent/settings', element: <ParentSettings /> }], {
    initialEntries: ['/parent/settings'],
  });
  render(
    <AppProviders services={booted}>
      <ParentContextForTests api={api} gate={createParentGate({ store: booted.store, api })}>
        <RouterProvider router={router} />
      </ParentContextForTests>
    </AppProviders>,
  );
  await screen.findByRole('heading', { name: 'For Ada' });
  server.got.length = 0;
  return { app: booted, server, state, retry: () => act(async () => timers.at(-1)?.()) };
}

const line = () => screen.getByTestId('save-line').textContent;
const says = (text: string) => waitFor(() => expect(line()).toBe(text));
const session = (minutes: string) =>
  fireEvent.change(screen.getByLabelText('Session length'), { target: { value: minutes } });
const music = (value: string) =>
  fireEvent.change(screen.getByRole('slider', { name: 'Music volume' }), { target: { value } });
function pick(name: string) {
  const picker = screen.getByRole('combobox', { name: 'Child: whose settings' });
  const option = within(picker).getByRole('option', { name }) as HTMLOptionElement;
  fireEvent.change(picker, { target: { value: option.value } });
}
/** A promise and the function that ends it. */
function held() {
  let release = () => {};
  const until = new Promise<void>((r) => {
    release = r;
  });
  return { until, release: () => act(async () => release()) };
}
const sentMusic = (body: SyncRequest | undefined) => {
  const family = body?.settings.find((d) => d.key === 'family')?.value;
  return family && 'volumes' in family ? family.volumes.music : undefined;
};

describe('the save line', () => {
  it('before a change, it says what will happen, on a paired device and on one that is not', async () => {
    await open();
    await says('Changes save at once, then sync.');
    cleanup();
    app?.dispose();
    restore();
    await open({ paired: false });
    await says('Changes save at once. This device does not sync.');
  });

  it('saved, then sending, then sent, when the server has this very change', async () => {
    const { server } = await open();
    const answer = held();
    server.next.push(answer.until);
    music('7');
    await says('Saved on this device: music volume. Sending…');
    await waitFor(() => expect(server.got).toHaveLength(1));
    expect(sentMusic(server.got[0])).toBe(0.7);
    await answer.release();
    await says('Saved on this device: music volume. Sent to the island server.');
  });

  it('a sync that was already running when the change was saved does not count', async () => {
    const { app, server } = await open();
    const old = held();
    const answer = held();
    server.next.push(old.until, answer.until);
    void app.sync.syncNow('manual');
    await waitFor(() => expect(server.got).toHaveLength(1));
    const before = (await app.store.syncState()).lastSyncAt;
    music('7');
    await says('Saved on this device: music volume. Sending…');
    await old.release();
    // The old run has ended, later than the save, and it did not carry the change.
    await waitFor(async () => expect((await app.store.syncState()).lastSyncAt).not.toBe(before));
    await waitFor(() => expect(server.got).toHaveLength(2));
    expect(server.got.map(sentMusic)).toEqual([undefined, 0.7]);
    expect(line()).toBe('Saved on this device: music volume. Sending…');
    await answer.release();
    await says('Saved on this device: music volume. Sent to the island server.');
  });

  it('offline: saved, not sent yet; back online, sent', async () => {
    const { app, server, state } = await open();
    state.online = false;
    session('20');
    await says('Saved on this device: session length for Ada. Not sent yet, will retry.');
    expect((await app.store.childSettings(CHILD_K as ChildId)).sessionMinutes).toBe(20);
    expect(server.got).toHaveLength(0);
    state.online = true;
    act(() => void window.dispatchEvent(new Event('online')));
    await says('Saved on this device: session length for Ada. Sent to the island server.');
  });

  it('the server fails: not sent yet, also for a change inside the wait; the retry sends both', async () => {
    const { server, retry } = await open();
    server.later = 'down';
    music('7');
    await says('Saved on this device: music volume. Not sent yet, will retry.');
    expect(server.got).toHaveLength(1);
    // Inside the backoff the save asks, and does not force its way.
    session('20');
    await says('Saved on this device: session length for Ada. Not sent yet, will retry.');
    expect(server.got).toHaveLength(1);
    server.later = 'ok';
    await retry();
    await says('Saved on this device: session length for Ada. Sent to the island server.');
    expect(sentMusic(server.got.at(-1))).toBe(0.7);
  });

  it('another tab’s sync, which may have begun before the save, is no proof', async () => {
    const { app, server } = await open();
    server.later = 'down';
    music('7');
    await says('Saved on this device: music volume. Not sent yet, will retry.');
    const asked = vi.spyOn(app.sync, 'syncNow');
    // The other tab's client writes the shared sync state when its run ends.
    await act(() => app.store.updateSyncState({ lastSyncAt: Date.now() + 1000, lastError: null }));
    await waitFor(() => expect(asked).toHaveBeenCalledWith('settings'));
    await act(async () => {
      await asked.mock.results[0]?.value;
    });
    expect(line()).toBe('Saved on this device: music volume. Not sent yet, will retry.');
  });

  it('a device removed from the family, and one that never was in one, are told so', async () => {
    const { server } = await open();
    server.later = 'revoked';
    music('7');
    await says('Saved on this device: music volume. Not sent: device removed.');
    cleanup();
    app?.dispose();
    restore();
    const alone = await open({ paired: false });
    music('7');
    await says('Saved on this device: music volume. This device does not sync.');
    expect(alone.server.got).toHaveLength(0);
  });

  it('a sync that fails never looks like a failed save, nor the other way round', async () => {
    const { app, server } = await open();
    vi.spyOn(app.store, 'putSettings').mockRejectedValueOnce(new Error('disk full'));
    session('20');
    await says('Couldn’t save session length for Ada. Try again.');
    expect(server.got).toHaveLength(0);
    // It stays until the next save.
    await app.sync.syncNow('manual');
    expect(line()).toBe('Couldn’t save session length for Ada. Try again.');
    session('20');
    await says('Saved on this device: session length for Ada. Sent to the island server.');
  });

  it('the answer for an earlier save says nothing about a later one', async () => {
    const { server } = await open();
    const first = held();
    const second = held();
    server.next.push(first.until, second.until);
    music('7');
    await says('Saved on this device: music volume. Sending…');
    await waitFor(() => expect(server.got).toHaveLength(1));
    session('20');
    await says('Saved on this device: session length for Ada. Sending…');
    await first.release();
    await waitFor(() => expect(server.got).toHaveLength(2));
    expect(line()).toBe('Saved on this device: session length for Ada. Sending…');
    await second.release();
    await says('Saved on this device: session length for Ada. Sent to the island server.');
  });

  it('a save still being written while the child changes stays the first child’s, in name and value', async () => {
    const { app } = await open();
    const put = app.store.putSettings.bind(app.store);
    const disk = held();
    vi.spyOn(app.store, 'putSettings').mockImplementationOnce(async (doc) => {
      await disk.until;
      return put(doc);
    });
    session('25');
    pick('Ben');
    await screen.findByRole('heading', { name: 'For Ben' });
    const shown = () => (screen.getByLabelText('Session length') as HTMLSelectElement).value;
    const bens = shown();
    expect(bens).not.toBe('25');
    await disk.release();
    await says('Saved on this device: session length for Ada. Sent to the island server.');
    expect(shown()).toBe(bens);
    const minutes = async (id: string) =>
      (await app.store.childSettings(id as ChildId)).sessionMinutes;
    expect([await minutes(CHILD_K), await minutes(CHILD_G2)]).toEqual([25, Number(bens)]);
  });

  it('has words for every answer of a sync', () => {
    expect(sentAfter({ kind: 'synced', pushed: 0, pulled: 0, rounds: 1 })).toBe('sent');
    expect(sentAfter({ kind: 'deferred' })).toBe('waiting');
    expect(sentAfter({ kind: 'offline' })).toBe('waiting');
    expect(sentAfter({ kind: 'failed', error: 'x' })).toBe('waiting');
    expect(sentAfter({ kind: 'stopped' })).toBe('stopped');
    expect(sentAfter({ kind: 'unpaired' })).toBe('never');
    expect(sentAfter({ kind: 'revoked', code: 'device_revoked' })).toBe('removed');
  });
});

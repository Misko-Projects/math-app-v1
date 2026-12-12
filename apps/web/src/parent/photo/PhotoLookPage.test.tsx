// "Make a look from a photo" (#24): every state's words, the flow from a photo to a waiting look,
// the last look's panel, and the photo held in memory only: after a request it is in no Dexie
// table, no local or session storage, no history state, and a failed request is never retried.

import type {
  AvatarFromPhotoResponse,
  AvatarSuggestion,
  HealthResponse,
} from '@number-island/shared';
import { latestSuggestion } from '@number-island/shared';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { CHILD_G2, CHILD_K, profile } from '@/data/store.test-support';
import type { ParentApi } from '../api';
import { ApiError } from '../api';
import { CHOSEN_CHILD_KEY } from '../childChoice';
import { createParentGate } from '../gate';
import { ParentContextForTests } from '../ParentContext';
import { lastLookLine, triesLine } from './model';
import { PHOTO_WAIT_MS, PhotoLookPage } from './PhotoLookPage';
import { base64Of, shrinkToJpeg } from './shrink';

/** The redrawn photo: stand-in bytes, not a picture of anyone. */
const PHOTO_BYTES = new Uint8Array(3000).map((_, i) => (i * 31 + 7) % 251);
PHOTO_BYTES.set([0xff, 0xd8, 0xff, 0xe0]);
const PHOTO_B64 = btoa(String.fromCharCode(...PHOTO_BYTES));
const PIECE = PHOTO_B64.slice(800, 864);

vi.mock('./shrink', async (orig) => ({
  ...(await orig<typeof import('./shrink')>()),
  shrinkToJpeg: vi.fn(async () => new Blob([PHOTO_BYTES], { type: 'image/jpeg' })),
  base64Of: vi.fn((await orig<typeof import('./shrink')>()).base64Of),
}));

const LOOK: AvatarSuggestion = {
  skinTone: 's04',
  hairStyle: 'curly',
  hairColor: 'auburn',
  eyeColor: 'green',
  eyebrows: 'arched',
  glasses: 'round',
  freckles: true,
};

const health = (over: Partial<HealthResponse> = {}): HealthResponse => ({
  ok: true,
  version: '0',
  contentVersion: 'dev',
  ai: { feedback: false, vision: true, summary: false },
  aiModels: { feedback: null, vision: 'claude-opus-5-5', summary: null },
  aiBudget: { monthlyUsd: 10, left: true },
  ...over,
});

const booted: AppServices[] = [];
let restore = () => {};
const revoked: string[] = [];
beforeEach(() => {
  let i = 0;
  URL.createObjectURL = vi.fn(() => `blob:preview-${++i}`);
  URL.revokeObjectURL = vi.fn((u: string) => void revoked.push(u));
});
afterEach(() => {
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
  localStorage.clear();
  sessionStorage.clear();
  revoked.length = 0;
});

/** The test device `boot` last made (its clock moves time for the two-week test). */
let lastDevice: ReturnType<typeof testDevice>;

async function boot(on = true) {
  const device = testDevice();
  lastDevice = device;
  restore = device.enableLiveQueries();
  const app = await device.boot();
  booted.push(app);
  await app.store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await app.store.putProfile(profile(CHILD_G2, '2', 'Ben'));
  const family = await app.store.familySettings();
  await app.store.putSettings({ key: 'family', value: { ...family, 'ai.avatarPhoto': on } });
  localStorage.setItem(CHOSEN_CHILD_KEY, CHILD_K);
  return app;
}

async function renderPage(api: Partial<ParentApi>, app?: AppServices) {
  const services = app ?? (await boot());
  const parentApi = { health: vi.fn(async () => health()), ...api } as ParentApi;
  const router = createMemoryRouter(
    [
      { path: '/parent/photo-look', element: <PhotoLookPage /> },
      { path: '/parent/settings', element: <p>settings</p> },
      { path: '/', element: <p>children</p> },
    ],
    { initialEntries: ['/parent/photo-look'] },
  );
  render(
    <AppProviders services={services}>
      <ParentContextForTests
        api={parentApi}
        gate={createParentGate({ store: services.store, api: parentApi })}
      >
        <RouterProvider router={router} />
      </ParentContextForTests>
    </AppProviders>,
  );
  return { app: services, router, api: parentApi };
}

async function choosePhoto(label = 'Choose a photo') {
  const input = (await screen.findAllByLabelText(label))[0] as HTMLInputElement;
  const file = new File([new Uint8Array([1, 2, 3])], 'face.jpg', { type: 'image/jpeg' });
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });
  await screen.findByRole('button', { name: 'Send this photo' });
}

async function send() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Send this photo' }));
  });
}

const reply = (over: Partial<AvatarFromPhotoResponse> = {}): AvatarFromPhotoResponse => ({
  suggestion: LOOK,
  triesLeft: 2,
  refused: null,
  ...over,
});

/** Everything this device keeps, as one string, to search for a piece of the photo. */
async function everythingStored(app: AppServices): Promise<string> {
  const parts: string[] = [];
  for (const table of app.store.db.tables) parts.push(JSON.stringify(await table.toArray()));
  for (const store of [localStorage, sessionStorage])
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i) as string;
      parts.push(k, store.getItem(k) ?? '');
    }
  parts.push(JSON.stringify(window.history.state));
  return parts.join('\n');
}

describe('the page before a photo', () => {
  it('says what is sent, to whom, that it is not kept, and what it costs, before any photo', async () => {
    await renderPage({});
    const note = await screen.findByTestId('photo-privacy');
    expect(note.textContent).toContain('This device makes it smaller and removes where and when');
    expect(note.textContent).toContain('only choices from the character creator come back');
    expect(note.textContent).toContain('not kept on this device or on your Number Island server');
    expect(note.textContent).toContain('kept with your family’s data like any other look');
    expect(note.textContent).toContain('It goes to Anthropic, model claude-opus-5-5.');
    expect(note.textContent).toContain('At most 3 photos a day.');
    expect(note.textContent).toContain(
      'One photo costs about 1 cent. All AI together costs at most $10 a month',
    );
    expect(note.textContent).not.toMatch(/[–—]/);
  });

  it('switch off, no key, budget spent, server out of reach: says so and offers no photo', async () => {
    const cases: [() => Promise<void>, RegExp][] = [
      [async () => void (await renderPage({}, await boot(false))), /is turned off/],
      [
        async () =>
          void (await renderPage({
            health: vi.fn(async () =>
              health({ ai: { feedback: false, vision: false, summary: false } }),
            ),
          })),
        /needs an AI key from Anthropic/,
      ],
      [
        async () =>
          void (await renderPage({
            health: vi.fn(async () => health({ aiBudget: { monthlyUsd: 10, left: false } })),
          })),
        /budget of \$10 is used up/,
      ],
      [
        async () =>
          void (await renderPage({ health: vi.fn(async () => Promise.reject(new Error('x'))) })),
        /Couldn’t reach your Number Island server/,
      ],
    ];
    for (const [open, words] of cases) {
      await open();
      expect(await screen.findByText(words)).toBeTruthy();
      expect(screen.queryByLabelText('Choose a photo')).toBeNull();
      cleanup();
    }
  });
});

describe('from a photo to a waiting look', () => {
  it('shows the look beside the current one, then sends option ids only to the child', async () => {
    const avatarFromPhoto = vi.fn(async (_body: unknown) => reply());
    const { app } = await renderPage({ avatarFromPhoto });
    await choosePhoto();
    expect(screen.getByRole('img', { name: 'Ada, as you chose to send' })).toBeTruthy();
    await send();
    expect(avatarFromPhoto).toHaveBeenCalledTimes(1);
    expect(avatarFromPhoto.mock.calls[0]?.[0]).toEqual({
      photo: { mediaType: 'image/jpeg', data: PHOTO_B64 },
    });
    expect(await screen.findByText('From the photo')).toBeTruthy();
    expect(screen.getByText('Now')).toBeTruthy();
    expect(screen.getByText(/When you send it, the new look waits/)).toBeTruthy();
    expect(screen.getByText(triesLine(2))).toBeTruthy();
    // Nothing was written before the parent sends it.
    expect(
      latestSuggestion(await app.store.eventsOfType(['avatar.suggestion']), CHILD_K),
    ).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Send to Ada’s creator' }));
    });
    expect(await screen.findByText(lastLookLine('waiting', 'Ada'))).toBeTruthy();
    const events = await app.store.eventsOfType(['avatar.suggestion']);
    expect(events).toHaveLength(1);
    expect(events[0]?.childId).toBe(CHILD_K);
    expect(Object.keys(events[0]?.payload ?? {}).sort()).toEqual([
      'action',
      'look',
      'suggestionId',
    ]);
    expect(await screen.findByText(lastLookLine('waiting', 'Ada'))).toBeTruthy();
    // The preview's object URL is gone.
    expect(revoked).toContain('blob:preview-1');
  });

  it('privacy: after a request the photo is in no Dexie table, no storage and no history state', async () => {
    const { app } = await renderPage({ avatarFromPhoto: vi.fn(async () => reply()) });
    await choosePhoto();
    await send();
    await screen.findByText('From the photo');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Send to Ada’s creator' }));
    });
    await screen.findByText(lastLookLine('waiting', 'Ada'));
    const stored = await everythingStored(app);
    expect(stored).not.toContain(PIECE);
    expect(stored).not.toContain(PHOTO_B64.slice(0, 64));
  });

  it('a failed request is not retried or queued, and keeps nothing', async () => {
    const avatarFromPhoto = vi.fn(async () => {
      throw new ApiError('network', 0, 'offline');
    });
    const { app } = await renderPage({ avatarFromPhoto });
    await choosePhoto();
    await send();
    expect(await screen.findByText(/Couldn’t reach your Number Island server/)).toBeTruthy();
    await new Promise((r) => setTimeout(r, 50));
    expect(avatarFromPhoto).toHaveBeenCalledTimes(1);
    expect(await everythingStored(app)).not.toContain(PIECE);
  });

  it('a reply that never comes: after the wait, the lost connection words, and nothing is kept', async () => {
    try {
      const avatarFromPhoto = vi.fn(
        (_body: unknown, signal?: AbortSignal) =>
          new Promise<AvatarFromPhotoResponse>((_resolve, reject) => {
            signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError')),
            );
          }),
      );
      const { app } = await renderPage({ avatarFromPhoto });
      await choosePhoto();
      // Only the page's own wait is faked, after the store has opened.
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
      await send();
      expect(await screen.findByText(/Looking at the photo/)).toBeTruthy();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(PHOTO_WAIT_MS);
      });
      expect(await screen.findByText(/Couldn’t reach your Number Island server/)).toBeTruthy();
      expect(avatarFromPhoto).toHaveBeenCalledTimes(1);
      expect(avatarFromPhoto.mock.calls[0]?.[1]?.aborted).toBe(true);
      expect(await everythingStored(app)).not.toContain(PIECE);
    } finally {
      vi.useRealTimers();
    }
  });

  it('another child chosen while the photo is still being redrawn: no preview is made of it', async () => {
    let finish: (photo: Blob) => void = () => {};
    vi.mocked(shrinkToJpeg).mockImplementationOnce(
      () => new Promise<Blob>((resolve) => (finish = resolve)),
    );
    await renderPage({});
    const input = (await screen.findAllByLabelText('Choose a photo'))[0] as HTMLInputElement;
    const file = new File([new Uint8Array([1, 2, 3])], 'face.jpg', { type: 'image/jpeg' });
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } });
    });
    const made = vi.mocked(URL.createObjectURL).mock.calls.length;
    // Ben: the flow for Ada goes away before her photo is ready.
    await act(async () => {
      fireEvent.click(screen.getByText('Ben', { exact: true }));
    });
    await act(async () => {
      finish(new Blob([PHOTO_BYTES], { type: 'image/jpeg' }));
    });
    expect(vi.mocked(URL.createObjectURL).mock.calls.length).toBe(made);
    expect(screen.queryByRole('img', { name: /as you chose to send/ })).toBeNull();
  });

  it('a preview made just as the page goes away is revoked when it unmounts', async () => {
    let finish: (photo: Blob) => void = () => {};
    vi.mocked(shrinkToJpeg).mockImplementationOnce(
      () => new Promise<Blob>((resolve) => (finish = resolve)),
    );
    await renderPage({});
    const input = (await screen.findAllByLabelText('Choose a photo'))[0] as HTMLInputElement;
    const file = new File([new Uint8Array([1, 2, 3])], 'face.jpg', { type: 'image/jpeg' });
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } });
    });
    const before = vi.mocked(URL.createObjectURL).mock.results.length;
    // The photo is ready and Ben is chosen in the same batch: Ada's preview URL is made, but her
    // flow unmounts before its step is ever shown.
    await act(async () => {
      finish(new Blob([PHOTO_BYTES], { type: 'image/jpeg' }));
      await Promise.resolve();
      await Promise.resolve();
      fireEvent.click(screen.getByText('Ben', { exact: true }));
    });
    const urls = vi
      .mocked(URL.createObjectURL)
      .mock.results.slice(before)
      .map((r) => r.value as string);
    expect(urls).toHaveLength(1);
    expect(revoked).toEqual(expect.arrayContaining(urls));
    expect(screen.queryByRole('img', { name: /as you chose to send/ })).toBeNull();
  });

  it('two taps on Send while the photo is still being read: one request', async () => {
    let release: (value: string) => void = () => {};
    vi.mocked(base64Of).mockImplementationOnce(
      () => new Promise<string>((resolve) => (release = resolve)),
    );
    const avatarFromPhoto = vi.fn(async (_body: unknown) => reply());
    await renderPage({ avatarFromPhoto });
    await choosePhoto();
    const sendButton = screen.getByRole('button', { name: 'Send this photo' });
    await act(async () => {
      fireEvent.click(sendButton);
      fireEvent.click(sendButton);
    });
    await act(async () => {
      release(PHOTO_B64);
    });
    expect(await screen.findByText('From the photo')).toBeTruthy();
    expect(avatarFromPhoto).toHaveBeenCalledTimes(1);
  });

  it('no look, and no tries left: their own words', async () => {
    const avatarFromPhoto = vi
      .fn()
      .mockResolvedValueOnce(reply({ suggestion: null, triesLeft: 1 }))
      .mockResolvedValueOnce(reply({ suggestion: null, triesLeft: 0, refused: 'tries' }));
    await renderPage({ avatarFromPhoto });
    await choosePhoto();
    await send();
    expect(await screen.findByText(/We couldn’t make a look from this photo/)).toBeTruthy();
    expect(screen.getByText(triesLine(1))).toBeTruthy();
    await choosePhoto('Choose another photo');
    await send();
    expect(await screen.findByText(/You’ve tried 3 photos today/)).toBeTruthy();
  });
});

describe('the last look you sent', () => {
  it('waiting: take it back; then send it again from the stored ids, with no new photo', async () => {
    const avatarFromPhoto = vi.fn(async () => reply());
    const app = await boot();
    await app.store.append(
      'avatar.suggestion',
      { suggestionId: '019c0000-0000-7000-8000-000000005001', action: 'offered', look: LOOK },
      { childId: CHILD_K },
    );
    await renderPage({ avatarFromPhoto }, app);
    expect(await screen.findByText(lastLookLine('waiting', 'Ada'))).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Take it back' }));
    });
    expect(await screen.findByText(lastLookLine('withdrawn', 'Ada'))).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Send it again' }));
    });
    await waitFor(async () =>
      expect(
        latestSuggestion(await app.store.eventsOfType(['avatar.suggestion']), CHILD_K)?.state,
      ).toBe('waiting'),
    );
    expect(avatarFromPhoto).not.toHaveBeenCalled();
  });

  it('a look older than two weeks no longer says it is waiting, and can be sent again', async () => {
    const avatarFromPhoto = vi.fn(async () => reply());
    const app = await boot();
    await app.store.append(
      'avatar.suggestion',
      { suggestionId: '019c0000-0000-7000-8000-000000005002', action: 'offered', look: LOOK },
      { childId: CHILD_K },
    );
    lastDevice.clock.advance(15 * 86_400_000);
    await renderPage({ avatarFromPhoto }, app);
    expect(await screen.findByText(lastLookLine('too-old', 'Ada'))).toBeTruthy();
    expect(screen.queryByText(lastLookLine('waiting', 'Ada'))).toBeNull();
    expect(screen.queryByRole('button', { name: 'Take it back' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Send it again' })).toBeTruthy();
  });

  it('with the feature turned off, a waiting look can still be taken back, and not sent again', async () => {
    const app = await boot(false);
    await app.store.append(
      'avatar.suggestion',
      { suggestionId: '019c0000-0000-7000-8000-000000005003', action: 'offered', look: LOOK },
      { childId: CHILD_K },
    );
    await renderPage({}, app);
    expect(await screen.findByText(/is turned off/)).toBeTruthy();
    expect(await screen.findByText(lastLookLine('waiting', 'Ada'))).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Take it back' }));
    });
    expect(await screen.findByText(lastLookLine('withdrawn', 'Ada'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Send it again' })).toBeNull();
    expect(
      latestSuggestion(await app.store.eventsOfType(['avatar.suggestion']), CHILD_K)?.state,
    ).toBe('withdrawn');
  });

  it('says in plain words what the child did', () => {
    expect(lastLookLine('too-old', 'Ada')).toBe(
      'This look waited two weeks, so Ada won’t see it now.',
    );
    expect(lastLookLine('kept', 'Ada')).toBe('Ada chose to keep the old look.');
    expect(lastLookLine('used', 'Ada')).toBe('Ada used this look.');
    expect(triesLine(0)).toBe('That was the last photo for today. You can try again tomorrow.');
  });
});

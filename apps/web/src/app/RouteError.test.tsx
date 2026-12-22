import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type ReactNode, useEffect, useState } from 'react';
import { createMemoryRouter, Navigate, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetLazyRouteWarmingForTests, warmLazyRoutes } from './lazyRoutes';
import { holdReload, RELOAD_MARK, writeOnceGone, writesSettled } from './moduleReload';
import { FIRST_RUN_HOME, RouteError } from './RouteError';
import { routes } from './router';

/** Ends the write `Play` holds as it unmounts. */
let written: () => void = () => {};
/** A workshop's part that is gone after a deploy. */
function GonePart(): never {
  throw new TypeError('Failed to fetch dynamically imported module');
}
/** A screen that writes the child's request as it leaves (`write`), and opens the part. */
function Play({ write }: { write?: () => Promise<void> }) {
  useEffect(
    () => () =>
      write
        ? writeOnceGone(() => true, write)
        : holdReload(new Promise<void>((resolve) => (written = resolve))),
    [write],
  );
  const [open, setOpen] = useState(false);
  if (open) return <GonePart />;
  return (
    <button type="button" onClick={() => setOpen(true)}>
      open
    </button>
  );
}

describe('<RouteError>', () => {
  // The tab reloaded for a failed import a moment ago (moduleReload.ts): the screen shows.
  beforeEach(() => sessionStorage.setItem(RELOAD_MARK, String(Date.now())));
  afterEach(() => {
    cleanup();
    sessionStorage.removeItem(RELOAD_MARK);
  });

  it('a failed import with the server out of reach (Wi-Fi without internet) shows the screen, without reloading', async () => {
    sessionStorage.removeItem(RELOAD_MARK);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Load failed')));
    try {
      const router = createMemoryRouter(
        [
          {
            path: '/',
            errorElement: <RouteError />,
            children: [
              {
                path: 'parent',
                lazy: () => Promise.reject(new TypeError('Importing a module script failed.')),
              },
            ],
          },
        ],
        { initialEntries: ['/parent'] },
      );
      render(<RouterProvider router={router} />);
      expect(await screen.findByTestId('route-error')).toBeTruthy();
      expect(sessionStorage.getItem(RELOAD_MARK)).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    ['has opened', 'opened'],
    ['is still loading', 'loading'],
    ['is reached but not yet drawn', 'reached'],
  ] as const)(
    'a route left while the server is asked is never reloaded by a late answer (the island %s)',
    async (_, when) => {
      const slow = when === 'loading';
      sessionStorage.removeItem(RELOAD_MARK);
      let answer: (r: Response) => void = () => {};
      const probe = vi.fn(() => new Promise<Response>((resolve) => (answer = resolve)));
      vi.stubGlobal('fetch', probe);
      const reload = vi.fn();
      vi.stubGlobal('location', { ...window.location, reload });
      // The island's own file, held back until the test lets it arrive when `slow`.
      let arrive: () => void = () => {};
      const island = new Promise<void>((resolve) => (arrive = resolve));
      try {
        const router = createMemoryRouter(
          [
            {
              path: '/',
              errorElement: <RouteError />,
              lazy: async () => {
                if (slow) await island;
                return { element: <p>the island</p> };
              },
            },
            {
              path: '/parent',
              errorElement: <RouteError />,
              lazy: () => Promise.reject(new TypeError('Importing a module script failed.')),
            },
          ],
          { initialEntries: ['/', '/parent'], initialIndex: 1 },
        );
        render(<RouterProvider router={router} />);
        // The page is blank while the server is asked.
        await vi.waitFor(() => expect(probe).toHaveBeenCalled());
        expect(screen.queryByTestId('route-error')).toBeNull();
        // The child goes back to the island; the server answers before or after it opens.
        // `reached`: the answer comes the moment the router is idle at the island, before the
        // screen has re-rendered for it.
        const off = router.subscribe((state) => {
          if (
            when === 'reached' &&
            state.navigation.state === 'idle' &&
            state.location.pathname === '/'
          )
            answer(new Response(null, { status: 200 }));
        });
        const back = router.navigate(-1);
        if (when === 'reached') await back;
        else if (slow) {
          // Answered before the screen re-renders for the navigation: the router's state decides.
          await vi.waitFor(() => expect(router.state.navigation.state).toBe('loading'));
        } else {
          await back;
          expect(await screen.findByText('the island')).toBeTruthy();
        }
        off();
        answer(new Response(null, { status: 200 }));
        await new Promise((r) => setTimeout(r, 0));
        expect(reload).not.toHaveBeenCalled();
        expect(sessionStorage.getItem(RELOAD_MARK)).toBeNull();
        arrive();
        await back;
        expect(await screen.findByText('the island')).toBeTruthy();
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  it('reloads only when what the child earned is written (#302)', async () => {
    sessionStorage.removeItem(RELOAD_MARK);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 200 })));
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    try {
      const router = createMemoryRouter([
        { path: '/', errorElement: <RouteError />, element: <Play /> },
      ]);
      render(<RouterProvider router={router} />);
      fireEvent.click(await screen.findByText('open'));
      await new Promise((r) => setTimeout(r, 20));
      // The request is still being written; the server is asked after it.
      expect(fetch).not.toHaveBeenCalled();
      expect(reload).not.toHaveBeenCalled();
      expect(sessionStorage.getItem(RELOAD_MARK)).toBeNull();
      written();
      await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
      expect(sessionStorage.getItem(RELOAD_MARK)).not.toBeNull();
    } finally {
      written();
      vi.unstubAllGlobals();
    }
  });

  /** Opens the part that is gone, with a server that answers, a counted reload and quick timers. */
  async function openGonePart(play: ReactNode) {
    sessionStorage.removeItem(RELOAD_MARK);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 200 })));
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    router = createMemoryRouter(
      [
        { path: '/', element: <p>the island</p> },
        { path: '/play', errorElement: <RouteError />, element: play },
      ],
      { initialEntries: ['/play'] },
    );
    render(<RouterProvider router={router} />);
    fireEvent.click(await screen.findByText('open'));
    return reload;
  }
  let router: ReturnType<typeof createMemoryRouter>;
  const press = async (name: string) =>
    fireEvent.click(await screen.findByRole('button', { name }));
  const tryAgain = () => press('Try again');

  describe('what the child earned comes before the page (#302)', () => {
    afterEach(async () => {
      written();
      vi.useRealTimers();
      vi.unstubAllGlobals();
      await writesSettled();
    });

    it('a write that keeps failing: Try again makes it once more each time, and reloads once it is written', async () => {
      let room = false;
      const write = vi.fn(async () => {
        if (!room) throw new Error('no room');
      });
      const reload = await openGonePart(<Play write={write} />);
      expect(await screen.findByTestId('route-error')).toBeTruthy();
      expect(write).toHaveBeenCalledTimes(1);
      for (const times of [2, 3]) {
        await tryAgain();
        // The same screen comes back, with both ways on.
        expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Back to the island' })).toBeTruthy();
        expect(write).toHaveBeenCalledTimes(times);
      }
      expect(reload).not.toHaveBeenCalled();
      expect(sessionStorage.getItem(RELOAD_MARK)).toBeNull();
      room = true;
      await tryAgain();
      await vi.waitFor(() => expect(reload).toHaveBeenCalled());
      await vi.advanceTimersByTimeAsync(20_000);
      expect(reload).toHaveBeenCalledTimes(1);
      expect(write).toHaveBeenCalledTimes(4);
    });

    it('Try again waits for a write still going on', async () => {
      const reload = await openGonePart(<Play />);
      await vi.advanceTimersByTimeAsync(4100);
      await tryAgain();
      await vi.advanceTimersByTimeAsync(5000);
      expect(reload).not.toHaveBeenCalled();
      // Blank meanwhile, as while the server is asked: nothing to tap twice.
      expect(screen.queryByTestId('route-error')).toBeNull();
      written();
      await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    });

    it('Try again waits 10 s at most, then the screen is back; it reloads once the write has ended', async () => {
      const reload = await openGonePart(<Play />);
      await vi.advanceTimersByTimeAsync(4100);
      await tryAgain();
      await vi.advanceTimersByTimeAsync(9000);
      expect(screen.queryByTestId('route-error')).toBeNull();
      await vi.advanceTimersByTimeAsync(1100);
      expect(await screen.findByRole('button', { name: 'Back to the island' })).toBeTruthy();
      expect(reload).not.toHaveBeenCalled();
      // The write ends while the screen is up: nothing reloads under the child's hand.
      written();
      await vi.advanceTimersByTimeAsync(1000);
      expect(reload).not.toHaveBeenCalled();
      await tryAgain();
      await vi.waitFor(() => expect(reload).toHaveBeenCalled());
      await vi.advanceTimersByTimeAsync(20_000);
      expect(reload).toHaveBeenCalledTimes(1);
    });

    it('the connection lost while Try again waits: the screen comes back, and reloads once online', async () => {
      const reload = await openGonePart(<Play />);
      await vi.advanceTimersByTimeAsync(4100);
      await tryAgain();
      await vi.advanceTimersByTimeAsync(1000);
      const online = globalThis.fetch;
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Load failed')));
      written();
      expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Back to the island' })).toBeTruthy();
      // Still offline: the same.
      await tryAgain();
      expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
      expect(reload).not.toHaveBeenCalled();
      vi.stubGlobal('fetch', online);
      await tryAgain();
      await vi.waitFor(() => expect(reload).toHaveBeenCalled());
      await vi.advanceTimersByTimeAsync(20_000);
      expect(reload).toHaveBeenCalledTimes(1);
    });

    it('a route left while Try again waits is never reloaded by the write that ends late', async () => {
      const reload = await openGonePart(<Play />);
      await vi.advanceTimersByTimeAsync(4100);
      await tryAgain();
      await vi.advanceTimersByTimeAsync(1000);
      await act(() => router.navigate('/'));
      expect(screen.getByText('the island')).toBeTruthy();
      written();
      await vi.advanceTimersByTimeAsync(20_000);
      expect(reload).not.toHaveBeenCalled();
      expect(screen.getByText('the island')).toBeTruthy();
    });

    it('Back to the island keeps what is owed: it is still made before a later reload', async () => {
      let room = false;
      const write = vi.fn(async () => {
        if (!room) throw new Error('no room');
      });
      const reload = await openGonePart(<Play write={write} />);
      await tryAgain();
      await press('Back to the island');
      expect(await screen.findByText('the island')).toBeTruthy();
      expect(reload).not.toHaveBeenCalled();
      expect(await writesSettled()).toBe(false);
      room = true;
      expect(await writesSettled()).toBe(true);
      expect(write).toHaveBeenCalledTimes(4);
    });

    it('the connection lost while the request is being written: no reload', async () => {
      const reload = await openGonePart(<Play />);
      await vi.advanceTimersByTimeAsync(1000);
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Load failed')));
      written();
      expect(await screen.findByTestId('route-error')).toBeTruthy();
      expect(reload).not.toHaveBeenCalled();
      expect(sessionStorage.getItem(RELOAD_MARK)).toBeNull();
    });
  });

  it('shows the screen at once for any other error, without reloading', async () => {
    sessionStorage.removeItem(RELOAD_MARK);
    const router = createMemoryRouter(
      [
        {
          path: '/',
          errorElement: <RouteError />,
          children: [{ path: 'parent', lazy: () => Promise.reject(new Error('The page broke')) }],
        },
      ],
      { initialEntries: ['/parent'] },
    );
    render(<RouterProvider router={router} />);
    expect(await screen.findByTestId('route-error')).toBeTruthy();
    expect(screen.getByText('The page broke')).toBeTruthy();
    expect(sessionStorage.getItem(RELOAD_MARK)).toBeNull();
  });

  it('shows a calm screen with Try again and Back to the island when a page’s file fails', async () => {
    const router = createMemoryRouter(
      [
        {
          path: '/',
          errorElement: <RouteError />,
          children: [
            { index: true, element: <p>home</p> },
            {
              path: 'parent/diagnostics',
              lazy: () =>
                Promise.reject(new TypeError('Failed to fetch dynamically imported module')),
            },
          ],
        },
      ],
      { initialEntries: ['/parent/diagnostics'] },
    );
    render(<RouterProvider router={router} />);
    expect(await screen.findByTestId('route-error')).toBeTruthy();
    expect(screen.getByText('This part of the island didn’t open')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back to the island' })).toBeTruthy();
    // Grown-ups can see why; nothing on the screen deletes, resets or signs out.
    expect(screen.getByText('Failed to fetch dynamically imported module')).toBeTruthy();
    expect(screen.getByTestId('route-error').textContent).not.toMatch(
      /delete|reset|erase|sign out/i,
    );

    // Back to the island navigates inside the running app (no page load, so it works offline;
    // the e2e checks that no document is requested).
    fireEvent.click(screen.getByRole('button', { name: 'Back to the island' }));
    expect(await screen.findByText('home')).toBeTruthy();
    expect(router.state.location.pathname).toBe('/');
    expect(screen.queryByTestId('route-error')).toBeNull();
  });

  it('the app’s own welcome route is the one marked as the first-run home', () => {
    const marked = (routes[0]?.children ?? []).filter((r) => r.handle === FIRST_RUN_HOME);
    expect(marked.map((r) => r.path)).toEqual(['welcome']);
  });

  it.each(['/', '/WELCOME', '/welcome/', '/welcome//', '/%77elcome'])(
    'offers Try again alone when the welcome screen’s own file fails (opened at %s): home would only lead back here',
    async (entry) => {
      // A device with no family: home redirects to the welcome screen, whose file can't load.
      const lazy = vi.fn(() =>
        Promise.reject(new TypeError('Failed to fetch dynamically imported module')),
      );
      const router = createMemoryRouter(
        [
          {
            path: '/',
            errorElement: <RouteError />,
            children: [
              { index: true, element: <Navigate to="/welcome" replace /> },
              { path: 'welcome', lazy, handle: FIRST_RUN_HOME },
            ],
          },
        ],
        { initialEntries: [entry] },
      );
      render(<RouterProvider router={router} />);
      expect(await screen.findByTestId('route-error')).toBeTruthy();
      // However the address is written, it is the welcome route that was asked for and failed.
      expect(lazy).toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Back to the island' })).toBeNull();
      expect(screen.getAllByRole('button')).toHaveLength(1);
    },
  );
});

describe('warmLazyRoutes', () => {
  afterEach(() => resetLazyRouteWarmingForTests());

  it('schedules one background fetch of the on-demand files, however often it is called', () => {
    const idle = vi.fn();
    warmLazyRoutes(idle);
    warmLazyRoutes(idle);
    expect(idle).toHaveBeenCalledTimes(1);
  });
});

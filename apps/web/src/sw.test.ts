// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

vi.mock('workbox-precaching', () => ({
  cleanupOutdatedCaches: vi.fn(),
  createHandlerBoundToURL: vi.fn((url: string) => ({ shell: url })),
  precacheAndRoute: vi.fn(),
}));
vi.mock('workbox-routing', () => ({
  NavigationRoute: class {
    handler: unknown;
    options: { denylist?: RegExp[] };
    constructor(handler: unknown, options: { denylist?: RegExp[] }) {
      this.handler = handler;
      this.options = options;
    }
  },
  registerRoute: vi.fn(),
}));

type Listener = (event: { waitUntil: (p: Promise<unknown>) => void }) => void;

/** Evaluates src/sw.ts against a fake ServiceWorkerGlobalScope. */
async function loadWorker(extra: { url: string; revision: null }[] = []) {
  const listeners = new Map<string, Listener[]>();
  const manifest = [{ url: 'index.html', revision: '1' }];
  const scope = {
    __WB_MANIFEST: [...manifest, ...extra],
    addEventListener: (type: string, listener: Listener) => {
      listeners.set(type, [...(listeners.get(type) ?? []), listener]);
    },
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}), matchAll: vi.fn(async () => []) },
  };
  vi.stubGlobal('self', scope);
  vi.clearAllMocks();
  vi.resetModules();
  await import('./sw');
  const precaching = await import('workbox-precaching');
  const routing = await import('workbox-routing');
  return { scope, listeners, manifest, precaching, routing };
}

describe('service worker (02 §1, 06 §8)', () => {
  it('precaches the build and serves the shell for every navigation except /api', async () => {
    const { manifest, precaching, routing } = await loadWorker();
    expect(precaching.cleanupOutdatedCaches).toHaveBeenCalledOnce();
    expect(precaching.precacheAndRoute).toHaveBeenCalledExactlyOnceWith(manifest);
    expect(precaching.createHandlerBoundToURL).toHaveBeenCalledWith('index.html');

    const route = vi
      .mocked(routing.registerRoute)
      .mock.calls.map((c) => c[0])
      .find((r) => r instanceof routing.NavigationRoute) as unknown as {
      handler: unknown;
      options: { denylist?: RegExp[] };
    };
    expect(route.handler).toEqual({ shell: 'index.html' });
    const denied = (path: string) => (route.options.denylist ?? []).some((re) => re.test(path));
    // Workbox passes the path followed by the query string.
    expect(denied('/api')).toBe(true);
    expect(denied('/api/sync')).toBe(true);
    expect(denied('/api?probe=1')).toBe(true);
    expect(denied('/api/sync?since=3')).toBe(true);
    expect(denied('/play')).toBe(false);
    expect(denied('/play?api=1')).toBe(false);
    expect(denied('/apiary')).toBe(false);
    expect(denied('/apiary?x=1')).toBe(false);
    // The licence notices the build writes are a file, not a page of the game (#35).
    expect(denied('/THIRD-PARTY-LICENSES.txt')).toBe(true);
    expect(denied('/THIRD-PARTY-LICENSES.txt?v=2')).toBe(true);
    expect(denied('/THIRD-PARTY-LICENSES.txt.html')).toBe(false);
  });

  it('a photo is never cached: no route of the worker takes /api/ai/avatar-from-photo (#24)', async () => {
    const { routing } = await loadWorker();
    const url = new URL('https://island.test/api/ai/avatar-from-photo');
    for (const [match] of vi.mocked(routing.registerRoute).mock.calls as unknown as [unknown][]) {
      if (typeof match === 'function')
        expect(
          (match as (o: { url: URL; sameOrigin: boolean }) => boolean)({ url, sameOrigin: true }),
        ).toBe(false);
      else {
        const deny = (match as { options?: { denylist?: RegExp[] } }).options?.denylist ?? [];
        expect(deny.some((re) => re.test(url.pathname))).toBe(true);
      }
    }
  });

  it('never skips waiting: no message handler, so an update activates only on the next launch', async () => {
    const { scope, listeners } = await loadWorker();
    expect([...listeners.keys()]).toEqual(['install', 'activate']);
    expect(scope.skipWaiting).not.toHaveBeenCalled();
  });

  it('serves narration clips cache-first from their own cache (02 §6), and nothing else', async () => {
    const { routing } = await loadWorker();
    const [match, handler] = vi.mocked(routing.registerRoute).mock.calls[0] as unknown as [
      (o: { url: URL; sameOrigin: boolean }) => boolean,
      (o: { request: Request }) => Promise<Response>,
    ];
    const at = (path: string, sameOrigin = true) =>
      match({ url: new URL(path, 'https://island.test'), sameOrigin });
    expect(at('/audio/0123456789abcdef.ogg')).toBe(true);
    expect(at('/audio/0123456789abcdef.ogg', false)).toBe(false);
    expect(at('/audio/manifest.json')).toBe(false);
    expect(at('/api/audio/0123456789abcdef.ogg')).toBe(false);

    const store = new Map<string, Response>();
    const cache = {
      match: vi.fn(async (r: Request) => store.get(r.url)?.clone()),
      put: vi.fn(async (r: Request, res: Response) => void store.set(r.url, res)),
    };
    const open = vi.fn(async () => cache);
    vi.stubGlobal('caches', { open });
    const network = vi.fn(async () => new Response('opus', { status: 200 }));
    vi.stubGlobal('fetch', network);
    const request = new Request('https://island.test/audio/0123456789abcdef.ogg');

    // A miss goes to the network once and is kept before it is returned; then it never goes again.
    expect(await (await handler({ request })).text()).toBe('opus');
    expect(open).toHaveBeenCalledWith('ni-audio-v1');
    expect(await (await handler({ request })).text()).toBe('opus');
    expect(network).toHaveBeenCalledOnce();

    // A failed response is passed through and not kept.
    network.mockImplementationOnce(async () => new Response('', { status: 404 }));
    const missing = new Request('https://island.test/audio/fedcba9876543210.ogg');
    expect((await handler({ request: missing })).status).toBe(404);
    expect(store.has(missing.url)).toBe(false);

    // Storage full: the download still reaches the child, unchanged.
    cache.put.mockImplementationOnce(async () => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    const full = new Request('https://island.test/audio/00000000000000ff.ogg');
    const served = await handler({ request: full });
    expect(served.status).toBe(200);
    expect(await served.text()).toBe('opus');
    expect(store.has(full.url)).toBe(false);
    vi.unstubAllGlobals();
  });

  it('on install, keeps clips an older build precached before Workbox cleans its precache up', async () => {
    const { listeners } = await loadWorker();
    type Store = Map<string, Response>;
    const cacheOf = (store: Store) => ({
      keys: vi.fn(async () => [...store.keys()].map((u) => new Request(u))),
      match: vi.fn(async (r: Request | string) => {
        const key = typeof r === 'string' ? `https://island.test${r}` : r.url;
        return store.get(key)?.clone();
      }),
      put: vi.fn(
        async (r: string, res: Response) => void store.set(`https://island.test${r}`, res),
      ),
    });
    const precache: Store = new Map([
      ['https://island.test/audio/00000000000000aa.ogg?__WB_REVISION__=1', new Response('old a')],
      ['https://island.test/audio/00000000000000bb.ogg?__WB_REVISION__=2', new Response('old b')],
      ['https://island.test/index.html?__WB_REVISION__=3', new Response('<html>')],
      ['https://island.test/audio/manifest.json?__WB_REVISION__=4', new Response('{}')],
    ]);
    // The clip cache already holds b (fetched on demand): it is not overwritten.
    const audio: Store = new Map([
      ['https://island.test/audio/00000000000000bb.ogg', new Response('new b')],
    ]);
    const caches = new Map([
      ['workbox-precache-v2-https://island.test/', cacheOf(precache)],
      ['ni-audio-v1', cacheOf(audio)],
      ['other', cacheOf(new Map())],
    ]);
    vi.stubGlobal('caches', {
      keys: vi.fn(async () => [...caches.keys()]),
      open: vi.fn(async (name: string) => caches.get(name)),
    });

    const waitUntil = vi.fn();
    for (const listener of listeners.get('install') ?? []) listener({ waitUntil });
    expect(waitUntil).toHaveBeenCalledOnce();
    await waitUntil.mock.calls[0]?.[0];

    expect([...audio.keys()].sort()).toEqual([
      'https://island.test/audio/00000000000000aa.ogg',
      'https://island.test/audio/00000000000000bb.ogg',
    ]);
    expect(await audio.get('https://island.test/audio/00000000000000aa.ogg')?.text()).toBe('old a');
    expect(await audio.get('https://island.test/audio/00000000000000bb.ogg')?.text()).toBe('new b');

    // Storage full part-way: the install fails, so the previous worker (and its precache, untouched)
    // stays in charge; the update never activates having lost a clip.
    const oldPrecache: Store = new Map([
      ['https://island.test/audio/00000000000000c1.ogg?__WB_REVISION__=1', new Response('c1')],
      ['https://island.test/audio/00000000000000c2.ogg?__WB_REVISION__=1', new Response('c2')],
    ]);
    const fullAudio = cacheOf(new Map());
    fullAudio.put
      .mockImplementationOnce(async () => {})
      .mockImplementationOnce(async () => {
        throw new DOMException('quota', 'QuotaExceededError');
      });
    const fullCaches = new Map([
      ['workbox-precache-v2-https://island.test/', cacheOf(oldPrecache)],
      ['ni-audio-v1', fullAudio],
    ]);
    vi.stubGlobal('caches', {
      keys: vi.fn(async () => [...fullCaches.keys()]),
      open: vi.fn(async (name: string) => fullCaches.get(name)),
    });
    const failing = vi.fn();
    for (const listener of listeners.get('install') ?? []) listener({ waitUntil: failing });
    await expect(failing.mock.calls[0]?.[0]).rejects.toThrow('quota');
    expect(oldPrecache.size).toBe(2);
    vi.unstubAllGlobals();
  });

  describe('the felt texture (#390): decoration, so it never decides whether the app installs', () => {
    const FELT = 'assets/felt-grain-abc.webp';
    const OLD = '/assets/felt-grain-old.webp';
    const image = () => new Response('felt', { headers: { 'content-type': 'image/webp' } });
    // The server answers a missing file with the app's page and a 200 (single-page app).
    const page = () => new Response('<html>', { headers: { 'content-type': 'text/html' } });
    const corrupt = () => new Response('fe', { headers: { 'content-type': 'image/webp' } });

    async function worker(network: () => Promise<Response>, kept: [string, Response][] = []) {
      const loaded = await loadWorker([{ url: FELT, revision: null }]);
      const store = new Map(kept);
      const path = (r: Request | string) =>
        new URL(typeof r === 'string' ? r : r.url, 'https://island.test').pathname;
      const cache = {
        keys: async () => [...store.keys()].map((p) => new Request(`https://island.test${p}`)),
        match: async (r: Request | string) => store.get(path(r))?.clone(),
        put: vi.fn(async (r: Request | string, res: Response) => void store.set(path(r), res)),
        delete: async (r: Request | string) => store.delete(path(r)),
      };
      const other = { keys: async () => [], match: async () => undefined };
      vi.stubGlobal('caches', {
        keys: async () => [],
        open: async (name: string) => (name === 'ni-textures-v1' ? cache : other),
      });
      vi.stubGlobal('createImageBitmap', async (blob: Blob) => {
        if ((await blob.text()) !== 'felt') throw new DOMException('decode', 'InvalidStateError');
        return { close: () => {} };
      });
      const fetched = vi.fn(network);
      vi.stubGlobal('fetch', fetched);
      const fire = async (type: string) => {
        const waits: Promise<unknown>[] = [];
        for (const listener of loaded.listeners.get(type) ?? [])
          listener({ waitUntil: (p) => void waits.push(p) });
        await Promise.all(waits);
      };
      const url = new URL(`/${FELT}`, 'https://island.test');
      const handler = (
        vi.mocked(loaded.routing.registerRoute).mock.calls as unknown as [
          unknown,
          (o: { request: Request }) => Promise<Response>,
        ][]
      ).find(([m]) => typeof m === 'function' && m({ url, sameOrigin: true }))?.[1];
      if (!handler) throw new Error('no route serves the texture');
      const ask = () => handler({ request: new Request(url) });
      return { ...loaded, store, cache, fetched, fire, ask };
    }

    it('is stored on install outside the all-or-nothing precache, then served from there', async () => {
      const w = await worker(async () => image());
      expect(w.precaching.precacheAndRoute).toHaveBeenCalledExactlyOnceWith(w.manifest);
      await w.fire('install');
      expect([...w.store.keys()]).toEqual([`/${FELT}`]);
      expect(await (await w.ask()).text()).toBe('felt');
      expect(w.fetched).toHaveBeenCalledOnce();
      vi.unstubAllGlobals();
    });

    it.each([
      ['a 404', async () => new Response('', { status: 404 })],
      ['the page for a missing file', async () => page()],
      ['an image that cannot be decoded', async () => corrupt()],
      ['no network', async () => Promise.reject(new TypeError('Failed to fetch'))],
    ])('%s: the install still succeeds, nothing is kept, and a later load is', async (_n, fail) => {
      const w = await worker(fail);
      await expect(w.fire('install')).resolves.toBeUndefined();
      expect(w.store.size).toBe(0);
      w.fetched.mockImplementation(async () => image());
      expect(await (await w.ask()).text()).toBe('felt');
      expect([...w.store.keys()]).toEqual([`/${FELT}`]);
      vi.unstubAllGlobals();
    });

    it('an image that cannot be decoded is passed on, never kept, so the next load asks again', async () => {
      const w = await worker(async () => corrupt());
      expect(await (await w.ask()).text()).toBe('fe');
      expect(w.store.size).toBe(0);
      w.fetched.mockImplementation(async () => image());
      expect(await (await w.ask()).text()).toBe('felt');
      expect(w.store.size).toBe(1);
      vi.unstubAllGlobals();
    });

    it('storage full: the install still succeeds and the drawing still gets the file', async () => {
      const w = await worker(async () => image());
      w.cache.put.mockRejectedValue(new DOMException('quota', 'QuotaExceededError'));
      await expect(w.fire('install')).resolves.toBeUndefined();
      expect(await (await w.ask()).text()).toBe('felt');
      vi.unstubAllGlobals();
    });

    it('on activate, drops the texture of an older build and keeps this one', async () => {
      const w = await worker(
        async () => image(),
        [
          [OLD, image()],
          [`/${FELT}`, image()],
        ],
      );
      await w.fire('activate');
      expect([...w.store.keys()]).toEqual([`/${FELT}`]);
      vi.unstubAllGlobals();
    });
  });

  it('claims open pages on activate', async () => {
    const { scope, listeners } = await loadWorker();
    const waitUntil = vi.fn();
    for (const listener of listeners.get('activate') ?? []) listener({ waitUntil });
    expect(scope.clients.claim).toHaveBeenCalledOnce();
    expect(waitUntil).toHaveBeenCalledOnce();
    await waitUntil.mock.calls[0]?.[0];
    expect(scope.skipWaiting).not.toHaveBeenCalled();
  });
});

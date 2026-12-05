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
async function loadWorker() {
  const listeners = new Map<string, Listener[]>();
  const manifest = [{ url: 'index.html', revision: '1' }];
  const scope = {
    __WB_MANIFEST: manifest,
    addEventListener: (type: string, listener: Listener) => {
      listeners.set(type, [...(listeners.get(type) ?? []), listener]);
    },
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}), matchAll: vi.fn(async () => []) },
  };
  vi.stubGlobal('self', scope);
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
  });

  it('never skips waiting: no message handler, so an update activates only on the next launch', async () => {
    const { scope, listeners } = await loadWorker();
    expect([...listeners.keys()]).toEqual(['activate']);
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

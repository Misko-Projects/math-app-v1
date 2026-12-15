import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  canReach,
  RELOAD_MARK,
  RELOAD_SPACING_MS,
  type ReloadEnv,
  reloadOnce,
  reloadsFor,
} from './moduleReload';

const NOW = 1_800_000_000_000;
const store = (lastReload?: number) => {
  const items = new Map<string, string>(
    lastReload === undefined ? [] : [[RELOAD_MARK, String(lastReload)]],
  );
  return {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
  };
};
const env = (over: Partial<ReloadEnv> = {}): ReloadEnv => ({
  storage: store(),
  online: true,
  controlled: false,
  now: NOW,
  ...over,
});

const FAILED = [
  new TypeError('Importing a module script failed.'),
  new TypeError('Failed to fetch dynamically imported module: https://x.test/assets/area-1.js'),
  new TypeError('error loading dynamically imported module: https://x.test/assets/area-1.js'),
];

/** Makes reading `window.sessionStorage` itself throw, as a browser policy can. */
function denyStorage() {
  const own = Object.getOwnPropertyDescriptor(window, 'sessionStorage');
  Object.defineProperty(window, 'sessionStorage', {
    configurable: true,
    get() {
      throw new DOMException('Storage denied', 'SecurityError');
    },
  });
  return () => {
    if (own) Object.defineProperty(window, 'sessionStorage', own);
    else delete (window as { sessionStorage?: Storage }).sessionStorage;
  };
}

describe('reloadsFor: a part that failed to import after a deploy (#36)', () => {
  it.each(FAILED)('reloads once for “%s”', (error) => {
    expect(reloadsFor(error, env())).toBe(true);
  });

  it('never loops: a second failure within ten minutes shows the screen', () => {
    for (const error of FAILED) {
      expect(reloadsFor(error, env({ storage: store(NOW - 1000) }))).toBe(false);
      expect(reloadsFor(error, env({ storage: store(NOW - RELOAD_SPACING_MS + 1) }))).toBe(false);
      // A later deploy, long after: the tab may reload again.
      expect(reloadsFor(error, env({ storage: store(NOW - RELOAD_SPACING_MS) }))).toBe(true);
    }
  });

  it('never reloads into nothing: offline with no service worker to serve the page', () => {
    for (const error of FAILED) expect(reloadsFor(error, env({ online: false }))).toBe(false);
    // Offline but the service worker serves the page: the reload opens the cached version.
    expect(reloadsFor(FAILED[0], env({ online: false, controlled: true }))).toBe(true);
  });

  it('shows the screen for every other error, and when storage is blocked', () => {
    expect(reloadsFor(new Error('Network request failed'), env())).toBe(false);
    expect(reloadsFor(null, env())).toBe(false);
    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {},
    };
    expect(reloadsFor(FAILED[0], env({ storage: blocked }))).toBe(false);
    // The mark can't be stored (a full storage): no reload, so the screen shows instead.
    const full = {
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(reloadOnce(full)).toBe(false);
  });

  it('never throws when reading sessionStorage itself is denied', () => {
    const restore = denyStorage();
    try {
      expect(reloadsFor(new Error('The page broke'))).toBe(false);
      expect(reloadsFor(FAILED[0])).toBe(false);
      expect(reloadOnce()).toBe(false);
    } finally {
      restore();
    }
  });
});

describe('canReach: the reload must have something to load (#36)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is true with a service worker, without asking the server', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(await canReach(true)).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('asks the server otherwise: Wi-Fi without internet still says it is online', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 200 })));
    expect(await canReach(false)).toBe(true);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    expect(await canReach(false)).toBe(false);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Load failed')));
    expect(await canReach(false)).toBe(false);
  });
});

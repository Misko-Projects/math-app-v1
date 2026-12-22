import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataStoreError } from '@/data/store';
import { recordDiagnostic } from './diagnostics';
import {
  canReach,
  holdReload,
  RELOAD_MARK,
  RELOAD_SPACING_MS,
  type ReloadEnv,
  reloadOnce,
  reloadsFor,
  writeOnceGone,
  writesSettled,
} from './moduleReload';

vi.mock('./diagnostics', () => ({ recordDiagnostic: vi.fn() }));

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
  // A lazy part's stylesheet (the Book's) that the host no longer serves: Vite's preload error.
  new Error('Unable to preload CSS for /assets/CollectionBook-1.css'),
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
    expect(reloadsFor(new Error('JavaScript failed to initialize'), env())).toBe(false);
    expect(reloadsFor(null, env())).toBe(false);
    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {},
    };
    expect(reloadsFor(FAILED[0], env({ storage: blocked }))).toBe(false);
    // The mark can't be stored (a full storage): no reload, so the screen shows instead.
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    try {
      expect(reloadOnce()).toBe(false);
    } finally {
      full.mockRestore();
    }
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
    vi.stubGlobal('navigator', { serviceWorker: { controller: {} } });
    expect(await canReach()).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('asks the server otherwise: Wi-Fi without internet still says it is online', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 200 })));
    expect(await canReach()).toBe(true);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    expect(await canReach()).toBe(false);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Load failed')));
    expect(await canReach()).toBe(false);
  });

  it('gives up on a server that never answers, so the error screen shows', async () => {
    // A stalled request: it settles only when its signal aborts.
    const stalled = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    vi.stubGlobal('fetch', stalled);
    expect(await canReach(20)).toBe(false);
    expect(stalled).toHaveBeenCalledTimes(1);
  });
});

describe('writesSettled: what the child earned is written before the page goes (#302)', () => {
  it('is true at once with nothing being written', async () => {
    expect(await writesSettled()).toBe(true);
  });

  it('waits for every write held, and for one that a held write begins', async () => {
    const steps: string[] = [];
    let first: () => void = () => {};
    let second: () => void = () => {};
    holdReload(
      new Promise<void>((resolve) => (first = resolve)).then(() => {
        steps.push('first');
        holdReload(
          new Promise<void>((resolve) => (second = resolve)).then(() => void steps.push('second')),
        );
      }),
    );
    const settled = writesSettled().then((ok) => {
      steps.push('settled');
      return ok;
    });
    first();
    await vi.waitFor(() => expect(steps).toEqual(['first']));
    second();
    expect(await settled).toBe(true);
    expect(steps).toEqual(['first', 'second', 'settled']);
  });

  it('a write only held (nobody can make it again) is over when it fails', async () => {
    holdReload(Promise.reject(new Error('disk full')));
    expect(await writesSettled()).toBe(true);
  });

  it('a closing write runs only once the screen is gone', async () => {
    const write = vi.fn(() => Promise.resolve());
    writeOnceGone(() => false, write);
    expect(await writesSettled()).toBe(true);
    expect(write).not.toHaveBeenCalled();
    writeOnceGone(() => true, write);
    expect(write).not.toHaveBeenCalled();
    expect(await writesSettled()).toBe(true);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('a closing write that failed is kept: false until it is made again and succeeds, once', async () => {
    let room = false;
    const write = vi.fn(async () => {
      if (!room) throw new Error('no room');
    });
    writeOnceGone(() => true, write);
    expect(await writesSettled()).toBe(false);
    expect(recordDiagnostic).toHaveBeenCalledWith('closing-write', new Error('no room'));
    // Each call makes it once more.
    expect(await writesSettled()).toBe(false);
    expect(write).toHaveBeenCalledTimes(2);
    room = true;
    expect(await writesSettled()).toBe(true);
    expect(write).toHaveBeenCalledTimes(3);
    expect(await writesSettled()).toBe(true);
    expect(write).toHaveBeenCalledTimes(3);
  });

  it('a write the store refuses by its rules is over: a deleted child never holds the tab (#302)', async () => {
    const refused = new DataStoreError('child_deleted', 'this child was deleted');
    const write = vi.fn(() => Promise.reject(refused));
    writeOnceGone(() => true, write);
    expect(await writesSettled()).toBe(true);
    expect(recordDiagnostic).toHaveBeenCalledWith('closing-write', refused);
    expect(await writesSettled()).toBe(true);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('a write kept because the disk was full is over once its child is deleted', async () => {
    let error: Error = new Error('no room');
    writeOnceGone(
      () => true,
      () => Promise.reject(error),
    );
    expect(await writesSettled()).toBe(false);
    error = new DataStoreError('child_deleted', 'this child was deleted');
    expect(await writesSettled()).toBe(true);
  });

  it('is false when a write does not end in time, and true again once it has', async () => {
    let end: () => void = () => {};
    holdReload(new Promise<void>((resolve) => (end = resolve)));
    expect(await writesSettled(20)).toBe(false);
    end();
    expect(await writesSettled(1000)).toBe(true);
  });
});

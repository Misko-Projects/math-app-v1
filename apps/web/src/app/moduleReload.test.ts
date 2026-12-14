import { describe, expect, it } from 'vitest';
import { RELOAD_MARK, type ReloadEnv, reloadOnce, reloadsFor } from './moduleReload';

const store = (marked = false) => {
  const items = new Map<string, string>(marked ? [[RELOAD_MARK, '1']] : []);
  return {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
  };
};
const env = (over: Partial<ReloadEnv> = {}): ReloadEnv => ({
  storage: store(),
  online: true,
  controlled: false,
  ...over,
});

const FAILED = [
  new TypeError('Importing a module script failed.'),
  new TypeError('Failed to fetch dynamically imported module: https://x.test/assets/area-1.js'),
  new TypeError('error loading dynamically imported module: https://x.test/assets/area-1.js'),
];

describe('reloadsFor: a part that failed to import after a deploy (#36)', () => {
  it.each(FAILED)('reloads once for “%s”', (error) => {
    expect(reloadsFor(error, env())).toBe(true);
  });

  it('never loops: a second failure in the same tab shows the screen', () => {
    for (const error of FAILED)
      expect(reloadsFor(error, env({ storage: store(true) }))).toBe(false);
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
});

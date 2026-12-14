// A page opened before a deploy asks for its next part by the old file name; the host then serves
// only the new build's files (docs/DEPLOY.md, "version skew"), and the import fails. One reload
// gets the current version, so the child sees the island instead of the error screen (#36).

/** Set when the tab reloads for a failed import; cleared once a route opens (`RootLayout`). */
export const RELOAD_MARK = 'ni:module-reload';

/** A module that could not be imported: WebKit, Chromium, Firefox. */
const MODULE_FAILED =
  /Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module/i;

export interface ReloadEnv {
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  online: boolean;
  /** A service worker answers for the page (it can serve the reloaded page offline). */
  controlled: boolean;
}

const browserEnv = (): ReloadEnv => ({
  storage: sessionStorage,
  online: navigator.onLine,
  controlled: Boolean(navigator.serviceWorker?.controller),
});

/**
 * Whether this route error should reload the page by itself: once per tab (a second failure shows
 * the screen), and never into nothing (offline with no service worker to serve the page).
 */
export function reloadsFor(error: unknown, env: ReloadEnv = browserEnv()): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (!MODULE_FAILED.test(message)) return false;
  if (!env.online && !env.controlled) return false;
  try {
    return env.storage.getItem(RELOAD_MARK) === null;
  } catch {
    return false;
  }
}

/** Marks the tab and reloads it; false (no reload) when the mark can't be stored. */
export function reloadOnce(storage: Pick<Storage, 'setItem'> = sessionStorage): boolean {
  try {
    storage.setItem(RELOAD_MARK, '1');
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/** A route opened: the next failed import may reload again. */
export function clearReloadMark(): void {
  try {
    sessionStorage.removeItem(RELOAD_MARK);
  } catch {
    // Storage blocked: nothing was marked.
  }
}

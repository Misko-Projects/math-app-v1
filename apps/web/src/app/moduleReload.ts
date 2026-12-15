// A page opened before a deploy asks for its next part by the old file name; the host then serves
// only the new build's files (docs/DEPLOY.md, "version skew"), and the import fails. One reload
// gets the current version, so the child sees the island instead of the error screen (#36).

/** When the tab last reloaded for a failed import (ms since epoch). */
export const RELOAD_MARK = 'ni:module-reload';
/**
 * A tab reloads by itself at most once in this long: a part that still fails after the reload is
 * not a deploy, and the error screen shows (a part under the island fails again only when the
 * child asks for it again, so this is never a loop).
 */
export const RELOAD_SPACING_MS = 10 * 60_000;

/**
 * A module that could not be imported: WebKit ("Importing a module script failed"), Chromium
 * ("Failed to fetch dynamically imported module"), Firefox ("error loading dynamically imported
 * module").
 */
const MODULE_FAILED = /Importing a module script failed|dynamically imported module/i;

export interface ReloadEnv {
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  online: boolean;
  /** A service worker answers for the page (it can serve the reloaded page offline). */
  controlled: boolean;
  now: number;
}

const browserEnv = (): ReloadEnv => ({
  storage: sessionStorage,
  online: navigator.onLine,
  controlled: Boolean(navigator.serviceWorker?.controller),
  now: Date.now(),
});

/** Whether this route error may reload the page by itself (`canReach` decides the rest). */
export function reloadsFor(error: unknown, env?: ReloadEnv): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (!MODULE_FAILED.test(message)) return false;
  try {
    const e = env ?? browserEnv();
    if (!e.online && !e.controlled) return false;
    const last = Number(e.storage.getItem(RELOAD_MARK) ?? Number.NEGATIVE_INFINITY);
    return !(e.now - last < RELOAD_SPACING_MS);
  } catch {
    return false;
  }
}

/**
 * Never reload into nothing: with a service worker the page opens offline; without one the
 * server must answer first (a tablet on Wi-Fi without internet still says it is online).
 */
export async function canReach(controlled?: boolean): Promise<boolean> {
  if (controlled ?? Boolean(navigator.serviceWorker?.controller)) return true;
  try {
    return (await fetch('/', { method: 'HEAD', cache: 'no-store' })).ok;
  } catch {
    return false;
  }
}

/** Marks the tab and reloads it; false (no reload) when the mark can't be stored. */
export function reloadOnce(storage?: Pick<Storage, 'setItem'>): boolean {
  try {
    (storage ?? sessionStorage).setItem(RELOAD_MARK, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

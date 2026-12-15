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
 * module"), and a part's stylesheet that could not be loaded (Vite: "Unable to preload CSS").
 */
const MODULE_FAILED = /module script failed|imported module|preload CSS/i;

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
  // An error's message, or what was thrown (a string, say).
  if (!MODULE_FAILED.test(String((error as Error | undefined)?.message ?? error))) return false;
  try {
    const e = env ?? browserEnv();
    if (!e.online && !e.controlled) return false;
    // No mark reads as 0, long ago; a mark that is not a time (NaN) never holds a reload back.
    return !(e.now - Number(e.storage.getItem(RELOAD_MARK)) < RELOAD_SPACING_MS);
  } catch {
    return false;
  }
}

/**
 * Never reload into nothing: with a service worker the page opens offline; without one the
 * server must answer first, within `wait` ms (a tablet on Wi-Fi without internet still says it is
 * online, and a stalled request would keep the error screen's buttons hidden).
 */
export async function canReach(wait = 4000): Promise<boolean> {
  if (navigator.serviceWorker?.controller) return true;
  try {
    const signal = AbortSignal.timeout(wait);
    return (await fetch('/', { method: 'HEAD', cache: 'no-store', signal })).ok;
  } catch {
    return false;
  }
}

/** Marks the tab and reloads it; false (no reload) when the mark can't be stored. */
export function reloadOnce(): boolean {
  try {
    sessionStorage.setItem(RELOAD_MARK, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

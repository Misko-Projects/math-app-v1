/// <reference lib="webworker" />
// Number Island service worker (Workbox injectManifest; 02 §1, §3).
//
// - Precache: the built shell (HTML, JS, CSS, fonts, icons, web manifest), every content JSON file
//   (`content/index.json` and the content-hashed files it names) and the narration manifest
//   (`audio/manifest.json`). vite.config.ts selects the files and enforces the 02 §6 budget.
// - The felt texture is in the same build list but not in the precache, where a file that cannot be
//   fetched stops the whole install: it is stored on install when it can be, and otherwise the
//   first time it loads (src/app/pwa/textureCache.ts).
// - Narration clips (`/audio/<hash>.ogg`) are not precached: Workbox installs one entry at a time,
//   and ~5,000 clips would outlast the browser's limit on one install event. They are served
//   cache-first from their own cache (src/app/pwa/audioCache.ts), which the page fills after launch
//   (src/app/pwa/audioWarmup.ts); a clip played before then is fetched and kept on demand.
// - Navigations to app routes (deep links such as /play) get the precached index.html, so the app
//   starts offline from any URL. `/api/*` is never cached and never answered from a cache.
// - Updates (06 §8): the browser's own lifecycle, with no messages to or from the page. See below.

import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { AUDIO_CACHE, isAudioClipPath } from './app/pwa/audioCache';
import {
  dropOldTextures,
  isTexturePath,
  keepTextures,
  textureResponse,
} from './app/pwa/textureCache';

type BuildFile = { url: string; revision: string | null } | string;
declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: BuildFile[] };

cleanupOutdatedCaches();

/** The files the build lists for offline use. */
const files: BuildFile[] = self.__WB_MANIFEST;
const pathOf = (file: BuildFile) => `/${typeof file === 'string' ? file : file.url}`;
const textures = files.map(pathOf).filter(isTexturePath);
precacheAndRoute(files.filter((file) => !isTexturePath(pathOf(file))));

/**
 * Cache-first for narration clips: a hit never touches the network; a 200 is kept before it
 * returns. A cache that cannot be read or written (storage full) never costs the child the clip.
 */
async function audioClipResponse(request: Request): Promise<Response> {
  const cache = await caches.open(AUDIO_CACHE).catch(() => null);
  const hit = await cache?.match(request).catch(() => undefined);
  if (hit) return hit;
  const res = await fetch(request);
  if (cache && res.status === 200) await cache.put(request, res.clone()).catch(() => {});
  return res;
}

registerRoute(
  ({ url, sameOrigin }) => sameOrigin && isAudioClipPath(url.pathname),
  ({ request }) => audioClipResponse(request),
);

registerRoute(
  ({ url, sameOrigin }) => sameOrigin && isTexturePath(url.pathname),
  ({ request }) => textureResponse(request),
);

/**
 * Upgrading from a build that precached clips: Workbox's activate cleanup drops them from its
 * precache, so copy them into the clip cache first, while the old precache is still intact. Local
 * copies only, no network; a device offline after the update keeps every clip it had. If a clip
 * cannot be copied (storage full), the install fails: the previous worker stays in charge with its
 * precache intact, and the browser tries the update again later. Never activate having lost one.
 */
async function keepPrecachedClips(): Promise<void> {
  const audio = await caches.open(AUDIO_CACHE);
  for (const name of await caches.keys()) {
    if (!name.startsWith('workbox-precache')) continue;
    const precache = await caches.open(name);
    for (const request of await precache.keys()) {
      // Precache keys may carry Workbox's `__WB_REVISION__` query; the clip cache keys the path.
      const { pathname } = new URL(request.url);
      if (!isAudioClipPath(pathname) || (await audio.match(pathname))) continue;
      const res = await precache.match(request);
      if (res) await audio.put(pathname, res);
    }
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(Promise.all([keepPrecachedClips(), keepTextures(textures)]));
});

// SPA deep links: the app shell answers every navigation except the API and the third-party
// licence notices the build writes (apps/web/third-party-licenses.ts). Workbox tests the
// denylist against the path followed by the query string, so `/api?x=1` has to be named too.
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('index.html'), {
    denylist: [/^\/api(\/|\?|$)/, /^\/THIRD-PARTY-LICENSES\.txt(\?|$)/],
  }),
);

// Update flow (06 §8: "a new service worker activates on the next app launch, never
// mid-session"). This worker never calls skipWaiting(). An update installs and then waits; the
// browser activates it only once no window controlled by the old worker remains, which is the
// next launch after every app window has closed. It never replaces the worker under a live page.
//
// clients.claim() on activate: on a first install it takes control of the open page, so offline
// works without a reload. On an update, activation happens only when no old-worker window exists,
// so claiming cannot switch a running session.
self.addEventListener('activate', (event) => {
  event.waitUntil(Promise.all([self.clients.claim(), dropOldTextures(textures)]));
});

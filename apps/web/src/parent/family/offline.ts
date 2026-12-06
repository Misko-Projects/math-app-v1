// "Ready to play offline" for this device (06 §3, 02 §6), from two facts the app can check:
// - the app itself: a service worker controls the page. Workbox activates a worker only after its
//   whole precache installed, so a controlling worker means every app file is saved here;
// - the voice clips: the clip manifest compared with the clip cache the warm-up fills
//   (`audioWarmup.ts`, run each time the game opens online).
// Left out: whether the browser keeps the saved data (`navigator.storage.persisted()`): on iPadOS
// its answer depends on home-screen install and WebKit's own rules, and it cannot be checked.

import { AUDIO_CACHE } from '@/app/pwa/audioCache';

export interface OfflineFacts {
  /** A service worker controls this page. */
  appSaved: boolean;
  /** Voice clips saved of those the game uses; null when the list could not be read. */
  clips: { saved: number; wanted: number } | null;
}

export interface OfflineDeps {
  controlled(): boolean;
  fetchManifest(): Promise<{ clips?: Record<string, { file: string }> } | null>;
  cachedPaths(): Promise<string[]>;
}

const browserDeps: OfflineDeps = {
  controlled: () =>
    typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller),
  fetchManifest: async () => {
    const res = await fetch('/audio/manifest.json');
    return res.ok ? ((await res.json()) as { clips?: Record<string, { file: string }> }) : null;
  },
  cachedPaths: async () => {
    if (typeof caches === 'undefined') return [];
    const cache = await caches.open(AUDIO_CACHE);
    return (await cache.keys()).map((r) => new URL(r.url, location.origin).pathname);
  },
};

export async function readOfflineFacts(deps: OfflineDeps = browserDeps): Promise<OfflineFacts> {
  const appSaved = deps.controlled();
  let clips: OfflineFacts['clips'] = null;
  try {
    const manifest = await deps.fetchManifest();
    if (manifest) {
      // Loaded on demand, as main.tsx does, so the parent chunk does not share it with the boot.
      const { warmupOrder } = await import('@/app/pwa/audioWarmup');
      const wanted = new Set(warmupOrder(manifest.clips ?? {}).map((f) => `/audio/${f}`));
      const cached = new Set(await deps.cachedPaths());
      let saved = 0;
      for (const p of wanted) if (cached.has(p)) saved += 1;
      clips = { saved, wanted: wanted.size };
    }
  } catch {
    clips = null;
  }
  return { appSaved, clips };
}

/** The one line a parent reads. */
export function offlineLine(f: OfflineFacts): string {
  if (!f.appSaved)
    return 'Not ready to play offline yet: the game isn’t saved on this device. Keep it online and open the game again.';
  if (f.clips === null)
    return 'The game is saved on this device. Couldn’t check its voice clips right now.';
  if (f.clips.saved < f.clips.wanted)
    return `Not ready to play offline yet: ${f.clips.saved} of ${f.clips.wanted} voice clips are saved. Keep it online and open the game again to finish.`;
  return 'Ready to play offline: the game and all its voice clips are saved on this device.';
}

// Narration warm-up (02 §6): after launch the page fills the clip cache from the precached
// audio manifest, so narration works offline once it has finished.
//
// The page drives it, not the service worker: a worker is stopped when idle and one event has a
// time limit, while the page lives as long as the app is open. Every launch runs it again, so it
// is resumable by construction: it skips clips already cached, fetches the rest (a few at a
// time, in the order a child hears them), and deletes cached clips the manifest no longer names,
// so a new build fetches only its new clips and the cache never grows past the current library.
// Failures are quiet: a clip that fails is fetched on the next launch, and a clip missing offline
// falls back to Web Speech (02 §5.5). Loaded lazily from main.tsx, never in the initial bundle.

import { AUDIO_CACHE, isAudioClipPath } from './audioCache';

/** The parts of the Cache API the warm-up uses. */
export interface WarmupCache {
  keys(): Promise<readonly Request[]>;
  match(url: string): Promise<Response | undefined>;
  put(url: string, res: Response): Promise<void>;
  delete(request: Request): Promise<boolean>;
}

export interface WarmupOptions {
  fetch?: (url: string) => Promise<Response>;
  openCache?: () => Promise<WarmupCache>;
  /** Requests in flight. */
  concurrency?: number;
  manifestUrl?: string;
  origin?: string;
}

export interface WarmupResult {
  wanted: number;
  alreadyCached: number;
  fetched: number;
  failed: number;
  pruned: number;
}

/** Earlier is heard more: prompts and stories with their slot words, then hints and feedback, then
 *  the rest, and the names said on a tap last. */
export function clipRank(id: string): number {
  const key = id.replace(/^(guide|glim):/, '');
  if (/^(tp|gen|p|num|den|ord|time|money|unit|noun|shape|word|res)\./.test(key)) return 0;
  if (/^(h|fb)\./.test(key)) return 1;
  if (/^ui\.(widget|sprite)\./.test(key)) return 3;
  return 2;
}

/** Clip files in warm-up order (a file shared by several ids takes its earliest rank). */
export function warmupOrder(clips: Record<string, { file: string }>): string[] {
  const rank = new Map<string, number>();
  for (const [id, clip] of Object.entries(clips)) {
    const r = clipRank(id);
    rank.set(clip.file, Math.min(r, rank.get(clip.file) ?? r));
  }
  return [...rank.entries()]
    .sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1))
    .map(([file]) => file);
}

export async function warmAudio(opts: WarmupOptions = {}): Promise<WarmupResult> {
  const doFetch = opts.fetch ?? ((url: string) => fetch(url));
  const openCache = opts.openCache ?? (() => caches.open(AUDIO_CACHE));
  const origin = opts.origin ?? location.origin;
  const result: WarmupResult = { wanted: 0, alreadyCached: 0, fetched: 0, failed: 0, pruned: 0 };

  const res = await doFetch(opts.manifestUrl ?? '/audio/manifest.json');
  if (!res.ok) return result;
  const manifest = (await res.json()) as { clips?: Record<string, { file: string }> };
  const files = warmupOrder(manifest.clips ?? {});
  const wanted = new Set(files.map((f) => `/audio/${f}`));
  result.wanted = wanted.size;

  const cache = await openCache();
  const cached = new Set<string>();
  for (const req of await cache.keys()) {
    const { pathname } = new URL(req.url, origin);
    if (wanted.has(pathname)) cached.add(pathname);
    else if (isAudioClipPath(pathname) && (await cache.delete(req))) result.pruned += 1;
  }
  result.alreadyCached = cached.size;

  const todo = files.map((f) => `/audio/${f}`).filter((p) => !cached.has(p));
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const path = todo[next] as string;
      next += 1;
      try {
        const clip = await doFetch(path);
        if (clip.status !== 200) throw new Error(`HTTP ${clip.status}`);
        // When the service worker controls the page, its cache-first route has already kept it.
        if (!(await cache.match(path))) await cache.put(path, clip);
        result.fetched += 1;
      } catch {
        result.failed += 1;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, opts.concurrency ?? 6) }, worker));
  return result;
}

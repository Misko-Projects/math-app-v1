// Narration clips live in their own cache, outside Workbox's precache (02 §6): the service worker
// serves them cache-first (src/sw.ts) and the page fills the cache after launch (audioWarmup.ts).

export const AUDIO_CACHE = 'ni-audio-v1';

/** A narration clip URL: `/audio/<16 hex>.ogg` on this origin (tools/narration's file names). */
export function isAudioClipPath(pathname: string): boolean {
  return /^\/audio\/[0-9a-f]{16}\.ogg$/.test(pathname);
}

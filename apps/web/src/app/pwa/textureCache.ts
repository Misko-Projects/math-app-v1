// The felt texture lives in its own cache, outside Workbox's precache (#390). The precache is
// all-or-nothing: one file that cannot be fetched, and the app does not install for offline use.
// The texture is decoration, and a drawing without it shows its plain colour (05 §11), so the
// service worker (src/sw.ts) keeps it when it can and never lets it stop an install.

export const TEXTURE_CACHE = 'ni-textures-v1';

/** How long an install waits for one texture. */
const INSTALL_WAIT_MS = 10_000;

/** A texture the build emitted: `/assets/<name>-<hash>.webp` on this origin. */
export function isTexturePath(pathname: string): boolean {
  return /^\/assets\/[^/]+\.webp$/.test(pathname);
}

/**
 * Whether the response can be drawn. Its status and type do not tell: the server sends the app's
 * page with a 200 for a file it lacks, and a damaged file still calls itself an image. What is kept
 * is served for as long as the build lasts, so only a file that decodes is kept.
 */
async function decodes(res: Response): Promise<boolean> {
  if (res.status !== 200) return false;
  try {
    (await createImageBitmap(await res.clone().blob())).close();
    return true;
  } catch {
    return false;
  }
}

/** On install: stores the textures it does not have yet. Never rejects; what fails is left out. */
export async function keepTextures(paths: readonly string[]): Promise<void> {
  await Promise.allSettled(
    paths.map(async (path) => {
      const cache = await caches.open(TEXTURE_CACHE);
      if (await cache.match(path)) return;
      const res = await fetch(path, { signal: AbortSignal.timeout(INSTALL_WAIT_MS) });
      if (await decodes(res)) await cache.put(path, res);
    }),
  );
}

/** Cache-first; a texture that was missing at install is kept the first time it loads. */
export async function textureResponse(request: Request): Promise<Response> {
  const cache = await caches.open(TEXTURE_CACHE).catch(() => null);
  const hit = await cache?.match(request).catch(() => undefined);
  if (hit) return hit;
  const res = await fetch(request);
  if (cache && (await decodes(res))) await cache.put(request, res.clone()).catch(() => {});
  return res;
}

/** On activate: drops the textures of older builds. Never rejects. */
export async function dropOldTextures(paths: readonly string[]): Promise<void> {
  try {
    const cache = await caches.open(TEXTURE_CACHE);
    for (const request of await cache.keys())
      if (!paths.includes(new URL(request.url).pathname)) await cache.delete(request);
  } catch {
    // Storage that cannot be read costs nothing but the space.
  }
}

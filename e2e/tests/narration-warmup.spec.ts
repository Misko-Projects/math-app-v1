import { expect, type Page, test } from '@playwright/test';

// The narration warm-up (02 §6): one real launch fetches every clip the manifest names into its own
// cache, and from then on the clips are served offline. Starting offline without the clips is
// pwa.spec.ts.
//
// This test fetches the whole library (over 5,000 clips), so what one clip costs decides how long it
// takes. What the test itself would add is left out for that reason (#377):
// - The moving sea and sky of the first screen: headless Chromium draws them without a graphics
//   card, which keeps a processor core busy for as long as the page is open.
// - DOM snapshots in the trace: with them Playwright reads back and stores the body of every
//   response, twice per clip (the page's and the worker's). The trace keeps its screenshots.
// - Looking into the cache while the warm-up fills it: the test follows the answers the page gets,
//   and reads the cache once, when the last one is in.
test.use({ trace: { mode: 'retain-on-failure', snapshots: false } });

const CLIP = /^\/audio\/[0-9a-f]{16}\.ogg$/;
const heading = (page: Page) => page.getByRole('heading', { level: 1, name: /Number Island/ });

test('one launch warms every narration clip, and the next one serves them offline', async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  const manifest = (await (await page.request.get('/audio/manifest.json')).json()) as {
    clips: Record<string, { file: string }>;
  };
  const clips = [...new Set(Object.values(manifest.clips).map((c) => `/audio/${c.file}`))];
  expect(clips.length).toBeGreaterThan(0);

  const waiting = new Set(clips);
  const failed = new Map<string, string>();
  const settle = (url: string, problem?: string) => {
    const { pathname } = new URL(url);
    if (!CLIP.test(pathname)) return;
    waiting.delete(pathname);
    if (problem !== undefined) failed.set(pathname, problem);
  };
  page.on('response', (r) =>
    settle(r.url(), r.status() === 200 ? undefined : `HTTP ${r.status()}`),
  );
  page.on('requestfailed', (r) => settle(r.url(), r.failure()?.errorText ?? 'failed'));

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(heading(page)).toBeVisible();

  // A launch asks for each clip once and does not ask again for one that failed (02 §6), so the
  // warm-up is over when every clip has an answer, good or bad. A clip that failed is named here
  // and not waited for. The rest of the test's time is for the launch and the checks below.
  await expect
    .poll(() => waiting.size, { message: 'clips without an answer', timeout: 80_000 })
    .toBe(0);
  expect([...failed]).toEqual([]);

  /** The clips that are not in the warm-up's cache. */
  const notCached = () =>
    page.evaluate(async (wanted) => {
      const cache = await caches.open('ni-audio-v1');
      const cached = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
      return wanted.filter((path) => !cached.has(path));
    }, clips);
  await expect.poll(notCached).toEqual([]);

  // The next launch, offline: its own warm-up has nothing to fetch and drops nothing, and a clip is
  // served from the cache.
  await context.setOffline(true);
  const nav = await page.reload();
  expect(nav?.fromServiceWorker()).toBe(true);
  await expect(heading(page)).toBeVisible();
  const clip = await page.evaluate(async (path) => {
    const res = await fetch(path);
    return {
      ok: res.ok,
      type: res.headers.get('content-type'),
      bytes: (await res.arrayBuffer()).byteLength,
    };
  }, clips[0] as string);
  expect(clip.ok).toBe(true);
  expect(clip.type).toContain('audio/ogg');
  expect(clip.bytes).toBeGreaterThan(0);
  expect(await notCached()).toEqual([]);
});

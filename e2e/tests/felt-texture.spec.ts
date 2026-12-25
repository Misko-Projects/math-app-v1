import { type Browser, expect, type Page, test } from '@playwright/test';
import { type LocalChild, seedLocalChild, seedLocalEvents } from '../fixtures/localChild';
import { quietNarration } from '../fixtures/quietNarration';
import { ADA, sharedIslandEvents } from '../fixtures/sharedIsland';

// #390: when the felt texture (one small WebP that every felt drawing repeats) did not load, the
// browser's broken-image icon was repeated instead, across the sky, the sea, the land and the
// guides. A felt piece without its texture must be its plain colour.
//
// What is checked is what is drawn. A screen whose texture failed must look the same as the screen
// with a texture that loads and is fully transparent, which is what "the plain colours" means.

/** How the texture's request ends. `clear`: it loads, and there is nothing to see in it. */
type Texture = 'real' | 'clear' | 'missing' | 'disconnected' | 'undecodable';
const FAILURES = ['missing', 'disconnected', 'undecodable'] as const;

const TEXTURE = /\/felt-grain[^/]*\.webp$/;
const CLEAR_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNgAAIAAAUAAen63NgAAAAASUVORK5CYII=',
  'base64',
);
/** One moment for every run: the island's requests are planned from it. */
const NOW = new Date('2026-06-10T15:00:00Z');

const NEW_CHILD: LocalChild = {
  id: '019c0000-0000-7000-8000-00000000e390',
  name: 'Ivy',
  grade: 'K',
  guide: null,
};

/** A new device whose texture request ends as asked; `asked()` counts the requests. */
async function device(browser: Browser, texture: Texture) {
  const context = await browser.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce' });
  const page = await context.newPage();
  let requests = 0;
  await page.route(TEXTURE, async (route) => {
    requests += 1;
    if (texture === 'real') await route.continue();
    else if (texture === 'clear')
      await route.fulfill({ contentType: 'image/png', body: CLEAR_PNG });
    else if (texture === 'missing') await route.fulfill({ status: 404, body: '' });
    else if (texture === 'disconnected') await route.abort('internetdisconnected');
    else await route.fulfill({ contentType: 'image/webp', body: 'not an image' });
  });
  await quietNarration(page);
  await page.clock.install({ time: NOW });
  await page.clock.setFixedTime(NOW);
  return { context, page, asked: () => requests };
}

async function still(page: Page): Promise<void> {
  await page.clock.runFor(3_000);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  // Two frames after the last image settled: what the child sees from then on.
  await page.waitForLoadState('networkidle');
  await page.clock.runFor(500);
}

/** The guide chooser: both guides, drawn large. */
async function guides(page: Page) {
  await seedLocalChild(page, NEW_CHILD);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: NEW_CHILD.name, exact: true }).click();
  const chooser = page.getByTestId('guide-chooser');
  await expect(chooser).toBeVisible();
  await still(page);
  return chooser;
}

/** An island with buildings, roads and residents on it. */
async function island(page: Page) {
  await seedLocalChild(page, ADA);
  await seedLocalEvents(page, sharedIslandEvents);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: ADA.name, exact: true }).click();
  const home = page.getByTestId('child-home');
  await expect(home).toBeVisible();
  // Later, when nobody is arriving any more and the whole island shows.
  await page.clock.pauseAt(new Date(NOW.getTime() + 60_000));
  await still(page);
  return home;
}

const SCREENS = { guides, island };

/** The share of pixels that differ between two screenshots of one size. The grain is faint: it moves
 *  a colour by a few steps of 255, so more than two steps count. */
async function difference(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(
    async (shots) => {
      const [p, q] = await Promise.all(
        shots.map(async (shot) => {
          const img = new Image();
          img.src = `data:image/png;base64,${shot}`;
          await img.decode();
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const g = canvas.getContext('2d') as CanvasRenderingContext2D;
          g.drawImage(img, 0, 0);
          return g.getImageData(0, 0, canvas.width, canvas.height);
        }),
      );
      if (!p || !q || p.width !== q.width || p.height !== q.height) return 1;
      let differ = 0;
      for (let i = 0; i < p.data.length; i += 4) {
        const d = [0, 1, 2].map((c) => Math.abs((p.data[i + c] ?? 0) - (q.data[i + c] ?? 0)));
        if (Math.max(...d) > 2) differ += 1;
      }
      return differ / (p.data.length / 4);
    },
    [a.toString('base64'), b.toString('base64')],
  );
}

for (const [name, open] of Object.entries(SCREENS)) {
  test(`without its felt texture, the screen is drawn in plain colours: ${name}`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const shoot = async (texture: Texture) => {
      const { context, page, asked } = await device(browser, texture);
      const screen = await open(page);
      const shot = await screen.screenshot({ animations: 'disabled' });
      expect(asked(), `${texture}: the texture was asked for`).toBeGreaterThan(0);
      await context.close();
      return shot;
    };
    const plain = await shoot('clear');
    const felt = await shoot('real');
    const probe = await browser.newPage();
    // The measure sees a texture: with the real one, a good part of the screen differs.
    const textured = await difference(probe, plain, felt);
    expect(textured, 'the real texture shows').toBeGreaterThan(0.02);
    for (const failure of FAILURES) {
      const d = await difference(probe, plain, await shoot(failure));
      expect.soft(d, `${failure}: pixels that are not the plain colour`).toBeLessThan(0.0005);
    }
    await probe.close();
  });
}

test('the felt texture is there on an offline relaunch with a cold HTTP cache', async ({
  browser,
  browserName,
}) => {
  // The first launch installs the service worker, which stores the whole shell.
  test.skip(browserName !== 'chromium', 'only Chromium can clear its HTTP cache here');
  test.setTimeout(120_000);
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await quietNarration(page);
  await page.clock.install({ time: NOW });
  const welcome = page.getByRole('heading', { level: 1, name: /Number Island/ });
  await page.goto('/');
  await expect(welcome).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await still(page);
  const online = await page.screenshot({ animations: 'disabled' });

  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.clearBrowserCache');
  await context.setOffline(true);
  const answers: { status: number; fromServiceWorker: boolean }[] = [];
  page.on('requestfailed', (r) => {
    if (TEXTURE.test(new URL(r.url()).pathname))
      answers.push({ status: 0, fromServiceWorker: false });
  });
  page.on('response', (r) => {
    if (TEXTURE.test(new URL(r.url()).pathname))
      answers.push({ status: r.status(), fromServiceWorker: r.fromServiceWorker() });
  });
  await page.reload();
  await expect(welcome).toBeVisible();
  await still(page);
  expect(answers.length, 'the texture was asked for').toBeGreaterThan(0);
  for (const answer of answers) expect(answer).toEqual({ status: 200, fromServiceWorker: true });
  const offline = await page.screenshot({ animations: 'disabled' });

  // Drawn as online; and online it was felt, not the plain colours a missing texture leaves.
  const bare = await device(browser, 'clear');
  await bare.page.goto('/');
  await expect(bare.page.getByRole('heading', { level: 1, name: /Number Island/ })).toBeVisible();
  await still(bare.page);
  const plain = await bare.page.screenshot({ animations: 'disabled' });
  expect(await difference(bare.page, online, plain)).toBeGreaterThan(0.02);
  expect(await difference(bare.page, online, offline)).toBeLessThan(0.0005);
  await bare.context.close();
  await context.close();
});

for (const failure of ['missing', 'undecodable'] as const)
  test(`a felt texture that is ${failure} does not keep the app from installing, and is not kept`, async ({
    browser,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'only Chromium shows the service worker’s requests here');
    test.setTimeout(120_000);
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await quietNarration(page);
    let fromWorker = 0;
    await context.route(TEXTURE, async (route) => {
      if (route.request().serviceWorker()) fromWorker += 1;
      if (failure === 'missing') await route.fulfill({ status: 404, body: '' });
      else await route.fulfill({ contentType: 'image/webp', body: 'not an image' });
    });
    const welcome = page.getByRole('heading', { level: 1, name: /Number Island/ });
    await page.goto('/');
    await expect(welcome).toBeVisible();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    expect(fromWorker, 'the installing worker met the failure too').toBeGreaterThan(0);

    await context.setOffline(true);
    await page.reload();
    await expect(welcome).toBeVisible();

    // The texture is back: the next launch keeps it, and the one after that has it offline.
    await context.unroute(TEXTURE);
    await context.setOffline(false);
    const stored = () =>
      page.evaluate(async () => {
        const cache = await caches.open('ni-textures-v1');
        return (await cache.keys()).length;
      });
    expect(await stored()).toBe(0);
    await page.reload();
    await expect.poll(stored).toBe(1);
    await context.close();
  });

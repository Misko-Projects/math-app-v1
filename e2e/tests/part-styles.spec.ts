import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, type Page, type Request, test } from '@playwright/test';
import { seedLocalChild, seedLocalEvents } from '../fixtures/localChild';
import { pastAttempt, skillIds } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';

// A workshop's stylesheet that could not be fetched while the app was idle (#378; 02 §6, 06 §8).
// The app fetches every workshop ahead (`app/lazyRoutes.ts`) and says nothing when that fails; the
// workshop the child opens later must still come with its styles, or fail in the open, where the
// guarded recovery takes over (`app/moduleReload.ts`). It must never be played without them.
//
// Only stylesheets the Bakery needs fail here, by the names this run's build gave them. Nothing
// waits for a time: the page itself says when the background fetch has failed.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e378', name: 'Tam', grade: '1' as const };
const SKILL = 'MUL.12';
const BAKERY = 'src/workshops/bakery/BakeryWorkshop.tsx';

/** The Bakery's stylesheets in this run's build (`/assets/<name>.css`): its own, and all it needs. */
function bakerySheets(): { own: string[]; all: string[] } {
  const manifest = JSON.parse(
    readFileSync(
      fileURLToPath(new URL('../../apps/web/dist/.vite/manifest.json', import.meta.url)),
      'utf8',
    ),
  ) as Record<string, { css?: string[]; imports?: string[] }>;
  const all = new Set<string>();
  const seen = new Set<string>();
  const visit = (id: string) => {
    // The entry's own stylesheet is the page's, not a part's.
    if (seen.has(id) || id === 'index.html') return;
    seen.add(id);
    for (const css of manifest[id]?.css ?? []) all.add(`/${css}`);
    for (const next of manifest[id]?.imports ?? []) visit(next);
  };
  visit(BAKERY);
  const own = (manifest[BAKERY]?.css ?? []).map((css) => `/${css}`);
  expect(own, 'the Bakery has one stylesheet of its own').toHaveLength(1);
  expect(all.size, 'and shares others').toBeGreaterThan(1);
  return { own, all: [...all] };
}

interface Broken {
  /** How the requests for each stylesheet ended, in order. */
  asked: Map<string, ('failed' | 'loaded')[]>;
  /** The connection is back: the next request gets the file. */
  restore(): Promise<void>;
}

/** Fails the page's requests for these stylesheets, and nothing else, until `restore`. */
async function failSheets(page: Page, paths: string[]): Promise<Broken> {
  const asked: Broken['asked'] = new Map(paths.map((path) => [path, []]));
  const note = (how: 'failed' | 'loaded') => (r: Request) =>
    void asked.get(new URL(r.url()).pathname)?.push(how);
  page.on('requestfailed', note('failed'));
  page.on('requestfinished', note('loaded'));
  // What the page itself was told of: each failed stylesheet's `error` event.
  await page.addInitScript(() => {
    const failures: string[] = [];
    Object.assign(window, { sheetFailures: failures });
    document.addEventListener(
      'error',
      (e) => {
        if (e.target instanceof HTMLLinkElement && e.target.rel === 'stylesheet')
          failures.push(new URL(e.target.href).pathname);
      },
      true,
    );
  });
  const match = (url: URL) => asked.has(url.pathname);
  await page.route(match, (route) => route.abort('internetdisconnected'));
  return { asked, restore: () => page.unroute(match) };
}

/** Which of these stylesheets have failed in the page that is open now. */
const failedIn = (page: Page, paths: string[]) =>
  page.evaluate((all) => {
    const { sheetFailures } = window as unknown as { sheetFailures: string[] };
    return all.filter((path) => sheetFailures.includes(path));
  }, paths);

/**
 * What opening the Bakery came to, or null while it is still opening:
 * - `styled`: its screen, with what its stylesheet sets, and every stylesheet it needs has rules;
 * - `unstyled`: its screen without them;
 * - `failed`: no screen: the error screen, or the page loaded again (the app waits for its tap).
 */
const state = (page: Page) =>
  page.evaluate((paths) => {
    if (document.querySelector('[data-testid="route-error"], [data-testid="tap-to-start"]'))
      return 'failed';
    const bakery = document.querySelector('.ni-bakery');
    if (!bakery) return null;
    const rules = (sheet: CSSStyleSheet) => {
      try {
        return sheet.disabled ? 0 : sheet.cssRules.length;
      } catch {
        // A stylesheet that failed to load is in the list too, and cannot be read.
        return 0;
      }
    };
    const inForce = paths.every((path) =>
      Array.from(document.styleSheets).some(
        (sheet) => sheet.href && new URL(sheet.href).pathname === path && rules(sheet) > 0,
      ),
    );
    // The Bakery's own sky (`bakery.css`); without it the screen has the pier's.
    const sky = getComputedStyle(bakery).backgroundColor === 'rgb(195, 217, 230)';
    return inForce && sky ? 'styled' : 'unstyled';
  }, bakerySheets().all);

/** A first-grader with a built Bakery, whose next request is one it plays. */
async function seedBaker(page: Page): Promise<void> {
  await quietNarration(page);
  await seedLocalChild(page, CHILD);
  await seedLocalEvents(page, [
    ...skillIds()
      .filter((id) => id !== SKILL)
      .map((skillId) => ({
        type: 'skill.override',
        childId: CHILD.id,
        payload: { skillId, to: 'mastered' },
      })),
    pastAttempt(CHILD.id, 'MUL.12.t1', 0),
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'bakery', buildingId: 'bakery', plot: [1, 2] },
    },
  ]);
}

const request = (page: Page) => page.getByTestId('requests').locator('[data-request]').first();
const start = (page: Page) => page.getByTestId('tap-to-start');
const errorScreen = (page: Page) => page.getByTestId('route-error');

async function pickChild(page: Page): Promise<void> {
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  await expect(request(page)).toBeVisible();
}

async function openIsland(page: Page): Promise<void> {
  await start(page).click();
  await pickChild(page);
}

/**
 * Opens the Bakery's request, and says what came of it. The page may load again meanwhile (the
 * guarded reload): a look that falls into that moment finds no page, and the next one tells.
 */
async function openBakery(page: Page): Promise<string | null> {
  await request(page).click();
  let came: string | null = null;
  await expect
    .poll(async () => {
      came = await state(page).catch((e: unknown) => {
        if (String(e).includes('Execution context was destroyed')) return null;
        throw e;
      });
      return came;
    })
    .not.toBeNull();
  return came;
}

/**
 * The stylesheets have failed in this page before anybody asked for the Bakery: it has just loaded
 * and still waits for its first tap. Nothing of the failure shows.
 */
async function failedWhileIdle(page: Page, paths: string[]): Promise<void> {
  await expect.poll(() => failedIn(page, paths)).toEqual(paths);
  await expect(start(page)).toBeVisible();
  await expect(errorScreen(page)).toHaveCount(0);
}

/** The page loads (HTML documents asked for) from now on. */
function pageLoads(page: Page): { count: number } {
  const loads = { count: 0 };
  page.on('request', (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) loads.count += 1;
  });
  return loads;
}

test.describe('a workshop opens with its styles', () => {
  test.use({ serviceWorkers: 'block' });
  test.describe.configure({ timeout: 60_000 });

  test('nothing failed: the Bakery is styled, and the check sees when it is not', async ({
    page,
  }) => {
    await seedBaker(page);
    await openIsland(page);
    expect(await openBakery(page)).toBe('styled');
    await expect(page).toHaveURL(/\/workshop\/bakery$/);
    await page.evaluate((paths) => {
      for (const sheet of Array.from(document.styleSheets))
        if (sheet.href && paths.includes(new URL(sheet.href).pathname)) sheet.disabled = true;
    }, bakerySheets().own);
    expect(await state(page)).toBe('unstyled');
  });

  for (const which of ['own', 'all'] as const) {
    const what = which === 'own' ? 'its own stylesheet' : 'every stylesheet it needs';
    test(`${what} failed while the app was idle: back online, it opens styled in the same tab`, async ({
      page,
    }) => {
      const paths = bakerySheets()[which];
      const broken = await failSheets(page, paths);
      await seedBaker(page);
      await failedWhileIdle(page, paths);
      for (const path of paths) expect(broken.asked.get(path)).not.toContain('loaded');
      // Before the island opens: it loads the Bakery again as soon as it has its plan, and the tap
      // shares that load. Were the connection still gone then, the load could fail under the tap.
      await broken.restore();
      const loads = pageLoads(page);
      await openIsland(page);

      expect(await openBakery(page)).toBe('styled');
      await expect(page).toHaveURL(/\/workshop\/bakery$/);
      expect(loads.count).toBe(0);
      for (const path of paths)
        expect(broken.asked.get(path)?.filter((how) => how === 'loaded')).toHaveLength(1);
    });
  }

  test('still failing when the child opens it: one reload, then the error screen, never unstyled', async ({
    page,
  }) => {
    const paths = bakerySheets().own;
    const broken = await failSheets(page, paths);
    await seedBaker(page);
    await failedWhileIdle(page, paths);
    await openIsland(page);
    const loads = pageLoads(page);
    // The guarded reload (`app/moduleReload.ts`): the page loads again, once.
    expect(await openBakery(page)).toBe('failed');
    await expect(start(page)).toBeVisible();
    expect(loads.count).toBe(1);

    await failedWhileIdle(page, paths);
    await openIsland(page);
    expect(await openBakery(page)).toBe('failed');
    await expect(errorScreen(page)).toBeVisible();
    await errorScreen(page).getByRole('button', { name: 'Back to the island' }).click();
    await pickChild(page);
    expect(await openBakery(page)).toBe('failed');
    await expect(errorScreen(page)).toBeVisible();
    expect(loads.count).toBe(1);

    // Mended: the child's own Try again loads the page, and the Bakery opens.
    await broken.restore();
    await errorScreen(page).getByRole('button', { name: 'Try again' }).click();
    await openIsland(page);
    expect(await openBakery(page)).toBe('styled');
    expect(loads.count).toBe(2);
  });
});

test.describe('with a service worker', () => {
  // The worker's install fetches the whole precache through the dev server (see pwa.spec.ts).
  test.describe.configure({ timeout: 180_000 });

  test('styles that failed before the worker was there come from its files, offline', async ({
    page,
    context,
  }) => {
    // The worker installs only once the page's own request has failed.
    await page.addInitScript(() => {
      const sw = navigator.serviceWorker;
      const register = sw.register.bind(sw);
      sw.register = (...args) =>
        new Promise((resolve) => {
          Object.assign(window, { installWorker: () => resolve(register(...args)) });
        });
    });
    const paths = bakerySheets().own;
    const broken = await failSheets(page, paths);
    await seedBaker(page);
    await failedWhileIdle(page, paths);
    await broken.restore();
    await page.waitForFunction(() => 'installWorker' in window);
    await page.evaluate(() => (window as unknown as { installWorker(): void }).installWorker());
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
      timeout: 90_000,
    });
    const loads = pageLoads(page);
    await context.setOffline(true);
    await openIsland(page);
    expect(await openBakery(page)).toBe('styled');
    expect(loads.count).toBe(0);
  });
});

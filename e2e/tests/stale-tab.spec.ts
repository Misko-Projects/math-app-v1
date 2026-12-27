import { type BrowserContext, test as base, expect, type Page } from '@playwright/test';
import { type DeployedSite, serveDeployedSite } from '../fixtures/deployedSite';
import { localEvents, seedLocalChild } from '../fixtures/localChild';
import { quietNarration } from '../fixtures/quietNarration';
import { ANSWER, waiting } from '../fixtures/workshopPlay';

// A tab that was open when the site was updated (#302; 06 §8 "Recovery from an update"). The site
// is this run's one build under two sets of file names (`fixtures/deployedSite.ts`), so a tab is
// stale from the moment `site.deploy()` returns.
//
// - The guarded reload: a part of the old version is gone. The tab loads the new version once, the
//   child is still there, what they answered is written once and what they did not answer pays
//   nothing. A part that is still missing afterwards never reloads the tab again.
// - A normal update is another road: the new service worker waits for the next launch, and the open
//   session plays on from the old version's own files.
//
// The child is a K child on their first day: their first request is a number chart lesson and two
// number chart questions, then number cards to put in order (a widget the tab has not loaded yet).

const CHILD = { id: '019c0000-0000-7000-8000-00000000e302', name: 'Ada', grade: 'K' as const };

const test = base.extend<{ site: DeployedSite }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright reads a fixture's needs from this
  site: async ({}, use, testInfo) => {
    const site = await serveDeployedSite(testInfo.project.use.baseURL as string);
    await use(site);
    await site.close();
  },
  baseURL: async ({ site }, use) => use(site.origin),
});

const version = (page: Page) =>
  page.evaluate(() =>
    document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src.includes('/v2-')
      ? 'new'
      : 'old',
  );

/** Everything that says the child did, or was paid, something. */
const EARNED = [
  'attempt',
  'material.produced',
  'goal.progress',
  'collection.unlocked',
  'road.extended',
];

/** How often each kind of event is in the log. */
async function logged(page: Page): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const { type } of await localEvents(page)) counts[type] = (counts[type] ?? 0) + 1;
  return counts;
}

/** Nothing of what `EARNED` names is in the log. */
async function expectNothingEarned(page: Page): Promise<void> {
  const log = await logged(page);
  expect(Object.keys(log).filter((type) => EARNED.includes(type))).toEqual([]);
}

/** Two right answers pay their two stones and the request's one shell: that much, and once. */
async function expectPaidOnce(page: Page): Promise<void> {
  const log = await localEvents(page);
  const payloads = (type: string) => log.filter((e) => e.type === type).map((e) => e.payload);
  expect(payloads('material.produced')).toEqual([
    expect.objectContaining({ materials: { stone: 2 } }),
  ]);
  expect(payloads('goal.progress')).toEqual([expect.objectContaining({ delta: 1 })]);
  expect(payloads('request.completed')).toEqual([expect.objectContaining({ items: 2 })]);
  expect(payloads('road.extended')).toEqual([]);
  expect(payloads('collection.unlocked')).toEqual([]);
}

/** The next `times` writes that end a request, with its shell, fail as on a full disk. */
async function failRequestEnds(page: Page, times: number): Promise<void> {
  await page.evaluate((failing) => {
    const w = Object.assign(window, { failing, failed: 0 });
    for (const name of ['add', 'put'] as const) {
      const write = IDBObjectStore.prototype[name];
      IDBObjectStore.prototype[name] = function (this: IDBObjectStore, ...args) {
        const event = args[0] as { type?: string } | undefined;
        if (w.failing > 0 && event?.type === 'request.completed') {
          w.failing -= 1;
          w.failed += 1;
          throw new DOMException('Full', 'QuotaExceededError');
        }
        return write.apply(this, args);
      };
    }
  }, times);
}
const failedEnds = (page: Page) =>
  page.evaluate(() => (window as unknown as { failed: number }).failed);

/** The tap that starts the app: on screen after every page load, and only then. */
const start = (page: Page) => page.getByTestId('tap-to-start');
const card = (page: Page) => page.locator('[data-request][data-recommended="true"]');
const stage = (page: Page) => page.getByTestId('pier-stage');
const crate = (page: Page) => stage(page).locator('.ni-placeholder');
const next = (page: Page) => page.getByRole('button', { name: 'Next', exact: true }).click();
const errorScreen = (page: Page) => page.getByTestId('route-error');

/** What the island shows arriving beside the Storehouse. */
const arrived = (page: Page) => page.getByTestId('arrived');

/** From a page that has just loaded. */
async function openIsland(page: Page): Promise<void> {
  await start(page).click();
  await pickChild(page);
}

async function pickChild(page: Page): Promise<void> {
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  await expect(card(page)).toBeVisible();
}

/** What the recommended card asks for, pays and opens; who asks (its first word) may change. */
const offer = async (page: Page) =>
  (await card(page).getAttribute('aria-label'))?.replace(/^\S+ /, '');

/** The app fetches every workshop's screen while it is idle, but no widget. */
async function workshopsFetched(page: Page, site: DeployedSite): Promise<void> {
  await expect
    .poll(() => site.served.some((name) => /^RoadCrewWorkshop-.*\.js$/.test(name)))
    .toBe(true);
  await page.waitForLoadState('networkidle');
}

/** The first question's widget is on screen, not the crate that stands in for a missing one. */
async function expectPlayable(page: Page): Promise<void> {
  await expect(stage(page).locator('.ni-hc')).toBeVisible();
  await expect(crate(page)).toHaveCount(0);
}

/** The crate's Next ends the request without an answer; the child goes back to the island. */
async function leaveCrate(page: Page): Promise<void> {
  await expect(crate(page)).toBeVisible();
  await next(page);
  await page.getByTestId('pier-summary').getByRole('button', { name: 'Okay!' }).click();
  await expect(card(page)).toBeVisible();
}

/** Plays until `right` questions are answered, all right, and leaves the last one's feedback up. */
async function answerRight(page: Page, right: number): Promise<void> {
  await expect(page.getByTestId('pier')).toBeVisible();
  for (let done = 0; done < right; ) {
    const screen = await waiting(page);
    if (screen === 'feedback') {
      await next(page);
      continue;
    }
    expect(['turn', 'answer']).toContain(screen);
    const format = (await stage(page).locator('.ni-widget').getAttribute('data-format')) ?? '';
    const before = (await logged(page)).attempt ?? 0;
    const answer = ANSWER[format];
    if (!answer) throw new Error(`no answer for a ${format} question`);
    await answer(stage(page));
    const check = stage(page).getByRole('button', { name: 'Check' });
    await page.clock.fastForward(3000); // past the check button's guard against a double tap
    await check.click();
    if (screen === 'turn') continue;
    await expect.poll(async () => (await logged(page)).attempt ?? 0).toBe(before + 1);
    done += 1;
  }
  expect(await waiting(page)).toBe('feedback');
}

test.beforeEach(async ({ page }) => {
  await quietNarration(page);
  await page.clock.install({ time: new Date('2026-11-18T16:00:00Z') });
});

test.describe('the guarded reload', () => {
  test.use({ serviceWorkers: 'block' });
  test.describe.configure({ timeout: 90_000 });

  for (const part of ['workshop', 'widget'] as const) {
    test(`entering a workshop whose ${part} is gone reloads once, and the child plays`, async ({
      page,
      site,
    }) => {
      // The tab never got the workshops' screens: they failed while it was idle.
      if (part === 'workshop') site.breakPart(/Workshop-/);
      await seedLocalChild(page, CHILD);
      await openIsland(page);
      if (part === 'widget') await workshopsFetched(page, site);
      const offered = await offer(page);
      const loads = site.pages.length;
      site.mend();
      site.deploy();

      await card(page).click();
      await expect(start(page)).toBeVisible();
      expect(site.pages.slice(loads)).toHaveLength(1);
      expect(await version(page)).toBe('new');
      expect(site.missing.join(' ')).toMatch(part === 'workshop' ? /Workshop-/ : /Widget-/);
      // The visit is over, as if the child had gone home; it earned nothing.
      await expectNothingEarned(page);
      expect(await logged(page)).toMatchObject({
        'session.started': 1,
        'request.accepted': 1,
        'request.completed': 1,
        'session.ended': 1,
      });

      // The same child, the same kind of work for the same reward, and it opens.
      await openIsland(page);
      expect(await offer(page)).toEqual(offered);
      await card(page).click();
      await expectPlayable(page);
      expect(site.pages.slice(loads)).toHaveLength(1);
    });
  }

  test('a widget still missing after the reload shows the crate, and never reloads again', async ({
    page,
    site,
  }) => {
    // The new version's own copy cannot be loaded either.
    site.breakPart(/^v2-HundredChartWidget-/);
    await seedLocalChild(page, CHILD);
    await openIsland(page);
    await workshopsFetched(page, site);
    const loads = site.pages.length;
    site.deploy();
    await card(page).click();
    await openIsland(page);
    for (let visit = 0; visit < 2; visit += 1) {
      await card(page).click();
      await leaveCrate(page);
    }
    expect(site.pages.slice(loads)).toHaveLength(1);
    await expectNothingEarned(page);
  });

  test('a workshop still missing after the reload shows the error screen, and never reloads again', async ({
    page,
    site,
  }) => {
    site.breakPart(/Workshop-/);
    await seedLocalChild(page, CHILD);
    await openIsland(page);
    const loads = site.pages.length;
    site.deploy();
    await card(page).click();
    await openIsland(page);
    for (let visit = 0; visit < 2; visit += 1) {
      await card(page).click();
      await expect(errorScreen(page)).toBeVisible();
      await errorScreen(page).getByRole('button', { name: 'Back to the island' }).click();
      await pickChild(page);
    }
    expect(site.pages.slice(loads)).toHaveLength(1);
    await expectNothingEarned(page);

    // Mended: the child's own Try again loads the page, and the workshop opens.
    await card(page).click();
    site.mend();
    await errorScreen(page).getByRole('button', { name: 'Try again' }).click();
    await openIsland(page);
    await card(page).click();
    await expectPlayable(page);
    expect(site.pages.slice(loads)).toHaveLength(2);
  });

  test('offline without a service worker: no reload, nothing earned, and it opens online', async ({
    page,
    site,
    context,
  }) => {
    await seedLocalChild(page, CHILD);
    await openIsland(page);
    await workshopsFetched(page, site);
    const loads = site.pages.length;
    site.deploy();
    await context.setOffline(true);
    await card(page).click();
    await leaveCrate(page);
    expect(site.pages.slice(loads)).toHaveLength(0);
    expect(await version(page)).toBe('old');
    await expectNothingEarned(page);

    await context.setOffline(false);
    await card(page).click();
    await expect(start(page)).toBeVisible();
    expect(site.pages.slice(loads)).toHaveLength(1);
    await openIsland(page);
    await card(page).click();
    await expectPlayable(page);
    await expectNothingEarned(page);
  });

  test('in the middle of a request: what is answered is paid, once', async ({ page, site }) => {
    await midRequest(page, site, async () => site.deploy());
  });

  test('what was earned cannot be written: no reload until Try again has written it, once', async ({
    page,
    site,
  }) => {
    await seedLocalChild(page, CHILD);
    await openIsland(page);
    await card(page).click();
    await answerRight(page, 2);
    site.deploy();
    await failRequestEnds(page, Number.POSITIVE_INFINITY);
    const loads = site.pages.length;
    await next(page);
    await expect(errorScreen(page)).toBeVisible();
    expect(site.pages.slice(loads)).toHaveLength(0);
    const expectOwed = async () => {
      const log = await logged(page);
      expect(log).toMatchObject({ attempt: 2, 'material.produced': 1 });
      expect(log).not.toHaveProperty('request.completed');
      expect(log).not.toHaveProperty('goal.progress');
    };
    await expectOwed();

    // Still full: Try again tries the write once more, and the screen comes back.
    const tries = () => failedEnds(page);
    const before = await tries();
    await errorScreen(page).getByRole('button', { name: 'Try again' }).click();
    await expect.poll(tries).toBeGreaterThan(before);
    await expect(errorScreen(page)).toBeVisible();
    await expect(
      errorScreen(page).getByRole('button', { name: 'Back to the island' }),
    ).toBeVisible();
    expect(site.pages.slice(loads)).toHaveLength(0);
    await expectOwed();

    await page.evaluate(() => Object.assign(window, { failing: 0 }));
    await errorScreen(page).getByRole('button', { name: 'Try again' }).click();
    await expect(start(page)).toBeVisible();
    expect(await version(page)).toBe('new');
    expect(site.pages.slice(loads)).toHaveLength(1);
    await expectPaidOnce(page);
    await openIsland(page);
    await expectPaidOnce(page);
  });

  test('written by Try again with no page to load: it arrives on the next island, once', async ({
    page,
    site,
    context,
  }) => {
    const loads = await writtenWithoutPageLoad(page, site, context);
    await pickChild(page);
    await expect(arrived(page)).toHaveAttribute('data-count', '2');
    await expectPaidOnce(page);
    expect(site.pages.slice(loads)).toHaveLength(0);
    expect(await version(page)).toBe('old');

    // Not on the next visit, and not from a page that loads.
    await page.getByRole('button', { name: 'All done' }).click();
    await pickChild(page);
    await expect(arrived(page)).toHaveCount(0);
    await context.setOffline(false);
    await page.goto('/');
    await openIsland(page);
    await expect(arrived(page)).toHaveCount(0);
    await expectPaidOnce(page);
  });

  test('a page load before the next island: nothing arrives, and it is all in its place', async ({
    page,
    site,
    context,
  }) => {
    await writtenWithoutPageLoad(page, site, context);
    await context.setOffline(false);
    await page.goto('/');
    await openIsland(page);
    await expect(arrived(page)).toHaveCount(0);
    await expectPaidOnce(page);
  });
});

test('left by Back while the database fails twice: the request is still written, once', async ({
  page,
  site,
}) => {
  test.setTimeout(90_000);
  await seedLocalChild(page, CHILD);
  await openIsland(page);
  await card(page).click();
  await answerRight(page, 2);
  const loads = site.pages.length;
  await failRequestEnds(page, 2);
  await page.goBack();
  await expect(card(page)).toBeVisible();
  await expect.poll(async () => (await logged(page))['request.completed'] ?? 0).toBe(1);
  expect(await failedEnds(page)).toBe(2);
  await expectPaidOnce(page);
  // The child never left the running app.
  await expect(errorScreen(page)).toHaveCount(0);
  expect(site.pages.slice(loads)).toHaveLength(0);
});

test.describe('with a service worker', () => {
  // Each worker's install fetches the whole precache through the dev server (see pwa.spec.ts).
  test.describe.configure({ timeout: 180_000 });

  test('in the middle of a request, offline: the new version opens and pays once', async ({
    page,
    site,
    context,
  }) => {
    // The tab's first worker installs late, after the update: it holds the new version's files
    // only, and the open page is still the old version. With a worker the reload waits for no
    // server, so it comes as early as it can.
    await page.addInitScript(() => {
      const sw = navigator.serviceWorker;
      const register = sw.register.bind(sw);
      sw.register = (...args) =>
        new Promise((resolve) => {
          Object.assign(window, { installWorker: () => resolve(register(...args)) });
        });
    });
    await midRequest(page, site, async () => {
      site.deploy();
      await page.evaluate(() => (window as unknown as { installWorker(): void }).installWorker());
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
        timeout: 90_000,
      });
      expect(await version(page)).toBe('old');
      await context.setOffline(true);
    });
  });

  test('a normal update waits for the next launch and never touches the open session', async ({
    page,
    site,
    context,
  }) => {
    await seedLocalChild(page, CHILD);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
      timeout: 90_000,
    });
    await openIsland(page);
    await card(page).click();
    await answerRight(page, 2);
    const loads = site.pages.length;
    await page.evaluate(() => {
      Object.assign(window, { sameTab: true, workerChanges: 0 });
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        (window as unknown as { workerChanges: number }).workerChanges += 1;
      });
    });

    site.deploy();
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.getRegistration())?.update();
    });
    await page.waitForFunction(
      async () => (await navigator.serviceWorker.getRegistration())?.waiting != null,
      null,
      { timeout: 90_000 },
    );

    // The new worker is ready and waits. The session plays on to its end: the widget this tab had
    // not loaded comes from the old version's files.
    await next(page);
    await answerRight(page, 2);
    await next(page);
    expect(await waiting(page)).toBe('summary');
    await expect.poll(async () => (await logged(page))['request.completed']).toBe(1);
    expect(await logged(page)).toMatchObject({
      'session.started': 1,
      attempt: 4,
      'material.produced': 1,
      'goal.progress': 1,
    });
    expect((await logged(page))['session.ended']).toBeUndefined();
    expect(
      await page.evaluate(() => {
        const { sameTab, workerChanges } = window as unknown as {
          sameTab?: boolean;
          workerChanges?: number;
        };
        return { sameTab, workerChanges, mark: sessionStorage.getItem('ni:module-reload') };
      }),
    ).toEqual({ sameTab: true, workerChanges: 0, mark: null });
    expect(await version(page)).toBe('old');
    expect(site.pages.length).toBe(loads);
    expect(site.missing).toEqual([]);

    // The next launch, once every window is closed, is the new version. The child's work is there.
    await page.close();
    let launched: Page | null = null;
    await expect(async () => {
      await launched?.close();
      launched = await context.newPage();
      await launched.goto('/');
      expect(await version(launched)).toBe('new');
    }).toPass({ timeout: 60_000 });
    const relaunched = launched as unknown as Page;
    await expect(start(relaunched)).toBeVisible();
    expect(await logged(relaunched)).toMatchObject({ attempt: 4, 'material.produced': 1 });
  });
});

/**
 * A request's end could not be written, and the workshop is gone. Then it can, while the server is
 * out of reach: Try again writes it, no page loads, and the child is back at the picker. Returns
 * how many pages were loaded before.
 */
async function writtenWithoutPageLoad(
  page: Page,
  site: DeployedSite,
  context: BrowserContext,
): Promise<number> {
  await seedLocalChild(page, CHILD);
  await openIsland(page);
  await card(page).click();
  await answerRight(page, 2);
  site.deploy();
  await failRequestEnds(page, Number.POSITIVE_INFINITY);
  const loads = site.pages.length;
  await next(page);
  await expect(errorScreen(page)).toBeVisible();
  await page.evaluate(() => Object.assign(window, { failing: 0 }));
  await context.setOffline(true);
  await errorScreen(page).getByRole('button', { name: 'Try again' }).click();
  await expect.poll(async () => (await logged(page))['request.completed'] ?? 0).toBe(1);
  await errorScreen(page).getByRole('button', { name: 'Back to the island' }).click();
  return loads;
}

/**
 * Two questions answered right, then the site changes (`update`) and the third question's widget is
 * gone: one reload; the two answers are paid once, however soon the reload comes.
 */
async function midRequest(page: Page, site: DeployedSite, update: () => Promise<void>) {
  await seedLocalChild(page, CHILD);
  await openIsland(page);
  await card(page).click();
  await answerRight(page, 2);
  expect((await logged(page))['material.produced']).toBeUndefined();
  await update();
  const loads = site.pages.length;

  await next(page);
  await expect(start(page)).toBeVisible();
  expect(await version(page)).toBe('new');
  // With a worker the page comes from its files, and the site is not even asked.
  expect(site.pages.slice(loads).length).toBeLessThanOrEqual(1);
  const paid = {
    'session.started': 1,
    'request.accepted': 1,
    attempt: 2,
    'request.completed': 1,
    'material.produced': 1,
    'goal.progress': 1,
    'session.ended': 1,
  };
  expect(await logged(page)).toMatchObject(paid);
  await expectPaidOnce(page);

  // The child is back on their island with it; nothing is paid a second time.
  await openIsland(page);
  expect(await logged(page)).toMatchObject({ ...paid, 'session.started': 2 });
  await expectPaidOnce(page);
}

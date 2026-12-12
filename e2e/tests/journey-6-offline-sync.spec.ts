import { type BrowserContext, expect, type Page, type Response, test } from '@playwright/test';
import { seedTabletChildren, type TabletChild } from '../fixtures/aiPlay';
import { LAPTOP_STATE, TABLET_STATE } from '../fixtures/family';
import { quietNarration } from '../fixtures/quietNarration';
import { playRequest } from '../soak/play';

// Golden journey 6 (09 §3), offline: go offline → play a full request → come online → sync → a
// second device context sees the island change.
//
// - The two devices are the two that golden journey 1 paired with this run's family: the tablet
//   that `POST /setup` paired and the laptop that joined with a code. Both are reopened from their
//   saved local stores (fixtures/family.ts), so this spec pairs nothing and signs in nowhere
//   (08 §2: pairing is 10 per 15 min per IP, and every shard runs journey 1).
// - The child (a kindergartner) is this spec's own, one per Playwright project (the two projects share one family),
//   so no other spec plays on her. She is written into the tablet's local store as a profile the
//   app writes once the guide and the character are chosen and a grown-up skipped placement
//   (`seedTabletChildren`), and reaches the family on the server with the tablet's next sync, as
//   any profile does. No event of hers is seeded: the request below is the first thing she does.
// - Offline is the browser context's network cut (`setOffline`), which takes the page and its
//   service worker off the network: the app reloads from the precache, plays from its local store,
//   and no `/api/sync` call gets through until the network is back.
// - The island change is read on the laptop's screen, as a child or a parent would see it: the
//   Storehouse's pile of each material the request made holds exactly that many more, and carries
//   the child's badge, which it did not before. The Storehouse is the family's, so another spec's
//   device may change a pile in the meantime: what the laptop logged since for anyone else is
//   counted in, and the child's reward must be credited exactly once. Second,
//   the laptop's local log holds the tablet's `request.completed` event, by id.

const CHILDREN: Record<string, TabletChild> = {
  'chromium-desktop': { id: '019c0000-0000-7000-8000-00000000e6a1', name: 'Wren', grade: 'K' },
  'android-tablet': { id: '019c0000-0000-7000-8000-00000000e6b2', name: 'Juno', grade: 'K' },
};

interface Pile {
  count: number;
  badges: string[];
}

/** Opens the island's Storehouse and reads every pile on screen (none when it is empty). */
async function storehouse(page: Page): Promise<Record<string, Pile>> {
  await page.getByRole('button', { name: 'Storehouse', exact: true }).click();
  const list = page.getByTestId('storehouse-piles');
  const empty = page.getByText(/The Storehouse is empty/);
  await expect(list.or(empty)).toBeVisible();
  const piles = await list.locator('li').evaluateAll((items) =>
    Object.fromEntries(
      items.map((li) => [
        li.getAttribute('data-material') ?? '',
        {
          count: Number(li.getAttribute('data-count')),
          badges: Array.from(li.querySelectorAll('[data-badge]')).map(
            (b) => b.getAttribute('data-badge') ?? '',
          ),
        },
      ]),
    ),
  );
  // The sheet takes keys once it is modal, a frame after it opens (#213): Escape until it closes.
  await expect(async () => {
    await page.keyboard.press('Escape');
    await expect(list.or(empty)).toHaveCount(0, { timeout: 500 });
  }).toPass();
  return piles;
}

/** From the picker to the child's island. */
async function openIsland(page: Page, child: TabletChild): Promise<void> {
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: child.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
}

interface Logged {
  id: string;
  type: string;
  childId: string | null;
  payload: Record<string, unknown>;
}

/** This device's whole local log. */
function logOf(page: Page): Promise<Logged[]> {
  return page.evaluate(
    () =>
      new Promise<Logged[]>((resolve, reject) => {
        const open = indexedDB.open('number-island');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const req = db.transaction(['events'], 'readonly').objectStore('events').getAll();
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            db.close();
            resolve(
              (req.result as Logged[]).map(({ id, type, childId, payload }) => ({
                id,
                type,
                childId,
                payload,
              })),
            );
          };
        };
      }),
  );
}

/** The events of this device's local log of one type and child, with their ids. */
async function localEvent(page: Page, type: string, childId: string) {
  return (await logOf(page))
    .filter((e) => e.type === type && e.childId?.toLowerCase() === childId.toLowerCase())
    .map(({ id, payload }) => ({ id, payload }));
}

/**
 * The Storehouse on screen and the local log it was drawn from: read twice, again until no event
 * arrived (a sync) meanwhile and both reads agree. The screen is a live query of the log, a render
 * behind a write: the second read, the sheet opened again later, shows what the first missed.
 */
async function steadyStorehouse(page: Page) {
  for (let i = 0; i < 5; i += 1) {
    const ids = (await logOf(page)).map((e) => e.id).join();
    const piles = await storehouse(page);
    const again = await storehouse(page);
    const events = await logOf(page);
    if (events.map((e) => e.id).join() === ids && JSON.stringify(piles) === JSON.stringify(again))
      return { piles, events, log: new Set(events.map((e) => e.id)) };
  }
  throw new Error('the local log or the Storehouse kept changing while it was read');
}

/** Each material's net change (made less spent) in these events. */
function netMaterials(events: Logged[]): Record<string, number> {
  const net: Record<string, number> = {};
  for (const e of events) {
    const sign = e.type === 'material.produced' ? 1 : e.type === 'material.spent' ? -1 : 0;
    if (sign === 0) continue;
    for (const [m, k] of Object.entries(e.payload.materials as Record<string, number>))
      net[m] = (net[m] ?? 0) + sign * k;
  }
  return net;
}

/** A sync call that reached the server and carried `needle` (a profile or an event id). */
const syncedWith = (page: Page, needle: string) =>
  page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === '/api/sync' &&
      r.status() === 200 &&
      (r.request().postData() ?? '').includes(needle),
    { timeout: 30_000 },
  );

test('golden journey 6: a request played offline reaches the second device once the tablet is back online', async ({
  browser,
}, testInfo) => {
  test.setTimeout(240_000);
  const child = CHILDREN[testInfo.project.name];
  if (!child) throw new Error(`journey 6 has no child for project ${testInfo.project.name}`);
  const contexts: BrowserContext[] = [];
  const open = async (state: string) => {
    const context = await browser.newContext({ ...testInfo.project.use, storageState: state });
    contexts.push(context);
    const page = await context.newPage();
    await quietNarration(page);
    return { context, page };
  };
  const errors: string[] = [];

  try {
    const { context: tabletContext, page: tablet } = await open(TABLET_STATE);
    tablet.on('pageerror', (e) => errors.push(`tablet: ${e.message}`));

    await test.step('online: the tablet runs from its service worker and the child reaches the family', async () => {
      await tablet.goto('/');
      await expect
        .poll(() => tablet.evaluate(() => navigator.serviceWorker.controller?.state ?? null), {
          timeout: 60_000,
        })
        .toBe('activated');
      await seedTabletChildren(tablet, [child]);
      const pushed = syncedWith(tablet, child.id);
      await tablet.reload();
      await pushed;
    });

    const { page: laptop } = await open(LAPTOP_STATE);
    laptop.on('pageerror', (e) => errors.push(`laptop: ${e.message}`));
    let before: Record<string, Pile> = {};
    let seenBefore = new Set<string>();
    await test.step('the laptop shows the child and the Storehouse before', async () => {
      await laptop.goto('/');
      await openIsland(laptop, child);
      ({ piles: before, log: seenBefore } = await steadyStorehouse(laptop));
      for (const [material, pile] of Object.entries(before))
        expect(pile.badges, `${material} before the request`).not.toContain(child.id);
    });

    // Every sync call the server answered while the tablet was offline: there must be none.
    const answeredOffline: number[] = [];
    const answered = (r: Response) => {
      if (new URL(r.url()).pathname === '/api/sync') answeredOffline.push(r.status());
    };

    let completedId = '';
    let made: Record<string, number> = {};
    await test.step('offline: the app reloads from the precache and a request is played to its end', async () => {
      await tabletContext.setOffline(true);
      tablet.on('response', answered);
      const nav = await tablet.reload();
      expect(nav?.fromServiceWorker()).toBe(true);
      await openIsland(tablet, child);
      const requests = tablet.getByTestId('requests').locator('[data-request]');
      const requestId = (await requests.first().getAttribute('data-request')) as string;
      await requests.first().click();
      await expect(tablet.getByTestId('pier')).toBeVisible();
      const log = await playRequest(tablet, { wrongEvery: 0, think: 300, dump: () => {} });
      expect(log.stuck, 'the request played through').toBeUndefined();
      expect(log.end).toBe('summary');
      expect(log.items.length).toBeGreaterThan(0);
      await tablet.getByRole('button', { name: 'Okay!' }).click();
      await expect(tablet.getByTestId('child-home')).toBeVisible();

      const completed = await localEvent(tablet, 'request.completed', child.id);
      expect(completed).toHaveLength(1);
      expect(completed[0]?.payload).toMatchObject({ requestId, endedEarly: false });
      completedId = completed[0]?.id as string;
      const produced = await localEvent(tablet, 'material.produced', child.id);
      expect(produced).toHaveLength(1);
      made = { ...(produced[0]?.payload.materials as Record<string, number>) };
      expect(Object.values(made).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
      // What reaches the Storehouse: what the request made, less what it spent at once (a Road
      // Crew request lays one of its stones on the road, #27).
      for (const spent of await localEvent(tablet, 'material.spent', child.id))
        for (const [m, k] of Object.entries(spent.payload.materials as Record<string, number>))
          made[m] = (made[m] ?? 0) - k;
      expect(
        Object.values(made).some((k) => k > 0),
        'something reaches the Storehouse',
      ).toBe(true);
      // Nothing got through while offline: no sync call was answered.
      expect(answeredOffline).toEqual([]);
    });

    await test.step('online again: the tablet syncs the request', async () => {
      tablet.off('response', answered);
      const pushed = syncedWith(tablet, completedId);
      await tabletContext.setOffline(false);
      await pushed;
    });

    await test.step('the laptop sees the island change', async () => {
      await laptop.reload();
      await openIsland(laptop, child);
      await expect
        .poll(async () =>
          (await localEvent(laptop, 'request.completed', child.id)).map((e) => e.id),
        )
        .toEqual([completedId]);
      // The screen can draw the synced log a render later: read until it shows exactly the
      // expected count (a reward credited twice never does).
      await expect(async () => {
        const { piles: after, events } = await steadyStorehouse(laptop);
        // The family's Storehouse can change by another device's play meanwhile: what the laptop
        // logged since "before" for anyone but this child is counted in, so the child's reward is
        // checked exactly (credited once).
        const others = netMaterials(
          events.filter((e) => !seenBefore.has(e.id) && e.childId?.toLowerCase() !== child.id),
        );
        for (const [material, k] of Object.entries(made)) {
          if (k <= 0) continue;
          const pile = after[material];
          expect(pile, `the ${material} pile on the laptop`).toBeDefined();
          expect(pile?.count, `the ${material} pile: before + this request's net (+ others')`).toBe(
            (before[material]?.count ?? 0) + k + (others[material] ?? 0),
          );
          expect(pile?.badges, `${material}: the child's badge`).toContain(child.id);
        }
      }).toPass({ timeout: 15_000 });
    });

    expect(errors).toEqual([]);
  } finally {
    for (const context of contexts) await context.close();
  }
});

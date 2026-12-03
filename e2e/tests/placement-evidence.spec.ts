import { expect, type Page, test } from '@playwright/test';
import { seedEvents, seedLocalChild, seedLocalEvents } from '../fixtures/localChild';
import { allRightDays, contentVersion } from '../fixtures/placementMirror';
import {
  answerProbe,
  canAnswer,
  openChild,
  placementScreen,
  skipProbe,
  startSorting,
} from '../fixtures/placementPlay';

// The placement adventure's UI evidence (#26 slice 26a), a storyboard at device scale 1: a
// kindergartner's first mini-session at 960 × 600 with Shelly (the invitation, three probes in
// different widgets, "I haven't learned this" tapped, the beat between boxes, the happy end, the
// next day), then a grade 2 child with 22 at 1280 × 800 (a probe, the end of the whole placement).
// Runs only with PLACEMENT_SHOTS set to a directory outside the worktree; not part of the suite.

const SHOTS = process.env.PLACEMENT_SHOTS;
test.skip(!SHOTS, 'evidence captures only');

const START = new Date('2026-12-01T09:00:00').getTime();
const DAY = 86_400_000;

async function shot(page: Page, name: string) {
  // A probe's widget is drawn (its code loads on demand), and CSS motion, which runs on real
  // time rather than the page's clock, has settled.
  const probe = page.getByTestId('placement-probe');
  if ((await probe.count()) > 0) {
    await expect(probe.locator('.ni-widget[data-registered="true"]')).toBeVisible();
    // A widget that draws its pieces on timers (tap-count) runs on the page's clock.
    await page.clock.runFor(1500);
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

const format = (page: Page) =>
  page.getByTestId('pier-stage').locator('.ni-widget').getAttribute('data-format');

test('storyboard: a kindergartner at 960 × 600 with Shelly', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 960, height: 600 });
  await page.clock.install({ time: START });
  await page.route('**/audio/manifest.json', (route) => route.abort());
  const child = {
    id: '019c0000-0000-7000-8000-0000000026e1',
    name: 'Ada',
    grade: 'K' as const,
    placement: true,
  };
  await seedLocalChild(page, child);
  // A new child's first run names the island before the boxes (05 §10 step 3).
  await seedLocalEvents(page, [
    { type: 'island.named', childId: child.id, payload: { name: 'Shell' } },
  ]);
  await openChild(page, child.name);
  expect(await placementScreen(page)).toBe('invite');
  await shot(page, '01-k960-invitation');
  await startSorting(page);

  const seen = new Set<string>();
  let skipped = false;
  let cheered = false;
  for (;;) {
    if ((await placementScreen(page)) !== 'probe') break;
    const f = (await format(page)) ?? '';
    if (!seen.has(f) && seen.size < 3) {
      seen.add(f);
      await shot(page, `0${seen.size + 1}-k960-probe-${f}`);
    }
    if (!skipped && seen.size === 3) {
      // "I haven't learned this", the moment it is tapped: the beat, with the guide's kind words.
      await page.clock.fastForward(3000);
      await page.getByRole('button', { name: "I haven't learned this" }).click();
      await expect(page.getByTestId('placement-beat')).toBeVisible();
      await shot(page, '05-k960-not-yet-tapped');
      await page.clock.runFor(1000);
      skipped = true;
      continue;
    }
    if (skipped && !cheered && (await canAnswer(page))) {
      await answerProbe(page, async () => {
        await shot(page, '06-k960-beat');
      });
      cheered = true;
      continue;
    }
    if (await canAnswer(page)) await answerProbe(page);
    else await skipProbe(page);
  }
  expect(await placementScreen(page)).toBe('rest');
  await shot(page, '07-k960-more-tomorrow');
  await page.getByRole('button', { name: "Let's build!" }).click();
  await page.clock.setSystemTime(START + DAY);
  await page.reload();
  await openChild(page, child.name);
  expect(await placementScreen(page)).toBe('probe');
  await shot(page, '08-k960-next-day');
});

test('storyboard: grade 2 at 1280 × 800 with 22, to the end of the placement', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.clock.install({ time: START + 2 * DAY });
  await page.route('**/audio/manifest.json', (route) => route.abort());
  const child = {
    id: '019c0000-0000-7000-8000-0000000026e2',
    name: 'Ben',
    grade: '2' as const,
    guide: '22',
    advanced: true,
    placement: true,
  };
  await seedLocalChild(page, child);
  const earlier = allRightDays({
    childId: child.id,
    grade: '2',
    advanced: true,
    placementId: 'adventure:019c0000-0000-7000-8000-0000000026e3',
    days: 2,
    start: START,
  });
  await seedEvents(
    page,
    [
      { type: 'island.named', childId: child.id, ts: START, payload: { name: 'Shell' } },
      ...earlier.events,
    ],
    contentVersion(),
  );
  await page.reload();
  await openChild(page, child.name);
  let first = true;
  for (;;) {
    if ((await placementScreen(page)) !== 'probe') break;
    if (first) {
      await shot(page, '09-g2-1280-probe');
      first = false;
    }
    await answerProbe(page);
  }
  expect(await placementScreen(page)).toBe('done');
  await shot(page, '10-g2-1280-all-sorted');
});

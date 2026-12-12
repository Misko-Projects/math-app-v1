import { expect, type Page, test } from '@playwright/test';
import { type LocalEvent, localEvents, seedEvents, seedLocalChild } from '../fixtures/localChild';
import { allRightDays, contentVersion } from '../fixtures/placementMirror';
import { answerProbe, openChild, placementScreen } from '../fixtures/placementPlay';
import { quietNarration } from '../fixtures/quietNarration';

// Per-strand mini-placement and day 0 for a child who knows it all (04 §5, Refs #26). Each child
// has finished the placement adventure (written by the same engine in the spec's Node process,
// every answer right) and starts on the island (no first-run steps: `placement` stays off). The
// page runs on Playwright's clock.

const START = new Date('2026-12-01T09:00:00').getTime();
const DAY = 86_400_000;

const ofType = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

/**
 * A child whose adventure is over, the day before the page's day: every answer right to its end,
 * or (`boxes`) stopped after that many boxes, as a placement ends that frustration stopped on its
 * last day: the strands it never reached are still to place.
 */
async function placed(
  page: Page,
  child: { id: string; name: string; grade: 'K' | '2'; advanced: boolean },
  boxes?: number,
): Promise<void> {
  await page.clock.install({ time: START + 5 * DAY });
  await quietNarration(page);
  await seedLocalChild(page, child);
  const placementId = `adventure:${child.id.toLowerCase()}`;
  const run = allRightDays({
    childId: child.id,
    grade: child.grade,
    advanced: child.advanced,
    placementId,
    days: 4,
    start: START,
  });
  expect(run.completed).not.toBeNull();
  let events = run.events;
  let completed = run.completed as Record<string, unknown>;
  if (boxes !== undefined) {
    // The session start, then each box's attempt and probe.
    events = run.events.slice(0, 1 + 2 * boxes);
    const probed = events.filter((e) => e.type === 'placement.probe');
    completed = {
      placementId,
      strand: null,
      posterior: Object.fromEntries(probed.map((e) => [e.payload.skillId, e.payload.posterior])),
      assumed: [],
      items: probed.length,
      reason: 'frustration',
    };
  }
  const last = events.at(-1) as LocalEvent;
  await seedEvents(
    page,
    [
      ...events,
      { type: 'placement.completed', childId: child.id, ts: last.ts + 1, payload: completed },
    ],
    contentVersion(),
  );
  await page.reload();
  await openChild(page, child.name);
  await expect(page.getByTestId('child-home')).toBeVisible();
}

test('a kindergartner reaching a never-placed strand gets its mini-placement as the first request there', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const child = {
    id: '019c0000-0000-7000-8000-0000000026c1',
    name: 'Ada',
    grade: 'K' as const,
    advanced: false,
  };
  await placed(page, child, 2);
  const home = page.getByTestId('child-home');
  await expect(home).toHaveAttribute('data-strand-placement', /.+/);
  const requestId = (await home.getAttribute('data-strand-placement')) as string;

  // The request card is an ordinary one, but it is played on the pier's question screen
  // whichever workshop the plan gave it, so its place tag and name are the pier's (#34).
  const card = page.locator(`[data-request="${requestId}"]`);
  await expect(card.locator('svg[data-building]')).toHaveAttribute(
    'data-building',
    'practice-pier',
  );
  await expect(card).toHaveAccessibleName(/ Practice Pier$/);
  // Tapping it opens the question screen with the sprout key.
  await card.click();
  await expect(page.getByTestId('strand-placement')).toBeVisible();
  const strand = (await page.getByTestId('strand-placement').getAttribute('data-strand')) as string;
  expect(await placementScreen(page)).toBe('probe');
  const sprout = page.getByRole('button', { name: "I haven't learned this" });
  await expect(sprout).toBeVisible();
  // Kindergarten mode: the key is a whole 80 px target.
  const box = await sprout.boundingBox();
  expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(80);
  // No boxes and no beach: the ordinary progress beads.
  await expect(page.getByTestId('placement-progress')).toHaveCount(0);
  // The runner can stop after any answer (04 §5), so the beads promise no count: the answered
  // ones, filled, and one open bead for the question on screen; to a screen reader the bar is
  // indeterminate, never "1 of 1" before the next question (#35).
  const beads = async (done: number, open = 1) => {
    const row = page.getByTestId('pier-progress');
    await expect(row.locator('.ni-bead')).toHaveCount(done + open);
    await expect(row.locator('.ni-bead[data-done="true"]')).toHaveCount(done);
    await expect(row).toHaveAttribute('role', 'progressbar');
    await expect(row).not.toHaveAttribute('aria-valuenow');
    await expect(row).not.toHaveAttribute('aria-valuemax');
  };
  await beads(0);

  // One "I haven't learned this" (its beat shows the answered bead, and claims no end), then (if
  // the runner asks more) one answer by taps.
  await page.clock.fastForward(3000);
  await sprout.click();
  await expect(page.getByTestId('placement-beat')).toBeVisible();
  await beads(1, 0);
  await page.clock.runFor(1000);
  let answered = 1;
  if ((await page.getByTestId('strand-placement').count()) > 0) {
    if ((await placementScreen(page)) === 'probe') {
      await beads(1);
      await answerProbe(page);
      answered += 1;
    }
  }

  // Home in the middle (or the end of it): back on the island, the mini-placement over.
  if ((await page.getByTestId('strand-placement').count()) > 0) {
    await placementScreen(page);
    await page.getByRole('button', { name: 'Go home' }).click();
  }
  await expect(home).toBeVisible();
  const placementId = `strand:${child.id.toLowerCase()}:${strand}`;
  const events = await localEvents(page);
  const probes = ofType(events, 'placement.probe').filter(
    (e) => e.payload.placementId === placementId,
  );
  expect(probes).toHaveLength(answered);
  expect(probes[0]?.payload.skipped).toBe(true);
  const done = ofType(events, 'placement.completed').filter(
    (e) => e.payload.placementId === placementId,
  );
  expect(done).toHaveLength(1);
  expect(done[0]?.payload).toMatchObject({ strand, items: answered });
  // Paid once, the card's materials.
  const paid = ofType(events, 'material.produced').filter(
    (e) => e.payload.requestId === placementId,
  );
  expect(paid).toHaveLength(1);
  expect(
    Object.values(paid[0]?.payload.materials as Record<string, number>).length,
  ).toBeGreaterThan(0);

  // The strand's next request is an ordinary one: that strand is never offered as a placement again.
  await expect(async () => {
    const next = await home.getAttribute('data-strand-placement');
    expect(next).not.toBe(requestId);
  }).toPass();
  const again = await home.getAttribute('data-strand-placement');
  if (again) {
    await page.locator(`[data-request="${again}"]`).click();
    const other = await page.getByTestId('strand-placement').getAttribute('data-strand');
    expect(other).not.toBe(strand);
  }
});

// The service worker's precache can serve the held chunk, so the route never fires (it raced
// and timed out on CI, on main's code too). Blocked here as in commit 928187c7.
test.describe('with the service worker blocked', () => {
  test.use({ serviceWorkers: 'block' });

  test('Back while the mini-placement is still loading: the island offers it again, nothing written', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const child = {
      id: '019c0000-0000-7000-8000-0000000026c3',
      name: 'Cal',
      grade: 'K' as const,
      advanced: false,
    };
    await placed(page, child, 2);
    const home = page.getByTestId('child-home');
    await expect(home).toHaveAttribute('data-strand-placement', /.+/);
    const requestId = (await home.getAttribute('data-strand-placement')) as string;
    const before = (await localEvents(page)).length;
    // Hold the mini-placement's screen chunk until the child has gone Back.
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let held: () => void = () => {};
    const intercepted = new Promise<void>((resolve) => {
      held = resolve;
    });
    await page.route('**/assets/StrandPlacementPlay-*.js', async (route) => {
      held();
      await gate;
      await route.continue();
    });
    await page.locator(`[data-request="${requestId}"]`).click();
    await expect(page).toHaveURL(/\/workshop\//);
    await intercepted;
    await page.goBack();
    // While the screen's download is still held: the island plans again, the request cards are
    // back and the mini-placement is offered again; nothing was written.
    await expect(home).toBeVisible();
    await expect(home).toHaveAttribute('data-strand-placement', /.+/);
    await expect(page.locator('[data-request]').first()).toBeEnabled();
    expect(await localEvents(page)).toHaveLength(before);
    release();
  });
});

test('an advanced grade 2 child who got every box right has verification work on day 0', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const child = {
    id: '019c0000-0000-7000-8000-0000000026c2',
    name: 'Bea',
    grade: '2' as const,
    advanced: true,
  };
  await placed(page, child);
  const home = page.getByTestId('child-home');
  // The plan verifies assumed skills now, beside the fluency practice (not instead of it).
  await expect(home).toHaveAttribute('data-verifying', /\S/);
  const verifying = ((await home.getAttribute('data-verifying')) ?? '').split(' ');
  expect(verifying.length).toBeGreaterThanOrEqual(1);
  expect(verifying.length).toBeLessThanOrEqual(3);
  await expect(page.locator('[data-request][data-recommended="true"]')).toBeVisible();
});

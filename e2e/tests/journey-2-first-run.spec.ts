import { expect, type Page, test } from '@playwright/test';
import {
  buildTheFirstHome,
  cargoPaid,
  nameTheIsland,
  ofType,
  playRound,
  untilSunset,
} from '../fixtures/firstRunPlay';
import {
  localEvents,
  type SeedEvent,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { openChild, placementScreen, startSorting } from '../fixtures/placementPlay';
import { quietNarration } from '../fixtures/quietNarration';

// Golden journey 2 (09 §3) and the first run around it (05 §10; Refs #26 slice 26b), tap only,
// for children local to this browser (no pairing): a kindergartner's whole first day; Home and a
// reload at each step; a sibling on a named island; a child with weeks of play; day 2; and a
// newcomer on an island whose cottage has nothing left to build. The page runs on Playwright's
// clock: nothing here waits on real time.

const START = new Date('2026-12-01T09:00:00').getTime();
const DAY = 86_400_000;

const kid = (n: number, over: Record<string, unknown> = {}) => ({
  id: `019c0000-0000-7000-8000-0000000026${(0xb0 + n).toString(16)}`,
  name: `Bea${n}`,
  grade: 'K' as const,
  placement: true,
  ...over,
});

async function begin(
  page: Page,
  child: ReturnType<typeof kid>,
  ...siblings: ReturnType<typeof kid>[]
) {
  await page.clock.install({ time: START });
  await quietNarration(page);
  await seedLocalChild(page, child, ...siblings);
}

/** A family island another child has built on: named, the cottage at `level`, Hobb (and more). */
function builtIsland(by: string, level: 1 | 2 | 3): SeedEvent[] {
  const events: SeedEvent[] = [
    { type: 'island.named', childId: by, payload: { name: 'Shell' } },
    {
      type: 'building.placed',
      childId: by,
      payload: { instanceId: 'shell-cottage', buildingId: 'shell-cottage', plot: [3, 4] },
    },
    {
      type: 'resident.arrived',
      childId: by,
      payload: { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
    },
  ];
  for (const [l, resident] of [
    [2, 'lark'],
    [3, 'ollo'],
  ] as const) {
    if (l > level) break;
    events.push(
      {
        type: 'building.upgraded',
        childId: by,
        payload: { instanceId: 'shell-cottage', level: l },
      },
      {
        type: 'resident.arrived',
        childId: by,
        payload: { residentId: resident, homeInstanceId: 'shell-cottage', via: 'home' },
      },
    );
  }
  return events;
}

/** Weeks of play: an answered item outside the adventure. */
const playedBefore = (childId: string): SeedEvent => ({
  type: 'attempt',
  childId,
  payload: {
    sessionId: '019c0000-5e55-7000-8000-0000000026a1',
    skillId: 'CNT.01',
    templateId: 'CNT.01.t1',
    seed: 1,
    params: {},
    format: 'tap-count',
    tier: 'concrete',
    representation: 'objects',
    response: { kind: 'number', value: 3 },
    correct: true,
    partialCredit: 1,
    latencyMs: 4000,
    hintsUsed: 0,
    attemptNo: 1,
    misconceptionIds: [],
    context: 'practice',
    workshopId: null,
  },
});

test('golden journey 2: a kindergartner’s first run, by taps, to the sunset', async ({ page }) => {
  test.setTimeout(180_000);
  const child = kid(1, { guide: null, avatarMade: false });
  await begin(page, child);
  await openChild(page, child.name);

  // 1. The guide.
  await expect(page.getByTestId('guide-chooser')).toBeVisible();
  await page.getByRole('button', { name: 'Shelly, the turtle' }).click();
  await page.getByRole('button', { name: "Let's go!" }).click();

  // 2. The character and the buddy.
  const creator = page.getByTestId('creator');
  await expect(creator).toBeVisible();
  await creator.getByRole('tab', { name: 'Your buddy', exact: true }).click();
  await creator.getByRole('radiogroup', { name: 'Pick a buddy' }).getByRole('radio').nth(1).click();
  await creator.getByRole('button', { name: 'Done!' }).click();

  // 3. The island's name: the sheet opens by itself on the island.
  await expect(page.getByTestId('child-home')).toBeVisible();
  await nameTheIsland(page, 'Shell');

  // 4. The day's round of boxes: the invitation comes by itself once the welcome is said.
  await expect(page.getByTestId('placement-invite')).toBeVisible();
  await startSorting(page);
  const round = await playRound(page);
  expect(round.answered + round.skipped).toBe(12);
  expect(round.unanswered).toEqual([]);
  expect(await placementScreen(page)).toBe('rest');

  // 5. The first build: "Let's build!", the sheet open on the cottage, a plot, Hobb moves in.
  await page.getByRole('button', { name: "Let's build!" }).click();
  // Once the sheet is open the page's clock moves only when this test runs it: an installed clock
  // also flows with real time, and on a slow runner the seconds spent between the build and the
  // check below used up Hobb's time at the door (the sunset came "early", Refs #35). The pause
  // lands just ahead of the page's now, as `pauseAt` cannot go back while the clock flows.
  await expect(page.getByTestId('build-sheet')).toBeVisible();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500);
  await buildTheFirstHome(page, 1);
  const card = page.getByTestId('moved-in-card');
  await expect(card).toHaveAttribute('data-resident', 'hobb');
  await expect(page.getByTestId('moved-in')).toBeVisible();
  // He stands at the door with his line for a while before anything else moves.
  await page.clock.runFor(3000);
  await expect(page.getByTestId('sunset')).toHaveCount(0);

  // 6. The wind-down.
  await untilSunset(page);

  const events = await localEvents(page);
  expect(ofType(events, 'island.named').map((e) => e.payload.name)).toEqual(['Shell']);
  expect(ofType(events, 'placement.probe')).toHaveLength(12);
  expect(await cargoPaid(page, child.id)).toEqual({ stone: 7, light: 5 });
  expect(ofType(events, 'building.placed').map((e) => [e.childId, e.payload.buildingId])).toEqual([
    [child.id, 'shell-cottage'],
  ]);
  expect(ofType(events, 'resident.arrived').map((e) => e.payload.residentId)).toEqual(['hobb']);
  expect(ofType(events, 'session.ended').map((e) => e.payload.reason)).toContain('wind-down');
});

test('Home and a reload at each step pick the first run up where it stopped', async ({ page }) => {
  test.setTimeout(180_000);
  const child = kid(2);
  await begin(page, child);
  await openChild(page, child.name);

  // The name sheet: closed, the island as usual; the next visit offers it again.
  await expect(page.getByTestId('name-sheet')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close this' }).click();
  await expect(page.getByTestId('name-open')).toBeVisible();
  await page.reload();
  await openChild(page, child.name);
  await nameTheIsland(page);

  // The boxes: Home in the middle goes to the island; the next visit carries on with the round.
  await startSorting(page);
  await playRound(page, { stopAfter: 3 });
  await page.getByRole('button', { name: 'Go home' }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  await expect(page.getByTestId('build-sheet')).toHaveCount(0);
  await page.reload();
  await openChild(page, child.name);
  expect(await placementScreen(page)).toBe('probe');
  await playRound(page);

  // The end of today's boxes: Home, then a reload: the build waits, the sheet opens again.
  expect(await placementScreen(page)).toBe('rest');
  await page.getByRole('button', { name: 'Go home' }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  await expect(page.getByTestId('build-sheet')).toHaveCount(0);
  await page.reload();
  await openChild(page, child.name);
  await expect(page.getByTestId('build-sheet')).toBeVisible();
  await page.reload();
  await openChild(page, child.name);
  await buildTheFirstHome(page, 1);
  await untilSunset(page);
  // The boxes paid once, across every visit: 12 boxes, 7 stones and 5 lights.
  expect(await cargoPaid(page, child.id)).toEqual({ stone: 7, light: 5 });

  // After the build the first run is over: the next visit the same day is the island.
  await page.goto('/');
  await openChild(page, child.name);
  await expect(page.getByTestId('child-home')).toBeVisible();
  await expect(page.getByTestId('build-sheet')).toHaveCount(0);
  await expect(page.getByTestId('name-sheet')).toHaveCount(0);
});

test('a sibling on a named island: no name step, the cottage’s next level, Lark moves in', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const first = kid(3, { placement: false });
  const sibling = kid(4, { guide: '22' });
  await begin(page, first, sibling);
  await seedLocalEvents(page, [playedBefore(first.id), ...builtIsland(first.id, 1)]);
  await openChild(page, sibling.name);
  await expect(page.getByTestId('placement-invite')).toBeVisible();
  await expect(page.getByTestId('name-sheet')).toHaveCount(0);
  await startSorting(page);
  await playRound(page);
  await page.getByRole('button', { name: "Let's build!" }).click();
  await buildTheFirstHome(page, 2);
  await expect(page.getByTestId('moved-in-card')).toHaveAttribute('data-resident', 'lark');
  await untilSunset(page);
  expect(await cargoPaid(page, sibling.id)).toEqual({ stone: 8, light: 5 });
  const events = await localEvents(page);
  expect(ofType(events, 'island.named')).toHaveLength(1);
  expect(ofType(events, 'building.upgraded').map((e) => [e.childId, e.payload.level])).toEqual([
    [sibling.id, 2],
  ]);
});

test('a child with weeks of play gets the boxes and their materials, and nothing else', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const child = kid(5);
  await begin(page, child);
  await seedLocalEvents(page, [playedBefore(child.id), ...builtIsland(child.id, 1)]);
  await openChild(page, child.name);
  await startSorting(page);
  await playRound(page);
  expect(await placementScreen(page)).toBe('rest');
  await page.getByRole('button', { name: 'Go to the island' }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  // What the boxes gave stands beside the Storehouse; no name sheet, no build sheet.
  await expect(page.getByTestId('arrived')).toHaveAttribute('data-count', '12');
  await expect(page.getByTestId('name-sheet')).toHaveCount(0);
  await expect(page.getByTestId('build-sheet')).toHaveCount(0);
  await page.clock.runFor(10_000);
  await expect(page.getByTestId('sunset')).toHaveCount(0);
  expect(await cargoPaid(page, child.id)).toEqual({ stone: 7, light: 5 });
});

test('day 2 of a kindergartner: the day’s boxes first, then the island as usual', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const child = kid(6);
  await begin(page, child);
  await openChild(page, child.name);
  await nameTheIsland(page);
  await startSorting(page);
  await playRound(page);
  await page.getByRole('button', { name: "Let's build!" }).click();
  await buildTheFirstHome(page, 1);
  await untilSunset(page);

  await page.clock.setSystemTime(START + DAY);
  await page.goto('/');
  await openChild(page, child.name);
  expect(await placementScreen(page)).toBe('probe');
  await playRound(page);
  expect(await placementScreen(page)).toBe('rest');
  await page.getByRole('button', { name: 'Go to the island' }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  await expect(page.getByTestId('arrived')).toHaveAttribute('data-count', '12');
  await expect(page.getByTestId('build-sheet')).toHaveCount(0);
  // Day 2's boxes pay one unit each: 24 in all.
  const paid = await cargoPaid(page, child.id);
  expect((paid.stone ?? 0) + (paid.light ?? 0)).toBe(24);
});

test('a newcomer on an island whose cottage is at level 3: the island as usual, the cargo in the Storehouse', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const first = kid(7, { placement: false });
  const newcomer = kid(8);
  await begin(page, first, newcomer);
  await seedLocalEvents(page, [playedBefore(first.id), ...builtIsland(first.id, 3)]);
  await openChild(page, newcomer.name);
  await startSorting(page);
  await playRound(page);
  expect(await placementScreen(page)).toBe('rest');
  await page.getByRole('button', { name: 'Go to the island' }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  await expect(page.getByTestId('build-sheet')).toHaveCount(0);
  await expect(page.getByTestId('arrived')).toHaveAttribute('data-count', '12');
  expect(await cargoPaid(page, newcomer.id)).toEqual({ stone: 7, light: 5 });
});

/** A control's box: at least `min` px each way and wholly on screen. */
async function fits(page: Page, control: ReturnType<Page['getByRole']>, min: number) {
  const box = await control.boundingBox();
  const view = page.viewportSize();
  expect(box).not.toBeNull();
  if (!box || !view) return;
  expect(box.width).toBeGreaterThanOrEqual(min);
  expect(box.height).toBeGreaterThanOrEqual(min);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height);
}

const apart = (
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

for (const [width, height] of [
  [960, 600],
  [1280, 800],
] as const) {
  test(`the first run's changed screens fit at ${width}×${height} in kindergarten mode`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height });
    const child = kid(width === 960 ? 9 : 10);
    await begin(page, child);
    await openChild(page, child.name);
    await nameTheIsland(page);
    await startSorting(page);
    await playRound(page);
    // The end of the first round: one big key, 80 px in kindergarten mode.
    await fits(page, page.getByRole('button', { name: "Let's build!" }), 80);
    await page.getByRole('button', { name: "Let's build!" }).click();
    await fits(page, page.getByTestId('build-pointed').getByRole('button'), 80);
    await buildTheFirstHome(page, 1);
    // The moment: the card inside the column with nothing clipped, its speaker a whole target.
    const card = page.getByTestId('moved-in-card');
    await expect(card).toBeVisible();
    await fits(page, card.getByRole('button', { name: 'Hear it again' }), 80);
    // Measured at rest: the entrance (real-time CSS motion) has finished.
    await card.evaluate((el) =>
      Promise.all(
        el
          .getAnimations({ subtree: true })
          .filter((a) => a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
          .map((a) => a.finished.catch(() => {})),
      ),
    );
    const clipped = await card.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return Array.from(el.querySelectorAll('svg, button, span'))
        .map((c) => {
          const r = c.getBoundingClientRect();
          const out = Math.max(
            box.left - r.left,
            r.right - box.right,
            box.top - r.top,
            r.bottom - box.bottom,
          );
          return {
            what: `${c.tagName}.${String(c.getAttribute('class')).slice(0, 24)}`,
            out,
            w: r.width,
          };
        })
        .filter((c) => c.w > 0 && c.out > 1);
    });
    expect(clipped).toEqual([]);
    // Hobb is the reward: drawn at least 110 px wide on his card.
    const drawn = await card.getByTestId('moved-in-resident').locator('svg').first().boundingBox();
    expect(drawn?.width ?? 0).toBeGreaterThanOrEqual(110);
    // His line is whole in its bubble: the text's box inside the bubble's, which clips nothing.
    const bubbleClipped = await card.evaluate((el) => {
      const text = el.querySelector('.ni-bubble__text');
      const bubble = text?.closest('.ni-bubble');
      if (!text || !bubble) return ['no bubble text'];
      const t = text.getBoundingClientRect();
      const b = bubble.getBoundingClientRect();
      const out: string[] = [];
      if (
        t.left < b.left - 1 ||
        t.right > b.right + 1 ||
        t.top < b.top - 1 ||
        t.bottom > b.bottom + 1
      )
        out.push(`text ${Math.round(t.width)}x${Math.round(t.height)} outside its bubble`);
      if (getComputedStyle(bubble).overflow !== 'visible' && t.height > b.height)
        out.push('the bubble clips its text');
      return out;
    });
    expect(bubbleClipped).toEqual([]);
    // The card inside the column, 12 px clear of the lock key and of the column's top row.
    const cardBox = await card.boundingBox();
    const column = await page.getByTestId('home-column').boundingBox();
    const lock = await page.getByRole('button', { name: /Grown-ups/ }).boundingBox();
    const top = await page.getByTestId('storehouse-open').boundingBox();
    expect(cardBox && column && lock && top).toBeTruthy();
    if (cardBox && column && lock && top) {
      expect(cardBox.x).toBeGreaterThanOrEqual(column.x - 1);
      expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(column.x + column.width + 1);
      expect(lock.y - (cardBox.y + cardBox.height)).toBeGreaterThanOrEqual(12);
      expect(cardBox.y - (top.y + top.height)).toBeGreaterThanOrEqual(12);
    }
    if (process.env.CARD_SHOTS)
      await page.screenshot({ path: `${process.env.CARD_SHOTS}/${width}-moved-in-card.png` });
    // Hobb on the map covers neither the road's first stone nor the child's badge on the home.
    const hobb = await page.getByTestId('moved-in').boundingBox();
    expect(hobb).not.toBeNull();
    const stone = await page.locator('[data-stone="1"]').first().boundingBox();
    if (hobb && stone) expect(apart(hobb, stone)).toBe(true);
    const badge = await page
      .locator('[data-testid="building-badges"] [data-badge]')
      .first()
      .boundingBox();
    if (hobb && badge) expect(apart(hobb, badge)).toBe(true);
  });
}

import { expect, type Page, test } from '@playwright/test';
import { localEvents, seedEvents, seedLocalChild } from '../fixtures/localChild';

// #358, moving a building: the issue's island, seven buildings on legal plots that leave the
// Lighthouse no place. The Lighthouse's card leads to the Move screen, one building moves for
// free, and the Lighthouse can be built. Then the same screen from the keyboard alone, left in the
// middle: nothing is written. And #359, where no single move is enough: two buildings move at once.
//
// The child and the island are local to this browser (no pairing, no sync). Nothing here waits
// on, or asserts, elapsed real time: a step is over when its effect is on screen.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e2b2', name: 'Ada', grade: 'K' as const };
const PLACED: [string, [number, number]][] = [
  ['shell-cottage', [3, 4]],
  ['ten-boat-dock', [4, 5]],
  ['storehouse', [2, 1]],
  ['lantern-grove', [4, 1]],
  ['builders-yard', [6, 1]],
  ['brick-factory', [8, 1]],
  ['puzzle-tower', [2, 3]],
];
/** Twelve buildings (#359): the Lighthouse has no place, and no single move gives it one. */
const DENSE: [string, [number, number]][] = [
  ['shell-cottage', [3, 4]],
  ['ten-boat-dock', [5, 0]],
  ['bakery', [7, 3]],
  ['builders-yard', [4, 1]],
  ['practice-pier', [2, 5]],
  ['rhythm-orchard', [7, 1]],
  ['weigh-station', [0, 0]],
  ['brick-factory', [2, 0]],
  ['lantern-grove', [2, 2]],
  ['burrow-house', [4, 5]],
  ['clock-tower', [1, 3]],
  ['puzzle-tower', [9, 1]],
];
const by = (type: string, payload: Record<string, unknown>) => ({
  type,
  childId: CHILD.id,
  payload,
});

async function openIsland(page: Page, placed = PLACED) {
  await seedLocalChild(page, CHILD);
  const start = Date.now() - 3_600_000;
  const seeded = [
    by('material.produced', {
      sessionId: 'seed',
      requestId: 'seed',
      workshopId: 'practice-pier',
      materials: { stone: 363, light: 279, plank: 160, gem: 40, brick: 120, coin: 118 },
    }),
    ...['CPS.03', 'MUL.02', 'ADD.02'].map((skillId) =>
      by('skill.override', { skillId, to: 'mastered' }),
    ),
    ...placed.map(([id, plot]) => by('building.placed', { instanceId: id, buildingId: id, plot })),
    by('resident.arrived', { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' }),
    by('road.extended', { to: 100 }),
    by('island.named', { name: 'Stone' }),
  ].map((e, i) => ({ ...e, ts: start + i * 1000 }));
  // Every projection is folded again from the seeded log, the child's skills included.
  await seedEvents(page, seeded, 'e2e-seed');
  await page.goto('/');
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('requests').locator('[data-request]').first()).toBeVisible();
}

const written = async (page: Page) =>
  (await localEvents(page))
    .map((e) => e.type)
    .filter((type) => /^(building|material)\./.test(type));

/** Opens the Build sheet with `press`; newcomers' cards, which may show first, are sent away. */
async function openSheet(page: Page, press: () => Promise<void>) {
  const sheet = page.getByTestId('build-sheet');
  const arrival = page.getByTestId('arrival');
  await expect(async () => {
    if ((await arrival.count()) > 0) await arrival.first().click({ timeout: 1000 });
    if ((await sheet.count()) === 0) await press();
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  return sheet;
}

/** The Build sheet, open on the page of the Lighthouse's card. */
const lighthouseCard = (page: Page) => cardOf(page, 'lighthouse');
/** The Build sheet, opened anew, on the page of this card. */
async function cardOf(page: Page, id: string) {
  const sheet = await openSheet(page, () =>
    page.getByTestId('build-open').click({ timeout: 1000 }),
  );
  const card = sheet.locator(`[data-card="${id}"]`);
  const pages = Number(await sheet.getAttribute('data-pages'));
  for (let p = 1; p < pages && (await card.count()) === 0; p += 1) {
    await page.getByTestId('build-next').click();
    await expect(sheet).toHaveAttribute('data-page', String(p));
  }
  return card;
}

test('the Lighthouse has no place: move the Lantern Grove for free, then build it', async ({
  page,
}) => {
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openIsland(page);
  const blocked = await lighthouseCard(page);
  await expect(blocked).toHaveAttribute('data-state', 'no-room');
  await blocked.getByTestId('move-for').click();

  // Only what makes room for it is offered, each with its sign.
  const screen = page.getByTestId('move-screen');
  await expect(screen.locator('button[data-move]')).toHaveCount(4);
  await expect(screen.locator('button[data-state="mends"]')).toHaveCount(4);
  await screen.locator('[data-move="lantern-grove"]').click();
  await expect(screen.locator('[data-move-plot="from"]')).toHaveAttribute('data-plot', '4,1');
  await expect(screen.locator('[data-move-plot="to"]')).toHaveAttribute('data-plot', '4,0');
  await expect(screen.getByTestId('move-helps')).toHaveAttribute('data-helps', 'lighthouse');
  const before = await written(page);
  await screen.getByTestId('move-yes').getByRole('button').click();
  await screen.getByTestId('move-okay').getByRole('button').click();
  await expect(screen).toHaveCount(0);
  await expect(page.getByTestId('build-open')).toBeFocused();
  expect((await written(page)).slice(before.length)).toEqual(['building.moved']);

  // It has a place now, and can stand on it.
  const ready = await lighthouseCard(page);
  await expect(ready).toHaveAttribute('data-state', 'ready');
  await ready.getByRole('button', { name: 'Build it' }).click();
  await page.getByTestId('plot-targets').getByRole('button').first().click();
  await expect(page.getByTestId('construction')).toBeVisible();
  await expect(
    page.getByTestId('child-home').locator('[data-building="lighthouse"]').first(),
  ).toBeAttached();
  expect(errors).toEqual([]);
});

test('from the keyboard: choose, look, go back and leave; nothing is written', async ({ page }) => {
  await openIsland(page);
  await openSheet(page, async () => {
    await page.getByTestId('build-open').focus({ timeout: 1000 });
    await page.keyboard.press('Enter');
  });
  const before = await written(page);
  await page.getByTestId('move-open').focus();
  await page.keyboard.press('Enter');
  const screen = page.getByTestId('move-screen');
  const first = screen.locator('button[data-move]').first();
  await expect(first).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(screen).toHaveAttribute('data-step', 'look');
  await expect(screen.getByTestId('move-yes').getByRole('button')).toBeFocused();
  // Back through the keys: the cross, then the arrow that shows the next place.
  await page.keyboard.press('Shift+Tab');
  await expect(screen.getByTestId('move-back')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(screen.getByTestId('move-next')).toBeFocused();
  const plot = screen.locator('[data-move-plot="to"]');
  const was = await plot.getAttribute('data-plot');
  await page.keyboard.press('Enter');
  await expect(plot).not.toHaveAttribute('data-plot', was ?? '');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(screen).toHaveAttribute('data-step', 'choose');
  await expect(first).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(screen).toHaveCount(0);
  await expect(page.getByTestId('build-open')).toBeFocused();
  expect(await written(page)).toEqual(before);
});

test('no single move is enough: two buildings move at once, and the Lighthouse is built', async ({
  page,
}) => {
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openIsland(page, DENSE);
  const blocked = await lighthouseCard(page);
  await expect(blocked).toHaveAttribute('data-state', 'no-room');
  const before = await written(page);

  // Looked at and left from the keyboard: nothing is written.
  const screen = page.getByTestId('rearrange-screen');
  await blocked.getByTestId('move-for').focus();
  await page.keyboard.press('Enter');
  await expect(screen).toHaveAttribute('data-step', 'plan');
  await expect(screen.getByTestId('rearrange-yes').getByRole('button')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(screen.getByTestId('rearrange-no')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(screen).toHaveCount(0);
  await expect(page.getByTestId('build-open')).toBeFocused();
  expect(await written(page)).toEqual(before);

  // Both buildings at their old and new places, and what they make room for.
  await (await lighthouseCard(page)).getByTestId('move-for').click();
  await expect(screen).toHaveAttribute('data-step', 'plan');
  for (const [at, plots] of [
    ['from', ['4,1', '5,0']],
    ['to', ['4,0', '6,0']],
  ] as const) {
    const shown = screen.locator(`[data-move-plot="${at}"]`);
    await expect(shown).toHaveCount(2);
    const drawn = await shown.evaluateAll((all) => all.map((e) => e.getAttribute('data-plot')));
    expect(drawn.sort()).toEqual(plots);
  }
  await expect(screen.getByTestId('move-helps')).toHaveAttribute('data-helps', 'lighthouse');
  await screen.getByTestId('rearrange-yes').getByRole('button').click();
  await screen.getByTestId('move-okay').getByRole('button').click();
  await expect(screen).toHaveCount(0);
  expect((await written(page)).slice(before.length)).toEqual(['building.moved']);

  // The Lighthouse, at its price and once; what waited for it opens.
  expect(await (await cardOf(page, 'reef-house')).getAttribute('data-state')).toBe('locked');
  await page.keyboard.press('Escape');
  const ready = await lighthouseCard(page);
  await expect(ready).toHaveAttribute('data-state', 'ready');
  await ready.getByRole('button', { name: 'Build it' }).click();
  await page.getByTestId('plot-targets').getByRole('button').first().click();
  await expect(page.getByTestId('construction')).toBeVisible();
  await expect(
    page.getByTestId('child-home').locator('[data-building="lighthouse"]').first(),
  ).toBeAttached();
  const built = (await written(page)).slice(before.length + 1);
  expect(built.filter((type) => type === 'building.placed')).toHaveLength(1);
  expect(built.filter((type) => type === 'material.spent')).toHaveLength(1);
  await expect(page.getByTestId('construction')).toHaveCount(0, { timeout: 20_000 });
  expect(await (await cardOf(page, 'reef-house')).getAttribute('data-state')).not.toBe('locked');
  expect(errors).toEqual([]);

  // Opened again: the same island. The trees stand still, so places can be compared.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const island = () =>
    page
      .getByTestId('child-home')
      .locator('[data-building]')
      .evaluateAll((all) =>
        all
          .map((e) => {
            const { x, y } = e.getBoundingClientRect();
            return [e.getAttribute('data-building'), Math.round(x), Math.round(y)].join(' ');
          })
          .sort(),
      );
  await page.keyboard.press('Escape');
  const was = await island();
  await page.goto('/');
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('requests').locator('[data-request]').first()).toBeVisible();
  await expect.poll(island).toEqual(was);
});

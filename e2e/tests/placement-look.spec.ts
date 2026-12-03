import { expect, type Page, test } from '@playwright/test';
import { seedLocalChild } from '../fixtures/localChild';

// Look-check captures of the placement adventure (#26 slice 26a), run only with PLACEMENT_SHOTS set
// to a directory outside the worktree. Not part of the suite.

const SHOTS = process.env.PLACEMENT_SHOTS;
test.skip(!SHOTS, 'captures only');

async function shot(page: Page, name: string) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

async function open(page: Page, name: string) {
  await page.route('**/audio/manifest.json', (route) => route.abort());
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name, exact: true }).click();
}

async function walk(page: Page, prefix: string, total: number) {
  await expect(page.getByTestId('placement-invite')).toBeVisible({ timeout: 15_000 });
  await shot(page, `${prefix}-01-invite`);
  await page.getByRole('button', { name: "Let's sort!" }).click();
  const pier = page.getByTestId('pier');
  for (let i = 0; i < total; i++) {
    await expect(pier).toHaveAttribute('data-phase', 'answer', { timeout: 15_000 });
    const format = await page.locator('[data-format]').first().getAttribute('data-format');
    await shot(page, `${prefix}-probe-${String(i + 1).padStart(2, '0')}-${format}`);
    // Slower than a rapid tap, so two skips are not a frustration signal.
    await page.waitForTimeout(900);
    await page.getByRole('button', { name: "I haven't learned this yet" }).click();
    if (i === 0) await shot(page, `${prefix}-cheer`);
  }
  await expect(page.getByTestId('placement-rest')).toBeVisible({ timeout: 15_000 });
  await shot(page, `${prefix}-99-rest`);
}

test('K at 960×600 with Shelly', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 960, height: 600 });
  await seedLocalChild(page, {
    id: '019c0000-0000-7000-8000-0000000026a1',
    name: 'Ada',
    grade: 'K',
    placement: true,
  });
  await open(page, 'Ada');
  await walk(page, 'k960', 12);
});

test('grade 2 at 1280×800 with 22', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await seedLocalChild(page, {
    id: '019c0000-0000-7000-8000-0000000026a2',
    name: 'Ben',
    grade: '2',
    guide: '22',
    placement: true,
  });
  await open(page, 'Ben');
  await walk(page, 'g2-1280', 20);
});

test('comparisons: guide chooser and a pier question at both viewports', async ({ page }) => {
  test.setTimeout(120_000);
  for (const [w, h, grade] of [
    [960, 600, 'K'],
    [1280, 800, '2'],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await seedLocalChild(page, {
      id: `019c0000-0000-7000-8000-0000000026${w === 960 ? 'b1' : 'b2'}`,
      name: `Cy${w}`,
      grade,
      guide: null,
    });
    await open(page, `Cy${w}`);
    await expect(page.getByTestId('guide-chooser')).toBeVisible();
    await shot(page, `cmp-${w}-guide-chooser`);
    await page.locator('[data-guide]').first().click();
    await page.getByRole('button', { name: "Let's go!" }).click();
    await page.locator('[data-request][data-recommended="true"]').click();
    await expect(page.getByTestId('pier')).toHaveAttribute('data-phase', 'answer', {
      timeout: 15_000,
    });
    await shot(page, `cmp-${w}-pier`);
    await page.context().clearCookies();
    await page.evaluate(() => indexedDB.deleteDatabase('number-island'));
  }
});

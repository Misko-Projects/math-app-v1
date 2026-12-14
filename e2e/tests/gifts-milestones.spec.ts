import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { seedLocalChild, seedLocalEvents } from '../fixtures/localChild';
import { quietNarration } from '../fixtures/quietNarration';
import { ADA, BEN, STANDING, sharedIslandEvents } from '../fixtures/sharedIsland';
import { expectNoAxeViolations, WCAG_AA_TAGS } from '../support/axe';
import { giveStubToken, openStubbedParentArea, stubParentServer } from '../support/parentGateStub';

// #23 and #25 slice 4: the Gifts page and the home's parcel and chest, checked for fit and
// accessibility. The family is the seeded shared island of two children (Ada in kindergarten, Ben
// in grade 2, four buildings) with a gift waiting for everyone, a milestone reached and one
// waiting. The page passes axe with each of its dialogs and fits the four sizes; the home's row
// covers nothing on the map at 960 × 600 and 1280 × 800 for both children, its parcel and chest
// pass axe, and the island's tap targets keep the kit's size with the row showing. The PIN check
// is stubbed and the children are local to this browser (no pairing). No real time is asserted.

const TREATS = [
  {
    type: 'gift.left',
    childId: null,
    payload: {
      giftId: 'gift-1',
      toChildId: null,
      decorId: 'star-balloon',
      message: 'Well done this week!',
    },
  },
  {
    type: 'milestone.defined',
    childId: null,
    payload: {
      milestoneId: 'ms-reached',
      label: 'Pancake breakfast',
      trigger: { building: 'shell-cottage' },
    },
  },
  { type: 'milestone.reached', childId: BEN.id, payload: { milestoneId: 'ms-reached' } },
  {
    type: 'milestone.defined',
    childId: null,
    payload: {
      milestoneId: 'ms-waiting',
      label: 'A trip to the zoo',
      trigger: { masteredCount: 30 },
    },
  },
];

async function fits(page: Page, what: string) {
  for (const [w, h] of [
    [1280, 800],
    [960, 600],
    [800, 1280],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sideways, `${what} ${w}×${h}: no sideways scroll`).toBeLessThanOrEqual(0);
    const small = await page
      .locator('main a, main button, main label:has(input[type=radio]), nav a, header button')
      .evaluateAll((els) =>
        els
          .filter((el) => !el.closest('p'))
          .map((el) => ({ r: el.getBoundingClientRect(), t: el.textContent?.trim() ?? '' }))
          .filter(({ r }) => r.width > 0 && Math.min(r.width, r.height) < 44)
          .map(({ r, t }) => `${t} ${Math.round(r.width)}×${Math.round(r.height)}`),
      );
    expect(small, `${what} ${w}×${h}: touch targets ≥ 44 px`).toEqual([]);
    // The current section keeps its bar when the sections wrap onto two lines.
    const bar = await page
      .locator('nav[aria-label="Parent area"] a[aria-current="page"]')
      .evaluate((el) => {
        const s = getComputedStyle(el);
        return { width: s.borderBottomWidth, style: s.borderBottomStyle };
      });
    expect(bar, `${what} ${w}×${h}: the current section's bar`).toEqual({
      width: '4px',
      style: 'solid',
    });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

test('the Gifts page: lists, the three dialogs and the four sizes', async ({ page }) => {
  test.skip(test.info().project.name !== 'android-tablet', 'a tablet page');
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await quietNarration(page);
  await stubParentServer(page);
  await seedLocalChild(page, ADA, BEN);
  await giveStubToken(page);
  await seedLocalEvents(page, [...sharedIslandEvents, ...TREATS]);
  await openStubbedParentArea(page);
  await page.getByRole('link', { name: 'Gifts', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Gifts and milestones' })).toBeVisible();
  await expect(page.getByTestId('gift-row')).toHaveCount(1);
  await expect(page.getByTestId('milestone-row')).toHaveCount(2);
  await expect(page.getByTestId('milestone-list')).toContainText('Reached');
  await expectNoAxeViolations(page, 'Gifts');
  await fits(page, 'Gifts');

  await page.getByTestId('gift-message').fill('See you soon!');
  await page.getByTestId('gift-leave').click();
  await expect(page.getByRole('dialog')).toContainText('A gift cannot be taken back');
  await expectNoAxeViolations(page, 'Gifts: leave a gift dialog');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByTestId('milestone-treat').fill('Ice cream');
  await page.getByTestId('milestone-set').click();
  await expect(page.getByRole('dialog')).toContainText('Set this milestone?');
  await expectNoAxeViolations(page, 'Gifts: set a milestone dialog');
  await page.keyboard.press('Escape');

  await page
    .getByTestId('milestone-row')
    .filter({ hasText: 'zoo' })
    .getByRole('button', { name: 'Remove' })
    .click();
  await expect(page.getByRole('dialog')).toContainText('Remove this milestone?');
  await expectNoAxeViolations(page, 'Gifts: remove a milestone dialog');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(errors).toEqual([]);
});

const STANDING_ART: readonly string[] = STANDING;

const COVERS =
  '[data-testid="requests"] > li, [data-testid="island-line"] > *, [data-testid="home-column"], [data-testid="home-corner"], [data-testid="home-treats"] > *';
const ON_THE_MAP = [
  '[data-scene="island"] [data-building]',
  '[data-built-by] [data-badge]',
  '[data-scene="island"] [data-stone]',
].join(', ');

/** What of the map lies under a control or off screen, as readable names. */
async function hidden(page: Page): Promise<string[]> {
  return page.evaluate(
    ([thingSel, coverSel]) => {
      const name = (el: Element) =>
        el.getAttribute('data-building') ??
        el.getAttribute('data-badge') ??
        el.getAttribute('data-stone') ??
        el.tagName;
      const over = Array.from(document.querySelectorAll(coverSel as string)).map((el) => ({
        name: el.textContent?.trim().slice(0, 24) || el.getAttribute('data-testid') || el.tagName,
        r: el.getBoundingClientRect(),
      }));
      return Array.from(document.querySelectorAll(thingSel as string)).flatMap((el) => {
        const r = el.getBoundingClientRect();
        const out: string[] = [];
        if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight)
          out.push(`${name(el)} off screen`);
        for (const c of over)
          if (r.left < c.r.right && r.right > c.r.left && r.top < c.r.bottom && r.bottom > c.r.top)
            out.push(`${name(el)} under ${c.name}`);
        return out;
      });
    },
    [ON_THE_MAP, COVERS],
  );
}

/**
 * What can be tapped on the island with the row showing (the next stone, the children's markers,
 * the parcel and the chest), and the buildings' drawn size. A building on the home is a picture,
 * not a control: building and upgrading go through the Build sheet, so only the targets are held
 * to the kit's minimum. Every size is logged for the record.
 */
async function targets(page: Page): Promise<{ what: string; w: number; h: number }[]> {
  return page.evaluate(() => {
    const sel =
      '[data-scene="island"] [data-building], [data-hit="next"], [data-island-avatar], [data-testid="gift-parcel"], [data-testid="milestone-chest"], [data-testid="island-change-look"]';
    return Array.from(document.querySelectorAll(sel)).map((el) => {
      const r = el.getBoundingClientRect();
      return {
        what:
          el.getAttribute('data-building') ??
          (el.getAttribute('data-hit') ? 'next stone' : null) ??
          (el.hasAttribute('data-island-avatar') ? 'child marker' : null) ??
          el.getAttribute('data-testid') ??
          el.tagName,
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    });
  });
}

/** Kindergarten's approved cost of the row at 960 × 600 (its 92 px tiles under Home). */
const MIN_K = 0.82;

/** Closes the cards that open by themselves on arrival (a newcomer, a reached chest). */
async function closeArrivalCards(page: Page) {
  for (let i = 0; i < 4; i += 1) {
    const card = page.locator('[data-testid="arrival"], [data-testid="milestone-card"]');
    if ((await card.count()) === 0) {
      await page.waitForTimeout(0);
      break;
    }
    await page.keyboard.press('Escape');
    await expect(card).toHaveCount(0);
  }
}

/** The island's land on screen, in CSS px (the map's main thing; the row must not shrink it much). */
async function landWidth(page: Page): Promise<number> {
  const box = await page.locator('[data-layer="island"]').first().boundingBox();
  return Math.round(box?.width ?? 0);
}

/** The land's top on screen, in CSS px. */
async function landTop(page: Page): Promise<number> {
  const box = await page.locator('[data-layer="island"]').first().boundingBox();
  return Math.round(box?.y ?? 0);
}

/** How far the land's top is below the gift row's bottom (negative: the row lies on the land). */
async function landBelowRow(page: Page): Promise<number> {
  const land = await page.locator('[data-layer="island"]').first().boundingBox();
  const row = await page.getByTestId('home-treats').boundingBox();
  return land && row ? Math.round(land.y - (row.y + row.height)) : -1;
}

for (const child of [ADA, BEN]) {
  for (const viewport of [
    { width: 960, height: 600 },
    { width: 1280, height: 800 },
  ]) {
    test(`the home's parcel and chest for ${child.name} at ${viewport.width} × ${viewport.height}: nothing covered, axe, targets`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await quietNarration(page);
      await page.setViewportSize(viewport);
      await seedLocalChild(page, ADA, BEN);
      await seedLocalEvents(page, sharedIslandEvents);
      // The same home with no row first: the island's width it gives up to the row is measured.
      await page.getByTestId('tap-to-start').click();
      await page.getByRole('button', { name: child.name, exact: true }).click();
      await expect(page.getByTestId('child-home')).toBeVisible();
      await closeArrivalCards(page);
      await expect(page.getByTestId('home-treats')).toHaveCount(0);
      await expect.poll(() => landWidth(page)).toBeGreaterThan(0);
      const bare = await landWidth(page);
      const bareTop = await landTop(page);
      await seedLocalEvents(page, [...sharedIslandEvents, ...TREATS]);
      await page.goto('/');
      await page.getByTestId('tap-to-start').click();
      await page.getByRole('button', { name: child.name, exact: true }).click();
      await expect(page.getByTestId('child-home')).toBeVisible();
      // Cards that open by themselves on arrival (a newcomer, the reached chest) go first. The
      // reached chest opens once its milestone settles: it has shown (marked seen) before they close.
      await expect
        .poll(() =>
          page.evaluate((id) => localStorage.getItem(`ni.milestoneSeen.${id}`) ?? '', child.id),
        )
        .toContain('ms-reached');
      await closeArrivalCards(page);
      await expect(page.getByTestId('gift-parcel')).toBeVisible();
      // The land settles once the row is measured: the row takes its room from the land's, so the
      // land narrows (where it was as tall as its room allowed) or, bound by its width, keeps it
      // and moves down; either way it is drawn below the row. Then its width is read.
      await expect
        .poll(async () => (await landWidth(page)) < bare || (await landTop(page)) > bareTop)
        .toBe(true);
      await page.waitForTimeout(300);
      expect(
        await landBelowRow(page),
        'px between the gift row and the land',
      ).toBeGreaterThanOrEqual(0);
      const withRow = await landWidth(page);
      expect(withRow).toBeLessThanOrEqual(bare);
      const widths = `island ${bare} px with no row, ${withRow} px with the row (${Math.round((withRow / bare) * 100)}%)`;
      test.info().annotations.push({ type: 'widths', description: widths });
      console.log(`widths ${child.name} ${viewport.width}×${viewport.height}: ${widths}`);
      // The row keeps at least 85% of the island's width in grade 2 (with its captions it once cost
      // a third of the map); kindergarten keeps the cost it was approved at.
      expect(withRow / bare, widths).toBeGreaterThanOrEqual(child.grade === 'K' ? MIN_K : 0.85);
      await expect(page.getByTestId('milestone-chest')).toBeVisible();
      const caption = page.getByTestId('home-treats').getByText('A present');
      if (child.grade === 'K') await expect(caption).toHaveCount(0);
      else await expect(caption).toBeVisible();
      await expect.poll(() => hidden(page)).toEqual([]);
      const axe = await new AxeBuilder({ page })
        .include('[data-testid="home-treats"]')
        .withTags(WCAG_AA_TAGS)
        .analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
      const min = child.grade === 'K' ? 80 : 64;
      const measured = await targets(page);
      const line = measured.map((t) => `${t.what} ${t.w}×${t.h}`).join(', ');
      test.info().annotations.push({ type: 'targets', description: line });
      console.log(`targets ${child.name} ${viewport.width}×${viewport.height}: ${line}`);
      const pictures = new Set(STANDING_ART);
      const small = measured.filter((t) => !pictures.has(t.what) && Math.min(t.w, t.h) < min);
      expect(small, `tap targets ≥ ${min} px`).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

// Portrait (#236): the column stands beside the parcel and the chest, so the chest's words wrap
// 12 px clear of it instead of running under the Storehouse: opened in portrait, and opened in
// landscape with the tablet then turned while they show.
for (const child of [ADA, BEN]) {
  for (const turned of [false, true])
    test(`portrait 800 × 1280${turned ? ', turned while they show' : ''}: the chest's words for ${child.name} stay clear of the column`, async ({
      page,
    }) => {
      await quietNarration(page);
      await page.setViewportSize(
        turned ? { width: 1280, height: 800 } : { width: 800, height: 1280 },
      );
      await seedLocalChild(page, ADA, BEN);
      await seedLocalEvents(page, [...sharedIslandEvents, ...TREATS]);
      await page.getByTestId('tap-to-start').click();
      await page.getByRole('button', { name: child.name, exact: true }).click();
      await expect(page.getByTestId('child-home')).toBeVisible();
      await expect
        .poll(() =>
          page.evaluate((id) => localStorage.getItem(`ni.milestoneSeen.${id}`) ?? '', child.id),
        )
        .toContain('ms-reached');
      await closeArrivalCards(page);
      await page.getByTestId('milestone-chest').click();
      const words = page.getByTestId('milestone-words');
      await expect(words).toBeVisible();
      if (turned) {
        await page.setViewportSize({ width: 800, height: 1280 });
        await expect(words).toBeVisible();
      }
      const column = await page.getByTestId('home-column').boundingBox();
      const store = await page.getByTestId('storehouse-open').boundingBox();
      await expect
        .poll(async () => {
          const w = await words.boundingBox();
          return w && column ? Math.round(column.x - (w.x + w.width)) : -1;
        }, "px between the chest's words and the column")
        .toBeGreaterThanOrEqual(12);
      const w = await words.boundingBox();
      expect(w && store && w.x + w.width <= store.x, 'the words end before the Storehouse').toBe(
        true,
      );
    });
}

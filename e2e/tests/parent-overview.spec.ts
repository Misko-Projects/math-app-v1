import { expect, type Page, test } from '@playwright/test';
import { type LocalEvent, seedEvents, seedLocalChild } from '../fixtures/localChild';
import { playedWeeks } from '../fixtures/parentSeed';
import { contentVersion } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { expectNoAxeViolations } from '../support/axe';
import { giveStubToken, openStubbedParentArea, stubParentServer } from '../support/parentGateStub';

// #295 (06 §3, §7): on the parent Overview every action that stands on its own is a hit box of at
// least 44 × 44 px that overlaps no other, and with nothing to flag the next step (a skill and an
// idea to do together) shows above the weekly summary on the first tablet view. Axe runs on the
// long history, with and without a flag, and offline. The child is local to this browser and the
// PIN check is stubbed (no pairing).

const ADA = { id: '019c0000-0000-7000-8000-00000000e295', name: 'Ada', grade: 'K' as const };
const BEN = {
  id: '019c0000-0000-7000-8000-00000000e296',
  name: 'Maximiliana-Josephine Quillfeather',
  grade: 'K' as const,
};
const DAY = 86_400_000;
const ASSUMED = ['CNT.01', 'CNT.02', 'CPS.01', 'ADD.01', 'ADD.24', 'SUB.01', 'ADD.02'];

/** Weeks of play that leave several skills practised and five or more ready to start. */
function history(childId: string, now: number, mistakes: string[] = []): LocalEvent[] {
  return [
    {
      type: 'placement.completed',
      childId,
      ts: now - 57 * DAY,
      payload: {
        placementId: `p-${childId.slice(-4)}`,
        strand: null,
        posterior: Object.fromEntries(ASSUMED.map((k) => [k, 0.9])),
        assumed: ASSUMED,
        items: 12,
        reason: 'budget',
      },
    },
    ...playedWeeks({ id: childId, skills: ['CNT.03', 'CNT.05'], mistakes }, now, {
      seed: 3,
      weeks: 8,
    }),
    ...playedWeeks({ id: childId, skills: ['SUB.03', 'CNT.06'] }, now, { seed: 5, weeks: 1 }),
  ];
}

/** Every action in the header and on the page, except links inside a sentence (06 §3). */
async function expectTargets(page: Page, what: string): Promise<void> {
  const { small, overlaps, sideways } = await page
    .locator('header a, header button, main a, main button, main summary, main label:has(input)')
    .evaluateAll((els) => {
      const boxes = els
        .filter((el) => !el.closest('p'))
        .map((el) => ({
          r: el.getBoundingClientRect(),
          text: el.textContent?.trim() ?? '',
          bar: el.closest('header') !== null,
        }))
        .filter(({ r }) => r.width > 0 && r.height > 0);
      return {
        small: boxes
          .filter(({ r }) => Math.min(r.width, r.height) < 44)
          .map(({ r, text }) => `${text} ${r.width.toFixed(1)}×${r.height.toFixed(1)}`),
        // The bar stays while the page scrolls below it: only boxes on one layer are compared.
        overlaps: boxes.flatMap((a, i) =>
          boxes
            .slice(i + 1)
            .filter(
              (b) =>
                a.bar === b.bar &&
                Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 0.01 &&
                Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 0.01,
            )
            .map((b) => `${a.text} | ${b.text}`),
        ),
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
  expect(small, `${what}: targets ≥ 44 px`).toEqual([]);
  expect(overlaps, `${what}: hit boxes that overlap`).toEqual([]);
  expect(sideways, `${what}: no sideways scroll`).toBeLessThanOrEqual(0);
}

test('the Overview puts a next step first and gives every action a 44 px target', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'android-tablet', 'a tablet journey');
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await quietNarration(page);
  await stubParentServer(page);
  await seedLocalChild(page, ADA, BEN);
  await giveStubToken(page);
  const now = Date.now();
  await seedEvents(
    page,
    [...history(ADA.id, now), ...history(BEN.id, now, ['MC.count-start-number'])].sort(
      (a, b) => a.ts - b.ts,
    ),
    contentVersion(),
  );
  await openStubbedParentArea(page);

  const panel = (title: string) =>
    page.locator('main section').filter({
      has: page.getByRole('heading', { level: 2, name: title, exact: true }),
    });
  const step = panel('Next step');
  const coming = panel('Coming next');

  await test.step('nothing to flag: one quiet line, then the next step on the first view', async () => {
    await expect(page.getByTestId('no-alerts')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Things to know' })).toHaveCount(0);
    await expect(step).toContainText('Practised last:');
    await expect(step).toContainText('Try this together, away from the tablet:');
    await expect(step.getByRole('link')).toHaveAttribute('href', /^\/parent\/skills\/\w+\/\w+/);
    const titles = await page.getByRole('heading', { level: 2 }).allTextContents();
    expect(titles.slice(0, 2)).toEqual(['Next step', 'Last week, in short']);
    const bottom = await step.evaluate((el) => el.getBoundingClientRect().bottom);
    expect(bottom, '1280×800: the next step without scrolling').toBeLessThanOrEqual(800);
    await expectNoAxeViolations(page, 'Overview with a long history');
  });

  await test.step('every action has its own 44 px box, at every size and with 200 % text', async () => {
    await expect(coming.getByRole('link')).toHaveCount(5);
    for (const [w, h] of [
      [1280, 800],
      [960, 600],
      [800, 1280],
      [640, 400],
      [390, 844],
      [320, 640],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await expectTargets(page, `${w}×${h}`);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await expectTargets(page, '200 % text');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
  });

  await test.step('the keyboard goes down the page as it reads', async () => {
    await page.getByRole('radio', { name: ADA.name }).focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Sync now' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(step.getByRole('link')).toBeFocused();
  });

  await test.step('the island server stops answering: the header says so, and everything stays', async () => {
    await page.route('**/api/health', (route) => route.abort('internetdisconnected'));
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.getByRole('status')).toContainText('Can’t reach the island server');
    await expectTargets(page, 'offline');
    await expect(step.getByRole('link')).toBeInViewport({ ratio: 1 });
    await expectNoAxeViolations(page, 'Overview offline');
  });

  await test.step('a flag comes before the next step', async () => {
    await page.getByText(BEN.name, { exact: true }).click();
    await expect(page.getByRole('article')).toBeVisible();
    await expect(page.getByTestId('no-alerts')).toHaveCount(0);
    const titles = await page.getByRole('heading', { level: 2 }).allTextContents();
    expect(titles.slice(0, 3)).toEqual(['Things to know', 'Next step', 'Last week, in short']);
    for (const [w, h] of [
      [1280, 800],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await expectTargets(page, `a flag, ${w}×${h}`);
    }
    await expectNoAxeViolations(page, 'Overview with a flag and a long name');
  });

  expect(errors).toEqual([]);
});

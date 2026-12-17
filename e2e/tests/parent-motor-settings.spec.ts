import { expect, type Page, test } from '@playwright/test';
import { seedLocalChild } from '../fixtures/localChild';
import { quietNarration } from '../fixtures/quietNarration';
import { expectNoAxeViolations } from '../support/axe';
import { giveStubToken, openStubbedParentArea, stubParentServer } from '../support/parentGateStub';

// #270 (06 §7 Motor): a parent turns on tap-only play for one child in Parent Settings and tries
// it in the "Try it" area with a real mouse. A press-and-drag on the pebble moves nothing, and it
// must not start a text selection: one did, and the browser scrolled the settings page about
// 1,200 px. Tap, then tap still places the pebble. Axe runs on the page with the group showing.
// The child is local to this browser and the PIN check is stubbed (no pairing).

const ADA = { id: '019c0000-0000-7000-8000-000000270e2a', name: 'Ada', grade: 'K' as const };

async function centre(page: Page, testId: string) {
  const b = await page.getByTestId(testId).boundingBox();
  if (!b) throw new Error(`no ${testId}`);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

test('tap only in the try-it area: a mouse drag keeps the page still; two taps place', async ({
  page,
}) => {
  await quietNarration(page);
  await stubParentServer(page);
  await seedLocalChild(page, ADA);
  await giveStubToken(page);
  await openStubbedParentArea(page);
  await page.getByRole('link', { name: 'Settings', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Moving pieces' })).toBeVisible();

  await page.getByRole('switch', { name: 'Tap only, no dragging' }).click();
  const area = page.locator('[data-testid="motor-preview"] [data-snap][data-tap-only="true"]');
  await expect(area).toBeVisible();
  await expectNoAxeViolations(page, 'Parent Settings with tap only on');

  await page.getByTestId('motor-preview-pebble').scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  const pebble = await centre(page, 'motor-preview-pebble');
  const ring = await centre(page, 'motor-preview-ring');
  await page.mouse.move(pebble.x, pebble.y);
  await page.mouse.down();
  await page.mouse.move(ring.x, ring.y, { steps: 20 });
  await page.mouse.up();

  expect(await page.evaluate(() => window.getSelection()?.toString() ?? '')).toBe('');
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  const putBack = page.getByRole('button', { name: 'Put the pebble back' });
  await expect(putBack).toHaveCount(0);

  await page.getByTestId('motor-preview-pebble').click();
  await page.getByTestId('motor-preview-ring').click();
  await expect(putBack).toBeVisible();
});

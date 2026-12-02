import { expect, test } from '@playwright/test';
import { seedLocalChild } from '../fixtures/localChild';

// Issue #19 (slice 19a): the child's felt doll in the profile picker and on the island home. The
// picker's cards wait for the avatar art (preloaded at boot), so a child never sees a placeholder
// swapped for their doll; a profile made before #19 (old colour ids) still draws.

const ADA = {
  id: '019c0000-0000-7000-8000-0000000a1901',
  name: 'Ada',
  grade: 'K' as const,
  look: { skinTone: 's02', hairColor: 'auburn', hairStyle: 'braids', glasses: 'round' },
};
const BEN = {
  id: '019c0000-0000-7000-8000-0000000a1902',
  name: 'Ben',
  grade: '2' as const,
  // The fixture's old ids (topColor 'blue', shoesColor 'red') draw as the fallbacks.
  look: { skinTone: 's11', hairColor: 'black', hairStyle: 'coily', hat: 'cap' },
};

test('the picker draws each child as their doll from the first card, then the home as a bust', async ({
  page,
}) => {
  // Record every avatar the picker's cards ever show, from the first paint.
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __avatars: string[] }).__avatars = seen;
    new MutationObserver(() => {
      for (const svg of Array.from(
        document.querySelectorAll('[data-testid="profile-cards"] svg[data-avatar]'),
      )) {
        seen.push(svg.getAttribute('data-avatar') ?? '');
      }
    }).observe(document, { subtree: true, childList: true });
  });
  await seedLocalChild(page, ADA, BEN);
  await page.getByTestId('tap-to-start').click();
  const ada = page.getByRole('button', { name: ADA.name, exact: true });
  await expect(ada.locator('svg[data-avatar="full"]')).toBeVisible();
  await expect(ada.locator('[data-part="letter"]')).toHaveText('A');
  await expect(
    page.getByRole('button', { name: BEN.name, exact: true }).locator('svg[data-avatar="full"]'),
  ).toBeVisible();
  const seen = await page.evaluate(() => (window as unknown as { __avatars: string[] }).__avatars);
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.filter((s) => s !== 'full')).toEqual([]);

  await ada.click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  await expect(page.locator('svg[data-avatar="bust"]').first()).toBeVisible();
});

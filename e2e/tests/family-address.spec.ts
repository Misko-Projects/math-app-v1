import { expect, test } from '@playwright/test';
import { openParentArea, TABLET_STATE } from '../fixtures/family';

test.use({ serviceWorkers: 'block', storageState: TABLET_STATE });

test('a parent sees the same address beside the code and in both ways to join', async ({
  page,
}) => {
  // Keep the shared E2E server in single-family mode. The Workers tests exercise host routing.
  await page.route('**/api/health', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), familyAddressing: true } });
  });
  await openParentArea(page);
  const address = page.getByText(new URL(page.url()).origin, { exact: true });
  await page.getByRole('link', { name: 'Family and this device' }).click();
  await page.getByRole('button', { name: 'Pair a new device' }).click();
  await expect(page.getByTestId('pair-code')).toBeVisible();
  await expect(address).toBeInViewport();

  await page.goto('/join');
  await expect(page.getByLabel('Pairing code')).toBeVisible();
  await expect(address).toBeInViewport();
  await page.getByRole('button', { name: 'Use the parent passphrase instead' }).click();
  await expect(page.getByLabel('Parent passphrase')).toBeVisible();
  await expect(address).toBeInViewport();
});

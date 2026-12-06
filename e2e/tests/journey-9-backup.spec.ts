import { expect, type Page, test } from '@playwright/test';
import { seedEvents, seedLocalChild } from '../fixtures/localChild';
import { playedWeeks } from '../fixtures/parentSeed';
import { contentVersion } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { expectNoAxeViolations } from '../support/axe';
import { giveStubToken, openStubbedParentArea, stubParentServer } from '../support/parentGateStub';

// Golden journey 9 (09 §3): backup. A two-child family with weeks of play and changed settings
// saves a backup through the real button, the browser's data is wiped, and the backup is restored
// through the real button: the same island, skills, weekly goals and settings come back
// (projections compared, and what the parent pages show). The wiped device starts as a new local
// family, so the restore moves the file into it (the dialog says so). The children are local to
// this browser and the PIN check is stubbed: no pairing.

const ADA = { id: '019c0000-0000-7000-8000-0000000009a1', name: 'Ada', grade: 'K' as const };
const BEN = { id: '019c0000-0000-7000-8000-0000000009b2', name: 'Ben', grade: '2' as const };

/** The rows a restore must bring back: every projection and every settings value. */
async function state(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ projections: Record<string, unknown>; settings: Record<string, unknown> }>(
        (resolve, reject) => {
          const open = indexedDB.open('number-island');
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction(['projections', 'settings'], 'readonly');
            const p = tx.objectStore('projections').getAll();
            const s = tx.objectStore('settings').getAll();
            tx.oncomplete = () => {
              db.close();
              resolve({
                projections: Object.fromEntries(
                  (p.result as { key: string; data: unknown }[]).map((r) => [r.key, r.data]),
                ),
                settings: Object.fromEntries(
                  (s.result as { key: string; value: unknown }[]).map((r) => [r.key, r.value]),
                ),
              });
            };
          };
        },
      ),
  );
}

/** No sideways scroll and ≥ 44 px controls at the four sizes (inline links exempt, WCAG 2.5.8). */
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
      .locator('main a, main button, main select, main input, nav a, header button')
      .evaluateAll((els) =>
        els
          .filter((el) => !el.closest('p') && !el.classList.contains('sr-only'))
          .map((el) => ({ r: el.getBoundingClientRect(), t: el.textContent?.trim() || el.id }))
          .filter(({ r }) => r.width > 0 && Math.min(r.width, r.height) < 44)
          .map(({ r, t }) => `${t} ${Math.round(r.width)}×${Math.round(r.height)}`),
      );
    expect(small, `${what} ${w}×${h}: touch targets ≥ 44 px`).toEqual([]);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

async function settingsShow(page: Page, name: string, session: string, goal: string) {
  await page.getByRole('navigation').getByRole('link', { name: 'Settings', exact: true }).click();
  const picker = page.getByRole('group', { name: 'Whose settings' });
  if (await picker.isVisible()) await picker.getByText(name, { exact: true }).click();
  await expect(page.getByRole('heading', { name: `For ${name}` })).toBeVisible();
  await expect(page.getByLabel('Session length')).toHaveValue(session);
  await expect(page.getByLabel('Shells in the jar each week')).toHaveValue(goal);
}

test('golden journey 9: save a backup, wipe the device, restore it: the same family comes back', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'android-tablet', 'a tablet journey');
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
    [
      ...playedWeeks({ id: ADA.id, skills: ['CNT.03', 'CNT.05'] }, now, { seed: 3, weeks: 3 }),
      ...playedWeeks({ id: BEN.id, skills: ['ADD.02', 'CMP.01'] }, now, { seed: 5, weeks: 3 }),
    ].sort((a, b) => a.ts - b.ts),
    contentVersion(),
  );
  await openStubbedParentArea(page);

  await test.step('settings changed through the Settings page', async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Settings', exact: true }).click();
    await page
      .getByRole('group', { name: 'Whose settings' })
      .getByText('Ada', { exact: true })
      .click();
    await page.getByLabel('Session length').selectOption('20');
    await expect(page.getByText('Saved: session length.').first()).toBeAttached();
    await page
      .getByRole('group', { name: 'Whose settings' })
      .getByText('Ben', { exact: true })
      .click();
    await expect(page.getByRole('heading', { name: 'For Ben' })).toBeVisible();
    await page.getByLabel('Shells in the jar each week').selectOption('8');
    await expect(page.getByText('Saved: weekly goal.').first()).toBeAttached();
    await page.getByRole('switch', { name: 'Quiet hours' }).click();
    await expect(page.getByLabel('From')).toBeVisible();
    await expectNoAxeViolations(page, 'Settings');
    await fits(page, 'Settings');
    await page.getByRole('switch', { name: 'Quiet hours' }).click();
    await expect(page.getByText('Saved: quiet hours.').first()).toBeAttached();
  });

  await test.step('Family and this device: devices (stubbed list), the Remove dialog', async () => {
    const mine = await page.evaluate(
      () =>
        new Promise<string>((resolve, reject) => {
          const open = indexedDB.open('number-island');
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const get = open.result.transaction('device').objectStore('device').get('device');
            get.onsuccess = () => {
              open.result.close();
              resolve((get.result as { deviceId: string }).deviceId);
            };
          };
        }),
    );
    await page.route('**/api/devices', (route) =>
      route.fulfill({
        json: {
          devices: [
            {
              id: mine,
              name: 'Living room iPad',
              createdAt: now - 9e8,
              lastSeenAt: now,
              revokedAt: null,
            },
            {
              id: '019c0000-0000-7000-8000-0000000009d2',
              name: 'Kitchen tablet',
              createdAt: now - 5e8,
              lastSeenAt: now - 2e8,
              revokedAt: null,
            },
          ],
        },
      }),
    );
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Family and this device' })
      .click();
    await expect(page.getByRole('button', { name: 'Remove Kitchen tablet' })).toBeVisible();
    await expect(
      page.getByRole('list', { name: 'Paired devices' }).getByText('This device', { exact: true }),
    ).toBeVisible();
    await expectNoAxeViolations(page, 'Family and this device');
    await fits(page, 'Family and this device');
    const remove = page.getByRole('button', { name: 'Remove Kitchen tablet' });
    await remove.click();
    const dialog = page.getByRole('dialog', { name: 'Remove Kitchen tablet from your family?' });
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await expectNoAxeViolations(page, 'Family and this device: the Remove dialog');
    await fits(page, 'the Remove dialog');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(remove).toBeFocused();
  });

  const before = await state(page);
  expect(Object.keys(before.projections)).toEqual(
    expect.arrayContaining([`skills:${ADA.id}`, `skills:${BEN.id}`, 'island', 'goals']),
  );
  const path = testInfo.outputPath('backup.json');

  await test.step('save a backup file through the real button', async () => {
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Family and this device' })
      .click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save a backup file' }).click();
    await (await download).saveAs(path);
  });

  await test.step('wipe this browser’s data', async () => {
    // Off the app (no open connection holds the database), then delete it.
    await page.goto('/api/health');
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const req = indexedDB.deleteDatabase('number-island');
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
          req.onblocked = () => reject(new Error('blocked'));
        }),
    );
    await page.evaluate(() => localStorage.clear());
    await page.goto('/');
    await expect(page).toHaveURL(/\/welcome$/);
    await giveStubToken(page);
  });

  await test.step('restore through the real button and its confirmation', async () => {
    await openStubbedParentArea(page);
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Family and this device' })
      .click();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Restore from a backup file' }).click();
    await (await chooser).setFiles(path);
    const dialog = page.getByRole('dialog', { name: 'Restore this backup?' });
    await expect(dialog).toContainText('with Ada and Ben');
    await expect(dialog).toContainText('This file comes from a different family.');
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await expectNoAxeViolations(page, 'Family and this device: the restore dialog');
    await fits(page, 'the restore dialog');
    await dialog.getByRole('button', { name: 'Restore' }).click();
    await expect(page.getByText(/^Backup restored: [\d,]+ new records of play/)).toBeVisible();
  });

  await test.step('the same island, skills, goals and settings', async () => {
    await expect.poll(async () => (await state(page)).projections).toEqual(before.projections);
    expect((await state(page)).settings).toEqual(before.settings);
    await settingsShow(page, 'Ada', '20', '5');
    await settingsShow(page, 'Ben', '15', '8');
    await page.getByRole('navigation').getByRole('link', { name: 'Skills', exact: true }).click();
    await expect(page.getByRole('heading', { name: /’s skills by area$/ })).toBeVisible();
  });
  expect(errors).toEqual([]);
});

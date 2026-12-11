import { expect, type Page, test } from '@playwright/test';
import { localEvents, seedEvents, seedLocalChild } from '../fixtures/localChild';
import { playedWeeks } from '../fixtures/parentSeed';
import { allRightDays, contentVersion } from '../fixtures/placementMirror';
import {
  answerProbe,
  canAnswer,
  openChild,
  placementScreen,
  skipProbe,
  startSorting,
} from '../fixtures/placementPlay';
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
    await expect(page.getByLabel('From', { exact: true })).toBeVisible();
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

// Start placement again (06 §3 Settings, #23 slice 5): the same two-child family with weeks of
// play. The parent starts Ada's placement again from Settings; Ada's next play is the adventure
// (its earlier days written by the same engine in Node, as journey 3 does, the last one tapped in
// the real widgets), with no first-run step again; the island is as it was.
test('start placement again from Settings: the child plays the adventure, the island stays', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'android-tablet', 'a tablet journey');
  test.setTimeout(120_000);
  const START = new Date('2026-12-01T09:00:00').getTime();
  const DAY = 86_400_000;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: START });
  await quietNarration(page);
  await stubParentServer(page);
  await seedLocalChild(page, ADA, BEN);
  await giveStubToken(page);
  await seedEvents(
    page,
    [
      ...playedWeeks({ id: ADA.id, skills: ['CNT.03', 'CNT.05'] }, START, { seed: 3, weeks: 3 }),
      ...playedWeeks({ id: BEN.id, skills: ['ADD.02', 'CMP.01'] }, START, { seed: 5, weeks: 3 }),
    ].sort((a, b) => a.ts - b.ts),
    contentVersion(),
  );
  await openStubbedParentArea(page);
  const before = (await state(page)).projections;

  await test.step('Settings: the row, the confirmation (axe), one event, then the row waits', async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Settings', exact: true }).click();
    await page
      .getByRole('group', { name: 'Whose settings' })
      .getByText('Ada', { exact: true })
      .click();
    const row = page.getByTestId('placement-row');
    await expect(row).toHaveText(
      'Ada has not done the placement adventure yet. The game started from kindergarten.',
    );
    await page.getByRole('button', { name: 'Start placement again' }).click();
    const dialog = page.getByRole('dialog', { name: 'Start placement again for Ada?' });
    await expect(dialog).toContainText('This cannot be undone.');
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await expectNoAxeViolations(page, 'Settings: the start placement again dialog');
    await dialog.getByRole('button', { name: 'Start again' }).click();
    await expect(row).toHaveText('Placement starts again the next time Ada plays.');
    await expect(page.getByRole('button', { name: 'Start placement again' })).toHaveCount(0);
    const resets = (await localEvents(page)).filter((e) => e.type === 'placement.reset');
    expect(resets).toHaveLength(1);
    await page.getByRole('navigation').getByRole('link', { name: 'Skills', exact: true }).click();
    await expect(page.getByTestId('placement-started')).toContainText('Placement started again on');
    await page.getByRole('button', { name: 'Back to the island' }).click();
  });

  await test.step('Ada’s next play is the adventure, to its end, with no first-run step again', async () => {
    const reset = (await localEvents(page)).find((e) => e.type === 'placement.reset');
    const resetId = (reset?.payload as { resetId?: string } | undefined)?.resetId;
    expect(resetId).toBeTruthy();
    const placementId = `adventure:${ADA.id.toLowerCase()}:${resetId}`;
    // The earlier days by the engine (every answer right); the last day is tapped below.
    const opts = { childId: ADA.id, grade: 'K' as const, advanced: false, placementId };
    let days = 1;
    while (!allRightDays({ ...opts, days, start: START + DAY }).done) days += 1;
    const earlier = allRightDays({ ...opts, days: days - 1, start: START + DAY });
    await seedEvents(page, earlier.events, contentVersion());
    await page.clock.setSystemTime(START + days * DAY);
    await page.reload();
    await openChild(page, ADA.name);
    let screen = await placementScreen(page);
    if (screen === 'invite') {
      await startSorting(page);
      screen = await placementScreen(page);
    }
    while (screen === 'probe') {
      if (await canAnswer(page)) await answerProbe(page);
      else await skipProbe(page);
      screen = await placementScreen(page);
    }
    expect(screen).toBe('done');
    const done = (await localEvents(page)).filter(
      (e) => e.type === 'placement.completed' && e.payload.placementId === placementId,
    );
    expect(done).toHaveLength(1);
    // Not a newcomer: no first build after the boxes, straight to the island.
    await expect(page.getByRole('button', { name: "Let's build!" })).toHaveCount(0);
    await page.getByRole('button', { name: 'Go to the island' }).click();
    await expect(page.getByTestId('child-home')).toBeVisible();
  });

  await test.step('the island, the collection’s friends and pieces, and the goals are as they were', async () => {
    const after = (await state(page)).projections as Record<string, Record<string, unknown>>;
    const was = before as Record<string, Record<string, unknown>>;
    // The days Ada played count toward the weekly event as any play does; nothing else moves.
    const played = (s: Record<string, unknown> | undefined) => {
      const {
        _lastPlayDay: _d,
        festival,
        ...rest
      } = (s ?? {}) as Record<string, unknown> & {
        festival?: Record<string, unknown>;
      };
      const { daysOfPlaySinceLast: _n, ...event } = festival ?? {};
      return { ...rest, festival: event };
    };
    expect(played(after.island)).toEqual(played(was.island));
    expect(after.goals).toEqual(was.goals);
    expect(after.collection?.residents).toEqual(was.collection?.residents);
    expect(after.collection?.decorOwned).toEqual(was.collection?.decorOwned);
    expect(after.collection?.outfitsUnlocked).toEqual(was.collection?.outfitsUnlocked);
  });
  expect(errors).toEqual([]);
});

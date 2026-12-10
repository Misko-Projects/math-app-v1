// Play helpers for golden journey 7a (AI feedback on and off): a child kept on this tablet only,
// and wrong answers on whatever the practice pier asks, until the helper speaks or the
// deterministic feedback shows.
import { expect, type Page } from '@playwright/test';

export interface TabletChild {
  id: string;
  name: string;
  grade: 'K' | '1' | '2' | '3';
}

/**
 * Writes children into this tablet's database only, ready to play (character made, no placement).
 * Cut `/api/sync` first: they must never reach the family on the server.
 */
export async function seedTabletChildren(page: Page, kids: readonly TabletChild[]): Promise<void> {
  await page.evaluate(
    (children) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('number-island');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(['device', 'profiles'], 'readwrite');
          tx.onerror = () => reject(tx.error);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          const device = tx.objectStore('device').get('device');
          device.onsuccess = () => {
            const now = Date.now();
            children.forEach((c, i) => {
              tx.objectStore('profiles').put({
                id: c.id,
                familyId: (device.result as { familyId: string }).familyId,
                name: c.name,
                birthYear: new Date().getFullYear() - 6,
                grade: c.grade,
                advanced: false,
                avatar: {
                  skinTone: 's03',
                  faceShape: 'round',
                  hairStyle: 'short',
                  hairColor: 'brown',
                  eyeShape: 'round',
                  eyeColor: 'brown',
                  eyebrows: 'soft',
                  glasses: null,
                  freckles: false,
                  beautyMark: false,
                  top: 'tee',
                  topColor: 'blue',
                  bottom: 'shorts',
                  bottomColor: 'green',
                  shoes: 'sneakers',
                  shoesColor: 'red',
                  hat: null,
                  accessory: null,
                  buddy: 'nib',
                },
                picturePasswordHash: null,
                guide: 'shelly',
                avatarMade: true,
                skipPlacement: true,
                createdAt: now + i,
                updatedAt: now + i,
              });
            });
          };
        };
      }),
    kids,
  );
}

/** This tablet's device token (to call the API as the tablet does). */
export async function tabletToken(page: Page): Promise<string> {
  return page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('number-island');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const get = open.result.transaction('device').objectStore('device').get('device');
          get.onsuccess = () => {
            resolve((get.result as { deviceToken: string }).deviceToken);
            open.result.close();
          };
        };
      }),
  );
}

/** The family settings document this tablet holds. */
export async function tabletFamilySettings(
  page: Page,
): Promise<{ key: string; value: Record<string, unknown>; updatedAt: number }> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('number-island');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const get = open.result.transaction('settings').objectStore('settings').get('family');
          get.onsuccess = () => {
            resolve(get.result);
            open.result.close();
          };
        };
      }),
  );
}

export type PierScreen = 'helper' | 'home' | 'summary' | 'feedback' | 'answer' | 'turn';

/** What the screen shows once it has settled. */
export async function pierScreen(page: Page): Promise<PierScreen> {
  let screen: PierScreen | null = null;
  await expect(async () => {
    const playMore = page.getByRole('button', { name: 'Play more', exact: true });
    if (await playMore.isVisible()) {
      await playMore.click();
      throw new Error('checked in');
    }
    screen = await page.evaluate(() => {
      if (document.querySelector('[data-testid="ai-helper"]')) return 'helper';
      if (document.querySelector('[data-testid="child-home"]')) return 'home';
      if (document.querySelector('[data-testid="pier-summary"]')) return 'summary';
      const phase = document.querySelector('[data-testid="pier"]')?.getAttribute('data-phase');
      return phase === 'feedback' || phase === 'answer' || phase === 'turn' ? phase : null;
    });
    if (screen === null) throw new Error('still playing');
  }).toPass({ timeout: 20_000 });
  return screen as unknown as PierScreen;
}

/**
 * Answers the item on screen wrong with a number or a choice (what the helper is asked about);
 * false when the item takes neither.
 */
export async function answerWrong(page: Page): Promise<boolean> {
  const stage = page.getByTestId('pier-stage');
  await stage.locator('.ni-widget').waitFor();
  const choices = stage.getByRole('group', { name: 'Pick one' }).getByRole('button');
  await expect(async () => {
    const ready = (await choices.count()) > 1 || (await stage.locator('.ni-pad__key').count()) > 0;
    const other = (await stage.locator('.ni-widget').getAttribute('data-format')) ?? '';
    if (!ready && !other) throw new Error('no controls yet');
  }).toPass({ timeout: 10_000 });
  if ((await choices.count()) > 1) {
    await choices.last().click();
    return true;
  }
  // A number chart ("What number comes next?"): its first cell, the lowest, never comes next.
  const chart = stage.getByRole('group', { name: 'Number chart' });
  if ((await chart.count()) > 0) {
    await chart.getByRole('button').first().click({ timeout: 10_000 });
    const check = page.getByRole('button', { name: 'Check', exact: true });
    if ((await check.count()) > 0 && (await check.first().isEnabled())) await check.first().click();
    return true;
  }
  const nine = stage.locator('.ni-pad__key[aria-label="9"]');
  if ((await nine.count()) > 0) {
    await nine.click();
    await nine.click();
    await stage
      .getByRole('button', { name: /^(Check|Done|OK|Go)$/ })
      .last()
      .click();
    return true;
  }
  return false;
}

/** Starts the child's first request at the practice pier. */
export async function startRequest(page: Page, child: string): Promise<void> {
  await page.goto('/');
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: child, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  await page.getByTestId('requests').locator('[data-request]').first().click();
  await expect(page.getByTestId('pier')).toBeVisible();
}

/**
 * Plays wrong answers until `done` says the screen is what the journey waits for. An item that
 * takes no number or choice starts the next request.
 */
export async function playWrongUntil(
  page: Page,
  child: string,
  done: (screen: PierScreen) => Promise<boolean>,
): Promise<void> {
  await startRequest(page, child);
  for (let step = 0; step < 40; step += 1) {
    const screen = await pierScreen(page);
    if (await done(screen)) return;
    if (screen === 'home' || screen === 'summary') {
      await startRequest(page, child);
      continue;
    }
    if (screen === 'helper')
      throw new Error('the helper showed where the journey did not expect it');
    if (screen === 'feedback') {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      continue;
    }
    if (!(await answerWrong(page))) await startRequest(page, child);
  }
  throw new Error('the journey never reached the screen it waits for');
}

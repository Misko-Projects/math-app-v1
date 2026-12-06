// The parent gate on a device that never paired, for specs that must not pair (pairing is
// rate-limited per IP, 08 §2). It stands in for three island-server routes, and nothing else:
//
// - `POST /api/auth/pin` (08 §3, `parent/gate.ts verifyPin`): answers as if the PIN were right,
//   with the 10-minute parent session. The real check, its rate limit and a wrong PIN are covered
//   end to end by `e2e/tests/parent-gate.spec.ts`, on a paired device.
// - `POST /api/auth/logout`: answers ok, so Lock and Sign out see the session end.
// - `POST /api/sync` (08 §4, `data/sync.ts`): unreachable, so the stub token is never sent to the
//   real server (which would revoke it) and everything stays in this browser, as offline play does.
//
// The device gets a token so the gate asks for the PIN at all (`not_paired` otherwise). Call
// `openStubbedParentArea` once the app is loaded (after `seedLocalChild`).

import { expect, type Page } from '@playwright/test';
import { E2E_FAMILY, holdFor } from '../fixtures/family';

const PARENT_SESSION_MS = 10 * 60_000;

/** Routes the three server calls above; call before the app first syncs (before seeding). */
export async function stubParentServer(page: Page): Promise<void> {
  await page.route('**/api/sync', (route) => route.abort('internetdisconnected'));
  await page.route('**/api/auth/pin', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ expiresAt: Date.now() + PARENT_SESSION_MS }),
    }),
  );
  await page.route('**/api/auth/logout', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }),
  );
}

/** Gives this unpaired device a token, so the gate offers the PIN pad. */
export async function giveStubToken(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('number-island');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(['device'], 'readwrite');
          const store = tx.objectStore('device');
          const get = store.get('device');
          get.onsuccess = () => store.put({ ...get.result, deviceToken: 'e2e-stub-device-token' });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
}

/**
 * Opens the parent area through the real gate UI (hold, PIN pad) against the stubbed PIN check.
 * On a page that runs on Playwright's clock, the 2 s hold is played on that clock.
 */
export async function openStubbedParentArea(
  page: Page,
  opts: { pageClock?: boolean } = {},
): Promise<void> {
  await page.goto('/parent');
  await expect(page.getByRole('heading', { name: 'Grown-ups only' })).toBeVisible();
  const gate = page.getByRole('button', { name: 'Grown-ups: press and hold for 2 seconds' });
  if (opts.pageClock) {
    const box = await gate.boundingBox();
    if (!box) throw new Error('no gate button');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.clock.runFor(2300);
    await page.mouse.up();
  } else {
    await holdFor(page, gate);
  }
  await expect(page.getByText('Enter your parent PIN')).toBeVisible();
  for (const d of E2E_FAMILY.pin) await page.getByRole('button', { name: d, exact: true }).click();
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
}

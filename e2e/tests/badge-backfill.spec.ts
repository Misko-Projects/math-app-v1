import { expect, type Page, test } from '@playwright/test';
import { localEvents, seedLocalChild, seedLocalEvents } from '../fixtures/localChild';
import { skillIds } from '../fixtures/placementMirror';

// #23: badges owed in bulk (a parent marked 60 skills as learned; a new tablet's first sync can
// owe more) never delay the island's first plan. The island writes them only once its first
// requests are on screen, in small chunks: the first badge is written after the first request
// shows, and then all 60 arrive. The child is local to this browser (no pairing). Nothing here
// asserts elapsed time; the order is read from the log's timestamps.

const CHILD = { id: '019c0000-0000-7000-8000-00000000b123', name: 'Tali', grade: 'K' as const };
const OWED = 60;

/** Drops the child's cached learner row and reopens the app, which refolds it from the log. */
async function dropLearnerRow(page: Page, childId: string) {
  await page.evaluate(
    (id) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('number-island');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(['projections'], 'readwrite');
          tx.onerror = () => reject(tx.error);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.objectStore('projections').delete(`skills:${id.toLowerCase()}`);
        };
      }),
    childId,
  );
  await page.goto('/');
  await expect(page.getByTestId('tap-to-start')).toBeVisible();
}

test('60 owed badges arrive after the first requests are on screen, each once', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'android-tablet', 'one device is enough');
  test.setTimeout(60_000);
  await page.route('**/audio/manifest.json', (route) => route.abort());
  // The moment the first request is in the document, on the page's own clock (the log's `ts`).
  await page.addInitScript(() => {
    const w = window as unknown as { __firstRequestAt?: number };
    new MutationObserver((_, observer) => {
      if (document.querySelector('[data-testid="requests"] [data-request]')) {
        w.__firstRequestAt ??= Date.now();
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await seedLocalChild(page, CHILD);
  const marked = skillIds()
    .filter((id) => id !== 'ADD.02')
    .slice(0, OWED);
  await seedLocalEvents(
    page,
    marked.map((skillId) => ({
      type: 'skill.override',
      childId: CHILD.id,
      payload: { skillId, to: 'mastered' },
    })),
  );
  await dropLearnerRow(page, CHILD.id);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('requests').locator('[data-request]').first()).toBeVisible();

  const badges = async () =>
    (await localEvents(page)).filter(
      (e) => e.type === 'collection.unlocked' && e.payload.kind === 'badge',
    );
  await expect.poll(async () => (await badges()).length, { timeout: 30_000 }).toBe(OWED);
  const shownAt = await page.evaluate(
    () => (window as unknown as { __firstRequestAt?: number }).__firstRequestAt,
  );
  expect(shownAt).toBeDefined();
  const written = await badges();
  expect(Math.min(...written.map((e) => e.ts))).toBeGreaterThanOrEqual(shownAt as number);
  expect(new Set(written.map((e) => e.payload.id)).size).toBe(OWED);
  expect([...new Set(written.map((e) => e.payload.id))].sort()).toEqual([...marked].sort());
});

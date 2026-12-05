import { expect, type Page, test } from '@playwright/test';
import {
  localEvents,
  type SeedEvent,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { quietNarration } from '../fixtures/quietNarration';
import { ADA, BEN, sharedIslandEvents } from '../fixtures/sharedIsland';
import { ANSWER } from '../fixtures/workshopPlay';

// #25 slice 3, the weekly island event: the family of two (Ada, K, on this tablet; Ben, grade 2,
// on his) is on the island's first event, Lantern Night, after seven days of play. Eight of its
// ten items are done between them. Ada opens the sign, plays a turn of the two items left (mixed
// review, through the real question screen), and the tenth ends the event: her turn goes back to
// the event's picture, now its end, with one big button home. The reward pieces are in Decorate,
// once. The child is local to this browser (no pairing); Ben's items come from another tablet.

const DAY = 86_400;

/** The family's decor counts, from the cached collection projection. */
const decorOwned = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Record<string, number>>((resolve, reject) => {
        const open = indexedDB.open('number-island');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const req = open.result
            .transaction('projections', 'readonly')
            .objectStore('projections')
            .get('collection');
          req.onsuccess = () => {
            open.result.close();
            resolve(req.result?.data?.decorOwned ?? {});
          };
          req.onerror = () => reject(req.error);
        };
      }),
  );
const OTHER_TABLET = '019c0000-0000-7000-8000-00000000e3d2';
const days: SeedEvent[] = Array.from({ length: 7 }, (_, d) => ({
  type: 'session.started',
  childId: d % 2 ? BEN.id : ADA.id,
  payload: { sessionId: `seed-${d}`, budgetMinutes: 20, trigger: 'child' },
  at: 200 + d * DAY,
}));
const T = 200 + 6 * DAY + 100;
const event: SeedEvent[] = [
  {
    type: 'festival.started',
    childId: ADA.id,
    payload: { festivalId: 'lantern-night', kind: 'festival', occurrence: 1 },
    at: T,
  },
  ...[ADA, BEN, BEN, ADA, BEN, ADA, BEN, BEN].map((c, i) => ({
    type: 'festival.item',
    childId: c.id,
    payload: { festivalId: 'lantern-night', occurrence: 1, itemId: `earlier-${i}` },
    at: T + 1 + i,
    ...(c === BEN ? { deviceId: OTHER_TABLET } : {}),
  })),
];

test('a turn of the weekly event: the last two items end it, and the reward is the family’s', async ({
  page,
}) => {
  await quietNarration(page);
  await seedLocalChild(page, ADA, BEN);
  await seedLocalEvents(page, [...sharedIslandEvents, ...days, ...event]);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: ADA.name, exact: true }).click();
  const arrival = page.getByTestId('arrival');
  await expect(async () => {
    if ((await arrival.count()) > 0) await arrival.getByRole('button').first().click();
    await expect(arrival).toHaveCount(0, { timeout: 1000 });
  }).toPass();

  // The sign leads the column: eight of ten, as one picture with a spoken name.
  const sign = page.getByTestId('festival-sign');
  await expect(sign).toHaveAttribute('data-done', '8');
  await expect(sign).toHaveAccessibleName('Something special is happening on the island!');
  await sign.click();
  const scene = page.getByTestId('festival-scene');
  await expect(scene).toHaveAttribute('data-state', 'on');
  await expect(scene.getByTestId('festival-coop')).toHaveAttribute('data-done', '8');
  const seeded = (await localEvents(page)).length;
  const before = await decorOwned(page);
  await scene.getByRole('button', { name: /help/i }).click();

  // Two items, answered in the real widget; each one is the family's.
  const pier = page.getByTestId('pier');
  const stage = page.getByTestId('pier-stage');
  for (let i = 0; i < 2; i += 1) {
    await expect(pier).toHaveAttribute('data-phase', 'answer', { timeout: 10_000 });
    // The review mixes formats: answered in whichever of the known widgets shows.
    await expect(
      stage.locator('.ni-hc, .ni-ord, [role="group"][aria-label="Look at the picture"]').first(),
    ).toBeVisible();
    const format = await stage.evaluate((el) =>
      el.querySelector('.ni-hc')
        ? 'hundred-chart'
        : el.querySelector('.ni-ord')
          ? 'order'
          : el.querySelector('[role="group"][aria-label="Look at the picture"]')
            ? 'tap-count'
            : 'unknown',
    );
    const answer = ANSWER[format];
    if (!answer) throw new Error(`no answer for this item (${format})`);
    await answer(stage);
    await stage.getByRole('button', { name: 'Check' }).click();
    await expect(pier).toHaveAttribute('data-phase', 'feedback');
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }

  // The turn's own summary, then the tenth's end: back to the event's picture, now its end, with
  // one big button home.
  await page.getByTestId('pier-summary').getByRole('button', { name: 'Okay!' }).click();
  await expect(scene).toHaveAttribute('data-state', 'done', { timeout: 10_000 });
  const okay = scene.getByRole('button', { name: 'Okay!' });
  await expect(okay).toBeVisible();
  const log = await localEvents(page);
  const written = log.slice(seeded);
  const items = log.filter((e) => e.type === 'festival.item');
  expect(items).toHaveLength(10);
  expect(items.slice(-2).map((e) => e.childId)).toEqual([ADA.id, ADA.id]);
  expect(log.filter((e) => e.type === 'festival.completed')).toHaveLength(1);
  for (const type of ['request.accepted', 'request.completed', 'material.produced'])
    expect(written.filter((e) => e.type === type)).toHaveLength(0);
  await okay.click();

  // Home: no sign and no second end card (Ada saw the end). The reward is the family's, one more
  // of each piece for Decorate's tray (which opens for Ada once she has helped a friend today).
  await expect(page.getByTestId('requests')).toBeVisible();
  await expect(sign).toHaveCount(0);
  await expect(page.getByTestId('festival-done-moment')).toHaveCount(0);
  const after = await decorOwned(page);
  expect({
    string: (after['lantern-string'] ?? 0) - (before['lantern-string'] ?? 0),
    lanterns: (after['paper-lanterns'] ?? 0) - (before['paper-lanterns'] ?? 0),
  }).toEqual({ string: 1, lanterns: 1 });
});

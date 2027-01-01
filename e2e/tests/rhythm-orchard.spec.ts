import { expect, type Locator, type Page, test } from '@playwright/test';
import { enterNumber, lastAttempt } from '../fixtures/dockPlay';
import {
  type LocalEvent,
  localEvents,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { attemptItem, pastAttempt, skillIds } from '../fixtures/placementMirror';
import { touchAgain, waiting } from '../fixtures/workshopPlay';

// #33, the Rhythm Orchard (W12): a kindergartner whose every skill but one fact-fluency skill
// (ADD.02, add and subtract within 5) a parent marked mastered, and whose placement assumed
// ADD.02 (practiced, not yet fluent: 04 §6.5), gets the orchard's request once the orchard
// stands (a kindergarten request: 7 fruit, the shortest, so the spec stays under 30 s on CI;
// its 45 s timeout is a margin for a loaded runner). The family's first
// home stands with its Pebbling, so the first shore is open, and the orchard (2×2) stands on it.
// ADD.02 was met before (one earlier practice try), so the request is practice.
//
// The first item waits a long minute unanswered: nothing on the band changes (the tree, the fruit,
// its beat, the tray), and nothing is recorded. Each number item is then answered blind first (99
// on a pad, the first tile otherwise): when that is wrong, the fruit stays on the tree and the tray
// keeps its count; then right (the item's own answer, known from the logged try): the fruit is
// picked into the basket and the tray's next place is set. At the end the fruit goes to the
// Storehouse, as the request recorded it. The break offer is declined.
//
// The child is local to this browser (no pairing). The spec learns each item from the attempt the
// app logged (template, seed, params), never from the page. Time: Playwright's clock; nothing
// waits on or asserts elapsed real time.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e312', name: 'Oren', grade: 'K' as const };
const SKILL = 'ADD.02';
const NUMBER_FORMATS = new Set(['number-pad', 'numeral-pick']);

const of = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

/** Drops a child's cached learner row (`skills:<id>`) and reopens the app, which refolds it. */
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

/**
 * A first try that is wrong unless the answer happens to be what it enters: 99 tapped on the pad
 * (a new item's pad is empty, so nothing is cleared first), else the first tile.
 */
async function answerBlind(stage: Locator, format: string) {
  if (format === 'number-pad')
    for (const digit of '99')
      await stage.locator(`.ni-pad .ni-pad__key[data-key="${digit}"]`).click();
  else
    await stage
      .locator('.ni-widget button:not([disabled])')
      .filter({ hasNotText: /Check|Help me/ })
      .first()
      .click();
}

test('a kindergartner plays a Rhythm Orchard request: a long wait changes nothing, wrong and right answers, the fruit goes to the Storehouse', async ({
  page,
}) => {
  // About 248 seeded skills (every one but ADD.02 overridden) and a whole request: 34-40 s in CI on main.
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/audio/manifest.json', (route) => route.abort());
  await page.clock.install();
  await seedLocalChild(page, CHILD);
  await seedLocalEvents(page, [
    // The first home and its Pebbling: the first shore (ring 1) opens.
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'shell-cottage', buildingId: 'shell-cottage', plot: [3, 4] },
    },
    {
      type: 'resident.arrived',
      childId: CHILD.id,
      payload: { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
    },
    ...skillIds()
      .filter((id) => id !== SKILL)
      .map((skillId) => ({
        type: 'skill.override',
        childId: CHILD.id,
        payload: { skillId, to: 'mastered' },
      })),
    pastAttempt(CHILD.id, 'ADD.02.t1', 0),
    {
      type: 'placement.completed',
      childId: CHILD.id,
      payload: {
        placementId: 'e2e-w12',
        strand: null,
        posterior: { [SKILL]: 0.9 },
        assumed: [SKILL],
        items: 3,
        reason: 'budget',
      },
    },
    // After the overrides: the orchard's rule (a fact-fluency skill practiced) holds, on the
    // first shore's land ([1, 2] to [2, 3]).
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'rhythm-orchard', buildingId: 'rhythm-orchard', plot: [1, 2] },
    },
  ]);
  // The child's learner row was cached when the app first opened (an empty log): dropped, so the
  // next open folds the seeded overrides, the try and the placement into it.
  await dropLearnerRow(page, CHILD.id);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  // The orchard stands on the island (not in the sea).
  await expect(page.locator('[data-building="rhythm-orchard"][data-plot="1,2"]')).toBeVisible();
  for (const plot of ['1,2', '2,2', '1,3', '2,3'])
    await expect(page.locator(`[data-terrain][data-plot="${plot}"]`), plot).toHaveCount(1);

  // The orchard's requests: each asks for fruit, its one product, and nothing else, and its card
  // names the job (#363), then the orchard as the place it is played (#34).
  const requests = page.getByTestId('requests').locator('[data-request]');
  await expect(requests.first()).toBeVisible();
  const labels = await requests.evaluateAll((els) =>
    els.map((e) => e.getAttribute('aria-label') ?? ''),
  );
  expect(labels.length).toBeGreaterThan(0);
  for (const label of labels) expect(label).toMatch(/\? fruit \S.* Rhythm Orchard$/);
  const pictures = await requests
    .locator('[data-picture]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-picture')));
  expect([...new Set(pictures)]).toEqual(['material/fruit']);
  const request = requests.first();
  const picked = await request.getAttribute('data-request');
  await request.click();
  await expect(page).toHaveURL(/\/workshop\/rhythm-orchard$/);
  const pier = page.getByTestId('pier');
  await expect(pier).toHaveAttribute('data-workshop', 'rhythm-orchard');

  const stage = page.getByTestId('pier-stage');
  const cue = page.getByTestId('pier-cue');
  const tray = page.getByTestId('orchard-tray');
  const tree = page.getByTestId('orchard-moment');
  const said = page.getByTestId('orchard-said');
  const places = await tray.locator('[data-fruit-slot]').count();
  expect(places).toBeGreaterThan(1);
  const check = async () => {
    await page.clock.fastForward(1500);
    await touchAgain(stage);
    const button = stage.getByRole('button', { name: 'Check' });
    if ((await button.count()) > 0 && (await button.isEnabled())) await button.click();
  };
  /** After a wrong try: the hint's picture closed, and the widget taking input again. */
  const readyToAnswer = async () => {
    const picture = page.getByRole('dialog', { name: 'A picture to help you' });
    for (let i = 0; i < 20; i += 1) {
      if (await picture.isVisible()) await picture.getByRole('button', { name: 'Okay!' }).click();
      else if ((await stage.locator('.ni-widget').count()) > 0) return;
      await page.clock.runFor(500);
    }
  };
  /** What the band shows: the tree's view, the fruit and its beat, the tray's places. */
  const band = () =>
    page.evaluate(() => {
      const t = document.querySelector('[data-testid="orchard-moment"]');
      const f = t?.querySelector('[data-part="tree-fruit"]');
      const pieces = Array.from(document.querySelectorAll('[data-fruit-piece]')).map((e) =>
        e.getAttribute('data-fruit-piece'),
      );
      return {
        view: t?.getAttribute('data-view'),
        fruit: !!f,
        beat: f?.getAttribute('data-beat') ?? null,
        made: document.querySelector('[data-testid="orchard-tray"]')?.getAttribute('data-made'),
        pieces,
        ghost: !!document.querySelector('[data-testid="orchard-ghost"]'),
      };
    });

  let made = 0;
  let wrongs = 0;
  let paid = 0;
  let warmUps = 0;
  let waited = false;

  /** The next screen that waits for the child; the break offer after an easy item is declined. */
  const next = async () => {
    const playMore = page.getByRole('button', { name: 'Play more', exact: true });
    for (let i = 0; i < 60; i += 1) {
      if (await playMore.isVisible()) await playMore.click();
      const screen = await page.evaluate(() => {
        if (document.querySelector('[data-testid="child-home"]')) return 'home';
        if (document.querySelector('[data-testid="pier-summary"]')) return 'summary';
        const phase = document.querySelector('[data-testid="pier"]')?.getAttribute('data-phase');
        return phase === 'feedback' || phase === 'turn' || phase === 'answer' ? phase : null;
      });
      if (screen) return screen;
      await page.clock.runFor(1000);
    }
    return waiting(page);
  };

  for (;;) {
    const screen = await next();
    if (screen === 'summary') break;
    expect(screen, 'the request ends with its parade').not.toBe('home');
    await expect(pier).toHaveAttribute('data-workshop', 'rhythm-orchard');
    if (screen === 'feedback') {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      continue;
    }
    const format = (await stage.locator('.ni-widget').getAttribute('data-format')) ?? '';
    await page.clock.fastForward(1500);
    made = Number(await tray.getAttribute('data-made'));
    if (!NUMBER_FORMATS.has(format)) {
      // A warm-up of another format, from the whole record, answered blind.
      warmUps += 1;
      expect(warmUps, 'warm-ups end').toBeLessThan(12);
      const control = stage
        .locator('.ni-widget button:not([disabled])')
        .filter({ hasNotText: /Check|Help me/ });
      if ((await control.count()) > 0) await control.first().click();
      else await page.keyboard.type('1');
      await check();
      continue;
    }
    // Before an answer: the fruit waits on the tree; nothing said; no ghost (the setting is off).
    if ((await cue.getAttribute('data-cue')) === 'none') {
      await expect(tree).toHaveAttribute('data-view', 'idle');
      await expect(said).toHaveText('');
      if (made < places) await expect(tree.locator('[data-part="tree-fruit"]')).toHaveCount(1);
    }
    if (!waited) {
      // One long wait: a minute unanswered changes nothing on the band, and records nothing.
      waited = true;
      const before = await band();
      const attempts = of(await localEvents(page), 'attempt').length;
      await page.clock.runFor(60_000);
      expect(await band(), 'a minute later, the band is as it was').toEqual(before);
      expect(before.ghost).toBe(false);
      expect(of(await localEvents(page), 'attempt').length, 'nothing recorded').toBe(attempts);
      await expect(cue).toHaveAttribute('data-cue', 'none');
    }
    await answerBlind(stage, format);
    await check();
    await expect(cue).not.toHaveAttribute('data-cue', 'none');
    const first = await cue.getAttribute('data-cue');
    const attempt = await lastAttempt(page);
    const item = attemptItem(attempt.templateId, attempt.seed, attempt.params);
    if (first === 'again') {
      wrongs += 1;
      expect(attempt.correct).toBe(false);
      // The fruit stays on the tree, the tray keeps its count; a full tray: nothing.
      if (made < places) {
        await expect(tree).toHaveAttribute('data-view', 'waiting');
        await expect(tree.locator('[data-part="tree-fruit"]')).toHaveCount(1);
        await expect(said).toHaveText('The fruit is here. Try again!');
      } else await expect(tree).toHaveAttribute('data-view', 'idle');
      expect(Number(await tray.getAttribute('data-made'))).toBe(made);
      expect(await next()).toBe('answer');
      await readyToAnswer();
      const answer = item.answer as { kind: 'number'; value: number };
      expect(answer.kind).toBe('number');
      await enterNumber(stage, answer.value);
      await check();
      await expect(cue).toHaveAttribute('data-cue', 'right');
      expect((await lastAttempt(page)).correct).toBe(true);
    }
    if (first === 'again' || first === 'right') {
      const now = Math.min(made + 1, places);
      await expect(tray).toHaveAttribute('data-made', String(now));
      if (now === made + 1) {
        // Picked: the fruit in the basket, the tray's next place set.
        await expect(tree).toHaveAttribute('data-view', 'picked');
        await expect(said).toHaveText('You got a fruit!');
        await expect(
          tray.locator(`[data-fruit-slot="${made}"] [data-fruit-piece="set"]`),
        ).toHaveCount(1);
        paid += 1;
      }
      made = now;
    }
  }
  expect(waited, 'the long wait was played').toBe(true);
  expect(wrongs, 'a wrong first try was played').toBeGreaterThan(0);
  expect(paid, 'a right answer picked a fruit').toBeGreaterThan(0);

  // The parade: the fruit the tray held goes to the Storehouse.
  await expect(page.getByTestId('pier-summary')).toHaveAttribute('data-workshop', 'rhythm-orchard');
  const parade = page.getByTestId('orchard-parade');
  await expect(parade).toHaveAttribute('data-picked', String(made));
  await expect(parade.locator('[data-parade-piece="fruit"]')).toHaveCount(made);
  await page.getByRole('button', { name: 'Okay!' }).click();

  await expect(page.getByTestId('child-home')).toBeVisible();
  const events = await localEvents(page);
  expect(of(events, 'material.produced').filter((e) => e.payload.requestId === picked)).toEqual([
    expect.objectContaining({
      payload: expect.objectContaining({
        workshopId: 'rhythm-orchard',
        materials: { fruit: made },
      }),
    }),
  ]);
  // Every try at the orchard was ADD.02's or a warm-up, and the workshop wrote nothing of its own.
  expect(of(events, 'material.spent')).toEqual([]);
  expect(errors).toEqual([]);
});

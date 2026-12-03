import type { GeneratedItem } from '@number-island/shared';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { answerBlind, answerRight, answerTurn, lastAttempt } from '../fixtures/dockPlay';
import {
  type LocalEvent,
  localEvents,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { attemptItem, skillIds } from '../fixtures/placementMirror';
import { waiting } from '../fixtures/workshopPlay';

// #28, Ten-Boat Dock (W3): a kindergartner whose family has built its first home and the dock,
// and whose every skill but the partners of ten (CPS.03) a parent marked mastered, gets the dock's
// request, opened by CPS.03's lesson in the dock. Every item is answered wrong first: the boat
// stays, and for an item about ten it shows why (seats empty); the boat empties as soon as the
// child tries again; then right: ten aboard, the boat sails, a plank is made. At the end the boat
// comes home and the planks go to the Storehouse, and back on the island the planks are in it.
//
// The child is local to this browser (no pairing). The spec learns each item from the attempt the
// app logged (template, seed, params), never from the page. Time: Playwright's clock; nothing
// waits on or asserts elapsed real time.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e273', name: 'Ines', grade: 'K' as const };

const of = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

test('a child plays a Ten-Boat Dock request with wrong and right answers: the boat, planks, the parade', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/audio/manifest.json', (route) => route.abort());
  await page.clock.install();
  await seedLocalChild(page, CHILD);
  await seedLocalEvents(page, [
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'shell-cottage', buildingId: 'shell-cottage', plot: [3, 4] },
    },
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'ten-boat-dock', buildingId: 'ten-boat-dock', plot: [1, 2] },
    },
    ...skillIds()
      .filter((id) => id !== 'CPS.03')
      .map((skillId) => ({
        type: 'skill.override',
        childId: CHILD.id,
        payload: { skillId, to: 'mastered' },
      })),
  ]);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();

  const requests = page.getByTestId('requests').locator('[data-request]');
  const picked = await requests.first().getAttribute('data-request');
  await requests.first().click();
  await expect(page).toHaveURL(/\/workshop\/ten-boat-dock$/);
  const pier = page.getByTestId('pier');
  await expect(pier).toHaveAttribute('data-workshop', 'ten-boat-dock');

  const stage = page.getByTestId('pier-stage');
  const cue = page.getByTestId('pier-cue');
  const tray = page.getByTestId('dock-tray');
  const boat = page.getByTestId('dock-boat');
  const check = async () => {
    await page.clock.fastForward(3000);
    await stage.getByRole('button', { name: 'Check' }).click();
  };

  let planks = 0;
  let lessonInWorld = false;
  let wrongs = 0;
  let seatsShown = false;
  let sailed = 0;
  const formats = new Set<string>();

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
    await expect(pier).toHaveAttribute('data-workshop', 'ten-boat-dock');
    if (screen === 'feedback') {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      continue;
    }
    const format = (await stage.locator('.ni-widget').getAttribute('data-format')) ?? '';
    await page.clock.fastForward(3000);
    if (screen === 'turn') {
      lessonInWorld = true;
      // Before an answer the boat is moored, empty: nothing about the item is shown.
      await expect(boat).not.toHaveAttribute('data-seats', 'true');
      await answerTurn(stage, format);
      await check();
      continue;
    }
    formats.add(format);
    await expect(boat).not.toHaveAttribute('data-seats', 'true');
    await expect(tray).toHaveAttribute('data-made', String(planks));
    await answerBlind(stage, format);
    await check();
    await expect(cue).not.toHaveAttribute('data-cue', 'none');
    const first = await cue.getAttribute('data-cue');
    const attempt = await lastAttempt(page);
    if (first === 'again') {
      wrongs += 1;
      expect(attempt.correct).toBe(false);
      // The boat stays; about ten, it shows why.
      await expect(boat).not.toHaveAttribute('data-sails', 'true');
      if (attempt.templateId.startsWith('CPS.03.')) {
        await expect(boat).toHaveAttribute('data-seats', 'true');
        const empty = Number(await boat.getAttribute('data-empty'));
        const over = Number(await boat.getAttribute('data-over'));
        expect(empty + over, `${attempt.templateId}: seats empty or too many`).toBeGreaterThan(0);
        seatsShown = true;
      }
      expect(Number(await tray.getAttribute('data-made'))).toBe(planks);
      expect(await next()).toBe('answer');
      const item = attemptItem(attempt.templateId, attempt.seed, attempt.params);
      await answerRight(stage, item);
      // The child is at work again: the boat no longer shows the try before.
      await expect(boat).not.toHaveAttribute('data-seats', 'true');
      await check();
      await expect(cue).not.toHaveAttribute('data-cue', 'again');
      const second = await lastAttempt(page);
      expect(
        second.correct,
        `${attempt.templateId} second try: ${JSON.stringify((second as { response?: unknown }).response)} for ${JSON.stringify(item.answer)}`,
      ).toBe(true);
      await expect(cue).toHaveAttribute('data-cue', 'right');
    } else {
      expect(first).toBe('right');
    }
    // Right: the boat sails, ten aboard when the item is about ten; a plank is made.
    await expect(boat).toHaveAttribute('data-sails', 'true');
    sailed += 1;
    if ((await boat.getAttribute('data-seats')) === 'true') {
      await expect(boat).toHaveAttribute('data-aboard', '10');
    }
    const made = Number(await tray.getAttribute('data-made'));
    expect(made === planks + 1 || made === Number(await tray.getAttribute('data-total'))).toBe(
      true,
    );
    planks = made;
    await expect(tray).toHaveAccessibleName(`Your planks: ${planks}`);
  }
  expect(lessonInWorld, "CPS.03's lesson played in the dock").toBe(true);
  expect(wrongs).toBeGreaterThan(0);
  expect(seatsShown, 'a wrong answer about ten showed its seats').toBe(true);
  expect(sailed).toBeGreaterThan(0);
  expect(planks).toBeGreaterThan(0);
  for (const f of formats) {
    expect(['tenframe-fill', 'number-bond', 'rekenrek', 'number-pad']).toContain(f);
  }

  // The parade: the boat home with its crew, the planks on the pier to the Storehouse.
  await expect(page.getByTestId('pier-summary')).toHaveAttribute('data-workshop', 'ten-boat-dock');
  await expect(page.getByText('All done! Look at your planks!')).toBeVisible();
  await expect(page.getByTestId('dock-parade')).toHaveAttribute('data-made', String(planks));
  await expect(page.getByTestId('dock-parade-planks')).toHaveAccessibleName(
    `${planks} planks go to the storehouse`,
  );
  await page.getByRole('button', { name: 'Okay!' }).click();

  await expect(page.getByTestId('child-home')).toBeVisible();
  const events = await localEvents(page);
  expect(of(events, 'material.produced').map((e) => e.payload)).toEqual([
    expect.objectContaining({
      requestId: picked,
      workshopId: 'ten-boat-dock',
      materials: { plank: planks },
    }),
  ]);
  const attempts = of(events, 'attempt');
  expect(attempts.filter((a) => a.payload.correct === false).length).toBeGreaterThanOrEqual(wrongs);
  for (const a of attempts) expect(a.payload.workshopId).toBe('ten-boat-dock');
  expect(errors).toEqual([]);
});

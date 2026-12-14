import { expect, test } from '@playwright/test';
import {
  type LocalEvent,
  localEvents,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { quietNarration } from '../fixtures/quietNarration';
import { ANSWER, touchAgain, waiting } from '../fixtures/workshopPlay';

// #27, Lantern Grove (W2): a kindergartner who can count to ten (CNT.01, marked mastered by a
// parent) gets the grove's request: tap-count, make-set and numeral-pick, opened by the lesson of
// CNT.02, all in the grove. The questions are counted in fireflies. The child answers some right
// (the next lantern lights and a light flies into it), one wrong then right, and guesses others
// (nothing lights). At the end the lit lanterns parade to the Storehouse, and back on the island
// the lights are in it.
//
// The child is local to this browser (no pairing). Time: Playwright's clock; nothing waits on or
// asserts elapsed real time.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e272', name: 'Ola', grade: 'K' as const };

const of = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

test('a child plays a Lantern Grove request with right and wrong answers: lanterns, the parade, lights stored', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await quietNarration(page);
  await page.clock.install();
  await seedLocalChild(page, CHILD);
  await seedLocalEvents(page, [
    { type: 'skill.override', childId: CHILD.id, payload: { skillId: 'CNT.01', to: 'mastered' } },
  ]);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();

  const requests = page.getByTestId('requests').locator('[data-request]');
  const picked = await requests.first().getAttribute('data-request');
  await requests.first().click();
  await expect(page).toHaveURL(/\/workshop\/lantern-grove$/);
  const pier = page.getByTestId('pier');
  await expect(pier).toHaveAttribute('data-workshop', 'lantern-grove');

  const stage = page.getByTestId('pier-stage');
  const cue = page.getByTestId('pier-cue');
  const tray = page.getByTestId('grove-tray');
  const check = async () => {
    await page.clock.fastForward(3000);
    await touchAgain(stage);
    await stage.getByRole('button', { name: 'Check' }).click();
  };
  /** A guess: the first card, then the next; make-set's untouched raft (never the answer). */
  const guess = async (format: string, attempt: number) => {
    if (format === 'numeral-pick') {
      await stage.getByRole('group', { name: 'Pick one' }).getByRole('button').nth(attempt).click();
      if (await stage.getByRole('button', { name: 'Check' }).isVisible()) await check();
    } else await check();
  };

  let lit = 0;
  let done = 0;
  let wrongThenRight = false;
  /** Wrong first tries (a guess or the planned wrong answer). */
  let wrongs = 0;
  let fireflies = false;
  const progress = page.getByTestId('pier-progress');
  /**
   * A question is resolved: the beads move on. A right answer lights the next lantern, or, with
   * every lantern already lit, makes the string glow; a wrong one lights nothing.
   */
  const resolved = async (right: boolean) => {
    done += 1;
    await expect(progress).toHaveAttribute('aria-valuenow', String(done));
    const made = Number(await tray.getAttribute('data-made'));
    const total = Number(await tray.getAttribute('data-total'));
    if (right && lit < total) expect(made).toBe(lit + 1);
    else expect(made).toBe(lit);
    if (right && lit === total) {
      await expect(tray).toHaveAttribute('data-glow', 'true');
    }
    lit = made;
    await expect(tray.locator('[data-lantern="lit"]')).toHaveCount(lit);
    await expect(tray).toHaveAccessibleName(lit === 1 ? '1 lantern' : `${lit} lanterns`);
  };

  for (;;) {
    const screen = await waiting(page);
    if (screen === 'summary') break;
    expect(screen, 'the request ends with its parade').not.toBe('home');
    await expect(pier).toHaveAttribute('data-workshop', 'lantern-grove');
    if (screen === 'feedback') {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      continue;
    }
    const format = (await stage.locator('.ni-widget').getAttribute('data-format')) ?? '';
    const answer = ANSWER[format];
    if (format === 'tap-count' && (await stage.locator('svg[data-sprite="firefly"]').count()) > 0) {
      fireflies = true;
    }
    if (answer) {
      // A format this spec can answer (the warm-up may bring one the grove does not list).
      const zero = stage.getByRole('button', { name: '0', exact: true });
      // Wrong first where the answer is picked (a pad would keep the 0 in its entry).
      const picked = (await zero.count()) > 0 && (await stage.locator('.ni-pad').count()) === 0;
      if (format === 'tap-count' && screen === 'answer' && !wrongThenRight && picked) {
        // Wrong first: nothing to count is never the answer; the lantern stays dark.
        await zero.click();
        await check();
        await expect(cue).toHaveAttribute('data-cue', 'again');
        wrongs += 1;
        expect(await waiting(page)).toBe('answer');
        expect(Number(await tray.getAttribute('data-made'))).toBe(lit);
        wrongThenRight = true;
      }
      const drawn = stage.locator('.ni-tapc__sprite svg[data-sprite]');
      const tappable = stage.getByRole('group', { name: 'Look at the picture' });
      if (format === 'tap-count' && (await tappable.getByRole('button').count()) === 0) {
        // A picture to count by eye (pictorial): the fireflies drawn, typed on the pad.
        for (const digit of String(await drawn.count())) {
          await stage.getByRole('button', { name: digit, exact: true }).click();
        }
      } else await answer(stage);
      await check();
      if (screen === 'turn') continue;
      await expect(cue).toHaveAttribute('data-cue', 'right');
      await resolved(true);
      continue;
    }
    // A format this spec guesses: wrong twice lights nothing.
    await guess(format, 0);
    if (screen === 'turn') continue;
    await expect(cue).not.toHaveAttribute('data-cue', 'none');
    const first = await cue.getAttribute('data-cue');
    if (first === 'again') wrongs += 1;
    if (first !== 'again') {
      await resolved(first === 'right');
      continue;
    }
    expect(await waiting(page)).toBe('answer');
    await guess(format, 1);
    await expect(cue).not.toHaveAttribute('data-cue', 'again');
    await resolved((await cue.getAttribute('data-cue')) === 'right');
  }
  expect(fireflies, 'the counted things were fireflies').toBe(true);
  expect(wrongs, 'some answers were wrong').toBeGreaterThan(0);
  expect(lit).toBeGreaterThan(0);

  const summary = page.getByTestId('pier-summary');
  await expect(summary).toHaveAttribute('data-workshop', 'lantern-grove');
  const parade = page.getByTestId('grove-parade');
  await expect(parade).toHaveAttribute('data-made', String(lit));
  await expect(parade).toHaveAccessibleName(`${lit} lanterns go to the storehouse`);
  await page.getByRole('button', { name: 'Okay!' }).click();

  await expect(page.getByTestId('child-home')).toBeVisible();
  await expect(page.getByTestId('arrived')).toHaveAttribute('data-count', String(lit));
  const events = await localEvents(page);
  expect(of(events, 'material.produced').map((e) => e.payload)).toEqual([
    expect.objectContaining({
      requestId: picked,
      workshopId: 'lantern-grove',
      materials: { light: lit },
    }),
  ]);
  expect(errors).toEqual([]);
});

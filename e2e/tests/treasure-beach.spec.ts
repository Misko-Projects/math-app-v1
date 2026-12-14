import { expect, test } from '@playwright/test';
import { answerBlind, answerRight } from '../fixtures/beachPlay';
import { lastAttempt } from '../fixtures/dockPlay';
import {
  type LocalEvent,
  localEvents,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { attemptItem, skillIds } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { touchAgain, waiting } from '../fixtures/workshopPlay';

// #28, Treasure Beach (W4): a first-grader whose family has built the beach (its rule is a road
// of 20; the spec places it), and whose every skill but placing numbers on 0–20 and 0–100 lines
// (CMP.04) a parent marked mastered, gets the beach's request, opened by CMP.04's lesson in the
// beach. Every item and lesson turn is answered wrong first: a number placed on the line digs where
// the flag is, and the dig shows how close it came (rays, never found), also on a lesson turn that
// has no cue (review R1 of PR #176); an order or compare answer leaves the chest closed; the dig
// clears as soon as the child tries again; then right: the treasure is found or the chest opens,
// and a gem is made. At the end the gems go to the Storehouse, and back on the island they are in it.
//
// The child is local to this browser (no pairing). The spec learns each item from the attempt the
// app logged (template, seed, params), never from the page. Time: Playwright's clock; nothing
// waits on or asserts elapsed real time.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e274', name: 'Tavi', grade: '1' as const };

const of = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

test('a child plays a Treasure Beach request with wrong and right answers: the dig, gems, the parade', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await quietNarration(page);
  await page.clock.install();
  await seedLocalChild(page, CHILD);
  await seedLocalEvents(page, [
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'treasure-beach', buildingId: 'treasure-beach', plot: [1, 2] },
    },
    ...skillIds()
      .filter((id) => id !== 'CMP.04')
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
  await expect(page).toHaveURL(/\/workshop\/treasure-beach$/);
  const pier = page.getByTestId('pier');
  await expect(pier).toHaveAttribute('data-workshop', 'treasure-beach');

  const stage = page.getByTestId('pier-stage');
  const cue = page.getByTestId('pier-cue');
  const tray = page.getByTestId('beach-tray');
  const dig = page.getByTestId('beach-dig');
  const check = async () => {
    await page.clock.fastForward(3000);
    await touchAgain(stage);
    const button = stage.getByRole('button', { name: 'Check' });
    if ((await button.count()) > 0 && (await button.isEnabled())) await button.click();
  };

  let gems = 0;
  let wrongs = 0;
  let digs = 0;
  let found = 0;
  let chests = 0;
  let turnMisses = 0;
  let retryTurn = false;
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
    await expect(pier).toHaveAttribute('data-workshop', 'treasure-beach');
    if (screen === 'feedback') {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      continue;
    }
    const format = (await stage.locator('.ni-widget').getAttribute('data-format')) ?? '';
    await page.clock.fastForward(3000);
    // Before an answer: smooth sand, the chest closed; nothing about the item is shown. A lesson
    // turn offered again still shows the try before, until the child touches the widget.
    if (!retryTurn) await expect(dig).toHaveAttribute('data-rays', '0');
    await expect(dig).toHaveAttribute('data-chest', 'shut');
    const again = retryTurn;
    retryTurn = false;
    if (!['number-line-place', 'compare', 'order'].includes(format)) {
      // The session's warm-up comes from the whole record (a make-set, say), wherever the request
      // plays: an untouched Check, until the feedback flow moves on. No gem rides on it here.
      await check();
      continue;
    }
    if (screen === 'turn') {
      // A lesson's turn: a blind try; after two the lesson shows the steps and goes on.
      await answerBlind(stage, format);
      if (again && format === 'number-line-place') {
        // The child is at work on the turn again: the try before is gone from the beach.
        await expect(dig).toHaveAttribute('data-rays', '0');
        await expect(page.getByTestId('beach-dig-said')).toBeEmpty();
      }
      await check();
      if (again) continue;
      const after = await next();
      if (after === 'turn' && (await cue.getAttribute('data-cue')) !== 'right') {
        // The turn is offered again, with no cue: the beach shows the miss all the same.
        if (format === 'number-line-place') {
          expect(Number(await dig.getAttribute('data-rays'))).toBeGreaterThanOrEqual(1);
        } else {
          await expect(dig.locator('[data-part="sand-heap"]')).toHaveCount(1);
        }
        await expect(page.getByTestId('beach-dig-said')).not.toBeEmpty();
        turnMisses += 1;
        retryTurn = true;
      }
      continue;
    }
    formats.add(format);
    await expect(tray).toHaveAttribute('data-made', String(gems));
    await answerBlind(stage, format);
    await check();
    await expect(cue).not.toHaveAttribute('data-cue', 'none');
    const first = await cue.getAttribute('data-cue');
    const attempt = await lastAttempt(page);
    if (first === 'again') {
      wrongs += 1;
      expect(attempt.correct).toBe(false);
      if (format === 'number-line-place') {
        // The dig: rays by how close, never the treasure, and the chest stays closed.
        const rays = Number(await dig.getAttribute('data-rays'));
        expect(rays, `${attempt.templateId}: rays`).toBeGreaterThanOrEqual(1);
        expect(['hot', 'warm', 'cool']).toContain(await dig.getAttribute('data-warmth'));
        digs += 1;
      } else {
        await expect(dig).toHaveAttribute('data-rays', '0');
        chests += 1;
      }
      await expect(dig).toHaveAttribute('data-chest', 'shut');
      expect(Number(await tray.getAttribute('data-made'))).toBe(gems);
      expect(await next()).toBe('answer');
      const item = attemptItem(attempt.templateId, attempt.seed, attempt.params);
      await answerRight(stage, item);
      // The child is at work again: the dig no longer shows the try before.
      await expect(dig).toHaveAttribute('data-rays', '0');
      await check();
      await expect(cue).not.toHaveAttribute('data-cue', 'again');
      const second = await lastAttempt(page);
      expect(
        second.correct,
        `${attempt.templateId} second try: ${JSON.stringify((second as { response?: unknown }).response)} for ${JSON.stringify(item.answer)} ${JSON.stringify(item.widget)}`,
      ).toBe(true);
      await expect(cue).toHaveAttribute('data-cue', 'right');
    } else {
      expect(first).toBe('right');
    }
    // Right: the treasure found (a number line) or the chest open; a gem is made.
    await expect(dig).toHaveAttribute('data-chest', 'open');
    if (format === 'number-line-place') {
      await expect(dig).toHaveAttribute('data-warmth', 'found');
      found += 1;
    }
    const made = Number(await tray.getAttribute('data-made'));
    expect(made === gems + 1 || made === Number(await tray.getAttribute('data-total'))).toBe(true);
    gems = made;
    await expect(tray).toHaveAccessibleName(gems === 1 ? '1 gem' : `${gems} gems`);
  }
  expect(wrongs).toBeGreaterThan(0);
  expect(digs, 'a wrong number on the line showed its dig').toBeGreaterThan(0);
  expect(found, 'a right number on the line found the treasure').toBeGreaterThan(0);
  expect(chests, 'a wrong order or compare answer left the chest closed').toBeGreaterThan(0);
  expect(gems).toBeGreaterThan(0);
  expect(turnMisses, 'a missed lesson turn showed on the beach').toBeGreaterThan(0);
  for (const f of formats) expect(['number-line-place', 'compare', 'order']).toContain(f);

  // The parade: the crab by its open chest, the gems along the sand to the Storehouse.
  await expect(page.getByTestId('pier-summary')).toHaveAttribute('data-workshop', 'treasure-beach');
  await expect(page.getByText('All done! Look at your gems!')).toBeVisible();
  await expect(page.getByTestId('beach-parade')).toHaveAttribute('data-made', String(gems));
  await expect(page.getByTestId('beach-parade-gems')).toHaveAccessibleName(
    `${gems} gems go to the storehouse`,
  );
  await page.getByRole('button', { name: 'Okay!' }).click();

  await expect(page.getByTestId('child-home')).toBeVisible();
  const events = await localEvents(page);
  expect(of(events, 'material.produced').map((e) => e.payload)).toEqual([
    expect.objectContaining({
      requestId: picked,
      workshopId: 'treasure-beach',
      materials: { gem: gems },
    }),
  ]);
  const attempts = of(events, 'attempt');
  expect(attempts.filter((a) => a.payload.correct === false).length).toBeGreaterThanOrEqual(wrongs);
  for (const a of attempts) expect(a.payload.workshopId).toBe('treasure-beach');
  expect(errors).toEqual([]);
});

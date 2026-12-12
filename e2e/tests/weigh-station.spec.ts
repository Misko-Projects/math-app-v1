import { expect, test } from '@playwright/test';
import { answerBlind, enterNumber, lastAttempt } from '../fixtures/dockPlay';
import {
  type LocalEvent,
  localEvents,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { attemptItem, pastAttempt, skillIds } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { touchAgain, waiting } from '../fixtures/workshopPlay';

// #32, the Weigh Station & Lookout (W11): a second-grader whose family has built the station (its
// rule is ALG.01 ready, which the parent's overrides give), and whose every skill but the balance's
// missing part (ALG.07) a parent marked mastered, gets the station's request; ALG.07's lesson was
// met before (one earlier practice try), so the request is practice. The request pays rope and
// flags, one unit per right answer in turn (04 §6.3): the tray's places show, in pay order, which
// product goes where.
//
// Each number item is answered blind first (0, or 99 on a pad): when that is wrong, the quay's end
// shows the product the next place waits for, not made, the station where it stands, nothing in
// the tray; it clears when the child tries again; then right (the item's own answer, known from the
// logged try): the product that unit paid, made, at the quay's end and in its place. At the end the
// rope and flags go to the Storehouse, as the request recorded them.
//
// The child is local to this browser (no pairing). The spec learns each item from the attempt the
// app logged (template, seed, params), never from the page. Time: Playwright's clock; nothing
// waits on or asserts elapsed real time.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e311', name: 'Ines', grade: '2' as const };
const SKILL = 'ALG.07';
const NUMBER_FORMATS = new Set(['balance', 'number-pad']);

const of = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

test('a second-grader plays a Weigh Station request with wrong and right answers, and the rope and flags go to the Storehouse', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await quietNarration(page);
  await page.clock.install();
  await seedLocalChild(page, CHILD);
  await seedLocalEvents(page, [
    ...skillIds()
      .filter((id) => id !== SKILL)
      .map((skillId) => ({
        type: 'skill.override',
        childId: CHILD.id,
        payload: { skillId, to: 'mastered' },
      })),
    pastAttempt(CHILD.id, 'ALG.07.t1', 0),
    // After the overrides: the station's rule (ALG.01 ready) holds when it is placed.
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'weigh-station', buildingId: 'weigh-station', plot: [1, 2] },
    },
  ]);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();

  const requests = page.getByTestId('requests').locator('[data-request]');
  const picked = await requests.first().getAttribute('data-request');
  await requests.first().click();
  await expect(page).toHaveURL(/\/workshop\/weigh-station$/);
  const pier = page.getByTestId('pier');
  await expect(pier).toHaveAttribute('data-workshop', 'weigh-station');

  const stage = page.getByTestId('pier-stage');
  const cue = page.getByTestId('pier-cue');
  const tray = page.getByTestId('station-tray');
  const end = page.getByTestId('station-moment');
  const said = page.getByTestId('station-said');
  const station = page.getByTestId('station-building');
  const order = await tray
    .locator('[data-station-slot]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-product') ?? ''));
  expect(order.length).toBeGreaterThan(1);
  // Pay order: rope, flag, rope, …
  expect(order).toEqual(order.map((_, k) => (k % 2 === 0 ? 'rope' : 'flag')));
  const check = async () => {
    await page.clock.fastForward(3000);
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
  const stationX = async () => Math.round((await station.boundingBox())?.x ?? -1);

  let made = 0;
  let wrongs = 0;
  let paid = 0;
  let warmUps = 0;
  let stationAt: number | null = null;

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
    await expect(pier).toHaveAttribute('data-workshop', 'weigh-station');
    if (screen === 'feedback') {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      continue;
    }
    const format = (await stage.locator('.ni-widget').getAttribute('data-format')) ?? '';
    await page.clock.fastForward(3000);
    // Before an answer: nothing at the quay's end, nothing said.
    if ((await cue.getAttribute('data-cue')) === 'none') {
      await expect(end).toHaveAttribute('data-view', 'idle');
      await expect(said).toHaveText('');
    }
    stationAt ??= await stationX();
    expect(await stationX(), 'the station keeps its place').toBe(stationAt);
    made = Number(await tray.getAttribute('data-made'));
    // A balance item can also ask "Does it balance?" with a choice (The same / Not the same): no
    // number to enter, so it is a warm-up like another format's (the plan drew one on #215's CI).
    const choice =
      (await stage.getByRole('button', { name: 'Not the same', exact: true }).count()) > 0;
    if (!NUMBER_FORMATS.has(format) || choice) {
      // A warm-up of another format, from the whole record, answered blind: the widget's first
      // enabled control tapped (a piece moved, a card picked), or a typed 1; then Check.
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
    // The first try, blind: wrong unless the answer happens to be what it enters.
    await answerBlind(stage, format);
    await check();
    await expect(cue).not.toHaveAttribute('data-cue', 'none');
    const first = await cue.getAttribute('data-cue');
    const attempt = await lastAttempt(page);
    const item = attemptItem(attempt.templateId, attempt.seed, attempt.params);
    // The next place's product; none when the tray is full (a right warm-up can pay a unit).
    const waitsFor = order[made];
    if (first === 'again') {
      wrongs += 1;
      expect(attempt.correct).toBe(false);
      // The next place's product waits at the quay's end, drawn; nothing made. A full tray: nothing.
      if (waitsFor) {
        await expect(end).toHaveAttribute('data-view', `${waitsFor}-waiting`);
        await expect(said).toHaveText('Not yet. Try again!');
      } else await expect(end).toHaveAttribute('data-view', 'idle');
      expect(await stationX()).toBe(stationAt);
      expect(Number(await tray.getAttribute('data-made'))).toBe(made);
      expect(await next()).toBe('answer');
      await readyToAnswer();
      const answer = item.answer as { kind: 'number'; value: number };
      expect(answer.kind).toBe('number');
      await enterNumber(stage, answer.value);
      // The child is at work again: the waiting picture is gone.
      await expect(end).toHaveAttribute('data-view', 'idle');
      await check();
      await expect(cue).toHaveAttribute('data-cue', 'right');
      expect((await lastAttempt(page)).correct).toBe(true);
    }
    if (first === 'again' || first === 'right') {
      // A confirmed right answer fills the next place while one is open, and nothing once the
      // tray is full.
      const now = Math.min(made + 1, order.length);
      await expect(tray).toHaveAttribute('data-made', String(now));
      if (now === made + 1) {
        // The unit this answer paid: its product, made, at the quay's end and in its place.
        const product = order[made];
        await expect(end).toHaveAttribute('data-view', `${product}-made`);
        await expect(said).toHaveText(product === 'rope' ? 'A new rope!' : 'A new flag!');
        await expect(
          tray.locator(`[data-station-slot="${made}"] [data-station-piece="set"]`),
        ).toHaveAttribute('data-product', product as string);
        paid += 1;
      }
      made = now;
    }
    expect(await stationX()).toBe(stationAt);
  }
  expect(wrongs, 'a wrong first try was played').toBeGreaterThan(0);
  expect(paid, 'a right answer paid a unit').toBeGreaterThan(0);

  // The parade: the rope and flags the tray held go to the Storehouse.
  await expect(page.getByTestId('pier-summary')).toHaveAttribute('data-workshop', 'weigh-station');
  await expect(page.getByText('All done! Look at your rope and flags!')).toBeVisible();
  const parade = page.getByTestId('station-parade');
  // What the tray's filled places were, in pay order: the parade and the record agree with it.
  const rope = order.slice(0, made).filter((p) => p === 'rope').length;
  const flags = made - rope;
  await expect(parade).toHaveAttribute('data-rope', String(rope));
  await expect(parade).toHaveAttribute('data-flags', String(flags));
  await expect(parade.locator('[data-parade-piece="rope"]')).toHaveCount(rope);
  await expect(parade.locator('[data-parade-piece="flag"]')).toHaveCount(flags);
  await page.getByRole('button', { name: 'Okay!' }).click();

  await expect(page.getByTestId('child-home')).toBeVisible();
  const events = await localEvents(page);
  const materials: Record<string, number> = {};
  if (rope > 0) materials.rope = rope;
  if (flags > 0) materials.flag = flags;
  expect(of(events, 'material.produced').filter((e) => e.payload.requestId === picked)).toEqual([
    expect.objectContaining({
      payload: expect.objectContaining({ workshopId: 'weigh-station', materials }),
    }),
  ]);
  // The workshop wrote nothing of its own.
  expect(of(events, 'material.spent')).toEqual([]);
  expect(errors).toEqual([]);
});

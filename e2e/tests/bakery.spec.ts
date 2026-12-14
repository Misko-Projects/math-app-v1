import { expect, type Locator, type Page, test } from '@playwright/test';
import { enterNumber, lastAttempt } from '../fixtures/dockPlay';
import {
  type LocalEvent,
  localEvents,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { attemptItem, pastAttempt, skillIds } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { touchAgain, waiting } from '../fixtures/workshopPlay';

// #30, the Bakery (W7): a first-grader whose family has built the Bakery (its rule is FRA.01 or
// MUL.05 ready, which the parent's overrides give), and whose every skill but sharing by dealing
// one at a time (MUL.12: the seagull gets the ones left over) a parent marked mastered, gets the
// Bakery's request, opened by MUL.12's lesson in the Bakery. Each item is answered wrong first
// (nothing dealt, 0 typed; the spec knows the item only from its logged try): flat bread on the
// counter, the oven where it stands, no loaf; it clears as soon as the child tries again; then
// right (a lesson turn offered again too): dealt round by round, the rest to the seagull, the
// share typed. The Bakery's seagull then holds exactly what could not be shared (the item's own
// numbers), and a loaf is baked. At the end the bread goes to the Storehouse.
//
// The child is local to this browser (no pairing). Time: Playwright's clock; nothing waits on or
// asserts elapsed real time.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e307', name: 'Tam', grade: '1' as const };
const SKILL = 'MUL.12';
/** The session of the attempt seeded before the request (`pastAttempt`). */
const SEEDED_SESSION = '019c0000-5e55-7000-8000-0000000a77e1';

const of = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

type Share = { items: number; recipients: number; ask: string };

/** A number on the share's number step: its stepper (read its value, step to `v`), else its pad or tiles. */
async function entry(stage: Locator, v: number) {
  const more = stage.getByRole('button', { name: 'One more', exact: true });
  if ((await more.count()) === 0) {
    await enterNumber(stage, v);
    return;
  }
  const less = stage.getByRole('button', { name: 'One less', exact: true });
  const shown = stage.locator('[aria-label^="Your answer:"]');
  for (let i = 0; i < 40; i += 1) {
    const m = /:\s*(\d+)$/.exec((await shown.first().getAttribute('aria-label')) ?? '');
    const now = m ? Number(m[1]) : null;
    if (now === v) return;
    await (now === null || now < v ? more : less).click();
  }
  throw new Error(`the stepper did not reach ${v}`);
}

/** Waits (on Playwright's clock) until the share takes the child's taps: a hint's or a lesson's demo may still be playing. */
async function sharing(page: Page, stage: Locator) {
  const back = stage.getByRole('button', { name: 'Go back', exact: true });
  const deal = stage.getByRole('button', { name: 'Give one to each', exact: true });
  const gull = stage.getByRole('button', { name: 'Give the seagull what is left', exact: true });
  for (let i = 0; i < 60; i += 1) {
    if ((await back.count()) > 0 && (await back.isEnabled())) await back.click();
    // Taking taps: a round can be dealt, or (all dealt) the seagull can be given the rest.
    if ((await deal.count()) > 0 && (await deal.isEnabled())) return;
    if ((await gull.count()) > 0 && (await gull.isEnabled())) return;
    await page.clock.runFor(500);
  }
  throw new Error('the share never took a tap');
}

/** Deals the item fairly (round by round, the rest to the seagull), then types the share. */
async function shareRight(page: Page, stage: Locator, w: Share) {
  const each = Math.floor(w.items / w.recipients);
  await sharing(page, stage);
  const deal = stage.getByRole('button', { name: 'Give one to each', exact: true });
  const first = stage.getByRole('button', { name: /^Pebbling 1 has \d+$/ });
  // Round by round until each has its share (a hint's demo may have dealt some already).
  for (let i = 0; i < 40; i += 1) {
    const has = Number(/(\d+)$/.exec((await first.getAttribute('aria-label')) ?? '')?.[1] ?? 0);
    if (has >= each) break;
    if (await deal.isEnabled()) await deal.click();
    await page.clock.runFor(800);
  }
  await expect(first).toHaveAccessibleName(`Pebbling 1 has ${each}`);
  if (w.items % w.recipients > 0) {
    await stage.getByRole('button', { name: 'Give the seagull what is left', exact: true }).click();
    await page.clock.runFor(1500);
  }
  // Next pulses (the invite ring): never stable, so it is clicked without waiting for that.
  await stage.getByRole('button', { name: 'Next', exact: true }).click({ force: true });
  await entry(stage, w.ask === 'leftover' ? w.items % w.recipients : each);
}

/**
 * A blind try that is wrong: the share dealt out round by round until no round fits (the widget
 * says so), the rest to the seagull, and 0 typed (every shipped share gives each at least 1).
 */
async function shareWrong(page: Page, stage: Locator) {
  await sharing(page, stage);
  const deal = stage.getByRole('button', { name: 'Give one to each', exact: true });
  const first = stage.getByRole('button', { name: /^Pebbling 1 has \d+$/ });
  const has = async () =>
    Number(/(\d+)$/.exec((await first.getAttribute('aria-label')) ?? '')?.[1] ?? 0);
  // Deal round by round until a round no longer fits (a round then changes nothing).
  for (let i = 0; i < 20 && (await deal.count()) > 0 && (await deal.isEnabled()); i += 1) {
    const before = await has();
    await deal.click();
    await page.clock.runFor(800);
    if ((await has()) === before) break;
  }
  // A last round that did not go all the way round leaves the first ones one more: put those back.
  const group = stage.getByRole('group', { name: 'Pebblings' });
  const basket = stage.getByRole('button', { name: 'Put it back in the basket', exact: true });
  for (let k = 0; k < 4; k += 1) {
    const names = await group
      .getByRole('button', { name: /^Pebbling \d+ has \d+$/ })
      .evaluateAll((els) =>
        els.map((e) => Number(/(\d+)$/.exec(e.getAttribute('aria-label') ?? '')?.[1] ?? 0)),
      );
    const least = Math.min(...names);
    const i = names.findIndex((n) => n > least);
    if (i < 0) break;
    // Recipient i's last item follows its own button in the group.
    await group
      .getByRole('button')
      .nth(2 * i + 1)
      .click();
    await basket.click();
    await page.clock.runFor(800);
  }
  const gull = stage.getByRole('button', { name: 'Give the seagull what is left', exact: true });
  if ((await gull.count()) > 0 && (await gull.isEnabled())) {
    await gull.click();
    await page.clock.runFor(1500);
  }
  // Next pulses (the invite ring): never stable, so it is clicked without waiting for that.
  await stage.getByRole('button', { name: 'Next', exact: true }).click({ force: true });
  await entry(stage, 0);
}

test('a child plays a Bakery request with wrong and right answers: flat bread, the seagull with the leftovers, bread, the parade', async ({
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
    // MUL.12's lesson was met before (one practice try, wrong): it plays at the Bakery in the
    // evidence; here the request is practice, so its real-time worked example does not run.
    pastAttempt(CHILD.id, 'MUL.12.t1', 0),
    // After the overrides: the Bakery's rule (FRA.01 ready) holds when it is placed.
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'bakery', buildingId: 'bakery', plot: [1, 2] },
    },
  ]);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();

  const requests = page.getByTestId('requests').locator('[data-request]');
  const picked = await requests.first().getAttribute('data-request');
  await requests.first().click();
  await expect(page).toHaveURL(/\/workshop\/bakery$/);
  const pier = page.getByTestId('pier');
  await expect(pier).toHaveAttribute('data-workshop', 'bakery');

  const stage = page.getByTestId('pier-stage');
  const cue = page.getByTestId('pier-cue');
  const tray = page.getByTestId('bakery-tray');
  const counter = page.getByTestId('bakery-counter');
  const said = page.getByTestId('bakery-said');
  const oven = page.getByTestId('bakery-oven');
  const check = async () => {
    await page.clock.fastForward(3000);
    await touchAgain(stage);
    const button = stage.getByRole('button', { name: 'Check' });
    if ((await button.count()) > 0 && (await button.isEnabled())) await button.click();
  };
  /** After a wrong try: the hint's picture closed, and the widget taking taps again. */
  const readyToAnswer = async () => {
    const picture = page.getByRole('dialog', { name: 'A picture to help you' });
    for (let i = 0; i < 20; i += 1) {
      if (await picture.isVisible()) await picture.getByRole('button', { name: 'Okay!' }).click();
      else if (await stage.locator('button:enabled').count()) return;
      await page.clock.runFor(500);
    }
  };
  const attemptCount = async () => of(await localEvents(page), 'attempt').length;
  const ovenX = async () => Math.round((await oven.boundingBox())?.x ?? -1);
  /** The Bakery's seagull after a right share: exactly what the item's own numbers leave over. */
  const gullHolds = async (w: Share) => {
    const left = w.items % w.recipients;
    await expect(counter).toHaveAttribute('data-view', 'gull');
    await expect(page.getByTestId('bakery-leftovers')).toHaveAttribute('data-n', String(left));
    await expect(counter.locator('[data-leftover]')).toHaveCount(left);
    await expect(said).toHaveText(
      left > 0
        ? 'The seagull gets the ones left over.'
        : 'None left over. The seagull just watches.',
    );
    return left;
  };

  let loaves = 0;
  let wrongs = 0;
  let retryTurn = false;
  let ovenAt: number | null = null;
  const leftovers: number[] = [];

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
    await expect(pier).toHaveAttribute('data-workshop', 'bakery');
    if (screen === 'feedback') {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      continue;
    }
    const format = (await stage.locator('.ni-widget').getAttribute('data-format')) ?? '';
    await page.clock.fastForward(3000);
    if (screen === 'turn' && !retryTurn && (await counter.getAttribute('data-view')) === 'flat') {
      // A lesson turn answered wrong is offered again, with no cue: the Bakery shows flat bread.
      retryTurn = true;
    }
    // Before an answer: the plain counter, nothing about the item. (A warm-up's untouched Check is
    // a wrong try: its flat bread stays, with its cue, until the child touches the widget again.)
    if (!retryTurn && (await cue.getAttribute('data-cue')) === 'none') {
      await expect(counter).toHaveAttribute('data-view', 'idle');
      await expect(counter.locator('[data-tick], [data-leftover]')).toHaveCount(0);
    }
    ovenAt ??= await ovenX();
    expect(await ovenX(), 'the oven keeps its place').toBe(ovenAt);
    const again = retryTurn;
    retryTurn = false;
    if (format !== 'equal-share') {
      // The session's warm-up comes from the whole record: an untouched Check.
      await check();
      continue;
    }
    if (screen === 'turn') {
      // A lesson's turn: a blind wrong try. A turn's try is not an attempt event, so the spec cannot
      // learn its numbers; the lesson shows its own solution after the missed turns and goes on.
      await shareWrong(page, stage);
      if (again) {
        // The child is at work on the turn again: the try before is gone from the Bakery.
        await expect(counter).toHaveAttribute('data-view', 'idle');
        await expect(said).toBeEmpty();
      }
      await check();
      continue;
    }
    await expect(tray).toHaveAttribute('data-made', String(loaves));
    const tried = await attemptCount();
    await shareWrong(page, stage);
    await check();
    await expect(cue).not.toHaveAttribute('data-cue', 'none');
    const first = await cue.getAttribute('data-cue');
    // The try just made, once it is logged (the cue can show before the event is written).
    await expect.poll(attemptCount).toBeGreaterThan(tried);
    const attempt = await lastAttempt(page);
    const item = attemptItem(attempt.templateId, attempt.seed, attempt.params);
    const w = item.widget as unknown as Share;
    expect(first).toBe('again');
    wrongs += 1;
    expect(attempt.correct).toBe(false);
    // Flat bread, the same whatever the answer; no gull state, no loaf.
    await expect(counter).toHaveAttribute('data-view', 'flat');
    await expect(counter.locator('[data-leftover]')).toHaveCount(0);
    await expect(said).not.toHaveText(/\d/);
    expect(await ovenX()).toBe(ovenAt);
    expect(Number(await tray.getAttribute('data-made'))).toBe(loaves);
    expect(await next()).toBe('answer');
    await readyToAnswer();
    await shareRight(page, stage, w);
    // The child is at work again: the flat bread is gone.
    await expect(counter).toHaveAttribute('data-view', 'idle');
    await check();
    await expect(cue).toHaveAttribute('data-cue', 'right');
    expect((await lastAttempt(page)).correct).toBe(true);
    leftovers.push(await gullHolds(w));
    expect(await ovenX()).toBe(ovenAt);
    const made = Number(await tray.getAttribute('data-made'));
    expect(made === loaves + 1 || made === Number(await tray.getAttribute('data-total'))).toBe(
      true,
    );
    loaves = made;
    await expect(tray).toHaveAccessibleName(
      loaves === 1 ? '1 loaf of bread' : `${loaves} loaves of bread`,
    );
  }
  expect(wrongs).toBeGreaterThan(0);
  expect(leftovers.length, 'a right share showed the seagull').toBeGreaterThan(0);
  expect(
    leftovers.some((n) => n > 0),
    'a share left some for the seagull',
  ).toBe(true);
  expect(loaves).toBeGreaterThan(0);

  // The parade: the oven with its loaf, the bread along the floor to the Storehouse.
  await expect(page.getByTestId('pier-summary')).toHaveAttribute('data-workshop', 'bakery');
  await expect(page.getByText('All done! Look at your bread!')).toBeVisible();
  await expect(page.getByTestId('bakery-parade')).toHaveAttribute('data-made', String(loaves));
  await expect(page.getByTestId('bakery-parade-bread')).toHaveAccessibleName(
    `${loaves} loaves of bread go to the storehouse`,
  );
  await page.getByRole('button', { name: 'Okay!' }).click();

  await expect(page.getByTestId('child-home')).toBeVisible();
  const events = await localEvents(page);
  expect(of(events, 'material.produced').map((e) => e.payload)).toEqual([
    expect.objectContaining({
      requestId: picked,
      workshopId: 'bakery',
      materials: { bread: loaves },
    }),
  ]);
  // The request's own tries (the one seeded before it is not).
  const attempts = of(events, 'attempt').filter((a) => a.payload.sessionId !== SEEDED_SESSION);
  expect(attempts.filter((a) => a.payload.correct === false).length).toBeGreaterThanOrEqual(wrongs);
  for (const a of attempts) expect(a.payload.workshopId).toBe('bakery');
  expect(errors).toEqual([]);
});

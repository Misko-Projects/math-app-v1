import { expect, test } from '@playwright/test';
import { lastAttempt, typeDigits } from '../fixtures/dockPlay';
import {
  type LocalEvent,
  localEvents,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { attemptItem, skillIds } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { touchAgain, waiting } from '../fixtures/workshopPlay';

// #29, the Brick Factory (W5): a second-grader whose family has built the factory (its rule is
// CPS.04 practiced, which the parent's overrides give), and whose every skill but adding two-digit
// numbers through the next ten (MDA.15, number-pad orders that always carry) a parent marked
// mastered, gets the factory's request, opened by MDA.15's lesson in the factory. Every item and
// lesson turn is answered wrong first: the clay slumps into a lump, the kiln stays where it is and
// no fuse is shown (also on a lesson turn that has no cue); the lump clears as soon as the child
// tries again; then right: the ten units fuse into a rod (the item's own carry), and a brick is
// made. At the end the bricks go to the Storehouse, and back on the island they are in it.
//
// The child is local to this browser (no pairing). The spec learns each item from the attempt the
// app logged (template, seed, params), never from the page. Time: Playwright's clock; nothing
// waits on or asserts elapsed real time.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e295', name: 'Ozzi', grade: '2' as const };
const SKILL = 'MDA.15';

const of = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

/** The places that carry in a column addition (ones, then tens), as the factory names its fuses. */
function fuses(addends: number[]): string[] {
  const out: string[] = [];
  let carry = 0;
  for (const place of [0, 1]) {
    const sum = addends.reduce((s, a) => s + (Math.floor(a / 10 ** place) % 10), 0) + carry;
    carry = Math.floor(sum / 10);
    if (carry > 0) out.push(`fuse-${place}`);
  }
  return out;
}

test('a child plays a Brick Factory request with wrong and right answers: the lump, the fuse, bricks, the parade', async ({
  page,
}) => {
  test.setTimeout(120_000);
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
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'brick-factory', buildingId: 'brick-factory', plot: [1, 2] },
    },
  ]);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();

  const requests = page.getByTestId('requests').locator('[data-request]');
  const picked = await requests.first().getAttribute('data-request');
  await requests.first().click();
  await expect(page).toHaveURL(/\/workshop\/brick-factory$/);
  const pier = page.getByTestId('pier');
  await expect(pier).toHaveAttribute('data-workshop', 'brick-factory');

  const stage = page.getByTestId('pier-stage');
  const cue = page.getByTestId('pier-cue');
  const tray = page.getByTestId('factory-tray');
  const kiln = page.getByTestId('factory-kiln');
  const oven = page.getByTestId('factory-kiln-oven');
  const check = async () => {
    await page.clock.fastForward(3000);
    await touchAgain(stage);
    const button = stage.getByRole('button', { name: 'Check' });
    if ((await button.count()) > 0 && (await button.isEnabled())) await button.click();
  };
  /** After a wrong try: the hint's picture closed, and the pad taking taps again. */
  const readyToAnswer = async () => {
    const picture = page.getByRole('dialog', { name: 'A picture to help you' });
    const key = stage.locator('.ni-pad__key[data-key="1"]');
    for (let i = 0; i < 20; i += 1) {
      if (await picture.isVisible()) await picture.getByRole('button', { name: 'Okay!' }).click();
      else if (await key.isEnabled()) return;
      await page.clock.runFor(500);
    }
  };
  const kilnX = async () => Math.round((await oven.boundingBox())?.x ?? -1);

  let bricks = 0;
  let wrongs = 0;
  let fused = 0;
  let turnMisses = 0;
  let retryTurn = false;
  let ovenAt: number | null = null;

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
    await expect(pier).toHaveAttribute('data-workshop', 'brick-factory');
    if (screen === 'feedback') {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      continue;
    }
    const format = (await stage.locator('.ni-widget').getAttribute('data-format')) ?? '';
    await page.clock.fastForward(3000);
    // Before an answer: the kiln alone, nothing about the item. A lesson turn offered again still
    // shows the try before, until the child touches the widget.
    if (!retryTurn) await expect(kiln).toHaveAttribute('data-view', 'idle');
    // The kiln stands at one place in every state.
    ovenAt ??= await kilnX();
    expect(await kilnX()).toBe(ovenAt);
    const again = retryTurn;
    retryTurn = false;
    if (format !== 'number-pad') {
      // The session's warm-up comes from the whole record, wherever the request plays: an
      // untouched Check, until the feedback flow moves on.
      await check();
      continue;
    }
    if (screen === 'turn') {
      // A lesson's turn: a wrong try (no sum here is 1); after two the lesson shows the steps.
      await typeDigits(stage, 1);
      if (again) {
        // The child is at work on the turn again: the try before is gone from the factory.
        await expect(kiln).toHaveAttribute('data-view', 'idle');
        await expect(page.getByTestId('factory-said')).toBeEmpty();
      }
      await check();
      if (again) continue;
      const after = await next();
      if (after === 'turn' && (await cue.getAttribute('data-cue')) !== 'right') {
        // The turn is offered again, with no cue: the factory shows the lump all the same.
        await expect(kiln).toHaveAttribute('data-view', 'lump');
        await expect(kiln.locator('[data-testid="factory-pair"]')).toHaveCount(0);
        // The turn is the child's again, so the factory asks for another try (#35).
        await expect(page.getByTestId('factory-said')).toHaveText('The clay went soft. Try again!');
        turnMisses += 1;
        retryTurn = true;
      }
      continue;
    }
    await expect(tray).toHaveAttribute('data-made', String(bricks));
    await typeDigits(stage, 1);
    await check();
    await expect(cue).not.toHaveAttribute('data-cue', 'none');
    const first = await cue.getAttribute('data-cue');
    const attempt = await lastAttempt(page);
    const item = attemptItem(attempt.templateId, attempt.seed, attempt.params);
    if (first === 'again') {
      wrongs += 1;
      expect(attempt.correct).toBe(false);
      // The lump, the same whatever the answer; no fuse is shown after a miss; no brick.
      await expect(kiln).toHaveAttribute('data-view', 'lump');
      await expect(kiln.locator('[data-testid="factory-pair"]')).toHaveCount(0);
      expect(await kilnX()).toBe(ovenAt);
      expect(Number(await tray.getAttribute('data-made'))).toBe(bricks);
      expect(await next()).toBe('answer');
      if (item.answer.kind !== 'number') throw new Error(`${item.templateId}: not a number answer`);
      await readyToAnswer();
      await typeDigits(stage, item.answer.value);
      // The child is at work again: the lump is gone.
      await expect(kiln).toHaveAttribute('data-view', 'idle');
      await check();
      await expect(cue).toHaveAttribute('data-cue', 'right');
      expect((await lastAttempt(page)).correct).toBe(true);
    } else {
      expect(first).toBe('right');
    }
    // Right: the fuses the item's own numbers make (from the log, not the page), and a brick.
    const p = attempt.params as Record<string, number>;
    const want = fuses([Number(p.a), Number(p.b)]);
    await expect(kiln).toHaveAttribute('data-view', 'made');
    await expect(kiln).toHaveAttribute('data-steps', want.join(' '));
    if (want.length > 0) fused += 1;
    if (want.length < 2) expect(await kilnX()).toBe(ovenAt);
    const made = Number(await tray.getAttribute('data-made'));
    expect(made === bricks + 1 || made === Number(await tray.getAttribute('data-total'))).toBe(
      true,
    );
    bricks = made;
    await expect(tray).toHaveAccessibleName(bricks === 1 ? '1 brick' : `${bricks} bricks`);
  }
  expect(wrongs).toBeGreaterThan(0);
  expect(fused, 'a right order that carries showed its fuse').toBeGreaterThan(0);
  expect(bricks).toBeGreaterThan(0);
  expect(turnMisses, 'a missed lesson turn showed in the factory').toBeGreaterThan(0);

  // The parade: the kiln with its brick, the bricks along the yard to the Storehouse.
  await expect(page.getByTestId('pier-summary')).toHaveAttribute('data-workshop', 'brick-factory');
  await expect(page.getByText('All done! Look at your bricks!')).toBeVisible();
  await expect(page.getByTestId('factory-parade')).toHaveAttribute('data-made', String(bricks));
  await expect(page.getByTestId('factory-parade-bricks')).toHaveAccessibleName(
    `${bricks} bricks go to the storehouse`,
  );
  await page.getByRole('button', { name: 'Okay!' }).click();

  await expect(page.getByTestId('child-home')).toBeVisible();
  const events = await localEvents(page);
  expect(of(events, 'material.produced').map((e) => e.payload)).toEqual([
    expect.objectContaining({
      requestId: picked,
      workshopId: 'brick-factory',
      materials: { brick: bricks },
    }),
  ]);
  const attempts = of(events, 'attempt');
  expect(attempts.filter((a) => a.payload.correct === false).length).toBeGreaterThanOrEqual(wrongs);
  for (const a of attempts) expect(a.payload.workshopId).toBe('brick-factory');
  expect(errors).toEqual([]);
});

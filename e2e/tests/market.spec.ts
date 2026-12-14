import { expect, type Locator, test } from '@playwright/test';
import { lastAttempt } from '../fixtures/dockPlay';
import {
  type LocalEvent,
  localEvents,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { attemptItem, pastAttempt, skillIds } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { touchAgain, waiting } from '../fixtures/workshopPlay';

// #31, the Market (W8): a third-grader whose family has built the Market (its rule is MON.01
// ready, which the parent's overrides give), and whose every skill but making change by counting
// up (MON.07) a parent marked mastered, gets the Market's request; MON.07's lesson was met before
// (one earlier practice try), so the request is practice. Each make-change item is answered wrong
// first (one penny): the empty paper bag on the table, the stall where it stands, no island coin;
// it clears as soon as the child tries again; then right (the change the item's own answer gives,
// known from the logged try): the held count on the table, the price, then each coin smallest
// first with the count it reaches, ending on what was paid, and an island coin in the tray. At the
// end the island coins go to the Storehouse.
//
// The child is local to this browser (no pairing). The spec learns each item from the attempt the
// app logged (template, seed, params), never from the page. Coins are given by tap-to-select then
// tap-to-place. Time: Playwright's clock; nothing waits on or asserts elapsed real time.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e308', name: 'Odi', grade: '3' as const };
const SKILL = 'MON.07';
const CENTS: Record<string, number> = { penny: 1, nickel: 5, dime: 10, quarter: 25, dollar: 100 };
const SMALL_FIRST = ['penny', 'nickel', 'dime', 'quarter', 'dollar'];

const of = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);
const money = (c: number) =>
  c < 100 ? `${c}¢` : `$${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;

/**
 * The change counted up from the price to what was paid (as the widget's count-up teaches it):
 * each piece the biggest that the count so far is a whole number of and that does not pass it.
 */
function countUp(price: number, paid: number): Record<string, number> {
  const out: Record<string, number> = {};
  let at = price;
  while (at < paid) {
    const k = [...SMALL_FIRST]
      .reverse()
      .find((p) => at % (CENTS[p] as number) === 0 && at + (CENTS[p] as number) <= paid) as string;
    out[k] = (out[k] ?? 0) + 1;
    at += CENTS[k] as number;
  }
  return out;
}

/** Gives `piece` from the purse: tap it, then tap the change tray. */
async function give(stage: Locator, piece: string) {
  await stage.locator(`[data-id="purse-${piece}"]`).click();
  await stage.locator('[data-zone="tray"] > .ni-money__pad').click();
}

/** Takes every piece back out of the tray into the purse. */
async function emptyTray(stage: Locator) {
  for (let i = 0; i < 10; i += 1) {
    const top = stage.locator('[data-id^="tray-"]').first();
    if ((await top.count()) === 0) return;
    await top.click();
    await stage.locator('[data-zone="purse"] > .ni-money__pad').click();
  }
}

test('a child plays a Market request with wrong and right answers: the paper bag, the held count, island coins, the parade', async ({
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
    // MON.07's lesson was met before (one practice try, wrong): the request is practice, so the
    // lesson's real-time worked example does not run.
    pastAttempt(CHILD.id, 'MON.07.t1', 0),
    // After the overrides: the Market's rule (MON.01 ready) holds when it is placed.
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'market', buildingId: 'market', plot: [1, 2] },
    },
  ]);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();

  const requests = page.getByTestId('requests').locator('[data-request]');
  const picked = await requests.first().getAttribute('data-request');
  await requests.first().click();
  await expect(page).toHaveURL(/\/workshop\/market$/);
  const pier = page.getByTestId('pier');
  await expect(pier).toHaveAttribute('data-workshop', 'market');

  const stage = page.getByTestId('pier-stage');
  const cue = page.getByTestId('pier-cue');
  const tray = page.getByTestId('market-tray');
  const table = page.getByTestId('market-table');
  const said = page.getByTestId('market-said');
  const stall = page.getByTestId('market-stall');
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
      else if ((await stage.locator('[data-id^="purse-"]').count()) > 0) {
        const busy = await stage.locator('.ni-mchange[data-disabled="true"]').count();
        if (busy === 0) return;
      }
      await page.clock.runFor(500);
    }
  };
  const stallX = async () => Math.round((await stall.boundingBox())?.x ?? -1);

  let coins = 0;
  let wrongs = 0;
  let counts = 0;
  let stallAt: number | null = null;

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
    await expect(pier).toHaveAttribute('data-workshop', 'market');
    if (screen === 'feedback') {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      continue;
    }
    const format = (await stage.locator('.ni-widget').getAttribute('data-format')) ?? '';
    await page.clock.fastForward(3000);
    // Before an answer: the bare table, nothing about the item. (A warm-up's untouched Check is a
    // wrong try: its bag stays, with its cue, until the child touches the widget again.)
    if ((await cue.getAttribute('data-cue')) === 'none') {
      await expect(table).toHaveAttribute('data-view', 'idle');
      await expect(table.locator('[data-money], [data-sign]')).toHaveCount(0);
    }
    stallAt ??= await stallX();
    expect(await stallX(), 'the stall keeps its place').toBe(stallAt);
    if (format !== 'make-change') {
      // The session's warm-up comes from the whole record: a story problem (on to its answer, a
      // number by keyboard) or an untouched Check.
      const on = stage.getByRole('button', { name: 'Next', exact: true });
      if ((await on.count()) > 0 && (await on.isEnabled())) await on.click({ force: true });
      await page.clock.fastForward(1000);
      await page.keyboard.type('1');
      // A story problem with an open answer has two parts ("How many could be red, and how many
      // white?"): its Check waits until every empty part ("…: ?") holds a number.
      const empty = stage.getByRole('button', { name: /: \?$/ });
      for (let i = 0; i < 4 && (await empty.count()) > 0; i += 1) {
        await empty.first().click();
        await page.keyboard.type('1');
      }
      await check();
      continue;
    }
    // A warm-up answered right earns an island coin too: start from what the tray holds.
    coins = Number(await tray.getAttribute('data-made'));
    // A wrong try: one penny.
    await give(stage, 'penny');
    await check();
    await expect(cue).not.toHaveAttribute('data-cue', 'none');
    const first = await cue.getAttribute('data-cue');
    const attempt = await lastAttempt(page);
    const item = attemptItem(attempt.templateId, attempt.seed, attempt.params);
    const w = item.widget as { price: number; paid: number };
    if (first === 'again') {
      wrongs += 1;
      expect(attempt.correct).toBe(false);
      // The empty paper bag; no money, no sign, no island coin.
      await expect(table).toHaveAttribute('data-view', 'bag');
      await expect(table.locator('[data-money], [data-sign]')).toHaveCount(0);
      await expect(said).toHaveText('Nothing on the table yet. Try again!');
      expect(await stallX()).toBe(stallAt);
      expect(Number(await tray.getAttribute('data-made'))).toBe(coins);
      expect(await next()).toBe('answer');
      await readyToAnswer();
      await emptyTray(stage);
      // The child is at work again: the bag is gone.
      await expect(table).toHaveAttribute('data-view', 'idle');
    }
    if (first !== 'right') {
      // The right change, counted up from the item's price to what was paid (from the log, not the page).
      const given = countUp(w.price, w.paid);
      for (const k of SMALL_FIRST)
        for (let i = 0; i < (given[k] ?? 0); i += 1) await give(stage, k);
      await check();
      await expect(cue).toHaveAttribute('data-cue', 'right');
      expect((await lastAttempt(page)).correct).toBe(true);
      // The held count: the price, each coin smallest first with the count it reaches, to what was paid.
      const pieces = SMALL_FIRST.flatMap((k) => Array.from({ length: given[k] ?? 0 }, () => k));
      let at = w.price;
      const totals = pieces.map((p) => {
        at += CENTS[p] as number;
        return money(at);
      });
      await expect(table).toHaveAttribute('data-view', 'count');
      await expect(table.locator('[data-sign]')).toHaveText([money(w.price), ...totals]);
      await expect(table.locator('[data-count-coin] [data-money]')).toHaveCount(pieces.length);
      expect(totals.at(-1)).toBe(money(w.paid));
      await expect(said).toHaveText('Look at the table. Count up to what was paid.');
      counts += 1;
    }
    expect(await stallX()).toBe(stallAt);
    const made = Number(await tray.getAttribute('data-made'));
    expect(made === coins + 1 || made === Number(await tray.getAttribute('data-total'))).toBe(true);
    coins = made;
    await expect(tray).toHaveAccessibleName(coins === 1 ? '1 coin' : `${coins} coins`);
  }
  expect(wrongs).toBeGreaterThan(0);
  expect(counts, 'a right answer showed the held count').toBeGreaterThan(0);
  expect(coins).toBeGreaterThan(0);

  // The parade: the stall with its island coin, the coins along the square to the Storehouse.
  await expect(page.getByTestId('pier-summary')).toHaveAttribute('data-workshop', 'market');
  await expect(page.getByText('All done! Look at your coins!')).toBeVisible();
  // Every coin earned, a warm-up's too (one per right answer, the tray's places at most).
  coins = Number(await page.getByTestId('market-parade').getAttribute('data-made'));
  expect(coins).toBeGreaterThanOrEqual(counts);
  await expect(page.getByTestId('market-parade-coins')).toHaveAccessibleName(
    `${coins} coins go to the storehouse`,
  );
  await page.getByRole('button', { name: 'Okay!' }).click();

  await expect(page.getByTestId('child-home')).toBeVisible();
  const events = await localEvents(page);
  expect(of(events, 'material.produced').map((e) => e.payload)).toEqual([
    expect.objectContaining({
      requestId: picked,
      workshopId: 'market',
      materials: { coin: coins },
    }),
  ]);
  const attempts = of(events, 'attempt').filter((a) => a.payload.sessionId !== undefined);
  expect(attempts.filter((a) => a.payload.correct === false).length).toBeGreaterThanOrEqual(wrongs);
  expect(errors).toEqual([]);
});

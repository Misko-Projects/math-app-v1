import { expect, type Locator, type Page, test } from '@playwright/test';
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

// #31, the Clock Tower & Ferry (W9): a first-grader whose family has built the tower (its rule is
// TIM.01 ready, which the parent's overrides give), and whose every skill but telling time to the
// hour (TIM.01) a parent marked mastered, gets the tower's request; TIM.01's lesson was met before
// (one earlier practice try), so the request is practice. The Storehouse holds the stone and all
// but one of the tickets the tower's next level costs, so it is this request's tickets that pay
// for it. Each clock item is answered wrong first: a blank ticket at the window, the tower where
// it stands, no ticket made; it clears as soon as the child tries again; then right (the item's
// own time, known from the logged try): a stamped ticket at the window and one in the tray. At
// the end the tickets go to the Storehouse and the ferry waits at the jetty beside the Build
// hammer. On the island the child builds the tower's next level, and its Clockfish comes by the
// ferry (`resident.arrived`, `via: 'ferry'`).
//
// The child is local to this browser (no pairing). The spec learns each item from the attempt the
// app logged (template, seed, params), never from the page. The clock is set by keyboard (each
// hand's button turns it by arrow keys) and read by keyboard on the number pad. Time:
// Playwright's clock; nothing waits on or asserts elapsed real time.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e309', name: 'Tavi', grade: '1' as const };
const SKILL = 'TIM.01';
/** The tower's level 2 (game data): 20 tickets and 15 stones; it brings Horo by the ferry. */
const LEVEL_2 = { ticket: 20, stone: 15 };
const CLOCKFISH = 'horo';

const of = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);
const minutes = (t: { h: number; m: number }) => ((t.h % 12) * 60 + t.m) % 720;

/** Turns the clock from `from` to `to` by keyboard: whole hours on the short hand, the rest on the long one. */
async function setClock(
  stage: Locator,
  page: Page,
  from: { h: number; m: number },
  to: { h: number; m: number },
  precision: number,
) {
  const delta = (minutes(to) - minutes(from) + 720) % 720;
  const hours = Math.floor(delta / 60);
  const rest = delta - hours * 60;
  if (hours > 0) {
    await stage.getByRole('button', { name: 'The short hand' }).focus();
    for (let i = 0; i < hours; i += 1) await page.keyboard.press('ArrowRight');
  }
  if (rest > 0) {
    await stage.getByRole('button', { name: 'The long hand' }).focus();
    for (let i = 0; i < rest / precision; i += 1) await page.keyboard.press('ArrowRight');
  }
}

/** Types a time on the pad: the hour in its box, then both minute digits in theirs. */
async function typeTime(stage: Locator, page: Page, t: { h: number; m: number }) {
  for (const [id, text] of [
    ['hours', String(t.h)],
    ['minutes', String(t.m).padStart(2, '0')],
  ] as const) {
    await stage.locator(`[data-box="${id}"]`).click();
    for (let i = 0; i < 2; i += 1) await page.keyboard.press('Backspace');
    await page.keyboard.type(text);
  }
}

test('a child plays a Clock Tower request with wrong and right answers, the ferry waits, and the next level brings a Clockfish by the ferry', async ({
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
    pastAttempt(CHILD.id, 'TIM.01.t1', 0),
    // After the overrides: the tower's rule (TIM.01 ready) holds when it is placed.
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'clock-tower', buildingId: 'clock-tower', plot: [1, 2] },
    },
    // All of the next level's stone, all but one of its tickets.
    {
      type: 'material.produced',
      childId: CHILD.id,
      payload: {
        sessionId: null,
        requestId: null,
        workshopId: 'clock-tower',
        materials: { ticket: LEVEL_2.ticket - 1, stone: LEVEL_2.stone },
      },
    },
  ]);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();

  const requests = page.getByTestId('requests').locator('[data-request]');
  const picked = await requests.first().getAttribute('data-request');
  await requests.first().click();
  await expect(page).toHaveURL(/\/workshop\/clock-tower$/);
  const pier = page.getByTestId('pier');
  await expect(pier).toHaveAttribute('data-workshop', 'clock-tower');

  const stage = page.getByTestId('pier-stage');
  const cue = page.getByTestId('pier-cue');
  const tray = page.getByTestId('tower-tray');
  const windowTicket = page.getByTestId('tower-window');
  const said = page.getByTestId('tower-said');
  const tower = page.getByTestId('tower-building');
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
      else if ((await stage.locator('.ni-widget[data-format^="clock"]').count()) > 0) return;
      await page.clock.runFor(500);
    }
  };
  const towerX = async () => Math.round((await tower.boundingBox())?.x ?? -1);

  let tickets = 0;
  let wrongs = 0;
  let stamped = 0;
  let towerAt: number | null = null;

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
    await expect(pier).toHaveAttribute('data-workshop', 'clock-tower');
    if (screen === 'feedback') {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      continue;
    }
    const format = (await stage.locator('.ni-widget').getAttribute('data-format')) ?? '';
    await page.clock.fastForward(3000);
    // Before an answer: the empty window, nothing said, no time anywhere in the band.
    if ((await cue.getAttribute('data-cue')) === 'none') {
      await expect(windowTicket).toHaveAttribute('data-view', 'idle');
      await expect(said).toHaveText('');
    }
    towerAt ??= await towerX();
    expect(await towerX(), 'the tower keeps its place').toBe(towerAt);
    const pad =
      format === 'clock-read' && (await stage.locator('[data-input="digital-pad"]').count()) > 0;
    if (format !== 'clock-set' && !pad) {
      // A warm-up of another format, from the whole record: an untouched Check.
      await page.keyboard.type('1');
      await check();
      continue;
    }
    tickets = Number(await tray.getAttribute('data-made'));
    // A wrong try: the short hand turned on one hour (Check waits for a move), or 12:59 typed.
    if (pad) await typeTime(stage, page, { h: 12, m: 59 });
    else {
      await stage.getByRole('button', { name: 'The short hand' }).focus();
      await page.keyboard.press('ArrowRight');
    }
    await check();
    await expect(cue).not.toHaveAttribute('data-cue', 'none');
    const first = await cue.getAttribute('data-cue');
    const attempt = await lastAttempt(page);
    const item = attemptItem(attempt.templateId, attempt.seed, attempt.params);
    if (first === 'again') {
      wrongs += 1;
      expect(attempt.correct).toBe(false);
      // The blank ticket at the window; no ticket made.
      await expect(windowTicket).toHaveAttribute('data-view', 'blank');
      await expect(windowTicket.locator('[data-stamped="false"]')).toHaveCount(1);
      await expect(said).toHaveText('No ticket yet. Try again!');
      expect(await towerX()).toBe(towerAt);
      expect(Number(await tray.getAttribute('data-made'))).toBe(tickets);
      expect(await next()).toBe('answer');
      await readyToAnswer();
    }
    if (first !== 'right') {
      if (pad) {
        const w = item.widget as { time: { h: number; m: number } };
        await typeTime(stage, page, w.time);
        // The child is at work again: the blank ticket is gone.
        await expect(windowTicket).toHaveAttribute('data-view', 'idle');
      } else {
        const w = item.widget as {
          start: { h: number; m: number };
          target: { h: number; m: number };
          precision: number;
        };
        // After a wrong try the clock starts again from the item's start.
        await setClock(stage, page, w.start, w.target, w.precision);
        await expect(windowTicket).toHaveAttribute('data-view', 'idle');
      }
      await check();
      await expect(cue).toHaveAttribute('data-cue', 'right');
      expect((await lastAttempt(page)).correct).toBe(true);
      await expect(windowTicket).toHaveAttribute('data-view', 'stamped');
      await expect(said).toHaveText('A new ticket for the boat!');
      stamped += 1;
    }
    expect(await towerX()).toBe(towerAt);
    const made = Number(await tray.getAttribute('data-made'));
    expect(made === tickets + 1 || made === Number(await tray.getAttribute('data-total'))).toBe(
      true,
    );
    tickets = made;
    await expect(tray).toHaveAccessibleName(tickets === 1 ? '1 ticket' : `${tickets} tickets`);
  }
  expect(wrongs).toBeGreaterThan(0);
  expect(stamped, 'a right answer stamped a ticket').toBeGreaterThan(0);

  // The parade: the tickets along the jetty to the Storehouse; the ferry waits beside the hammer,
  // because the tower's next level can now be built.
  await expect(page.getByTestId('pier-summary')).toHaveAttribute('data-workshop', 'clock-tower');
  await expect(page.getByText('All done! Look at your tickets!')).toBeVisible();
  const parade = page.getByTestId('tower-parade');
  tickets = Number(await parade.getAttribute('data-made'));
  expect(tickets).toBeGreaterThanOrEqual(stamped);
  await expect(page.getByTestId('tower-parade-tickets')).toHaveAccessibleName(
    `${tickets} tickets go to the storehouse`,
  );
  await expect(parade).toHaveAttribute('data-ferry', 'waiting');
  await expect(parade.locator('[data-part="hammer"]')).toBeVisible();
  await page.getByRole('button', { name: 'Okay!' }).click();

  await expect(page.getByTestId('child-home')).toBeVisible();
  const events = await localEvents(page);
  expect(of(events, 'material.produced').filter((e) => e.payload.requestId === picked)).toEqual([
    expect.objectContaining({
      payload: expect.objectContaining({
        workshopId: 'clock-tower',
        materials: { ticket: tickets },
      }),
    }),
  ]);
  // The workshop wrote nothing of its own: no spend, no arrival.
  expect(of(events, 'material.spent')).toEqual([]);
  expect(of(events, 'resident.arrived').map((e) => e.payload.residentId)).not.toContain(CLOCKFISH);

  // On the island: the Build sheet offers the tower's next level, ready; building it brings Horo.
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  const sheet = page.getByTestId('build-sheet');
  await expect(sheet).toBeVisible();
  while ((await sheet.locator('[data-card="clock-tower"]').count()) === 0)
    await page.getByTestId('build-next').click();
  const towerCard = sheet.locator('[data-card="clock-tower"]');
  await expect(towerCard).toHaveAttribute('data-level', '2');
  await expect(towerCard).toHaveAttribute('data-state', 'ready');
  await towerCard.getByRole('button', { name: 'Make it bigger' }).click();
  await expect(page.getByTestId('construction')).toBeVisible();
  await page.clock.runFor(4500);
  await expect(page.getByTestId('construction')).toHaveCount(0);
  const after = await localEvents(page);
  // A mastery badge the island settles meanwhile (#25) is its own write, not part of the upgrade.
  const tail = after
    .slice(events.length)
    .filter((e) => !(e.type === 'collection.unlocked' && e.payload.kind === 'badge'))
    .map((e) => e.type);
  const up = tail.indexOf('building.upgraded');
  expect(tail.slice(up, up + 3)).toEqual([
    'building.upgraded',
    'material.spent',
    'resident.arrived',
  ]);
  expect(of(after, 'resident.arrived').map((e) => e.payload)).toContainEqual({
    residentId: CLOCKFISH,
    homeInstanceId: null,
    via: 'ferry',
  });
  // The island plans again with Horo on it: Horo asks for the tower's tickets.
  await expect(
    page
      .getByTestId('requests')
      .getByRole('button', { name: /^Horo / })
      .first(),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

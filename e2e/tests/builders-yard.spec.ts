import { expect, test } from '@playwright/test';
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

// #32, the Builder's Yard (W10): a kindergartner (kindergarten mode: 9 of a kindergartner's 10
// shape and length skills play here) whose family has built the yard (its rule is GEO.01 ready,
// which the parent's overrides give), and whose every skill but comparing two lengths (MEA.01) a
// parent marked mastered, gets the yard's request; MEA.01's lesson was met before (one earlier
// practice try), so the request is practice. The request pays glass and beams, one unit per right
// answer in turn (04 §6.3): the tray's places show, in pay order, which product goes where.
//
// Each length item is answered with the first object first: when that is wrong, the yard's end
// shows the product the next place waits for, not made, the shed where it stands, nothing in the
// tray; it clears when the child tries again; then right (the item's own answer, known from the
// logged try): the product that unit paid, made, at the yard's end and in its place. At the end
// the glass and beams go to the Storehouse, as the request recorded them.
//
// The child is local to this browser (no pairing). The spec learns each item from the attempt the
// app logged (template, seed, params), never from the page. Time: Playwright's clock; nothing
// waits on or asserts elapsed real time.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e310', name: 'Tavi', grade: 'K' as const };
const SKILL = 'MEA.01';

const of = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

test("a kindergartner plays a Builder's Yard request with wrong and right answers, and the glass and beams go to the Storehouse", async ({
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
    pastAttempt(CHILD.id, 'MEA.01.t1', 0),
    // After the overrides: the yard's rule (GEO.01 ready) holds when it is placed.
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'builders-yard', buildingId: 'builders-yard', plot: [1, 2] },
    },
  ]);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();

  const requests = page.getByTestId('requests').locator('[data-request]');
  const picked = await requests.first().getAttribute('data-request');
  await requests.first().click();
  await expect(page).toHaveURL(/\/workshop\/builders-yard$/);
  const pier = page.getByTestId('pier');
  await expect(pier).toHaveAttribute('data-workshop', 'builders-yard');

  const stage = page.getByTestId('pier-stage');
  const cue = page.getByTestId('pier-cue');
  const tray = page.getByTestId('yard-tray');
  const end = page.getByTestId('yard-moment');
  const said = page.getByTestId('yard-said');
  const shed = page.getByTestId('yard-building');
  const order = await tray
    .locator('[data-yard-slot]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-product') ?? ''));
  expect(order.length).toBeGreaterThan(1);
  // Pay order: glass, beam, glass, …
  expect(order).toEqual(order.map((_, k) => (k % 2 === 0 ? 'glass' : 'beam')));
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
      else if ((await stage.locator('.ni-widget[data-format="compare-length"]').count()) > 0)
        return;
      await page.clock.runFor(500);
    }
  };
  const shedX = async () => Math.round((await shed.boundingBox())?.x ?? -1);

  let made = 0;
  let wrongs = 0;
  let paid = 0;
  let warmUps = 0;
  let shedAt: number | null = null;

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
    await expect(pier).toHaveAttribute('data-workshop', 'builders-yard');
    if (screen === 'feedback') {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      continue;
    }
    const format = (await stage.locator('.ni-widget').getAttribute('data-format')) ?? '';
    await page.clock.fastForward(3000);
    // Before an answer: nothing at the yard's end, nothing said.
    if ((await cue.getAttribute('data-cue')) === 'none') {
      await expect(end).toHaveAttribute('data-view', 'idle');
      await expect(said).toHaveText('');
    }
    shedAt ??= await shedX();
    expect(await shedX(), 'the shed keeps its place').toBe(shedAt);
    if (format !== 'compare-length') {
      // A warm-up of another format, from the whole record, answered blind: a sort's cards all
      // into its first bin, a find-all's first card, else a typed 1.
      warmUps += 1;
      expect(warmUps, 'warm-ups end').toBeLessThan(12);
      const cards = stage.locator('.ni-ssort__tray-cards .ni-ssort__card');
      if ((await cards.count()) > 0) {
        while ((await cards.count()) > 0) {
          await cards.first().click();
          await stage
            .locator('.ni-ssort__bin > .ni-ssort__pad')
            .first()
            .evaluate((el) => (el as HTMLElement).click());
        }
      } else if (format === 'shape-sort') await stage.locator('.ni-ssort__card').first().click();
      else await page.keyboard.type('1');
      await check();
      continue;
    }
    made = Number(await tray.getAttribute('data-made'));
    const objects = stage.locator('.ni-clen__obj');
    const ordering = (await stage.getByRole('button', { name: 'Number 1' }).count()) > 0;
    /** Badge k (1-based) onto an object: tap the badge, then the object's lane. */
    const badge = async (k: number, id: string) => {
      // Until the badge stands in its lane: a tap made while the widget is still settling can be
      // lost (seen about 1 run in 9), and then nothing is placed and Check stays disabled.
      const placed = stage.locator(`[data-lane="${id}"] .ni-clen__badge[data-badge="${k - 1}"]`);
      await expect(async () => {
        if ((await placed.count()) === 0) {
          await stage.getByRole('button', { name: `Number ${k}`, exact: true }).click();
          // The lane's drop pad, as the widget's own object tap does (a thin ribbon's middle can
          // sit over the next lane's pad, so a pointer tap there may land in the next lane).
          await stage
            .locator(`[data-lane="${id}"] > .ni-clen__pad`)
            .evaluate((el) => (el as HTMLElement).click());
        }
        await expect(placed).toHaveCount(1, { timeout: 500 });
      }).toPass({ timeout: 5000 });
    };
    // The first try: the first object (pick), or the badges in the order shown (order): wrong
    // when that is not the answer.
    if (ordering) {
      const ids = await objects.evaluateAll((els) =>
        els.map((e) => e.getAttribute('data-id') ?? ''),
      );
      for (const [k, id] of ids.entries()) await badge(k + 1, id);
    } else await objects.first().click();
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
      // The next place's product waits at the yard's end, drawn; nothing made. A full tray: nothing.
      if (waitsFor) {
        await expect(end).toHaveAttribute('data-view', `${waitsFor}-waiting`);
        await expect(said).toHaveText('Not yet. Try again!');
      } else await expect(end).toHaveAttribute('data-view', 'idle');
      expect(await shedX()).toBe(shedAt);
      expect(Number(await tray.getAttribute('data-made'))).toBe(made);
      expect(await next()).toBe('answer');
      await readyToAnswer();
      // The answer is lengths (the logged item's); the objects on screen are found by the length
      // each is drawn at (the screen may list them in another order than the regenerated item).
      const objectOf = async (length: number) => {
        const id = await stage
          .locator(`.ni-clen__obj[data-length="${length}"]`)
          .first()
          .getAttribute('data-id');
        if (!id) throw new Error(`no object of length ${length}`);
        return id;
      };
      if (ordering) {
        const { values } = item.answer as { kind: 'numbers'; values: number[] };
        for (const [k, v] of values.entries()) await badge(k + 1, await objectOf(v));
      } else {
        const answer = item.answer as { kind: 'choice'; id: string };
        const objs = (item.widget as { objects: { id: string; length: number }[] }).objects;
        const length = objs.find((o) => o.id === answer.id)?.length;
        if (length === undefined) throw new Error(`no object ${answer.id}`);
        await stage.locator(`.ni-clen__obj[data-id="${await objectOf(length)}"]`).click();
      }
      // The child is at work again: the waiting picture is gone.
      await expect(end).toHaveAttribute('data-view', 'idle');
      await check();
      await expect(cue).toHaveAttribute('data-cue', 'right');
      expect((await lastAttempt(page)).correct).toBe(true);
    }
    if (first === 'again' || first === 'right') {
      const now = Number(await tray.getAttribute('data-made'));
      if (now === made + 1) {
        // The unit this answer paid: its product, made, at the yard's end and in its place.
        const product = order[made];
        await expect(end).toHaveAttribute('data-view', `${product}-made`);
        await expect(said).toHaveText(
          product === 'glass' ? 'New glass for a window!' : 'A new piece of wood!',
        );
        await expect(
          tray.locator(`[data-yard-slot="${made}"] [data-yard-piece="set"]`),
        ).toHaveAttribute('data-product', product as string);
        paid += 1;
      }
      made = now;
    }
    expect(await shedX()).toBe(shedAt);
  }
  expect(wrongs, 'a wrong first try was played').toBeGreaterThan(0);
  expect(paid, 'a right answer paid a unit').toBeGreaterThan(0);

  // The parade: the glass and beams the tray held go to the Storehouse.
  await expect(page.getByTestId('pier-summary')).toHaveAttribute('data-workshop', 'builders-yard');
  await expect(page.getByText('All done! Look at your glass and wood!')).toBeVisible();
  const parade = page.getByTestId('yard-parade');
  const glass = Number(await parade.getAttribute('data-glass'));
  const beams = Number(await parade.getAttribute('data-beams'));
  expect(glass + beams).toBe(made);
  expect(glass - beams === 0 || glass - beams === 1).toBe(true);
  await expect(parade.locator('[data-parade-piece="glass"]')).toHaveCount(glass);
  await expect(parade.locator('[data-parade-piece="beam"]')).toHaveCount(beams);
  await page.getByRole('button', { name: 'Okay!' }).click();

  await expect(page.getByTestId('child-home')).toBeVisible();
  const events = await localEvents(page);
  const materials: Record<string, number> = {};
  if (glass > 0) materials.glass = glass;
  if (beams > 0) materials.beam = beams;
  expect(of(events, 'material.produced').filter((e) => e.payload.requestId === picked)).toEqual([
    expect.objectContaining({
      payload: expect.objectContaining({ workshopId: 'builders-yard', materials }),
    }),
  ]);
  // The workshop wrote nothing of its own.
  expect(of(events, 'material.spent')).toEqual([]);
  expect(errors).toEqual([]);
});

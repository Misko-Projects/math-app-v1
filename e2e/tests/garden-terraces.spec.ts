import { expect, type Locator, type Page, test } from '@playwright/test';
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

// #30, the Garden Terraces (W6): a third-grader whose family has built the garden (its rule is
// MUL.02 ready, which the parent's overrides give), and whose every skill but breaking a factor
// apart at five (MUL.07: 7 × 8 = 5 × 8 + 2 × 8, a number pad with the array, a split the child
// draws, the sentence alone) a parent marked mastered, gets the garden's request, opened by
// MUL.07's lesson in the garden. Each item is answered wrong first (the spec knows it only from
// its logged try): the empty dug bed, the shed where it stands, no plant; it clears as soon as the
// child tries again; then right (a lesson turn offered again too):
// the bed grows with its fence where the item's sentence (5 and the rest) or the child's own line
// splits it, and a carrot grows. At the end the carrots go to the Storehouse.
//
// The child is local to this browser (no pairing). The spec learns each item from the attempt the
// app logged (template, seed, params, response), never from the page. Time: Playwright's clock;
// nothing waits on or asserts elapsed real time.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e306', name: 'Wren', grade: '3' as const };
const SKILL = 'MUL.07';

const of = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

/**
 * Types `values` into a number pad's blanks in reading order, by the keyboard (06 §1: digits and
 * Backspace work without touching the pad): a blank is tapped to type into it, then cleared.
 */
async function fillBlanks(page: Page, stage: Locator, values: number[]) {
  const blanks = stage.locator('button[data-blank]');
  const n = Math.max(1, await blanks.count());
  for (let i = 0; i < n; i += 1) {
    if (n > 1) await blanks.nth(i).click();
    for (let k = 0; k < 3; k += 1) await page.keyboard.press('Backspace');
    await page.keyboard.type(String(values[i] ?? 1));
  }
}

/** The numbers an item's right answer types, in reading order. */
function answerValues(item: ReturnType<typeof attemptItem>): number[] {
  const a = item.answer as {
    kind: string;
    value?: number;
    values?: number[];
    target?: { value?: number };
  };
  return a.kind === 'numbers' ? (a.values ?? []) : [a.value ?? a.target?.value ?? 0];
}

/** The split line of an array to split: put in (one press of an arrow), then Next. */
async function placeLine(stage: Locator) {
  if ((await stage.locator('.ni-abw__line').count()) === 0) {
    await stage.getByRole('button', { name: 'Move the line right', exact: true }).click();
  }
  const next = stage.getByRole('button', { name: 'Next', exact: true });
  if ((await next.count()) > 0 && (await next.isEnabled())) await next.click();
}

/** The split an item's own sentence writes (MUL.07: the factor 6–9 broken at 5). */
function sentenceSplit(params: Record<string, unknown>): string {
  const a = Number(params.a);
  return `${a >= 6 && a <= 9 ? 'rows' : 'cols'}-5`;
}

test('a child plays a Garden Terraces request with wrong and right answers: the dug bed, the fence split, carrots, the parade', async ({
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
    // After the overrides: the garden's rule (MUL.02 ready) holds when it is placed.
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'garden-terraces', buildingId: 'garden-terraces', plot: [1, 2] },
    },
  ]);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();

  const requests = page.getByTestId('requests').locator('[data-request]');
  const picked = await requests.first().getAttribute('data-request');
  await requests.first().click();
  await expect(page).toHaveURL(/\/workshop\/garden-terraces$/);
  const pier = page.getByTestId('pier');
  await expect(pier).toHaveAttribute('data-workshop', 'garden-terraces');

  const stage = page.getByTestId('pier-stage');
  const cue = page.getByTestId('pier-cue');
  const tray = page.getByTestId('garden-tray');
  const bed = page.getByTestId('garden-bed');
  const said = page.getByTestId('garden-said');
  const shed = page.getByTestId('garden-shed');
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
  const shedX = async () => Math.round((await shed.boundingBox())?.x ?? -1);

  let carrots = 0;
  let wrongs = 0;
  const splits: string[] = [];
  let turnMisses = 0;
  let retryTurn = false;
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
    await expect(pier).toHaveAttribute('data-workshop', 'garden-terraces');
    if (screen === 'feedback') {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      continue;
    }
    const format = (await stage.locator('.ni-widget').getAttribute('data-format')) ?? '';
    await page.clock.fastForward(3000);
    // Before an answer: the shed alone, nothing about the item.
    if (!retryTurn) await expect(bed).toHaveAttribute('data-view', 'idle');
    shedAt ??= await shedX();
    expect(await shedX(), 'the shed keeps its place').toBe(shedAt);
    const again = retryTurn;
    retryTurn = false;
    if (format !== 'number-pad' && format !== 'array-build') {
      // The session's warm-up comes from the whole record: an untouched Check.
      await check();
      continue;
    }
    if (screen === 'turn') {
      // A lesson's turn: a wrong try (every blank 1); offered again, the right answer (known from
      // the logged try), so the lesson's own steps (on real time) are not needed.
      if (format === 'array-build') await placeLine(stage);
      if (again) {
        const tried = await lastAttempt(page);
        const turnItem = attemptItem(tried.templateId, tried.seed, tried.params);
        await fillBlanks(page, stage, answerValues(turnItem));
        // The child is at work on the turn again: the try before is gone from the garden.
        await expect(bed).toHaveAttribute('data-view', 'idle');
        await expect(said).toBeEmpty();
      } else {
        await fillBlanks(page, stage, [1, 1, 1]);
      }
      await check();
      if (again) continue;
      const after = await next();
      if (after === 'turn' && (await cue.getAttribute('data-cue')) !== 'right') {
        // The turn is offered again, with no cue: the garden shows the dug bed all the same.
        await expect(bed).toHaveAttribute('data-view', 'dug');
        await expect(bed.locator('[data-plant]')).toHaveCount(0);
        turnMisses += 1;
        retryTurn = true;
      }
      continue;
    }
    await expect(tray).toHaveAttribute('data-made', String(carrots));
    if (format === 'array-build') await placeLine(stage);
    await fillBlanks(page, stage, [1, 1, 1]);
    await check();
    await expect(cue).not.toHaveAttribute('data-cue', 'none');
    const first = await cue.getAttribute('data-cue');
    const attempt = await lastAttempt(page);
    const item = attemptItem(attempt.templateId, attempt.seed, attempt.params);
    if (first === 'again') {
      wrongs += 1;
      expect(attempt.correct).toBe(false);
      // The dug bed, the same whatever the answer; no plant, no fence, no carrot.
      await expect(bed).toHaveAttribute('data-view', 'dug');
      await expect(bed.locator('[data-plant], [data-part="fence"]')).toHaveCount(0);
      await expect(said).not.toHaveText(/\d/);
      expect(await shedX()).toBe(shedAt);
      expect(Number(await tray.getAttribute('data-made'))).toBe(carrots);
      expect(await next()).toBe('answer');
      await readyToAnswer();
      if (format === 'array-build') await placeLine(stage);
      await fillBlanks(page, stage, answerValues(item));
      // The child is at work again: the dug bed is gone.
      await expect(bed).toHaveAttribute('data-view', 'idle');
      await check();
      await expect(cue).toHaveAttribute('data-cue', 'right');
      expect((await lastAttempt(page)).correct).toBe(true);
    } else {
      expect(first).toBe('right');
    }
    // Right: the bed, split where the item's sentence or the child's own line splits it (from the
    // log, not the page), and a carrot.
    const right = await lastAttempt(page);
    const w = item.widget as { format: string; stimulus?: { kind: string } };
    const response = (right as { response?: { kind: string; value?: { split?: number } } })
      .response;
    const want =
      w.format === 'array-build'
        ? `cols-${response?.value?.split}`
        : item.templateId === 'MUL.07.t1' || item.templateId === 'MUL.07.t3'
          ? sentenceSplit(right.params)
          : null;
    if (want) {
      await expect(bed).toHaveAttribute('data-view', 'bed');
      await expect(bed).toHaveAttribute('data-split', want);
      await expect(bed.locator('[data-part="fence"]')).toHaveCount(1);
      await expect(said).toHaveText('A fence splits the bed. Two parts make the whole bed.');
      splits.push(`${item.templateId} ${want}`);
    } else {
      await expect(bed).not.toHaveAttribute('data-view', 'dug');
    }
    expect(await shedX()).toBe(shedAt);
    const made = Number(await tray.getAttribute('data-made'));
    expect(made === carrots + 1 || made === Number(await tray.getAttribute('data-total'))).toBe(
      true,
    );
    carrots = made;
    await expect(tray).toHaveAccessibleName(carrots === 1 ? '1 veggie' : `${carrots} veggies`);
  }
  expect(wrongs).toBeGreaterThan(0);
  expect(splits.length, 'a right answer showed the fence split').toBeGreaterThan(0);
  expect(carrots).toBeGreaterThan(0);
  expect(turnMisses, 'a missed lesson turn showed in the garden').toBeGreaterThan(0);

  // The parade: the shed with its carrot, the carrots along the meadow to the Storehouse.
  await expect(page.getByTestId('pier-summary')).toHaveAttribute(
    'data-workshop',
    'garden-terraces',
  );
  await expect(page.getByText('All done! Look at your veggies!')).toBeVisible();
  await expect(page.getByTestId('garden-parade')).toHaveAttribute('data-made', String(carrots));
  await expect(page.getByTestId('garden-parade-carrots')).toHaveAccessibleName(
    `${carrots} veggies go to the storehouse`,
  );
  await page.getByRole('button', { name: 'Okay!' }).click();

  await expect(page.getByTestId('child-home')).toBeVisible();
  const events = await localEvents(page);
  expect(of(events, 'material.produced').map((e) => e.payload)).toEqual([
    expect.objectContaining({
      requestId: picked,
      workshopId: 'garden-terraces',
      materials: { produce: carrots },
    }),
  ]);
  const attempts = of(events, 'attempt');
  expect(attempts.filter((a) => a.payload.correct === false).length).toBeGreaterThanOrEqual(wrongs);
  for (const a of attempts) expect(a.payload.workshopId).toBe('garden-terraces');
  expect(errors).toEqual([]);
});

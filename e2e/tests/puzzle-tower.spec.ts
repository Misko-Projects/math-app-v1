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

// #33, the Puzzle Tower (W13): a third-grader whose family has built the tower (it opens from
// grade 1) and whose every skill but the balance puzzle's (PUZ.05) a parent marked mastered gets
// the tower's request; PUZ.05's lesson was met before (one earlier practice try), so the request is
// practice. Its card draws the piece of star decor it pays. The request pays no material: the one
// star in the band's pocket is stitched a run for every finished puzzle, and closes with the last.
//
// Each balance is answered blind first (0): when that is wrong, the needle lies beside the star,
// the star as it was, the tower where it stands; then right (the item's own answer, known from the
// logged try): one more run. At the end the summary shows the piece the request paid, says the
// new-thing line, and the log holds that piece's grant.
//
// Two endings of the same play. Next on the last feedback shows the summary. Home there goes
// home, with no summary, and the request is still whole: the runner decided its end on that
// answer, so the piece is paid and ‘request.completed’ does not say it ended early. The last
// feedback here is the prerequisite probe's (ALG.07, a prerequisite of PUZ.05): answered wrong
// first, it ends the request complete with tasks still planned (04 §6.4), before the star closes.
//
// The child is local to this browser (no pairing). The spec learns each item from the attempt the
// app logged (template, seed, params), never from the page. Time: Playwright's clock; nothing
// waits on or asserts elapsed real time.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e313', name: 'Oskar', grade: '3' as const };
const SKILL = 'PUZ.05';
const NUMBER_FORMATS = new Set(['balance', 'number-pad']);
const PIECES = ['star-statue', 'crystal-tower', 'telescope', 'moon-lamp'];
/** The prerequisite the runner probes in this request; its failed probe ends it. */
const PROBE = 'ALG.07';

const of = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

for (const ending of ['summary', 'home'] as const)
  test(`a third-grader plays a Puzzle Tower request with wrong and right answers; its piece goes to the island (${ending} on the last feedback)`, async ({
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
      pastAttempt(CHILD.id, 'PUZ.05.t1', 0),
      {
        type: 'building.placed',
        childId: CHILD.id,
        payload: { instanceId: 'puzzle-tower', buildingId: 'puzzle-tower', plot: [1, 2] },
      },
    ]);
    await page.getByTestId('tap-to-start').click();
    await page.getByRole('button', { name: CHILD.name, exact: true }).click();
    await expect(page.getByTestId('child-home')).toBeVisible();

    // The tower's card draws the piece it pays, one picture, larger than a material's.
    const requests = page.getByTestId('requests').locator('[data-request]');
    const card = requests.filter({ has: page.locator('[data-picture^="decor/"]') }).first();
    await expect(card).toBeVisible();
    const picked = await card.getAttribute('data-request');
    const pictured = await card
      .locator('[data-picture]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-picture')));
    expect(pictured).toHaveLength(1);
    // Its name says what the picture shows.
    await expect(card).toHaveAccessibleName(/A new thing for your island/);
    await card.click();
    await expect(page).toHaveURL(/\/workshop\/puzzle-tower$/);
    const pier = page.getByTestId('pier');
    await expect(pier).toHaveAttribute('data-workshop', 'puzzle-tower');

    const stage = page.getByTestId('pier-stage');
    const cue = page.getByTestId('pier-cue');
    const star = page.getByTestId('tower-star');
    const tower = page.getByTestId('tower-building');
    const total = Number(await star.getAttribute('data-total'));
    expect(total).toBeGreaterThan(1);
    await expect(star).toHaveAttribute('data-closed', 'false');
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
    const towerX = async () => Math.round((await tower.boundingBox())?.x ?? -1);
    const runs = async () => Number(await star.getAttribute('data-runs'));

    let wrongs = 0;
    let rights = 0;
    let warmUps = 0;
    let towerAt: number | null = null;
    let probes = 0;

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
      if (screen === 'summary') {
        expect(probes, 'the summary follows the probe').toBe(1);
        break;
      }
      expect(screen, 'the request ends with its summary').not.toBe('home');
      await expect(pier).toHaveAttribute('data-workshop', 'puzzle-tower');
      if (screen === 'feedback') {
        const probed = (await lastAttempt(page)).templateId.startsWith(`${PROBE}.`);
        probes += probed ? 1 : 0;
        if (probed && ending === 'home') {
          await page.getByRole('button', { name: 'Go home' }).click();
          break;
        }
        await page.getByRole('button', { name: 'Next', exact: true }).click();
        continue;
      }
      const format = (await stage.locator('.ni-widget').getAttribute('data-format')) ?? '';
      await page.clock.fastForward(3000);
      // Before an answer: the needle rests at the thread's end.
      if ((await cue.getAttribute('data-cue')) === 'none')
        await expect(star).toHaveAttribute('data-needle', 'idle');
      towerAt ??= await towerX();
      expect(await towerX(), 'the tower keeps its place').toBe(towerAt);
      const before = await runs();
      await expect(star).toHaveAttribute('data-closed', 'false');
      if (!NUMBER_FORMATS.has(format)) {
        // A warm-up of another format, answered blind: the first enabled control, or a typed 1.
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
      await answerBlind(stage, format);
      await check();
      await expect(cue).not.toHaveAttribute('data-cue', 'none');
      const first = await cue.getAttribute('data-cue');
      const attempt = await lastAttempt(page);
      const item = attemptItem(attempt.templateId, attempt.seed, attempt.params);
      if (first === 'again') {
        wrongs += 1;
        expect(attempt.correct).toBe(false);
        // Not finished: the needle beside the star, the star as it was.
        await expect(star).toHaveAttribute('data-needle', 'waiting');
        expect(await runs()).toBe(before);
        expect(await towerX()).toBe(towerAt);
        expect(await next()).toBe('answer');
        await readyToAnswer();
        const answer = item.answer as { kind: 'number'; value: number };
        expect(answer.kind).toBe('number');
        await enterNumber(stage, answer.value);
        await expect(star).toHaveAttribute('data-needle', 'idle');
        await check();
        await expect(cue).toHaveAttribute('data-cue', 'right');
        expect((await lastAttempt(page)).correct).toBe(true);
      }
      if (first === 'again' || first === 'right') {
        // Finished: one run more, the needle at its end; closed only by the last.
        rights += 1;
        await expect(star).toHaveAttribute('data-runs', String(before + 1));
        await expect(star).toHaveAttribute('data-needle', 'made');
        await expect(star).toHaveAttribute('data-closed', String(before + 1 === total));
      }
      expect(await towerX()).toBe(towerAt);
    }
    expect(wrongs, 'a wrong first try was played').toBeGreaterThan(0);
    expect(rights, 'a right answer stitched a run').toBeGreaterThan(0);

    expect(probes, 'the probe was played, and was the last').toBe(1);
    if (ending === 'summary') {
      // The summary: the piece the request paid, and the line that says so.
      await expect(page.getByTestId('pier-summary')).toHaveAttribute(
        'data-workshop',
        'puzzle-tower',
      );
      await expect(page.getByText('All done! A new thing for your island!')).toBeVisible();
      const parade = page.getByTestId('tower-parade');
      await expect(parade).toHaveAttribute('data-piece', pictured[0] as string);
      await page.getByRole('button', { name: 'Okay!' }).click();
    }

    // Home: straight home, no summary on the way.
    await expect(page.getByTestId('child-home')).toBeVisible();
    if (ending === 'home') await expect(page.getByTestId('pier-summary')).toHaveCount(0);
    const events = await localEvents(page);
    const grants = of(events, 'collection.unlocked').filter((e) => e.payload.kind === 'decor');
    expect(grants).toHaveLength(1);
    const id = grants[0]?.payload.id as string;
    expect(PIECES).toContain(id);
    expect(pictured[0]).toBe(`decor/${id}`);
    // The request completed, finished (not left early); the tower paid no material and spent none.
    const completed = of(events, 'request.completed').filter((e) => e.payload.requestId === picked);
    expect(completed).toHaveLength(1);
    expect(completed[0]?.payload.endedEarly).toBe(false);
    for (const e of of(events, 'material.produced'))
      expect(e.payload.workshopId).not.toBe('puzzle-tower');
    expect(of(events, 'material.spent')).toEqual([]);
    expect(errors).toEqual([]);
  });

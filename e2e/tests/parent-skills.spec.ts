import * as engine from '@number-island/engine';
import type { ChildId, LearnerState } from '@number-island/shared';
import { expect, type Page, test } from '@playwright/test';
import {
  type LocalEvent,
  learnerProjection,
  localEvents,
  seedEvents,
  seedLocalChild,
} from '../fixtures/localChild';
import { playedWeeks } from '../fixtures/parentSeed';
import { contentVersion, skillGraph } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { expectNoAxeViolations } from '../support/axe';
import { giveStubToken, openStubbedParentArea, stubParentServer } from '../support/parentGateStub';
import { expectTargets } from '../support/targets';

// #23 (06 §3 Skill Map): a parent opens Skills for a kindergartner with weeks of play, opens a
// skill she is being taught, marks it as learned through the confirmation, and sees "set by you".
// The planner's new-skill pool (its frontier, plan.ts) no longer holds it, and the island plans
// again when the child goes back. Then the parent starts it again. Axe runs on the areas, one
// area, the skill's page and the dialog; each page fits the four sizes. The child is local to this
// browser and the PIN check is stubbed (no pairing).

const ADA = { id: '019c0000-0000-7000-8000-00000000e5a1', name: 'Ada', grade: 'K' as const };
const SKILL = 'CNT.05';
const DAY = 86_400_000;
const ASSUMED = ['CNT.01', 'CNT.02', 'CPS.01', 'ADD.01', 'ADD.24', 'SUB.01', 'ADD.02'];

function family(now: number): LocalEvent[] {
  return [
    {
      type: 'placement.completed',
      childId: ADA.id,
      ts: now - 4 * DAY,
      payload: {
        placementId: 'p-ada',
        strand: null,
        posterior: Object.fromEntries(ASSUMED.map((k) => [k, 0.9])),
        assumed: ASSUMED,
        items: 12,
        reason: 'budget',
      },
    },
    ...playedWeeks({ id: ADA.id, skills: ['CNT.03'] }, now, { seed: 3, weeks: 2 }),
    ...playedWeeks({ id: ADA.id, skills: [SKILL, 'SUB.03'] }, now, { seed: 5, weeks: 1 }),
    {
      type: 'skill.override',
      childId: ADA.id,
      ts: now - 9 * DAY,
      payload: { skillId: 'SUB.02', to: 'mastered' },
    },
  ].sort((a, b) => a.ts - b.ts);
}

/** The planner's new-skill pool for the child's stored learner state. */
async function frontier(page: Page, childId = ADA.id): Promise<string[]> {
  const state = (await learnerProjection(page, childId)) as unknown as LearnerState;
  const model = engine.learnerModelFor(skillGraph(), { childId: childId as ChildId, isK: true });
  return model.frontier(state);
}

async function fits(page: Page, what: string) {
  for (const [w, h] of [
    [1280, 800],
    [960, 600],
    [800, 1280],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sideways, `${what} ${w}×${h}: no sideways scroll`).toBeLessThanOrEqual(0);
    // Links inside a sentence are exempt (WCAG 2.5.8 inline); every other control is ≥ 44 px.
    const small = await page
      .locator('main a, main button, nav a, header button')
      .evaluateAll((els) =>
        els
          .filter((el) => !el.closest('p'))
          .map((el) => ({ r: el.getBoundingClientRect(), t: el.textContent?.trim() ?? '' }))
          .filter(({ r }) => r.width > 0 && Math.min(r.width, r.height) < 44)
          .map(({ r, t }) => `${t} ${Math.round(r.width)}×${Math.round(r.height)}`),
      );
    expect(small, `${what} ${w}×${h}: touch targets ≥ 44 px`).toEqual([]);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

test('a parent marks a skill as learned, sees "set by you", the planner moves on; then starts it again', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'android-tablet', 'a tablet journey');
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await quietNarration(page);
  await stubParentServer(page);
  await seedLocalChild(page, ADA);
  await giveStubToken(page);
  await seedEvents(page, family(Date.now()), contentVersion());
  await openStubbedParentArea(page);

  await test.step('the areas, then Counting', async () => {
    await page.getByRole('link', { name: 'Skills', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Ada’s skills by area' })).toBeVisible();
    await expect(page.getByTestId('skills-top-line')).toContainText('Being learned now:');
    await expectNoAxeViolations(page, 'Skills: the areas');
    await fits(page, 'areas');
    await page.locator('a[href$="/skills/CNT"]').click();
    await expect(page.getByRole('heading', { level: 2, name: /^Counting/ })).toBeVisible();
    await expect(page.getByText('Not ready yet: needs other skills first.')).toBeVisible();
    await expectNoAxeViolations(page, 'Skills: one area');
    await fits(page, 'area');
  });

  await test.step('the skill’s evidence, and Mark as learned through the confirmation', async () => {
    expect(await frontier(page)).toContain(SKILL);
    await page.locator(`a[href$="/${SKILL}"]`).click();
    await expect(page.getByRole('heading', { name: 'Last tries counted' })).toBeVisible();
    await expect(page.getByText('Being learned', { exact: true })).toBeVisible();
    await expectNoAxeViolations(page, 'Skills: the skill page');
    await fits(page, 'skill');
    const mark = page.getByRole('button', { name: 'Mark as learned' });
    await mark.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('The game will stop teaching it');
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await expectNoAxeViolations(page, 'Skills: the Mark as learned dialog');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(mark).toBeFocused();
    await mark.click();
    await dialog.getByRole('button', { name: 'Mark as learned' }).click();
    await expect(page.getByText('Learned (set by you)', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/^Marked as learned by you on /)).toBeVisible();
  });

  await test.step('the planner no longer offers it as new work; the island plans again', async () => {
    await expect.poll(() => frontier(page)).not.toContain(SKILL);
    const state = (await learnerProjection(page, ADA.id)) as unknown as LearnerState;
    expect(state.skills[SKILL]?.override).toBe('mastered');
    await page.getByRole('button', { name: 'Back to the island' }).click();
    await page.getByTestId('tap-to-start').click();
    await page.getByRole('button', { name: ADA.name, exact: true }).click();
    await expect(page.getByTestId('requests').locator('[data-request]').first()).toBeVisible();
  });

  await test.step('Start again: the skill is new work again', async () => {
    await openStubbedParentArea(page);
    await page.getByRole('link', { name: 'Skills', exact: true }).click();
    await page.locator('a[href$="/skills/CNT"]').click();
    await page.locator(`a[href$="/${SKILL}"]`).click();
    await page.getByRole('button', { name: 'Start again' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Start again' }).click();
    await expect(page.getByText('Ready to start', { exact: true }).first()).toBeVisible();
    await expect.poll(() => frontier(page)).toContain(SKILL);
  });
  expect(errors).toEqual([]);
});

// #297 (06 §3): a skill on hold says why it waits and for what, apart from its estimate, and shows
// the nearest skill the child can practise now; coming back to the area's list keeps the place.

const LONG = { ...ADA, id: '019c0000-0000-7000-8000-00000000e297', name: 'Maximiliana-Josephine' };
const HELD = 'CNT.05';
const BEFORE = 'CNT.03';

/** Two weeks on a skill and another; then the parent starts the skills before it again. */
function onHold(now: number): LocalEvent[] {
  const mark = (skillId: string, to: string, ts: number): LocalEvent => ({
    type: 'skill.override',
    childId: LONG.id,
    ts,
    payload: { skillId, to },
  });
  return [
    ...['CNT.01', 'CNT.02', BEFORE].map((s, i) => mark(s, 'mastered', now - 30 * DAY + i)),
    ...playedWeeks({ id: LONG.id, skills: [HELD, 'SUB.03'] }, now - DAY, { seed: 5, weeks: 2 }),
    mark('CNT.02', 'reset', now - DAY / 2),
    mark(BEFORE, 'reset', now - DAY / 2 + 1),
  ].sort((a, b) => a.ts - b.ts);
}

test('a skill on hold names what it waits for and a next step; Back returns to the same place', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'android-tablet', 'a tablet journey');
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await quietNarration(page);
  await stubParentServer(page);
  await seedLocalChild(page, LONG);
  await giveStubToken(page);
  await seedEvents(page, onHold(Date.now()), contentVersion());
  await openStubbedParentArea(page);
  const events = (await localEvents(page)).length;

  const list = page.getByRole('heading', { level: 2, name: 'Counting', exact: true });
  const evidence = page.getByRole('heading', { name: 'Last tries counted' });
  const path = page.getByRole('list', { name: /^The path/ });
  const row = (skill: string) => page.locator(`main li a[href$="/${skill}"]`);
  const scrolled = () => page.evaluate(() => Math.round(window.scrollY));
  const back = page.getByRole('link', { name: 'Back to Counting' });
  /** Opens a row from a scrolled list; says how far it was scrolled. */
  const openFrom = async (skill: string): Promise<number> => {
    await row(skill).evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const y = await scrolled();
    expect(y).toBeGreaterThan(100);
    await row(skill).click();
    await expect(evidence).toBeVisible();
    expect(await scrolled(), 'a skill opens at its top').toBe(0);
    return y;
  };
  const backAt = async (skill: string, y: number) => {
    await expect(list).toBeVisible();
    await expect(row(skill)).toBeFocused();
    expect(Math.abs((await scrolled()) - y), 'the same scroll position').toBeLessThanOrEqual(1);
  };

  await page.getByRole('link', { name: 'Skills', exact: true }).click();
  await page.locator('a[href$="/skills/CNT"]').click();
  await expect(list).toBeVisible();

  await test.step('why it waits, the path and the estimate', async () => {
    await row(HELD).click();
    await expect(page.getByText('On hold (needs other skills first)')).toBeVisible();
    await expect(
      page.getByText(`It waits until ${LONG.name} can do the skill it still needs first.`),
    ).toBeVisible();
    // What it waits for waits too: the path starts at the skill behind that one.
    await expect(path.getByRole('heading')).toHaveText(['Next step', 'Waits for', 'This skill']);
    const step = path.getByRole('link');
    await expect(step).toHaveAttribute('href', /\/CNT\.02$/);
    expect(await frontier(page, LONG.id)).toContain('CNT.02');
    await expect(step).toBeInViewport({ ratio: 1 });
    const idea = page.getByText('Try this together, away from the tablet');
    await expect(idea).toBeInViewport({ ratio: 1 });
    // The estimate stands with the tries it comes from, not beside the hold.
    const tries = page.locator('main section').filter({ has: evidence });
    await expect(tries).toContainText('How likely a right first answer is');
    await expect(tries).toContainText('The wait is about the skills before it');
    await expectNoAxeViolations(page, 'Skills: a skill on hold');
  });

  await test.step('it fits every size and 200 % text, each action with its own 44 px box', async () => {
    for (const [w, h] of [
      [1280, 800],
      [960, 600],
      [800, 1280],
      [640, 400],
      [390, 844],
      [320, 640],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await expectTargets(page, `on hold, ${w}×${h}`);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    const text = (size: string) =>
      page.evaluate((s) => {
        document.documentElement.style.fontSize = s;
      }, size);
    await text('200%');
    await expectTargets(page, 'on hold, 200 % text');
    await text('');
    await back.click();
    await expect(list).toBeVisible();
  });

  await test.step('the page’s Back and the browser’s Back return to the place', async () => {
    const y = await openFrom('CNT.14');
    await back.click();
    await backAt('CNT.14', y);
    const y2 = await openFrom('CNT.09');
    await page.goBack();
    await backAt('CNT.09', y2);
  });

  await test.step('the last link that led away has the focus: the path’s, Back, or the header’s', async () => {
    await openFrom('CNT.14');
    const title = page.getByRole('heading', { level: 2, name: /^Each number is one more/ });
    await expect(title).toBeVisible();
    const overview = page.locator('header').getByRole('link', { name: 'Overview', exact: true });
    for (const link of [path.getByRole('link'), back, overview]) {
      await link.click();
      // The header stays while pages change, so its link keeps the focus until the page has gone
      // and is there again.
      await expect(title).toBeHidden();
      await page.goBack();
      await expect(title).toBeVisible();
      await expect(link).toBeFocused();
      await expect(link).toBeInViewport({ ratio: 1 });
      expect(await scrolled()).toBe(0);
    }
    await back.click();
    await expect(list).toBeVisible();
  });

  await test.step('in a window of another shape, Back still shows the skill that was opened', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    const y = await openFrom('CNT.09');
    await page.setViewportSize({ width: 1280, height: 800 });
    await back.click();
    await expect(row('CNT.09')).toBeFocused();
    await expect(row('CNT.09')).toBeInViewport({ ratio: 1 });
    // The list is shorter here: the old position is past the row, or past the list's end.
    expect(await scrolled()).toBeLessThan(y);
  });

  await test.step('with the keyboard, and after another skill of the path', async () => {
    const y = await openFrom('CNT.06');
    // From the top: the path's link, then another skill's page, then its Back link.
    const link = path.getByRole('link');
    const to = await link.getAttribute('href');
    await link.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${to}$`));
    await expect(path).toBeVisible();
    await back.focus();
    await page.keyboard.press('Enter');
    await backAt('CNT.06', y);
    // Focus is in the list again: Tab goes on to the next skill.
    await page.keyboard.press('Tab');
    await expect(row('CNT.07')).toBeFocused();
  });

  await test.step('looking changes nothing: no event was written', async () => {
    expect((await localEvents(page)).length).toBe(events);
  });
  expect(errors).toEqual([]);
});

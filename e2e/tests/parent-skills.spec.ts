import * as engine from '@number-island/engine';
import type { ChildId, LearnerState } from '@number-island/shared';
import { expect, type Page, test } from '@playwright/test';
import {
  type LocalEvent,
  learnerProjection,
  seedEvents,
  seedLocalChild,
} from '../fixtures/localChild';
import { playedWeeks } from '../fixtures/parentSeed';
import { contentVersion, skillGraph } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { expectNoAxeViolations } from '../support/axe';
import { giveStubToken, openStubbedParentArea, stubParentServer } from '../support/parentGateStub';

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
async function frontier(page: Page): Promise<string[]> {
  const state = (await learnerProjection(page, ADA.id)) as unknown as LearnerState;
  const model = engine.learnerModelFor(skillGraph(), { childId: ADA.id as ChildId, isK: true });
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

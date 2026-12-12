import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  type LocalEvent,
  localEvents,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { attemptItem } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { ANSWER, type Screen, touchAgain } from '../fixtures/workshopPlay';
import { expectNoAxeViolations } from '../support/axe';
import { giveStubToken, openStubbedParentArea, stubParentServer } from '../support/parentGateStub';

// Golden journey 5 (09 §3), the mistake path: wrong answers trigger the hint ladder, the tier
// step-down and a misconception alert that the parent sees in the parent area's Overview.
//
// - The child is local to this browser (no pairing, 08 §2 rate limit). The parent gate's server
//   calls are stubbed in ONE place (e2e/support/parentGateStub.ts); the real gate is covered by
//   parent-gate.spec.ts.
// - Ada (Kindergarten) has counting to 20 and counting objects in a line behind her (two parent
//   overrides), so her request practises CNT.03 ("the last number counted tells how many"), whose
//   items are drawn concrete and pictorial. On a picture of n things she answers n + 1, the
//   off-by-one count of MC.off-by-one-counting (03 §7.2; it matches from n = 4), and then the
//   right count on her second try.
// - The hint ladder: after a wrong first try the pier plays a hint (`data-phase="hint"`) and the
//   second try records it (`hintsUsed` ≥ 1).
// - The tier step-down (04 §7b): two wrong first tries at one tier send the skill one tier lower
//   for the rest of the request. What the app exposes is the logged attempts' `tier` and the
//   widget's `data-tier`: the next CNT.03 item after two pictorial misses is concrete.
// - The page runs on Playwright's clock, fixed, so the plan is the same in every run.

const ADA = { id: '019c0000-0000-7000-8000-00000000e5a1', name: 'Ada', grade: 'K' as const };
const BEN = { id: '019c0000-0000-7000-8000-00000000e5b2', name: 'Ben', grade: '2' as const };
const SKILL = 'CNT.03';
const RULE = 'MC.off-by-one-counting';
const TIERS = ['concrete', 'pictorial', 'abstract'];

const misconception = (
  JSON.parse(
    readFileSync(
      fileURLToPath(new URL('../../packages/content/dist/misconceptions.json', import.meta.url)),
      'utf8',
    ),
  ) as { id: string; name: string; parentTip: string }[]
).find((m) => m.id === RULE);

interface Attempt {
  skillId: string;
  tier: string;
  attemptNo: number;
  correct: boolean;
  hintsUsed: number;
  misconceptionIds: string[];
}

async function attempts(page: Page): Promise<Attempt[]> {
  return (await localEvents(page))
    .filter((e: LocalEvent) => e.type === 'attempt' && e.childId === ADA.id)
    .map((e) => e.payload as unknown as Attempt);
}

/** The number of things in the item's picture, or 0 when it shows none. */
async function pictureCount(stage: Locator): Promise<number> {
  return stage
    .getByRole('group', { name: 'Look at the picture' })
    .locator('[data-kind="object"]')
    .count();
}

/** Says a number on the item's pad or choices. */
async function say(stage: Locator, n: number): Promise<void> {
  const whole = stage.getByRole('button', { name: String(n), exact: true });
  if ((await whole.count()) > 0) {
    await whole.first().click();
    return;
  }
  for (const d of String(n)) await stage.locator(`.ni-pad__key[aria-label="${d}"]`).click();
}

/**
 * Real time between two steps of the fake clock while the pier plays on its own. `toPass`'s
 * default backs off to 1 s, and a request has dozens of such steps: that wait, not the play, made
 * most of the journey's time (#35). The clock still moves by the same steps.
 */
const POLL = [50];

/**
 * `waiting` (fixtures/workshopPlay.ts), plus the frustration check-in that wrong answers can
 * bring ("Do you want to stop now?"): Ada plays more.
 */
async function nextScreen(page: Page): Promise<Screen> {
  const playMore = page.getByRole('button', { name: 'Play more', exact: true });
  let screen: Screen | null = null;
  await expect(async () => {
    if (await playMore.isVisible()) {
      await playMore.click();
      throw new Error('checked in');
    }
    screen = await page.evaluate(() => {
      if (document.querySelector('[data-testid="child-home"]')) return 'home';
      if (document.querySelector('[data-testid="pier-summary"]')) return 'summary';
      const phase = document.querySelector('[data-testid="pier"]')?.getAttribute('data-phase');
      return phase === 'feedback' || phase === 'turn' || phase === 'answer' ? phase : null;
    });
    if (screen === null) {
      await page.clock.runFor(1000);
      throw new Error('still playing');
    }
  }).toPass({ intervals: POLL });
  return screen as unknown as Screen;
}

/**
 * The most attempts matching RULE among one skill's last 10 tries: an alert counts per skill, in
 * that window (04 §7, MISCONCEPTION_WINDOW), so older matches no longer count.
 */
function matchesOnOneSkill(list: readonly Attempt[]): number {
  const bySkill = new Map<string, Attempt[]>();
  for (const a of list) bySkill.set(a.skillId, [...(bySkill.get(a.skillId) ?? []), a]);
  return Math.max(
    0,
    ...[...bySkill.values()].map(
      (tries) => tries.slice(-10).filter((a) => a.misconceptionIds.includes(RULE)).length,
    ),
  );
}

/** Two first tries wrong at one tier, then a later first try on the skill one tier lower. */
function steppedDown(list: readonly Attempt[]): boolean {
  const firsts = list.filter((a) => a.skillId === SKILL && a.attemptNo === 1);
  for (let i = 1; i < firsts.length - 1; i += 1) {
    const [a, b] = [firsts[i - 1] as Attempt, firsts[i] as Attempt];
    if (a.correct || b.correct || a.tier !== b.tier) continue;
    const later = firsts.slice(i + 1);
    if (later.some((c) => TIERS.indexOf(c.tier) === TIERS.indexOf(a.tier) - 1)) return true;
  }
  return false;
}

test('golden journey 5: wrong answers bring hints, an easier tier and an alert for the parent', async ({
  page,
}) => {
  // A Kindergarten child plays on a tablet: the journey runs on the tablet project only. The
  // play path depends on the screen (the desktop's items differ), and the parent page's fit step
  // sets its own viewport sizes.
  test.skip(test.info().project.name !== 'android-tablet', 'a tablet journey');
  // Up to three requests of play, then five sizes and three axe scans: 19 to 31 s locally (#35),
  // under half the limit; before the short polls, CI runs took 25 to 60 s.
  test.setTimeout(90_000);
  expect(misconception, `${RULE} is shipped content`).toBeTruthy();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await quietNarration(page);
  await stubParentServer(page);
  await page.clock.install({ time: new Date('2026-11-18T16:00:00Z') });
  await seedLocalChild(page, ADA, BEN);
  await giveStubToken(page);
  await seedLocalEvents(page, [
    { type: 'skill.override', childId: ADA.id, payload: { skillId: 'CNT.01', to: 'mastered' } },
    { type: 'skill.override', childId: ADA.id, payload: { skillId: 'CNT.02', to: 'mastered' } },
  ]);

  const stage = page.getByTestId('pier-stage');
  const pier = page.getByTestId('pier');
  let hintSeen = false;

  await test.step('Ada answers counting items one too many, then right', async () => {
    await page.getByTestId('tap-to-start').click();
    await page.getByRole('button', { name: ADA.name, exact: true }).click();
    await expect(page.getByTestId('child-home')).toBeVisible();
    const requests = page.getByTestId('requests').locator('[data-request]');
    await requests.first().click();
    await expect(pier).toBeVisible();

    // The answer the item on screen takes on its next try (after a miss), or null on a first try.
    let retry: number | null = null;
    let played = 1;
    for (let step = 0; step < 60; step += 1) {
      const screen = await nextScreen(page);
      if (screen === 'home' || screen === 'summary') {
        // The request is over before the journey's end: the next one (at most three in all).
        if (screen === 'summary') await page.getByRole('button', { name: 'Okay!' }).click();
        await expect(page.getByTestId('child-home')).toBeVisible();
        if (played === 3) break;
        played += 1;
        await requests.first().click();
        await expect(pier).toBeVisible();
        continue;
      }
      if (screen === 'feedback') {
        await page.getByRole('button', { name: 'Next', exact: true }).click();
        continue;
      }
      if (retry === null) {
        const list = await attempts(page);
        if (steppedDown(list) && matchesOnOneSkill(list) >= 2) break;
      }
      const widget = stage.locator('.ni-widget');
      const format = (await widget.getAttribute('data-format')) ?? '';
      // Pictorial items are missed (a concrete count is made by tapping, and answered right):
      // the misses come at one tier, and the step-down goes to concrete.
      const pictorial = (await widget.getAttribute('data-tier')) === 'pictorial';
      const n = pictorial && format === 'tap-count' ? await pictureCount(stage) : 0;
      const choices = stage.getByRole('group', { name: 'Pick one' }).getByRole('button');
      const miss = screen === 'answer' && pictorial && (n > 0 || format === 'numeral-pick');
      await page.clock.fastForward(3000);
      if (retry !== null) {
        await say(stage, retry);
      } else if (miss && n > 0) {
        // One too many: the off-by-one count (it matches from 4 things).
        await say(stage, n + 1);
      } else if (miss) {
        // The picture is not readable here: the first choice, right or not.
        await choices.first().click();
      } else if (format === 'tap-count') {
        // A concrete count, right: tap every thing. Some items take the count from the taps
        // alone and go straight to Next; the others then ask how many.
        const things = stage
          .getByRole('group', { name: 'Look at the picture' })
          .getByRole('button');
        const count = await things.count();
        for (let i = 0; i < count; i += 1) await things.nth(i).click();
        const choice = stage.getByRole('button', { name: String(count), exact: true });
        const next = page.getByRole('button', { name: 'Next', exact: true });
        await expect(choice.or(next).first()).toBeVisible();
        if (!(await choice.isVisible())) {
          retry = null;
          continue;
        }
        await choice.click();
      } else if (format === 'make-set') {
        // Some runs reach a make-set item (the plan depends on timing): its untouched raft is a
        // wrong answer, as in lantern-grove.spec.ts. Never pictorial, it cannot fake a step-down.
        // Tried again, it is touched first: Check stays off after a wrong try until then (#34).
        await touchAgain(stage);
      } else {
        const answer = ANSWER[format];
        if (!answer)
          throw new Error(`journey 5 cannot answer "${format}" (fixtures/workshopPlay.ts)`);
        await answer(stage);
      }
      const wasRetry = retry !== null;
      retry = null;
      // The hint phase is watched, not polled: a short one (text mode hands the item back after the
      // feedback line, #34) cannot slip between two polls.
      if (miss && !wasRetry) {
        await pier.evaluate((el) => {
          const w = window as unknown as { __hintSeen?: boolean };
          w.__hintSeen = false;
          const seen = () => {
            if (el.getAttribute('data-phase') === 'hint') w.__hintSeen = true;
          };
          new MutationObserver(seen).observe(el, {
            attributes: true,
            attributeFilter: ['data-phase'],
          });
        });
      }
      await stage.getByRole('button', { name: 'Check' }).click();
      if (!miss || wasRetry) continue;
      const cue = page.getByTestId('pier-cue');
      await expect(cue).not.toHaveAttribute('data-cue', 'none');
      if ((await cue.getAttribute('data-cue')) !== 'again') continue;
      // The wrong first try: the hint ladder plays before the second try.
      await expect(async () => {
        const phase = await pier.getAttribute('data-phase');
        if (phase !== 'answer') {
          await page.clock.runFor(500);
          throw new Error(`still ${phase}`);
        }
      }).toPass({ intervals: POLL });
      if (await page.evaluate(() => (window as unknown as { __hintSeen?: boolean }).__hintSeen))
        hintSeen = true;
      const last = (await localEvents(page)).filter((e) => e.type === 'attempt').at(-1);
      const p = last?.payload as {
        templateId: string;
        seed: number;
        params: Record<string, number>;
      };
      const answer = attemptItem(p.templateId, p.seed, p.params).answer;
      retry =
        answer.kind === 'choice'
          ? Number(answer.id.replace(/^opt-/, ''))
          : answer.kind === 'number'
            ? answer.value
            : n;
    }

    const list = await attempts(page);
    const misses = list.filter((a) => a.skillId === SKILL && a.attemptNo === 1 && !a.correct);
    expect(misses.length, 'wrong first tries on CNT.03').toBeGreaterThanOrEqual(2);
    expect(
      matchesOnOneSkill(list),
      `attempts on one skill matching ${RULE} (an alert needs 2)`,
    ).toBeGreaterThanOrEqual(2);
    expect(hintSeen, 'a hint played after a wrong try').toBe(true);
    expect(
      list.some((a) => a.attemptNo === 2 && a.hintsUsed >= 1),
      'the second try counts the hint',
    ).toBe(true);
    expect(steppedDown(list), 'two pictorial misses bring a concrete item').toBe(true);
  });

  await test.step('the parent opens the gate and sees the alert with its activity', async () => {
    await openStubbedParentArea(page, { pageClock: true });
    await expect(page.getByRole('radio', { name: 'Ada' })).toBeChecked();
    // The rule can match on more than one counting skill: the newest alert comes first.
    const alert = page
      .getByRole('article')
      .filter({ hasText: misconception?.name ?? RULE })
      .first();
    await expect(alert).toBeVisible();
    await expect(alert.getByText('Try this together, away from the tablet:')).toBeVisible();
    await expect(alert.getByText(misconception?.parentTip.trim() ?? '')).toBeVisible();
    await expect(alert.getByText(/^In \d+ of Ada’s last \d+ tries on this skill\./)).toBeVisible();
    await alert.getByRole('button', { name: /^Show / }).click();
    await expect(alert.getByRole('listitem').first()).toContainText('Answered');
    await expectNoAxeViolations(page, 'Overview with an alert');
  });

  await test.step('Overview fits at the four sizes', async () => {
    for (const [w, h] of [
      [1280, 800],
      [960, 600],
      [800, 1280],
      [390, 844],
      // WCAG 1.4.10 reflow: 320 CSS px wide.
      [320, 640],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(() => window.scrollTo(0, 0));
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(sideways, `${w}×${h}: no sideways scroll`).toBeLessThanOrEqual(0);
      const small = await page
        .locator('main button, main label:has(input), nav a, header button')
        .evaluateAll((els) =>
          els
            .map((el) => el.getBoundingClientRect())
            .filter((r) => r.width > 0 && Math.min(r.width, r.height) < 44)
            .map((r) => `${Math.round(r.width)}×${Math.round(r.height)}`),
        );
      expect(small, `${w}×${h}: touch targets ≥ 44 px`).toEqual([]);
    }
    // The tablet: the first alert's activity and its examples button show without scrolling.
    await page.setViewportSize({ width: 960, height: 600 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const first = page.getByRole('article').first();
    const button = first.getByRole('button', { name: /^(Show|Hide) / });
    const box = await button.boundingBox();
    expect(
      box && box.y + box.height,
      '960×600: the examples button above the fold',
    ).toBeLessThanOrEqual(600);
  });

  await test.step('a child with no play, and the Family section', async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByText('Ben', { exact: true }).click();
    await expect(
      page.getByText('Ben has no play on this device yet.', { exact: false }),
    ).toBeVisible();
    await expect(page.getByText('Nothing to flag.', { exact: false })).toBeVisible();
    await expectNoAxeViolations(page, 'Overview with no play');
    await page.getByRole('link', { name: 'Family and this device' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Family and this device' }),
    ).toBeVisible();
    await expectNoAxeViolations(page, 'Family and this device');
  });

  expect(errors).toEqual([]);
});

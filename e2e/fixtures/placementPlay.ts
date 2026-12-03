// Playing the placement adventure in a spec (05 §10 step 4, Refs #26). The page runs on
// Playwright's clock (`page.clock.install()` before the app opens): before each answer the clock
// jumps ahead, so no answer is a rapid tap, and after it the clock runs the beat between boxes.

import { expect, type Locator, type Page } from '@playwright/test';
import { probeItem } from './placementMirror';
import { ANSWER } from './workshopPlay';

export type PlacementScreen = 'probe' | 'invite' | 'rest' | 'done' | 'home';

/** Waits until the adventure (or the island) waits for the child, and says which screen it is. */
export async function placementScreen(page: Page): Promise<PlacementScreen> {
  let screen: PlacementScreen | null = null;
  await expect(async () => {
    screen = await page.evaluate(() => {
      const has = (id: string) => document.querySelector(`[data-testid="${id}"]`) !== null;
      if (has('placement-invite')) return 'invite';
      if (has('placement-rest')) return 'rest';
      if (has('placement-done')) return 'done';
      if (has('child-home')) return 'home';
      const phase = document
        .querySelector('[data-testid="placement-probe"] [data-testid="pier"]')
        ?.getAttribute('data-phase');
      return phase === 'answer' ? 'probe' : null;
    });
    if (screen === null) {
      await page.clock.runFor(500);
      throw new Error('still playing');
    }
  }).toPass();
  return screen as unknown as PlacementScreen;
}

const probe = (page: Page) => page.getByTestId('placement-probe');
const stage = (page: Page) => page.getByTestId('pier-stage');

/** How many boxes of today are sorted (the row of boxes). */
export async function sortedToday(page: Page): Promise<number> {
  return Number(await page.getByTestId('placement-progress').getAttribute('aria-valuenow'));
}

/** "I haven't learned this", after a calm moment, then the beat. */
export async function skipProbe(page: Page): Promise<void> {
  await page.clock.fastForward(3000);
  await page.getByRole('button', { name: "I haven't learned this" }).click();
  await expect(page.getByTestId('placement-beat')).toBeVisible();
  await page.clock.runFor(1000);
}

/** Types a whole number on the widget's number pad, then Check. */
async function typeOnPad(s: Locator, value: number): Promise<void> {
  const pad = s.locator('.ni-pad');
  for (const digit of String(value)) await pad.locator(`.ni-pad__key[data-key="${digit}"]`).click();
  await s.getByRole('button', { name: 'Check' }).click();
}

/** Whether the spec can answer this probe right in its widget. */
export async function canAnswer(page: Page): Promise<boolean> {
  const format = await stage(page).locator('.ni-widget').getAttribute('data-format');
  if (format && format in ANSWER) return true;
  const item = await currentItem(page);
  return item.answer.kind === 'number' && (await stage(page).locator('.ni-pad').count()) > 0;
}

async function currentItem(page: Page) {
  const template = (await probe(page).getAttribute('data-template')) ?? '';
  const seed = Number(await probe(page).getAttribute('data-seed'));
  return probeItem(template, seed);
}

/**
 * Answers the probe on screen right, in its real widget: the formats the workshop specs already
 * answer (`ANSWER`), and any item whose answer is one number typed on the widget's pad.
 */
export async function answerProbe(page: Page): Promise<string> {
  const s = stage(page);
  const format = (await s.locator('.ni-widget').getAttribute('data-format')) ?? '';
  await page.clock.fastForward(3000);
  const answer = ANSWER[format];
  if (answer) {
    await answer(s);
    const check = s.getByRole('button', { name: 'Check' });
    if ((await check.count()) > 0 && (await check.isEnabled())) await check.click();
  } else {
    const item = await currentItem(page);
    const a = item.answer as unknown as { kind: string; value?: number };
    if (a.kind !== 'number' || typeof a.value !== 'number' || (await s.locator('.ni-pad').count()) === 0)
      throw new Error(`no answerer for ${format} (${item.templateId}, answer ${a.kind})`);
    await typeOnPad(s, a.value);
  }
  await expect(page.getByTestId('placement-beat')).toBeVisible();
  await page.clock.runFor(1000);
  return format;
}

/** Opens the child's session from the picker (a new session, as a child would). */
export async function openChild(page: Page, name: string): Promise<void> {
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name, exact: true }).click();
}

/** "Let's sort!" on the invitation; resolves once the invitation has gone (the engine loads first). */
export async function startSorting(page: Page): Promise<void> {
  await page.getByRole('button', { name: "Let's sort!" }).click();
  await expect(page.getByTestId('placement-invite')).toHaveCount(0);
}

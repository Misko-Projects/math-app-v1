// Playing a child's first run in a spec (05 §10; Refs #26 slice 26b), by taps, on Playwright's
// clock: the name sheet, the day's round of boxes, the first build and the resident moving in.

import { expect, type Page } from '@playwright/test';
import { type LocalEvent, localEvents } from './localChild';
import { answerProbe, canAnswer, placementScreen, skipProbe } from './placementPlay';

/** Names the island on the sheet that opened by itself: a name, then "Okay!". */
export async function nameTheIsland(page: Page, name = 'Shell'): Promise<void> {
  const sheet = page.getByTestId('name-sheet');
  await expect(sheet).toBeVisible();
  await sheet.locator(`[data-island-name="${name}"]`).click();
  await sheet.getByRole('button', { name: 'Okay!' }).click();
}

export interface Round {
  answered: number;
  skipped: number;
  /** The formats of the boxes the spec could not answer in their widget. */
  unanswered: string[];
}

/** Sorts boxes (each answered right in its widget where the spec can) until today's end. */
export async function playRound(page: Page, opts: { stopAfter?: number } = {}): Promise<Round> {
  const round: Round = { answered: 0, skipped: 0, unanswered: [] };
  for (;;) {
    if (opts.stopAfter !== undefined && round.answered + round.skipped >= opts.stopAfter)
      return round;
    if ((await placementScreen(page)) !== 'probe') return round;
    if (await canAnswer(page)) {
      await answerProbe(page);
      round.answered += 1;
    } else {
      const format = await page
        .getByTestId('pier-stage')
        .locator('.ni-widget')
        .getAttribute('data-format');
      round.unanswered.push(
        `${format ?? '?'}:${await page.getByTestId('placement-probe').getAttribute('data-template')}`,
      );
      await skipProbe(page);
      round.skipped += 1;
    }
  }
}

/**
 * The first build from the build sheet that opened by itself: the pointed card's key, then (for a
 * new building) the plot, then the construction step on the build clock.
 */
export async function buildTheFirstHome(page: Page, level: 1 | 2 = 1): Promise<void> {
  const sheet = page.getByTestId('build-sheet');
  await expect(sheet).toBeVisible();
  const pointed = page.getByTestId('build-pointed');
  await expect(sheet.locator('[data-card="shell-cottage"]')).toHaveAttribute(
    'data-level',
    String(level),
  );
  // The ring around the key pulses (CSS motion runs in real time): tap it where it stands.
  await pointed.getByRole('button').click({ force: true });
  if (level === 1) await page.locator('[data-testid="plot-targets"] button').first().click();
  await expect(page.getByTestId('construction')).toBeVisible();
  await page.clock.runFor(4500);
}

/** Runs the page clock until the sunset shows (at most `seconds`). */
export async function untilSunset(page: Page, seconds = 30): Promise<void> {
  for (let i = 0; i < seconds; i += 1) {
    if ((await page.getByTestId('sunset').count()) > 0) return;
    await page.clock.runFor(1000);
  }
  await expect(page.getByTestId('sunset')).toBeVisible();
}

export const ofType = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

/** What the adventure's boxes have paid this child, in all. */
export async function cargoPaid(page: Page, childId: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const e of ofType(await localEvents(page), 'material.produced')) {
    const p = e.payload as { requestId: string | null; materials: Record<string, number> };
    if (p.requestId !== `adventure:${childId.toLowerCase()}`) continue;
    for (const [m, n] of Object.entries(p.materials)) out[m] = (out[m] ?? 0) + n;
  }
  return out;
}

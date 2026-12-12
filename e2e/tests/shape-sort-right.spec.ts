// #35 (bug bash 1, A4): a right shape-sort answer is accepted, and the item the parent's rows
// rebuild from the attempt (template, seed, params) is the one the child sorted. One sort of each
// kind the bug was seen in: shapes (GEO.01.t2), data (DAT.01.t1) and measurement (MEA.15.t1),
// each played from the Practice Pier's content browser through the real runner.
//
// The page never says the answer: a first try puts the cards anywhere (or picks one), its
// attempt is read from the log, the item is rebuilt from it, its cards must be the cards on the
// screen, and the second try sorts them by the rebuilt item's rules.

import * as engine from '@number-island/engine';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { localEvents, seedLocalChild } from '../fixtures/localChild';
import { attemptItem } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { touchAgain } from '../fixtures/workshopPlay';

const CHILD = { id: '019c0000-0000-7000-8000-00000000e2f5', name: 'Ada', grade: 'K' as const };

interface Attempt {
  templateId: string;
  seed: number;
  params: Record<string, number | string | boolean>;
  correct: boolean;
  attemptNo: number;
}

const attempts = async (page: Page) =>
  (await localEvents(page))
    .filter((e) => e.type === 'attempt')
    .map((e) => e.payload as unknown as Attempt);

/** Check, then the cue the pier shows once the attempt is written and the item takes input again. */
async function check(page: Page, stage: Locator, logged: number): Promise<string> {
  await page.clock.fastForward(3000);
  await touchAgain(stage);
  await stage.getByRole('button', { name: 'Check' }).click();
  await expect.poll(async () => (await attempts(page)).length).toBe(logged + 1);
  const cue = page.getByTestId('pier-cue');
  await expect(cue).not.toHaveAttribute('data-cue', 'none');
  const pier = page.getByTestId('pier');
  await expect(async () => {
    await page.clock.runFor(1000);
    await expect(pier).toHaveAttribute('data-phase', /answer|feedback/, { timeout: 250 });
  }).toPass();
  return (await cue.getAttribute('data-cue')) as string;
}

type SortTarget = {
  cards: { id: string; props: Record<string, unknown> }[];
  bins: { id: string; rule: Parameters<typeof engine.ruleMatches>[0] }[];
};

for (const [search, pick, templateId] of [
  ['GEO.01', /^t2 shape-sort /, 'GEO.01.t2'],
  ['DAT.01', /^t1 shape-sort /, 'DAT.01.t1'],
  ['MEA.15', /^t1 shape-sort /, 'MEA.15.t1'],
] as const) {
  test(`a right ${templateId} sort is accepted, and its attempt rebuilds the cards on screen (#35)`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 960, height: 600 });
    await quietNarration(page);
    await page.clock.install({ time: new Date('2026-03-02T09:00:00Z').getTime() });
    await seedLocalChild(page, CHILD);
    await page.evaluate(() => localStorage.setItem('ni.dev', '1'));
    await page.getByTestId('tap-to-start').click();
    await page.getByRole('button', { name: CHILD.name, exact: true }).click();
    await page.getByRole('link', { name: 'Content browser (dev)' }).click();
    await page.getByRole('searchbox').fill(search);
    await page.getByRole('button', { name: pick }).click();

    const pier = page.getByTestId('pier');
    const stage = page.getByTestId('pier-stage');
    await expect(pier).toHaveAttribute('data-phase', 'answer');
    await expect(stage.locator('.ni-widget')).toHaveAttribute('data-format', 'shape-sort');
    const cards = stage.locator('.ni-ssort__card');
    await expect(cards.first()).toBeVisible();
    const onScreen = (await cards.evaluateAll((els) => els.map((e) => e.getAttribute('data-id'))))
      .filter((id): id is string => id !== null)
      .sort();

    // First try: every card into the first bin (a sort), or the first card alone (a find).
    const sorting = (await stage.locator('.ni-ssort__bin').count()) > 0;
    const toBin = async (cardId: string, bin: string) => {
      await stage.locator(`.ni-ssort__card[data-id="${cardId}"]`).click();
      await stage
        .locator(`[data-bin="${bin}"] > .ni-ssort__pad`)
        .evaluate((el) => (el as HTMLElement).click());
      await expect(
        stage.locator(`[data-bin="${bin}"] .ni-ssort__card[data-id="${cardId}"]`),
      ).toHaveCount(1);
    };
    if (sorting) {
      const first = await stage.locator('.ni-ssort__bin').first().getAttribute('data-bin');
      for (const id of onScreen) await toBin(id, first as string);
    } else {
      await cards.first().click();
    }
    const firstCue = await check(page, stage, 0);
    const [attempt] = await attempts(page);
    expect(attempt?.templateId).toBe(templateId);

    // The rebuilt item is the one on screen: the same cards.
    const item = attemptItem(templateId, attempt?.seed as number, attempt?.params ?? {});
    const answer = item.answer as unknown as { checker?: string; target: unknown };
    const rebuiltCards = (
      sorting
        ? (answer.target as SortTarget).cards.map((c) => c.id)
        : ((item.widget as unknown as { cards: { id: string }[] }).cards ?? []).map((c) => c.id)
    ).sort();
    expect(rebuiltCards).toEqual(onScreen);
    if (firstCue === 'right') {
      expect(attempt?.correct).toBe(true);
      expect(errors).toEqual([]);
      return;
    }

    // Second try: sorted by the rebuilt item's own rules (a card that fits no bin to the tray).
    if (sorting) {
      const target = answer.target as SortTarget;
      for (const c of target.cards) {
        const bin = target.bins.find((b) => engine.ruleMatches(b.rule, c.props))?.id ?? 'tray';
        const there = stage.locator(`[data-bin="${bin}"] .ni-ssort__card[data-id="${c.id}"]`);
        if ((await there.count()) === 0) await toBin(c.id, bin);
      }
    } else {
      const ids = new Set((answer.target as { ids: string[] }).ids);
      for (const id of onScreen) {
        const card = stage.locator(`.ni-ssort__card[data-id="${id}"]`);
        const pressed = (await card.getAttribute('aria-pressed')) === 'true';
        if (pressed !== ids.has(id)) await card.click();
      }
    }
    expect(await check(page, stage, 1)).toBe('right');
    const second = (await attempts(page)).at(-1);
    expect(second).toMatchObject({ templateId, correct: true, attemptNo: 2 });
    expect(second?.seed).toBe(attempt?.seed);
    expect(errors).toEqual([]);
  });
}

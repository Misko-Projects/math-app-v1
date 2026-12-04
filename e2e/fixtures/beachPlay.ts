// Playing Treasure Beach's three widgets in a spec (#28 W4): a first try that is wrong without
// knowing the item, and the right answer once the item is known from its logged attempt.
import type { GeneratedItem } from '@number-island/shared';
import { expect, type Locator } from '@playwright/test';

/** Plants the flag on a number line at `value` with the line's keys (Home, arrows, Enter). */
export async function plantAt(stage: Locator, value: number) {
  const strip = stage.locator('.ni-nlp__strip');
  const placed = stage.locator('.ni-nlp__anchor[data-placed="true"]');
  // One step from the start tells the line's step.
  await strip.focus();
  await strip.press('Home');
  await strip.press('Enter');
  const min = Number(await placed.getAttribute('data-value'));
  if (value === min) return;
  await strip.press('ArrowRight');
  await strip.press('Enter');
  const step = Number(await placed.getAttribute('data-value')) - min;
  await strip.press('Home');
  for (let i = 0; i < Math.round((value - min) / step); i += 1) await strip.press('ArrowRight');
  await strip.press('Enter');
  await expect(placed).toHaveAttribute('data-value', String(value));
}

/** Order: each card not already in place, smallest (or biggest) first, into its slot. */
async function orderRight(stage: Locator, item: GeneratedItem) {
  const w = item.widget as unknown as {
    items: { id: string; value: number }[];
    direction: 'asc' | 'desc';
    fixed?: Record<number, string>;
  };
  const fixed = new Set(Object.values(w.fixed ?? {}));
  const sorted = [...w.items].sort((a, b) =>
    w.direction === 'desc' ? b.value - a.value : a.value - b.value,
  );
  const board = stage.locator('.ni-ord');
  // A wrong try leaves its cards in the boxes: take them back to the tray first.
  const placed = board.locator('[data-placed]');
  for (let i = 0; i < 8 && (await placed.count()) > 0; i += 1) await placed.first().click();
  for (const [i, it] of sorted.entries()) {
    if (fixed.has(it.id)) continue;
    const byLabel = board.locator(`.ni-ord__tray [data-place-item][aria-label="${it.value}"]`);
    const card =
      (await byLabel.count()) > 0
        ? byLabel
        : board.locator(`.ni-ord__tray [data-place-item="${it.id}"]`);
    await card.first().click();
    await board.locator(`[data-place-target="slot-${i}"]`).click();
  }
}

/** Clicks the compare choice (a side or a sign) with this id. */
async function pick(stage: Locator, id: string) {
  await stage.locator(`.ni-cmp [data-id="${id}"], .ni-cmp [data-symbol="${id}"]`).first().click();
}

/** Answers the item right in its real widget, knowing it from the log. */
export async function answerRight(stage: Locator, item: GeneratedItem) {
  // A hint's picture may be open after the wrong try: close it first.
  const page = stage.page();
  const picture = page.getByRole('dialog', { name: 'A picture to help you' });
  for (let i = 0; i < 4; i += 1) {
    if (await picture.isVisible()) {
      await picture.getByRole('button', { name: 'Okay!' }).click();
      break;
    }
    await page.clock.runFor(500);
  }
  const w = item.widget;
  const a = item.answer;
  if (w.format === 'number-line-place' && a.kind === 'placement') return plantAt(stage, a.value);
  if (w.format === 'order') return orderRight(stage, item);
  if (w.format === 'compare' && a.kind === 'choice') return pick(stage, a.id);
  throw new Error(`no right answer for ${item.templateId} (${w.format}, ${a.kind})`);
}

/**
 * A first try that is wrong, without knowing the item: the flag at the line's start (no shipped
 * target sits there), the cards in reverse order, or the compare choice that is not the first.
 */
export async function answerBlind(stage: Locator, format: string) {
  if (format === 'number-line-place') {
    const strip = stage.locator('.ni-nlp__strip');
    await strip.focus();
    await strip.press('Home');
    await strip.press('Enter');
  } else if (format === 'order') {
    const board = stage.locator('.ni-ord');
    const down = (await board.getAttribute('data-direction')) === 'desc';
    const labels = await board
      .locator('.ni-ord__tray [data-place-item]')
      .evaluateAll((cards) => cards.map((card) => card.getAttribute('aria-label') ?? ''));
    const numeric = labels.every((l) => l !== '' && Number.isFinite(Number(l)));
    // Into the open boxes (some may be filled already): biggest first when small-to-big is asked;
    // pictures in the reverse of the tray's order.
    const order = numeric
      ? labels.sort((x, y) => (down ? Number(x) - Number(y) : Number(y) - Number(x)))
      : labels.reverse();
    for (const n of order) {
      await board.locator(`.ni-ord__tray [data-place-item][aria-label="${n}"]`).first().click();
      await board
        .getByRole('button', { name: /^Box \d+$/ })
        .first()
        .click();
    }
  } else if (format === 'compare') {
    const choices = stage.locator('.ni-cmp [data-id], .ni-cmp [data-symbol]');
    await choices.last().click();
  } else throw new Error(`no blind answer for ${format}`);
}

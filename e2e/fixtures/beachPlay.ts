// Playing Treasure Beach's three widgets in a spec (#28 W4): a first try that is wrong without
// knowing the item, and the right answer once the item is known from its logged attempt.
import type { GeneratedItem } from '@number-island/shared';
import { expect, type Locator } from '@playwright/test';
import { ANSWER } from './workshopPlay';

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

/** Clicks the compare choice (a side or a sign) with this id. */
async function pick(stage: Locator, id: string) {
  await stage.locator(`.ni-cmp [data-id="${id}"], .ni-cmp [data-symbol="${id}"]`).first().click();
}

/** Answers the item right in its real widget, knowing it from the log. */
export async function answerRight(stage: Locator, item: GeneratedItem) {
  const w = item.widget;
  const a = item.answer;
  if (w.format === 'number-line-place' && a.kind === 'placement') return plantAt(stage, a.value);
  if (w.format === 'order') return (ANSWER.order as (s: Locator) => Promise<void>)(stage);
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
    const numbers = (
      await board
        .locator('.ni-ord__tray [data-place-item]')
        .evaluateAll((cards) => cards.map((card) => Number(card.getAttribute('aria-label'))))
    ).sort((x, y) => (down ? x - y : y - x));
    for (const [i, n] of numbers.entries()) {
      await board.locator(`.ni-ord__tray [data-place-item][aria-label="${n}"]`).first().click();
      await board.locator(`[data-place-target="slot-${i}"]`).click();
    }
  } else if (format === 'compare') {
    const choices = stage.locator('.ni-cmp [data-id], .ni-cmp [data-symbol]');
    await choices.last().click();
  } else throw new Error(`no blind answer for ${format}`);
}

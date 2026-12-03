// Playing the Ten-Boat Dock's four widgets in a spec (#28): a blind first try that is wrong, the
// right answer once the item is known from its logged attempt, and the lesson's make-ten turns.
import type { GeneratedItem } from '@number-island/shared';
import { expect, type Locator, type Page } from '@playwright/test';
import { localEvents } from './localChild';

export async function typeDigits(stage: Locator, value: number) {
  const pad = stage.locator('.ni-pad');
  // A pad keeps its entry after a wrong try: clear it first.
  const back = pad.locator('.ni-pad__key[data-key="back"]');
  for (let i = 0; i < 4 && (await back.count()) > 0 && (await back.isEnabled()); i += 1) {
    await back.click();
  }
  for (const digit of String(value)) await pad.locator(`.ni-pad__key[data-key="${digit}"]`).click();
}

/** A number on the widget: its pad, or its row of number tiles. */
export async function enterNumber(stage: Locator, value: number) {
  if ((await stage.locator('.ni-pad').count()) > 0) {
    await typeDigits(stage, value);
    return;
  }
  const empty = stage.getByRole('button', { name: /:$/ });
  if ((await empty.count()) > 0) await empty.first().click();
  await stage.getByRole('button', { name: String(value), exact: true }).click();
}

/**
 * Fills the ten-frame until `n` counters are in it, frame 0 first: taps the empty boxes (drawn
 * tier), or places counters from the tray into the empty places (concrete tier, tap to place);
 * then moves on to the number when the widget asks for it. Returns how many it added.
 */
export async function fillBoxes(stage: Locator, n: number): Promise<number> {
  // A short screen shows the number step on its own: back to the frame first.
  const back = stage.getByRole('button', { name: 'Go back', exact: true });
  if ((await back.count()) > 0 && (await back.isEnabled())) await back.click();
  const filled = () => stage.locator('.ni-tf__placed, .ni-tf__shade[aria-pressed="true"]').count();
  const start = await filled();
  for (let i = 0; i < 20 && (await filled()) < n; i += 1) {
    const shade = stage.locator('.ni-tf__shade[aria-pressed="false"]');
    if ((await shade.count()) > 0) {
      await shade.first().click();
    } else {
      await stage.locator('.ni-tf__counter').first().click();
      await stage.locator('.ni-tf__pad').first().click();
    }
  }
  expect(await filled()).toBe(n);
  await nextStep(stage);
  return n - start;
}

/** A widget that builds first and asks for the number next: its "Next". */
export async function nextStep(stage: Locator) {
  const next = stage.getByRole('button', { name: 'Next', exact: true });
  if ((await next.count()) > 0 && (await next.isEnabled())) await next.click();
}

/** Sets a rekenrek row to `n` beads with its keys. */
export async function setRow(stage: Locator, row: 'Top row' | 'Bottom row', n: number) {
  const slider = stage.getByRole('slider', { name: row });
  await slider.focus();
  await slider.press('Home');
  for (let i = 0; i < n; i += 1) await slider.press('ArrowLeft');
}

/** Answers the item right in its real widget, knowing it from the log. */
export async function answerRight(stage: Locator, item: GeneratedItem) {
  const a = item.answer as { kind: string; value?: number; target?: Record<string, number> };
  if (a.kind === 'number' && typeof a.value === 'number') {
    await enterNumber(stage, a.value);
    return;
  }
  const w = item.widget;
  const target = a.target ?? {};
  if (w.format === 'tenframe-fill') {
    await fillBoxes(stage, target.n ?? target.total ?? 10);
    if (typeof target.value === 'number') await enterNumber(stage, target.value);
    return;
  }
  if (w.format === 'rekenrek') {
    const n = target.n ?? 10;
    await setRow(stage, 'Top row', Math.min(10, n));
    if (n > 10) await setRow(stage, 'Bottom row', n - 10);
    if (typeof target.value === 'number') await enterNumber(stage, target.value);
    return;
  }
  throw new Error(`no right answer for ${item.templateId} (${w.format}, ${a.kind})`);
}

/** A first try that is wrong in any of the dock's widgets, without knowing the item. */
export async function answerBlind(stage: Locator, format: string) {
  if (format === 'tenframe-fill') {
    // Nothing added to the frame, and a number said: never a full ten.
    await nextStep(stage);
    const zero = stage.getByRole('button', { name: '0', exact: true });
    if ((await zero.count()) > 0) await zero.click();
  } else if (format === 'rekenrek') {
    // One bead taken off the top row.
    const top = stage.getByRole('slider', { name: 'Top row' });
    await top.focus();
    await top.press('ArrowRight');
    await top.press('ArrowRight');
    await top.press('ArrowLeft');
  } else if (format === 'number-pad') {
    await typeDigits(stage, 99);
  } else {
    await enterNumber(stage, 0);
  }
}

/** The lesson's turn (CPS.03, make ten): fill the frame and say how many, or the top row to ten. */
export async function answerTurn(stage: Locator, format: string) {
  if (format === 'tenframe-fill') {
    const added = await fillBoxes(stage, 10);
    await enterNumber(stage, added);
  } else if (format === 'rekenrek') {
    await setRow(stage, 'Top row', 10);
  } else throw new Error(`no answer for the lesson's ${format} turn`);
}

export async function lastAttempt(page: Page) {
  const attempts = (await localEvents(page)).filter((e) => e.type === 'attempt');
  return attempts.at(-1)?.payload as {
    templateId: string;
    seed: number;
    params: Record<string, number | string | boolean>;
    correct: boolean;
  };
}

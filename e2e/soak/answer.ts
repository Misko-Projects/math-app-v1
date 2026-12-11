// Answering items in their real widgets for the scripted play-through (#34): right from the item
// (`answerByItem`), right from what the widget shows (`READ_RIGHT`, for a right first try), and
// a wrong first try without knowing the item (`answerWrong`). Gathered from the workshop specs'
// helpers (e2e/fixtures/dockPlay, beachPlay, workshopPlay and the specs' own), all through the
// widgets' own controls: taps, and the keys a widget offers where the specs use them (the number
// line's strip, the rekenrek's rows, the clock's hands).
import type { GeneratedItem } from '@number-island/shared';
import type { Locator } from '@playwright/test';
import { plantAt } from '../fixtures/beachPlay';
import { enterNumber, fillBoxes, nextStep, setRow, typeDigits } from '../fixtures/dockPlay';
import { ANSWER } from '../fixtures/workshopPlay';

type Answer = GeneratedItem['answer'];

const has = async (l: Locator) => (await l.count()) > 0;

/** A number on whatever entry the widget offers: pad, number tiles, or a stepper. */
async function number(stage: Locator, v: number): Promise<boolean> {
  if (
    (await has(stage.locator('.ni-pad'))) ||
    (await has(stage.getByRole('button', { name: String(v), exact: true })))
  ) {
    await enterNumber(stage, v);
    return true;
  }
  const more = stage.getByRole('button', { name: 'One more', exact: true });
  if (await has(more)) {
    const less = stage.getByRole('button', { name: 'One less', exact: true });
    const shown = stage.locator('[aria-label^="Your answer:"]');
    for (let i = 0; i < 60; i += 1) {
      const m = /:\s*(\d+)$/.exec((await shown.first().getAttribute('aria-label')) ?? '');
      const now = m ? Number(m[1]) : null;
      if (now === v) return true;
      await (now === null || now < v ? more : less).click();
    }
  }
  return false;
}

/** Taps the choice with this id, whichever attribute the widget names its choices by. */
async function choose(stage: Locator, id: string): Promise<boolean> {
  const sel = ['data-id', 'data-choice', 'data-option', 'data-value', 'data-symbol', 'data-key']
    .map((a) => `[${a}="${id}"]`)
    .join(', ');
  const byAttr = stage.locator(sel);
  if (await has(byAttr)) {
    await byAttr.first().click();
    return true;
  }
  const byName = stage.getByRole('button', { name: id, exact: true });
  if (await has(byName)) {
    await byName.first().click();
    return true;
  }
  return false;
}

/** Order: each card not already in place, smallest (or biggest) first, into its slot. */
async function orderRight(stage: Locator, item: GeneratedItem): Promise<boolean> {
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
  const placed = board.locator('[data-placed]');
  for (let i = 0; i < 8 && (await placed.count()) > 0; i += 1) await placed.first().click();
  for (const [i, it] of sorted.entries()) {
    if (fixed.has(it.id)) continue;
    const byLabel = board.locator(`.ni-ord__tray [data-place-item][aria-label="${it.value}"]`);
    const card = (await has(byLabel))
      ? byLabel
      : board.locator(`.ni-ord__tray [data-place-item="${it.id}"]`);
    await card.first().click();
    await board.locator(`[data-place-target="slot-${i}"]`).click();
  }
  return true;
}

/** Make a set: things from the heap into the container (or back) until it holds `count`. */
async function makeSet(stage: Locator, count: number): Promise<boolean> {
  const board = stage.locator('.ni-mset');
  const inside = board.locator('[data-place-item]:not(.ni-mset__heap [data-place-item])');
  for (let i = 0; i < 30; i += 1) {
    const n = await inside.count();
    if (n === count) return true;
    if (n < count) {
      const spare = board.locator('.ni-mset__heap [data-place-item]');
      if ((await spare.count()) === 0) return false;
      await spare.first().click();
      await board.locator('[data-place-target="container"]').click();
    } else {
      await inside.last().click();
      await board.locator('[data-place-target="pile"]').click();
    }
  }
  return false;
}

/** Answers the item right in its widget. False: this script does not drive that widget yet. */
export async function answerByItem(stage: Locator, item: GeneratedItem): Promise<boolean> {
  const a = item.answer as Answer;
  const f = item.widget.format;
  if (f === 'order') return orderRight(stage, item);
  if (f === 'make-set' && a.kind === 'state') {
    const count = (a.target as { count?: number }).count;
    if (typeof count === 'number') return makeSet(stage, count);
  }
  if (f === 'number-line-place' && a.kind === 'placement') {
    await plantAt(stage, a.value);
    return true;
  }
  if (f === 'tenframe-fill' && a.kind === 'state') {
    const t = a.target as Record<string, number>;
    await fillBoxes(stage, t.n ?? t.total ?? 10);
    if (typeof t.value === 'number') await enterNumber(stage, t.value);
    return true;
  }
  if (f === 'rekenrek' && a.kind === 'state') {
    const t = a.target as Record<string, number>;
    const n = t.n ?? 10;
    await setRow(stage, 'Top row', Math.min(10, n));
    if (n > 10) await setRow(stage, 'Bottom row', n - 10);
    if (typeof t.value === 'number') await enterNumber(stage, t.value);
    return true;
  }
  if (a.kind === 'number') {
    await nextStep(stage);
    return number(stage, a.value);
  }
  if (a.kind === 'choice') return choose(stage, a.id);
  if (a.kind === 'numbers' && !a.ordered && a.values.length === 1) {
    return number(stage, a.values[0] as number);
  }
  return false;
}

/** A right first try, from what the widget shows (no item needed). */
export const READ_RIGHT: Record<string, (stage: Locator) => Promise<void>> = {
  'hundred-chart': ANSWER['hundred-chart'] as (stage: Locator) => Promise<void>,
  order: ANSWER.order as (stage: Locator) => Promise<void>,
  'tap-count': ANSWER['tap-count'] as (stage: Locator) => Promise<void>,
};

/** A first try that is wrong, without knowing the item. */
export async function answerWrong(stage: Locator, format: string): Promise<void> {
  if (format === 'hundred-chart') {
    const chart = stage.locator('.ni-hc[data-mode="next"]');
    if (await has(chart)) {
      const start = Number(await chart.locator('[data-start="true"]').getAttribute('data-n'));
      const cell = chart.locator(`[data-n="${start + 2}"]`);
      if (await has(cell)) {
        await cell.click();
        return;
      }
    }
  }
  if (format === 'tenframe-fill') {
    await nextStep(stage);
    const zero = stage.getByRole('button', { name: '0', exact: true });
    if (await has(zero)) await zero.click();
    return;
  }
  if (format === 'rekenrek') {
    const top = stage.getByRole('slider', { name: 'Top row' });
    await top.focus();
    await top.press('ArrowRight');
    await top.press('ArrowRight');
    await top.press('ArrowLeft');
    return;
  }
  if (format === 'number-line-place') {
    const strip = stage.locator('.ni-nlp__strip');
    await strip.focus();
    await strip.press('Home');
    await strip.press('Enter');
    return;
  }
  if (format === 'compare') {
    await stage.locator('.ni-cmp [data-id], .ni-cmp [data-symbol]').last().click();
    return;
  }
  if (format === 'order') {
    const board = stage.locator('.ni-ord');
    const labels = await board
      .locator('.ni-ord__tray [data-place-item]')
      .evaluateAll((cards) => cards.map((c) => c.getAttribute('aria-label') ?? ''));
    for (const n of labels.reverse()) {
      await board.locator(`.ni-ord__tray [data-place-item][aria-label="${n}"]`).first().click();
      await board
        .getByRole('button', { name: /^Box \d+$/ })
        .first()
        .click();
    }
    return;
  }
  // A number entry: a number no item here asks for.
  if (await has(stage.locator('.ni-pad'))) {
    await typeDigits(stage, 99);
    return;
  }
  const zero = stage.getByRole('button', { name: '0', exact: true });
  if (await has(zero)) {
    await zero.click();
    return;
  }
  const pick = stage.getByRole('group', { name: 'Pick one' }).getByRole('button');
  if (await has(pick)) {
    await pick.last().click();
    return;
  }
  // Otherwise the widget as it stands (an untouched Check is a wrong try).
}

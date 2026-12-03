// Playing the placement adventure in a spec (05 §10 step 4, Refs #26). The page runs on
// Playwright's clock (`page.clock.install()` before the app opens): before each answer the clock
// jumps ahead, so no answer is a rapid tap, and after it the clock runs the beat between boxes.

import type { GeneratedItem } from '@number-island/shared';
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

/**
 * Puzzle-grid "every garden of this area" (PUZ.08): the largest number on offer is the area; each
 * garden is one way to make it, rows × squares in each row, a garden turned on its side being the
 * same garden.
 */
async function everyGarden(s: Locator, count: number): Promise<void> {
  const numbers = s.getByRole('group', { name: 'Numbers' }).getByRole('button');
  const offered = (await numbers.allTextContents())
    .map((t) => Number(t.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
  const area = Math.max(...offered);
  const ways: [number, number][] = [];
  for (let r = 1; r * r <= area; r += 1) if (area % r === 0) ways.push([r, area / r]);
  for (const [i, [rows, cols]] of ways.slice(0, count).entries()) {
    await s.getByRole('button', { name: new RegExp(`Garden ${i + 1}: rows$`) }).click();
    await s
      .getByRole('group', { name: 'Numbers' })
      .getByRole('button', { name: String(rows), exact: true })
      .click();
    await s
      .getByRole('button', { name: new RegExp(`Garden ${i + 1}: squares in each row$`) })
      .click();
    await s
      .getByRole('group', { name: 'Numbers' })
      .getByRole('button', { name: String(cols), exact: true })
      .click();
  }
  await s.getByRole('button', { name: 'Check' }).click();
}

/** Order (numbers or pictures): each card, smallest (or biggest) first, into the next open slot. */
async function orderFromItem(s: Locator, item: GeneratedItem): Promise<void> {
  const w = item.widget as unknown as {
    items: { id: string; value: number }[];
    direction: 'asc' | 'desc';
    fixed?: Record<number, string>;
  };
  const fixed = new Set(Object.values(w.fixed ?? {}));
  const sorted = [...w.items].sort((a, b) =>
    w.direction === 'desc' ? b.value - a.value : a.value - b.value,
  );
  const board = s.locator('.ni-ord');
  for (const [i, it] of sorted.entries()) {
    if (fixed.has(it.id)) continue;
    await board.locator(`.ni-ord__tray [data-place-item="${it.id}"]`).first().click();
    await board.locator(`[data-place-target="slot-${i}"]`).click();
  }
  await s.getByRole('button', { name: 'Check' }).click();
}

/** Number-line-jump: hops from the start to the target, the biggest hop that does not pass it. */
async function hopToTarget(s: Locator, item: GeneratedItem): Promise<void> {
  const w = item.widget as unknown as { start: number; target: number; allowedJumps: number[] };
  let at = w.start;
  for (let n = 0; n < 40 && at !== w.target; n += 1) {
    const left = w.target - at;
    const by = w.allowedJumps
      .filter((j) => Math.sign(j) === Math.sign(left) && Math.abs(j) <= Math.abs(left))
      .sort((a, b) => Math.abs(b) - Math.abs(a))[0];
    if (by === undefined) throw new Error(`cannot hop from ${at} to ${w.target}`);
    const name = by > 0 ? `Hop ${by}` : `Hop back ${-by}`;
    await s.getByRole('button', { name, exact: true }).click();
    at += by;
  }
  await s.getByRole('button', { name: 'Check' }).click();
}

const numberTiles = (s: Locator) => s.getByRole('group', { name: 'Numbers', exact: true });

async function typeDigits(s: Locator, value: number): Promise<void> {
  const pad = s.locator('.ni-pad');
  for (const digit of String(value)) await pad.locator(`.ni-pad__key[data-key="${digit}"]`).click();
}

/** Types a whole number on the widget's number pad, then Check. */
async function typeOnPad(s: Locator, value: number): Promise<void> {
  await typeDigits(s, value);
  await s.getByRole('button', { name: 'Check' }).click();
}

/** Whether the spec can answer this probe right in its widget. */
export async function canAnswer(page: Page): Promise<boolean> {
  // The widget's controls are drawn (a flash card's after its flash) before the spec looks.
  await expect(async () => {
    if ((await stage(page).getByRole('button').count()) === 0) {
      await page.clock.runFor(500);
      throw new Error('drawing');
    }
  }).toPass();
  const format = await stage(page).locator('.ni-widget').getAttribute('data-format');
  if (format === 'tenframe-fill' || format === 'shape-sort') {
    const a = (await currentItem(page)).answer as unknown as { checker?: string };
    return a.checker === 'tenframe.total' || a.checker === 'select.exactSet';
  }
  // The workshop specs' hundred-chart answerer knows only "what comes next".
  if (format === 'hundred-chart')
    return (await stage(page).locator('.ni-hc[data-mode="next"]').count()) > 0;
  if (format && (format in ANSWER || format === 'number-line-jump')) return true;
  if (format === 'puzzle-grid')
    return (
      (await stage(page)
        .getByRole('button', { name: /Garden \d+: rows$/ })
        .count()) > 0
    );
  const item = await currentItem(page);
  if (item.answer.kind === 'number' && (await numberTiles(stage(page)).count()) > 0) return true;
  return (
    (item.answer.kind === 'number' || item.answer.kind === 'numbers') &&
    (await stage(page).locator('.ni-pad').count()) > 0
  );
}

export async function currentItem(page: Page) {
  const template = (await probe(page).getAttribute('data-template')) ?? '';
  const seed = Number(await probe(page).getAttribute('data-seed'));
  return probeItem(template, seed);
}

/**
 * Answers the probe on screen right, in its real widget: the formats the workshop specs already
 * answer (`ANSWER`), and any item whose answer is one number typed on the widget's pad.
 */
export async function answerProbe(
  page: Page,
  /** Called while the beat after the answer is on screen (evidence captures). */
  atBeat?: () => Promise<void>,
): Promise<string> {
  const s = stage(page);
  const format = (await s.locator('.ni-widget').getAttribute('data-format')) ?? '';
  await page.clock.fastForward(3000);
  const answer = format === 'order' ? undefined : ANSWER[format];
  if (format === 'order') {
    await orderFromItem(s, await currentItem(page));
  } else if (format === 'tenframe-fill' || format === 'shape-sort') {
    const item = await currentItem(page);
    const a = item.answer as unknown as { target: { n?: number; ids?: string[] } };
    if (format === 'tenframe-fill') {
      // Make n: fill the empty boxes after the ones already there, up to n.
      const start = Number((item.params as { start?: number }).start ?? 0);
      for (let i = start + 1; i <= (a.target.n ?? 0); i += 1)
        await s.getByRole('button', { name: `Box ${i}`, exact: true }).click();
    } else {
      // Find every one: each card of the set.
      for (const id of a.target.ids ?? [])
        await s.locator(`.ni-ssort__card[data-id="${id}"]`).click();
    }
    await s.getByRole('button', { name: 'Check' }).click();
  } else if (format === 'number-line-jump') {
    await hopToTarget(s, await currentItem(page));
  } else if (answer) {
    await answer(s);
    const check = s.getByRole('button', { name: 'Check' });
    if ((await check.count()) > 0 && (await check.isEnabled())) await check.click();
  } else {
    // The widget is drawn (its Check, or a story's Next) before the spec looks at its parts.
    await expect(
      s
        .getByRole('button', { name: 'Check' })
        .or(s.getByRole('button', { name: 'Next', exact: true }))
        .first(),
    ).toBeVisible();
    const item = await currentItem(page);
    const a = item.answer as unknown as { kind: string; value?: number; values?: number[] };
    // A story told card by card (story-problem): "Next" until the answer's pad shows.
    for (let i = 0; i < 6 && (await s.locator('.ni-pad').count()) === 0; i += 1) {
      const next = s.getByRole('button', { name: 'Next', exact: true });
      if ((await next.count()) === 0) break;
      await next.click();
      await page.clock.runFor(500);
    }
    const pad = (await s.locator('.ni-pad').count()) > 0;
    const gardens = s.getByRole('button', { name: /Garden \d+: rows$/ });
    if (format === 'puzzle-grid' && (await gardens.count()) > 0) {
      await everyGarden(s, await gardens.count());
    } else if (pad && a.kind === 'number' && typeof a.value === 'number') {
      await typeOnPad(s, a.value);
    } else if (pad && a.kind === 'numbers' && Array.isArray(a.values)) {
      // Several boxes ("Box 1", "Box 2"…): tap each, then its digits.
      for (const [i, v] of a.values.entries()) {
        await s.getByRole('button', { name: new RegExp(`^Box ${i + 1}:`) }).click();
        await typeDigits(s, v);
      }
      await s.getByRole('button', { name: 'Check' }).click();
    } else if (
      a.kind === 'number' &&
      typeof a.value === 'number' &&
      (await numberTiles(s).count()) > 0
    ) {
      // One number from a row of number tiles (number-bond…): its empty box, then the number.
      const empty = s.getByRole('button', { name: /:$/ });
      if ((await empty.count()) > 0) await empty.first().click();
      await numberTiles(s)
        .getByRole('button', { name: String(a.value), exact: true })
        .click();
      await s.getByRole('button', { name: 'Check' }).click();
    } else {
      throw new Error(`no answerer for ${format} (${item.templateId}, answer ${a.kind})`);
    }
  }
  await expect(page.getByTestId('placement-beat')).toBeVisible();
  await atBeat?.();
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

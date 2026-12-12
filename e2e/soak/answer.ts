// Answering items in their real widgets for the scripted play-through (#34): right from the item
// (`answerByItem`), right from what the widget shows (`READ_RIGHT`, for a right first try), and
// a wrong first try without knowing the item (`answerWrong`). Gathered from the workshop specs'
// helpers (e2e/fixtures/dockPlay, beachPlay, workshopPlay and the specs' own), all through the
// widgets' own controls: taps, and the keys a widget offers where the specs use them (the number
// line's strip, the rekenrek's rows, the clock's hands).
import { ruleMatches } from '@number-island/engine';
import type { GeneratedItem, SortRule } from '@number-island/shared';
import type { Locator } from '@playwright/test';
import { plantAt } from '../fixtures/beachPlay';
import { enterNumber, fillBoxes, nextStep, setRow, typeDigits } from '../fixtures/dockPlay';
import { ANSWER } from '../fixtures/workshopPlay';

type Answer = GeneratedItem['answer'];

const has = async (l: Locator) => (await l.count()) > 0;

/** A number on whatever entry the widget offers: pad, number tiles, or a stepper. */
async function number(stage: Locator, v: number): Promise<boolean> {
  // A pad's keys stay disabled while a hint or a line plays: wait until they take taps.
  const key = stage.locator('.ni-pad .ni-pad__key').first();
  for (let i = 0; i < 40 && (await has(key)) && !(await key.isEnabled()); i += 1)
    await stage.page().waitForTimeout(250);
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

/** Make a set with the fingers of two hands (a "hands" container): up or down to `count`. */
async function fingers(stage: Locator, count: number): Promise<boolean> {
  const hands = stage.locator('.ni-mset__handbox');
  const read = async () => {
    const labels = await stage
      .locator('[aria-label^="Left hand:"], [aria-label^="Right hand:"]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''));
    const n = (side: string) =>
      Number(/:\s*(\d+)/.exec(labels.find((l) => l.startsWith(side)) ?? '')?.[1] ?? 0);
    return { left: n('Left'), right: n('Right') };
  };
  for (let i = 0; i < 25; i += 1) {
    const { left, right } = await read();
    const total = left + right;
    if (total === count) return true;
    const up = total < count;
    const hand = up ? (left < 5 ? 0 : 1) : right > 0 ? 1 : 0;
    await hands
      .nth(hand)
      .getByRole('button', { name: up ? 'Finger up' : 'Finger down', exact: true })
      .click();
  }
  return false;
}

/** Turns the clock from `from` to `to` with its hands' keys (as clock-tower.spec does). */
async function setClock(
  stage: Locator,
  from: { h: number; m: number },
  to: { h: number; m: number },
  precision: number,
) {
  const minutes = (t: { h: number; m: number }) => ((t.h % 12) * 60 + t.m) % 720;
  const delta = (minutes(to) - minutes(from) + 720) % 720;
  const hours = Math.floor(delta / 60);
  const rest = delta - hours * 60;
  const page = stage.page();
  if (hours > 0) {
    await stage.getByRole('button', { name: 'The short hand' }).focus();
    for (let i = 0; i < hours; i += 1) await page.keyboard.press('ArrowRight');
  }
  if (rest > 0) {
    await stage.getByRole('button', { name: 'The long hand' }).focus();
    for (let i = 0; i < rest / precision; i += 1) await page.keyboard.press('ArrowRight');
  }
}

/** Types a time on the clock's pad: the hour in its box, then the minutes in theirs. */
async function typeTime(stage: Locator, t: { h: number; m: number }) {
  const page = stage.page();
  for (const [id, text] of [
    ['hours', String(t.h)],
    ['minutes', String(t.m).padStart(2, '0')],
  ] as const) {
    await stage.locator(`[data-box="${id}"]`).click();
    for (let i = 0; i < 2; i += 1) await page.keyboard.press('Backspace');
    await page.keyboard.type(text);
  }
}

/** The blanks of a sentence (array-build, area): each tapped, then its number typed. */
async function fillBlanks(stage: Locator, values: number[]) {
  const page = stage.page();
  const blanks = stage.locator('button[data-blank]');
  const n = Math.max(1, await blanks.count());
  // A tray of number tiles (a number bond's pictorial tier): the blank, then its tile.
  const tray = stage.locator('.ni-entry[data-kind="tray"]');
  for (let i = 0; i < n; i += 1) {
    if (await has(tray)) {
      if (await has(blanks)) await blanks.nth(Math.min(i, (await blanks.count()) - 1)).click();
      // A number the tray does not hold (a blind wrong try): its last tile.
      const tile = tray.locator(`.ni-pick[aria-label="${values[i] ?? 1}"]`);
      await ((await has(tile)) ? tile : tray.locator('.ni-pick')).last().click();
      continue;
    }
    if (n > 1) await blanks.nth(i).click();
    for (let k = 0; k < 3; k += 1) await page.keyboard.press('Backspace');
    await page.keyboard.type(String(values[i] ?? 1));
  }
}

/** Hops on the number line from the start to the target, biggest allowed hop first (placementPlay). */
async function hop(stage: Locator, w: { start: number; target: number; allowedJumps: number[] }) {
  let at = w.start;
  for (let n = 0; n < 40 && at !== w.target; n += 1) {
    const left = w.target - at;
    const by = w.allowedJumps
      .filter((j) => Math.sign(j) === Math.sign(left) && Math.abs(j) <= Math.abs(left))
      .sort((a, b) => Math.abs(b) - Math.abs(a))[0];
    if (by === undefined) return false;
    const button = stage.getByRole('button', {
      name: by > 0 ? `Hop ${by}` : `Hop back ${-by}`,
      exact: true,
    });
    // A hop that is not on offer (blocked, or the hopper is not where the item started): no hop.
    if (!(await has(button)) || !(await button.first().isEnabled())) return false;
    // Each hop draws its arc (`data-hop`) once it lands: wait for it, so the next tap is not
    // made while the hopper is still in the air.
    const arcs = stage.locator('[data-hop]');
    const before = await arcs.count();
    await button.first().click();
    for (let i = 0; i < 20 && (await arcs.count()) <= before; i += 1)
      await stage.page().waitForTimeout(100);
    at += by;
  }
  return true;
}

/** A widget's build step's "Next" (it pulses, so it is tapped without waiting for it to settle). */
async function stepOn(stage: Locator) {
  const next = stage.locator('.ni-steps').getByRole('button', { name: 'Next', exact: true });
  if ((await has(next)) && (await next.isEnabled())) {
    await next.click({ force: true });
    await stage.page().waitForTimeout(900);
  }
}

/** An array to split: its line put in (one press), then Next (garden-terraces.spec). */
/**
 * Array build, "make the rows" (`build-dims`): steps the pad's buttons until the board reads
 * "<rows> rows of <cols>" (its accessible name), then checks. False when it never gets there.
 */
async function buildDims(stage: Locator, rows: number, cols: number): Promise<boolean> {
  const board = stage.locator('.ni-abw__board');
  const btn = (name: string) => stage.getByRole('button', { name, exact: true });
  const read = async () => {
    const label = (await board.first().getAttribute('aria-label')) ?? '';
    const m = /(\d+)\s+rows?\s+of\s+(\d+)/.exec(label);
    return m ? { r: Number(m[1]), c: Number(m[2]) } : { r: 0, c: 0 };
  };
  for (let i = 0; i < 40; i += 1) {
    const { r, c } = await read();
    // Check is the caller's (play.ts `check`).
    if (r === rows && c === cols) return true;
    if (r !== rows) await btn(r < rows ? 'One more row' : 'Take a row away').click();
    else await btn(c < cols ? 'One more in each row' : 'One less in each row').click();
  }
  return false;
}

/**
 * Equal groups, build mode: one thing at a time from the supply into each container until each
 * holds `perGroup`, then Next, then the total (when the item asks it). Only from an empty build:
 * a widget past its build step (a second try) is left to the caller's fallback.
 */
async function equalGroups(
  stage: Locator,
  t: { groups?: number; perGroup?: number; value?: number },
): Promise<boolean> {
  const root = stage.locator('.ni-egw[data-mode="build"]');
  if (!(await has(root)) || typeof t.groups !== 'number' || typeof t.perGroup !== 'number')
    return false;
  if ((await root.getAttribute('data-step')) === 'ask') return false;
  for (let g = 0; g < t.groups; g += 1) {
    const target = stage.locator(`[data-place-target="group-${g}"]`);
    if (!(await has(target))) return false;
    for (let k = 0; k < t.perGroup; k += 1) {
      await stage.locator('[data-place-item="supply"]').first().click();
      await target.first().click();
    }
  }
  await stepOn(stage);
  if (typeof t.value === 'number' && (await has(stage.locator('.ni-entry')))) {
    if (!(await choose(stage, `opt-${t.value}`))) return number(stage, t.value);
  }
  return true;
}

async function placeLine(stage: Locator) {
  const move = stage.getByRole('button', { name: 'Move the line right', exact: true });
  if (!(await has(stage.locator('.ni-abw__line'))) && (await has(move))) await move.click();
  await nextStep(stage);
}

/**
 * A real tap on a drop pad, at a point where the pad (or something inside it) is the topmost
 * element: cards and art can sit over most of a pad. Throws when no such point is found.
 */
async function padTap(pad: Locator) {
  const point = await pad.evaluate((el) => {
    const r = el.getBoundingClientRect();
    for (const fy of [0.15, 0.5, 0.85, 0.3, 0.7])
      for (const fx of [0.1, 0.5, 0.9, 0.3, 0.7]) {
        const x = r.left + r.width * fx;
        const y = r.top + r.height * fy;
        const top = document.elementFromPoint(x, y);
        if (top && (top === el || el.contains(top))) return { x, y };
      }
    return null;
  });
  if (!point) throw new Error('no open point on the drop pad');
  await pad.page().mouse.click(point.x, point.y);
  await pad.page().waitForTimeout(300);
}

/** A real tap on a sorting bin's pad. */
async function binTap(stage: Locator, bin: string | null) {
  await padTap(stage.locator(`.ni-ssort__bin[data-bin="${bin}"] > .ni-ssort__pad`));
}

/** Shape sort: sort mode by the bins' rules (cards no bin takes stay in the tray); find-all by ids. */
async function shapeSort(stage: Locator, target: Record<string, unknown>): Promise<boolean> {
  const ids = target.ids as string[] | undefined;
  if (Array.isArray(ids)) {
    for (const id of ids) await stage.locator(`.ni-ssort__card[data-id="${id}"]`).click();
    return true;
  }
  const cards = target.cards as { id: string; props: Record<string, unknown> }[] | undefined;
  const bins = target.bins as { id: string; rule: SortRule }[] | undefined;
  if (!cards || !bins) return false;
  for (const c of cards) {
    const bin = bins.find((b) => ruleMatches(b.rule, c.props))?.id ?? 'tray';
    const card = stage.locator(`.ni-ssort__card[data-id="${c.id}"]`);
    // Already where it belongs (a card for no bin starts in the tray): leave it.
    const home = bin === 'tray' ? '.ni-ssort__tray' : `.ni-ssort__bin[data-bin="${bin}"]`;
    if (await has(stage.locator(`${home} .ni-ssort__card[data-id="${c.id}"]`))) continue;
    await card.click();
    if (bin === 'tray') await padTap(stage.locator('.ni-ssort__tray > .ni-ssort__pad'));
    else await binTap(stage, bin);
  }
  return true;
}

/** Badge k (1-based) onto an object's lane: tap the badge, then the lane's pad. */
async function badge(stage: Locator, k: number, id: string) {
  const placed = stage.locator(`[data-lane="${id}"] .ni-clen__badge[data-badge="${k - 1}"]`);
  const pad = stage.locator(`[data-lane="${id}"] > .ni-clen__pad`);
  for (let i = 0; i < 3 && (await placed.count()) === 0; i += 1) {
    await stage.getByRole('button', { name: `Number ${k}`, exact: true }).click();
    await stage.page().waitForTimeout(300);
    // A real tap on the object, near its left end at its lane's middle height: the widget places
    // the held badge in that object's lane (the pad itself sits under the object).
    const obj = stage.locator(`.ni-clen__obj[data-id="${id}"]`);
    const box = await obj.boundingBox();
    if (box)
      await obj
        .click({ force: true, position: { x: 16, y: box.height / 2 } })
        .catch(() => undefined);
    await stage.page().waitForTimeout(400);
  }
  if ((await placed.count()) > 0) return;
  // The spec's own fallback (a DOM click on the pad); counted, so the report can say so.
  await stage.getByRole('button', { name: `Number ${k}`, exact: true }).click();
  await pad.evaluate((el) => {
    const w = window as unknown as { __soakSynthetic?: number };
    w.__soakSynthetic = (w.__soakSynthetic ?? 0) + 1;
    (el as HTMLElement).click();
  });
}

/** The number chart's hidden cells (fill mode): each one's own number, typed on the pad. */
async function fillChart(stage: Locator, wrong: boolean): Promise<boolean> {
  const hidden = stage.locator('.ni-hc__cell[data-hidden="true"]');
  const n = await hidden.count();
  if (n === 0) return false;
  // The chart takes the typed number into its active cell and moves on to the next hidden one.
  const active = stage.locator('.ni-hc__cell[data-active="true"]');
  let last = -1;
  for (let i = 0; i < n + 2; i += 1) {
    if (!(await has(active))) break;
    const value = Number(await active.first().getAttribute('data-n'));
    if (value === last) break;
    last = value;
    for (const digit of String(wrong ? value + 1 : value))
      await stage.locator(`.ni-pad__key[data-key="${digit}"]`).click();
    await stage.page().waitForTimeout(400);
  }
  return true;
}

/** Change: each piece from the purse to the tray, counted up from the price (market.spec). */
const CENTS: Record<string, number> = { penny: 1, nickel: 5, dime: 10, quarter: 25, dollar: 100 };
const SMALL_FIRST = ['penny', 'nickel', 'dime', 'quarter', 'dollar'];
function countUp(price: number, paid: number): Record<string, number> {
  const out: Record<string, number> = {};
  let at = price;
  while (at < paid) {
    const k = [...SMALL_FIRST]
      .reverse()
      .find((p) => at % (CENTS[p] as number) === 0 && at + (CENTS[p] as number) <= paid) as string;
    out[k] = (out[k] ?? 0) + 1;
    at += CENTS[k] as number;
  }
  return out;
}
async function give(stage: Locator, piece: string) {
  await stage.locator(`[data-id="purse-${piece}"]`).first().click();
  await stage.locator('[data-zone="tray"] > .ni-money__pad').click();
}
async function emptyTray(stage: Locator) {
  for (let i = 0; i < 12; i += 1) {
    const top = stage.locator('[data-id^="tray-"]').first();
    if (!(await has(top))) return;
    await top.click();
    await stage.locator('[data-zone="purse"] > .ni-money__pad').click();
  }
}

/** Sharing: dealt round by round, the rest to the seagull, then the share (bakery.spec). */
async function share(stage: Locator, w: { items: number; recipients: number; ask: string }) {
  const page = stage.page();
  const back = stage.getByRole('button', { name: 'Go back', exact: true });
  if ((await has(back)) && (await back.isEnabled())) await back.click();
  const each = Math.floor(w.items / w.recipients);
  const deal = stage.getByRole('button', { name: 'Give one to each', exact: true });
  const first = stage.getByRole('button', { name: /^Pebbling 1 has \d+$/ });
  for (let i = 0; i < 40; i += 1) {
    const now = Number(/(\d+)$/.exec((await first.getAttribute('aria-label')) ?? '')?.[1] ?? 0);
    if (now >= each) break;
    if (await deal.isEnabled()) await deal.click({ force: true });
    await page.waitForTimeout(800);
  }
  if (w.items % w.recipients > 0) {
    const gull = stage.getByRole('button', { name: 'Give the seagull what is left', exact: true });
    await gull.click({ force: true });
    await page.waitForTimeout(1500);
  }
  await stepOn(stage);
  return number(stage, w.ask === 'leftover' ? w.items % w.recipients : each);
}

/** Compare lengths: the object picked, or the badges in order (builders-yard.spec). */
async function lengths(stage: Locator, item: GeneratedItem): Promise<boolean> {
  const objectOf = async (length: number) =>
    stage.locator(`.ni-clen__obj[data-length="${length}"]`).first().getAttribute('data-id');
  const a = item.answer;
  if (a.kind === 'numbers') {
    for (const [k, v] of a.values.entries()) {
      await badge(stage, k + 1, (await objectOf(v)) ?? '');
    }
    return true;
  }
  if (a.kind === 'choice') {
    const objs = (item.widget as unknown as { objects: { id: string; length: number }[] }).objects;
    const length = objs.find((o) => o.id === a.id)?.length;
    if (length === undefined) return false;
    await stage.locator(`.ni-clen__obj[data-id="${await objectOf(length)}"]`).click();
    return true;
  }
  return false;
}

/** Answers the item right in its widget. False: this script does not drive that widget yet. */
export async function answerByItem(stage: Locator, item: GeneratedItem): Promise<boolean> {
  const a = item.answer as Answer;
  const f = item.widget.format;
  if (f === 'order') return orderRight(stage, item);
  if (f === 'shape-sort' && a.kind === 'state') return shapeSort(stage, a.target);
  if (f === 'make-set' && a.kind === 'state') {
    const count = (a.target as { count?: number }).count;
    if (typeof count !== 'number') return false;
    return (await has(stage.locator('.ni-mset__hands')))
      ? fingers(stage, count)
      : makeSet(stage, count);
  }
  const w = item.widget as unknown as Record<string, unknown>;
  if (f === 'clock-set') {
    await setClock(
      stage,
      w.start as { h: number; m: number },
      w.target as { h: number; m: number },
      Number(w.precision ?? 60),
    );
    return true;
  }
  if (f === 'clock-read' && (await has(stage.locator('[data-box="hours"]')))) {
    await typeTime(stage, w.time as { h: number; m: number });
    return true;
  }
  if (f === 'make-change') {
    await emptyTray(stage);
    const given = countUp(Number(w.price), Number(w.paid));
    for (const k of SMALL_FIRST) for (let i = 0; i < (given[k] ?? 0); i += 1) await give(stage, k);
    return true;
  }
  if (f === 'equal-share') {
    return share(stage, w as unknown as { items: number; recipients: number; ask: string });
  }
  if (f === 'compare-length') return lengths(stage, item);
  // Counting by tapping (the grove's fireflies): each one not yet counted, then the number.
  if (f === 'tap-count' && a.kind === 'number') {
    // Only the counting buttons (concrete): a picture to count by eye has no buttons.
    const left = stage.locator('button.ni-tapc__obj[data-kind="object"]:not([data-marked])');
    for (let i = 0; i < 40 && (await has(left)); i += 1) await left.first().click();
    await nextStep(stage);
    return number(stage, a.value);
  }
  if (f === 'equal-groups' && w.mode === 'build' && a.kind === 'state') {
    return equalGroups(stage, a.target as { groups?: number; perGroup?: number; value?: number });
  }
  if (f === 'array-build' && w.mode === 'build-dims' && a.kind === 'state') {
    const t = a.target as { rows?: number; cols?: number };
    if (typeof t.rows !== 'number' || typeof t.cols !== 'number') return false;
    return buildDims(stage, t.rows, t.cols);
  }
  if (f === 'array-build' || (await has(stage.locator('button[data-blank]')))) {
    if (f === 'array-build') await placeLine(stage);
    const values = a.kind === 'numbers' ? a.values : a.kind === 'number' ? [a.value] : null;
    if (!values) return false;
    await fillBlanks(stage, values);
    return true;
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
  if (f === 'number-line-jump' && Array.isArray(w.allowedJumps)) {
    const hopped = await hop(
      stage,
      w as unknown as { start: number; target: number; allowedJumps: number[] },
    );
    // A "where do you land?" path whose hops are used up (the stones stay where the last try
    // left them): the number is the answer, so it goes on the pad.
    if (!hopped && !(a.kind === 'number' && (await has(stage.locator('.ni-pad'))))) return false;
    if (a.kind === 'number' && (await has(stage.locator('.ni-pad')))) return number(stage, a.value);
    // Hops, then "where did you land?" (`thenAsk: 'landing'`): the landing goes on the pad.
    const landing = a.kind === 'state' ? (a.target as { value?: unknown }).value : undefined;
    if (typeof landing === 'number' && (await has(stage.locator('.ni-pad'))))
      return number(stage, landing);
    return true;
  }
  if (a.kind === 'number') {
    if (await has(stage.locator('.ni-steps'))) await stepOn(stage);
    else await nextStep(stage);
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
  // "What comes next?" (the cell after the marked one), or the chart's hidden cells (fill).
  'hundred-chart': async (stage) => {
    if (await fillChart(stage, false)) return;
    await (ANSWER['hundred-chart'] as (stage: Locator) => Promise<void>)(stage);
  },
  // Number cards only: picture cards (no number label) are read from the logged item instead.
  order: async (stage) => {
    const labels = await stage
      .locator('.ni-ord__tray [data-place-item]')
      .evaluateAll((cards) => cards.map((card) => card.getAttribute('aria-label') ?? ''));
    if (labels.length === 0 || labels.some((l) => !/^\d+$/.test(l)))
      throw new Error('order: picture cards');
    await (ANSWER.order as (stage: Locator) => Promise<void>)(stage);
  },
  'tap-count': ANSWER['tap-count'] as (stage: Locator) => Promise<void>,
};

/** A first try that is wrong, without knowing the item. */
export async function answerWrong(stage: Locator, format: string): Promise<void> {
  if (format === 'hundred-chart') {
    const chart = stage.locator('.ni-hc[data-mode="next"]');
    if (await has(chart)) {
      const start = Number(await chart.locator('[data-start="true"]').getAttribute('data-n'));
      // A chart with a number pad takes the number typed, not a tapped cell (#35 demo).
      const pad = stage.locator('.ni-pad');
      if (await has(pad)) {
        for (const digit of String(start + 2))
          await pad.locator(`.ni-pad__key[aria-label="${digit}"]`).click();
        return;
      }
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
  if (format === 'clock-set') {
    // The short hand on by one hour (Check waits for a move).
    await stage.getByRole('button', { name: 'The short hand' }).focus();
    await stage.page().keyboard.press('ArrowRight');
    return;
  }
  if (format === 'clock-read' && (await has(stage.locator('[data-box="hours"]')))) {
    await typeTime(stage, { h: 12, m: 59 });
    return;
  }
  if (format === 'make-change') {
    await give(stage, 'penny');
    return;
  }
  if (format === 'shape-sort') {
    // Sort: every tray card into the first bin (some belong in the other). Find-all: one card.
    const cards = stage.locator('.ni-ssort__tray .ni-ssort__card');
    if ((await has(stage.locator('.ni-ssort__bin'))) && (await has(cards))) {
      for (let i = 0; i < 12 && (await has(cards)); i += 1) {
        await cards.first().click();
        await binTap(stage, await stage.locator('.ni-ssort__bin').first().getAttribute('data-bin'));
      }
    } else await stage.locator('.ni-ssort__card').first().click();
    return;
  }
  if (format === 'array-build' && (await has(stage.locator('.ni-abw[data-mode="build-dims"]')))) {
    // One row of one: short of any array an item asks for (Check waits for a row).
    await stage.getByRole('button', { name: 'One more row', exact: true }).click();
    return;
  }
  if (format === 'array-build') {
    await placeLine(stage);
    await fillBlanks(stage, [1, 1, 1]);
    return;
  }
  if (format === 'compare-length') {
    const ids = await stage
      .locator('.ni-clen__obj')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-id') ?? ''));
    if (await has(stage.getByRole('button', { name: 'Number 1', exact: true }))) {
      // The badges in the reverse of the order shown (rarely the order asked for).
      for (const [k, id] of [...ids].reverse().entries()) await badge(stage, k + 1, id);
    } else await stage.locator('.ni-clen__obj').first().click();
    return;
  }
  if (format === 'hundred-chart' && (await fillChart(stage, true))) return;
  if (format === 'make-set' && (await has(stage.locator('.ni-mset__hands')))) {
    // One finger up on the first hand: a guess (Check waits for a move).
    await stage
      .locator('.ni-mset__handbox')
      .first()
      .getByRole('button', { name: 'Finger up', exact: true })
      .click()
      .catch(() => {});
    return;
  }
  if (format === 'number-line-jump') {
    // One hop from the start: short of any target a request asks for.
    const hops = stage.getByRole('button', { name: /^Hop / });
    if ((await has(hops)) && (await hops.first().isEnabled())) await hops.first().click();
    if (!(await has(stage.locator('.ni-pad')))) return;
  }
  if (format === 'equal-share') {
    // One round dealt, then on to the number (below).
    const deal = stage.getByRole('button', { name: 'Give one to each', exact: true });
    if ((await has(deal)) && (await deal.isEnabled())) await deal.click({ force: true });
    await stage.page().waitForTimeout(900);
  }
  // Something on the story's mat first, then its number step.
  if (await has(stage.getByRole('button', { name: 'Add a counter', exact: true })))
    await stage.getByRole('button', { name: 'Add a counter', exact: true }).click();
  // A widget that builds first (sharing, groups, a story's mat): nothing built, on to its number.
  await stepOn(stage);
  // A number entry: a number no item here asks for.
  if (await has(stage.locator('button[data-blank]'))) {
    await fillBlanks(stage, [99, 99, 99]);
    return;
  }
  const more = stage.getByRole('button', { name: 'One more', exact: true });
  if (await has(more)) {
    await more.click();
    return;
  }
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
  // Otherwise the widget's first enabled control, as the workshop specs answer a warm-up blind
  // (a piece moved, a card picked); an untouched Check is a wrong try too.
  const control = stage.locator(
    '.ni-widget button:not([disabled]):not([aria-label="Check"]):not([aria-label="Next"]):not([aria-label="Help me"])',
  );
  if (await has(control))
    await control
      .first()
      .click({ timeout: 3000 })
      .catch(() => {});
}

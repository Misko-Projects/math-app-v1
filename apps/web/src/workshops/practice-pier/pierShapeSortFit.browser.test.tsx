// shape-sort's tray and bins in the Practice Pier (#332): at 800 × 1280 the kindergarten sorts drew
// their cards 72 and 73 px across (DAT.01.t1 seed 5, TIM.08.t1 seeds 2 and 3) in one row. The cards
// now take the rows and the arrangement the room has space for (sortPlan.ts), so here every sort is
// played into the piles a child can make, not only its first screen: all in one bin, all but one in
// another, dealt round. In each, every card, the first and the last among them, is a full target
// (80 px in kindergarten, 64 px in grade 1+) with 12 px to the next thing a child can touch; a full
// bin keeps a whole target to tap; no name is cut; nothing scrolls. A tap and a drag end the same
// wherever a card is let go, in its own place too, and wherever it is held; a drag the browser cancels
// or a turn of the tablet moves nothing already placed.
//
// The big-card sort (GEO.14.t3) keeps its own layout and its own checks (pierFit.browser.test.tsx).
//
// CI: the portrait describes run in the portrait jobs (their names match FIT_PORTRAIT; the seedless
// one only in the job with seed 1), the landscape ones in `stories (fit K)` ("layout fit at").
import type { GeneratedItem, ItemTemplate, WidgetConfigOf } from '@number-island/shared';
import { type AgeMode, DRAG_START_PX, distanceToRect } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  ageModeOf,
  barsOf,
  checkRotation,
  content,
  type FitCase,
  findings,
  fitState,
  frame,
  hitSide,
  itemOf,
  measureScreen,
  ONLY,
  PORTRAIT_VIEWPORT,
  renderCase,
  SEEDS,
  settle,
  setupFitHarness,
  setViewport,
  stageEl,
} from './pierFitHarness';

setupFitHarness();

type Config = WidgetConfigOf<'shape-sort'>;

const GAP = 12;
const TRAY = 'tray';
/** The sorts the issue measured under 80 px, all in kindergarten. */
const ISSUE = [
  ['DAT.01.t1', 5],
  ['TIM.08.t1', 2],
  ['TIM.08.t1', 3],
] as const;

const configOf = (item: GeneratedItem) => item.widget as Config;
const isSort = (item: GeneratedItem) =>
  configOf(item).mode === 'sort' && configOf(item).bigCards !== true;

/** Every template that sorts into bins, with the age modes a child meets it in. */
const sortTemplates = (): { id: string; modes: AgeMode[] }[] =>
  Object.values(content.store.graph.templates)
    .filter(
      (t: ItemTemplate) => t.format === 'shape-sort' && isSort(itemOf({ template: t.id, seed: 1 })),
    )
    .map((t) => ({ id: t.id, modes: ageModeOf(t) === 'k' ? ['k'] : ['g1-up', 'k'] }) as const)
    .map(({ id, modes }) => ({ id, modes: [...modes] as AgeMode[] }))
    .sort((a, b) => a.id.localeCompare(b.id));

// ---------- the screen ----------

const root = () => {
  const el = stageEl()?.querySelector<HTMLElement>('.ni-ssort[data-mode="sort"]');
  if (!el) throw new Error('no sort on the stage');
  return el;
};
const q = (sel: string) => {
  const el = root().querySelector<HTMLElement>(sel);
  if (!el) throw new Error(`no ${sel}`);
  return el;
};
const cardEl = (id: string) => q(`.ni-ssort__card[data-id="${id}"]`);
const padEl = (place: string) => q(`[data-bin="${place}"] > .ni-ssort__pad`);
/** A bin's picture or name, over its frame. */
const headEl = (bin: string) => q(`[data-drop-head="${bin}"]`);
const checkEl = () => q('.ni-check');
const cardsOf = (place: string) => [
  ...root().querySelectorAll<HTMLElement>(`[data-bin="${place}"] .ni-ssort__card`),
];
const placesOf = (item: GeneratedItem) => [TRAY, ...(configOf(item).bins ?? []).map((b) => b.id)];
/** Where each card is now, by place, in the order drawn. */
const placements = (item: GeneratedItem): Record<string, string[]> =>
  Object.fromEntries(
    placesOf(item).map((p) => [p, cardsOf(p).map((c) => c.dataset.id ?? '?')] as const),
  );

/** Ends the cards' glides at once, then waits for the layout to hold still. */
async function still(templateId: string) {
  await frame();
  for (const a of root().getAnimations({ subtree: true })) {
    if (a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY) a.finish();
  }
  await settle(templateId);
}

const gapOf = (a: DOMRect, b: DOMRect) =>
  Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);
const midX = (r: DOMRect) => (r.left + r.right) / 2;
const midY = (r: DOMRect) => (r.top + r.bottom) / 2;
const round = (n: number) => Math.round(n * 10) / 10;
/** The least room between a card's word and the card's border, px. */
const WORD_CLEAR = 3;

/**
 * The part of a bin a tap reaches the bin through, above its cards (its picture or name, then its
 * frame): `min` px square, found by pointer on a grid 8 px apart.
 */
function openToTaps(bin: HTMLElement, min: number): boolean {
  const r = bin.getBoundingClientRect();
  const left = midX(r) - min / 2;
  for (let x = 4; x < min; x += 8) {
    for (let y = 4; y < min; y += 8) {
      const hit = document.elementFromPoint(left + x, r.top + y);
      const own = hit?.closest('.ni-ssort__pad, [data-drop-head]');
      if (!own || own.closest('.ni-ssort__bin') !== bin) return false;
    }
  }
  return true;
}

/** Everything wrong with the sort on the screen now, in words. */
function sortIssues(item: GeneratedItem, mode: AgeMode): string[] {
  const min = barsOf(mode).target;
  const out = findings(measureScreen(stageEl(), item, mode));
  const places = placesOf(item).map((id) => ({ id, el: padEl(id), cards: cardsOf(id) }));
  const cards = places.flatMap((p) => p.cards);
  const named = (e: HTMLElement) => e.dataset.id ?? e.getAttribute('aria-label') ?? e.className;
  const box = (e: HTMLElement) => e.getBoundingClientRect();
  // The room as the widget measures it (useAvailableSize): the stage's padding hides a small spill.
  const host = root().parentElement?.parentElement as HTMLElement;
  const pads = getComputedStyle(host);
  const over =
    box(root()).height -
    (host.clientHeight -
      Number.parseFloat(pads.paddingTop) -
      Number.parseFloat(pads.paddingBottom));
  if (over > 1) out.push(`the widget is ${round(over)} px taller than its room`);
  if (cards.length !== configOf(item).cards.length) out.push(`${cards.length} cards on the screen`);
  for (const e of [...cards, checkEl(), ...places.map((p) => p.el)]) {
    const r = box(e);
    const side = Math.min(r.width, r.height);
    if (side < min - 0.5)
      out.push(`${named(e)} is ${round(side)} px (hit ${round(hitSide(e, r))})`);
  }
  // Cards, Check, and the places other than the one a card is in: 12 px apart.
  const near = (a: HTMLElement, b: HTMLElement) => {
    const gap = gapOf(box(a), box(b));
    if (gap < GAP - 0.5) out.push(`${named(a)} and ${named(b)} are ${round(gap)} px apart`);
  };
  const free = [...cards, checkEl()];
  free.forEach((a, i) => {
    for (const b of free.slice(i + 1)) near(a, b);
  });
  places.forEach((p, i) => {
    near(checkEl(), p.el);
    for (const other of places.slice(i + 1)) near(p.el, other.el);
    for (const c of cards) if (!p.cards.includes(c)) near(c, p.el);
    // The cards lie inside their own place, centred across it, and all together down the tray.
    const pad = box(p.el);
    for (const c of p.cards) {
      const r = box(c);
      const edge = Math.min(
        r.left - pad.left,
        pad.right - r.right,
        r.top - pad.top,
        pad.bottom - r.bottom,
      );
      if (edge < GAP - 0.5) out.push(`${named(c)} is ${round(edge)} px inside ${p.id}'s edge`);
    }
    if (p.cards.length > 0) {
      const rs = p.cards.map(box);
      const across =
        (Math.min(...rs.map((r) => r.left)) + Math.max(...rs.map((r) => r.right))) / 2 - midX(pad);
      if (Math.abs(across) > 4) out.push(`${p.id}'s cards are ${round(across)} px off its middle`);
      const down =
        (Math.min(...rs.map((r) => r.top)) + Math.max(...rs.map((r) => r.bottom))) / 2 - midY(pad);
      if (p.id === TRAY && Math.abs(down) > 4) {
        out.push(`the tray's cards are ${round(down)} px off its middle, down`);
      }
    }
  });
  const sizes = cards.map((c) => box(c).width);
  if (Math.max(...sizes) - Math.min(...sizes) > 1) {
    out.push(`cards from ${round(Math.min(...sizes))} to ${round(Math.max(...sizes))} px`);
  }
  // A card's word lies inside the card's own border, every word of the set at one size.
  const words = [...root().querySelectorAll<HTMLElement>('.ni-ssort__card .ni-ssort__word')];
  for (const w of words) {
    const card = w.closest('.ni-ssort__card') as HTMLElement;
    const text = document.createRange();
    text.selectNodeContents(w);
    const [t, c] = [text.getBoundingClientRect(), box(card)];
    const line = Number.parseFloat(getComputedStyle(card).borderLeftWidth);
    const clear = Math.min(t.left - c.left, c.right - t.right, t.top - c.top, c.bottom - t.bottom);
    if (clear < line + WORD_CLEAR - 0.5) {
      out.push(`"${w.textContent}" is ${round(clear - line)} px from its card's border`);
    }
  }
  const type = new Set(words.map((w) => getComputedStyle(w).fontSize));
  if (type.size > 1) out.push(`words at ${[...type].join(' and ')}`);
  for (const bin of root().querySelectorAll<HTMLElement>('.ni-ssort__bin')) {
    if (!openToTaps(bin, min)) out.push(`${bin.dataset.bin} has no ${min} px open to a tap`);
    const label = bin.querySelector<HTMLElement>('.ni-ssort__label');
    if (label && label.scrollWidth > label.clientWidth + 1) {
      out.push(`the name "${label.textContent}" is cut`);
    }
  }
  return out;
}

// ---------- play ----------

/**
 * A pointer's click that something else would take fails in seconds, saying what is in the way,
 * instead of waiting out the project's 450 s for a test.
 */
const CLICK = { timeout: 5_000 };
/** The time one test of the issue's three sorts may take. */
const SHORT = { timeout: 90_000 };

/** Taps a card and then a place, without a pointer's travel: the click handlers a tap runs. */
async function place(id: string, to: string) {
  cardEl(id).click();
  await new Promise((r) => setTimeout(r, 0));
  padEl(to).click();
  await new Promise((r) => setTimeout(r, 0));
}

/** The piles each sort is played into: card index → place. */
function pilesOf(item: GeneratedItem): [string, (i: number) => string][] {
  const bins = placesOf(item).slice(1);
  const last = configOf(item).cards.length - 1;
  return [
    ['every card in the first bin', () => bins[0] as string],
    ['all but the last card in the last bin', (i) => (i === last ? TRAY : (bins.at(-1) as string))],
    ['dealt round the bins', (i) => bins[i % bins.length] as string],
  ];
}

/** The start and each pile of a case; what is wrong with each. */
async function pileIssues(c: FitCase): Promise<string[]> {
  const out: string[] = [];
  const { item } = await renderCase(c);
  if (!isSort(item)) return [`${c.template} seed ${c.seed} is no sort`];
  const at = `${c.template} ${c.mode} seed ${c.seed} at ${c.viewport}`;
  for (const f of sortIssues(item, c.mode)) out.push(`${at}, the start: ${f}`);
  for (const [pile, to] of pilesOf(item)) {
    const want = Object.fromEntries(placesOf(item).map((p) => [p, [] as string[]]));
    for (const [i, card] of configOf(item).cards.entries()) {
      want[to(i)]?.push(card.id);
      if (!cardsOf(to(i)).includes(cardEl(card.id))) await place(card.id, to(i));
    }
    await still(c.template);
    const now = placements(item);
    for (const p of placesOf(item)) {
      if ([...(now[p] ?? [])].sort().join() !== [...(want[p] ?? [])].sort().join()) {
        out.push(`${at}, ${pile}: ${p} holds ${now[p]?.join()}, not ${want[p]?.join()}`);
      }
    }
    for (const f of sortIssues(item, c.mode)) out.push(`${at}, ${pile}: ${f}`);
  }
  return out;
}

/** Every sort in both of its age modes, on the seeds the job plays. */
async function everySort(viewport: string): Promise<string[]> {
  const out: string[] = [];
  const played = (id: string) => !ONLY || ONLY.includes('shape-sort') || ONLY.includes(id);
  for (const { id, modes } of sortTemplates().filter((x) => played(x.id))) {
    for (const mode of modes) {
      for (const seed of SEEDS)
        out.push(...(await pileIssues({ template: id, seed, mode, viewport })));
    }
  }
  return out;
}

/** The middle of a place's frame. */
const middleOf = (place: string) => {
  const r = padEl(place).getBoundingClientRect();
  return { x: midX(r), y: midY(r) };
};
/** How far under the top of a bin's head a card is tapped in and dropped, px: well over its frame. */
const HEAD_Y = 8;
const headTopOf = (bin: string) => {
  const r = headEl(bin).getBoundingClientRect();
  return { x: midX(r), y: r.top + HEAD_Y };
};

let finger = 40;
/** One event of the finger on the screen, at `p`. */
const touch = (el: Element, type: string, p: { x: number; y: number }, buttons: number) =>
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: finger,
      pointerType: 'touch',
      isPrimary: true,
      clientX: p.x,
      clientY: p.y,
      button: 0,
      buttons,
    }),
  );

/**
 * A finger on `id`, moved in steps to `goal` (the middle of `to`) and lifted there; `cancel`: taken
 * by the browser there instead (a palm, a system gesture, the tablet turning). Whether `to` was lit
 * under it.
 */
async function drag(
  id: string,
  to: string,
  end: 'pointerup' | 'pointercancel' = 'pointerup',
  goal = middleOf(to),
) {
  finger += 1;
  const from = cardEl(id).getBoundingClientRect();
  const along = (t: number) => ({
    x: midX(from) + (goal.x - midX(from)) * t,
    y: midY(from) + (goal.y - midY(from)) * t,
  });
  touch(cardEl(id), 'pointerdown', along(0), 1);
  for (const t of [0.25, 0.5, 0.75, 1]) {
    touch(document.body, 'pointermove', along(t), 1);
    await frame();
  }
  const over = padEl(to).dataset.over === 'true';
  touch(document.body, end, goal, 0);
  await frame();
  return over;
}

/** Presses Check and returns what it sent. */
async function answer(templateId: string) {
  fitState.responses.length = 0;
  await userEvent.click(checkEl(), CLICK);
  await settle(templateId);
  return fitState.responses.at(-1);
}

/** The sort's own right answer by its rules' order: card i goes to bin i, round and round. */
const roundTheBins = (item: GeneratedItem) => {
  const bins = placesOf(item).slice(1);
  return configOf(item).cards.map((c, i) => [c.id, bins[i % bins.length] as string] as const);
};

/**
 * One card put in each bin in turn by the top of the bin's head, over its frame: by a tap there, then
 * by a drag to the same point, which lights the bin on the way. Neither may miss.
 */
async function headIssues(c: FitCase): Promise<string[]> {
  const out: string[] = [];
  for (const how of ['tap', 'drop'] as const) {
    const { item } = await renderCase(c);
    const id = configOf(item).cards[0]?.id as string;
    for (const bin of placesOf(item).slice(1)) {
      const at = `${c.template} seed ${c.seed} at ${c.viewport}, a ${how} ${HEAD_Y} px into ${bin}'s head`;
      if (how === 'tap') {
        await userEvent.click(cardEl(id), CLICK);
        const x = headEl(bin).getBoundingClientRect().width / 2;
        await userEvent.click(headEl(bin), { ...CLICK, position: { x, y: HEAD_Y } });
      } else if (!(await drag(id, bin, 'pointerup', headTopOf(bin)))) {
        out.push(`${at}: the bin was not lit`);
      }
      await still(c.template);
      const now = placements(item);
      if (now[bin]?.join() !== id) out.push(`${at}: ${JSON.stringify(now)}`);
    }
  }
  return out;
}

/** The sweep's points are this far apart, px: well under the 48 px a drop reaches. */
const SWEEP = 16;
/** Where the finger holds the card, in card sizes from its middle: there, and near two far corners. */
const GRIPS = [0, 0.4, -0.4] as const;

/** The middle of what lies between two places: of their gap, and of the stretch they share. */
const between = (a: DOMRect, b: DOMRect) => ({
  x: (Math.max(a.left, b.left) + Math.min(a.right, b.right)) / 2,
  y: (Math.max(a.top, b.top) + Math.min(a.bottom, b.bottom)) / 2,
});

/**
 * Where a card would go from every point of the sort: a drag swept over all of it, from the tray and
 * then from each bin, the card held by its middle and off it. With the finger over another place that
 * place alone is lit; inside its own, none is. Let go in its own place, as near to the next as the
 * finger gets, the card stays, and let go in another, as near to its own, it goes in: as after a tap.
 * Let go in the gap between the two, the card's middle decides. Where the finger lifts counts, not its
 * last move. Two of the bins hold another card meanwhile.
 */
async function sweepIssues(c: FitCase): Promise<string[]> {
  const out: string[] = [];
  const { item } = await renderCase(c);
  const [id, ...rest] = configOf(item).cards.map((x) => x.id) as [string, ...string[]];
  const places = placesOf(item);
  await place(rest[0] as string, places[1] as string);
  await place(rest[1] as string, places.at(-1) as string);
  await still(c.template);
  /** Which cards are where; their order in a place aside, as a card put back comes last. */
  const piles = () =>
    JSON.stringify(Object.values(placements(item)).map((cards) => [...cards].sort()));
  for (const home of places) {
    if (home !== TRAY) {
      await place(id, home);
      await still(c.template);
    }
    const from = `${c.template} seed ${c.seed} at ${c.viewport}, swept from ${home}`;
    const before = piles();
    const area = root().getBoundingClientRect();
    const points: { x: number; y: number; over: string }[] = [];
    for (let y = area.top + 1; y < area.bottom; y += SWEEP) {
      for (let x = area.left + 1; x < area.right; x += SWEEP) {
        const over = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-bin]');
        if (over?.dataset.bin && root().contains(over))
          points.push({ x, y, over: over.dataset.bin });
      }
    }
    for (const p of places) {
      const n = points.filter((x) => x.over === p).length;
      if (n < 30) out.push(`${from}: only ${n} points in ${p}`);
    }
    const rectOf = (p: string) => q(`[data-bin="${p}"]`).getBoundingClientRect();
    const others = places.filter((p) => p !== home).map(rectOf);
    const own = rectOf(home);
    const toNext = (p: { x: number; y: number }) =>
      Math.min(...others.map((r) => distanceToRect(p, r)));
    const toOwn = (p: { x: number; y: number }) => distanceToRect(p, own);
    /** The other place nearest to `p`. */
    const nextTo = (p: { x: number; y: number }) =>
      places
        .filter((x) => x !== home)
        .reduce((a, b) => (distanceToRect(p, rectOf(b)) < distanceToRect(p, rectOf(a)) ? b : a));
    const nearest = (among: typeof points, far: typeof toOwn) =>
      among.reduce((a, b) => (far(b) < far(a) ? b : a));
    const inside = nearest(
      points.filter((p) => p.over === home),
      toNext,
    );
    const across = nearest(
      points.filter((p) => p.over !== home),
      toOwn,
    );
    const gap = between(own, rectOf(across.over));
    if (toOwn(gap) === 0 || toNext(gap) === 0) out.push(`${from}: no gap to ${across.over}`);
    for (const grip of GRIPS) {
      const at = `${from}, held ${grip} of its size off its middle`;
      /** The finger on the card, `grip` off its middle both ways. */
      const hold = () => {
        const r = cardEl(id).getBoundingClientRect();
        finger += 1;
        const p = { x: midX(r) + grip * r.width, y: midY(r) + grip * r.height };
        touch(cardEl(id), 'pointerdown', p, 1);
        return { ...p, over: home };
      };
      /** Lets go at `p`, the finger last seen moving at `last`, and says what went wrong. */
      const letGo = async (p: (typeof points)[number], last = p) => {
        touch(document.body, 'pointermove', last, 1);
        touch(document.body, 'pointerup', p, 0);
        await still(c.template);
        const quick = last === p ? '' : `, last seen in ${last.over}`;
        if (p.over === home) {
          const near = `${round(toNext(p))} px from the next place`;
          if (piles() !== before) out.push(`${at}: let go ${near}${quick}, it left ${home}`);
        } else if (!placements(item)[p.over]?.includes(id)) {
          const near = `${round(toOwn(p))} px off`;
          out.push(`${at}: let go ${near}${quick}, it did not go in ${p.over}`);
        }
        if (piles() === before) return;
        await place(id, home);
        await still(c.template);
      };
      hold();
      const wrong: string[] = [];
      for (const p of points) {
        touch(document.body, 'pointermove', p, 1);
        const lit = places.filter((x) => padEl(x).dataset.over === 'true').join();
        if (lit !== (p.over === home ? '' : p.over)) {
          wrong.push(`(${round(p.x)}, ${round(p.y)}) in ${p.over} lit ${lit || 'nothing'}`);
        }
      }
      if (wrong.length > 0) {
        out.push(`${at}: ${wrong.length} of ${points.length} points, first ${wrong[0]}`);
      }
      await letGo(inside);
      hold();
      await letGo(across);
      // In the gap: the finger was last seen on the side where the card's middle says the opposite.
      const card = cardEl(id).getBoundingClientRect();
      const middle = { x: gap.x - grip * card.width, y: gap.y - grip * card.height };
      const goal = toOwn(middle) === 0 ? home : nextTo(middle);
      const seen = goal === home ? across.over : home;
      hold();
      await letGo({ ...gap, over: goal }, { ...middleOf(seen), over: seen });
      if (grip !== 0) continue;
      hold();
      await letGo(inside, across);
      hold();
      await letGo(across, inside);
      // Not one move seen before the lift.
      await letGo(across, hold());
      if (home !== TRAY) continue;
      // Taken back by the browser over there instead: nothing moves.
      hold();
      touch(document.body, 'pointercancel', across, 0);
      await still(c.template);
      if (piles() !== before) out.push(`${at}: a cancelled press moved something`);
      // A slip short of a drag is still a tap: the click after it picks the card up, the next puts it down.
      const press = hold();
      touch(document.body, 'pointerup', { x: press.x + DRAG_START_PX - 1, y: press.y }, 0);
      for (const want of ['true', undefined]) {
        cardEl(id).click();
        await still(c.template);
        if (cardEl(id).dataset.selected !== want) out.push(`${at}: a tap with a slip was no tap`);
      }
      if (piles() !== before) out.push(`${at}: a tap with a slip moved something`);
    }
  }
  return out;
}

/**
 * The issue's sorts at `viewport`: a tap and a drag end the same, by a bin's frame, by the top of its
 * head and wherever else the card is let go; a cancelled drag moves nothing.
 */
async function tapAndDragIssues(viewport: string): Promise<string[]> {
  const out: string[] = [];
  for (const [template, seed] of ISSUE) {
    const c: FitCase = { template, seed, mode: 'k', viewport };
    const at = `${template} seed ${seed} at ${viewport}`;
    const { item } = await renderCase(c);
    // By taps, with a pointer: the card, then its bin.
    for (const [id, bin] of roundTheBins(item)) {
      await userEvent.click(cardEl(id), CLICK);
      if (cardEl(id).dataset.selected !== 'true') out.push(`${at}: ${id} was not picked up`);
      await userEvent.click(padEl(bin), { ...CLICK, position: { x: 24, y: 8 } });
      await still(template);
    }
    const tapped = placements(item);
    const tapAnswer = await answer(template);
    if (tapped[TRAY]?.length !== 0) out.push(`${at}: taps left ${tapped[TRAY]?.join()}`);

    await renderCase(c);
    for (const [i, [id, bin]] of roundTheBins(item).entries()) {
      // First a drag the browser takes back over the bin: the placed cards and this one stay.
      const before = JSON.stringify(placements(item));
      const where = cardEl(id).getBoundingClientRect();
      if (!(await drag(id, bin, 'pointercancel'))) out.push(`${at}: ${id} never lit ${bin}`);
      await still(template);
      const back = cardEl(id).getBoundingClientRect();
      if (JSON.stringify(placements(item)) !== before) out.push(`${at}: a cancelled drag of ${id}`);
      if (Math.hypot(back.left - where.left, back.top - where.top) > 1) {
        out.push(`${at}: ${id} did not go home`);
      }
      if (root().querySelector('[data-over], [data-selected="true"]')) {
        out.push(`${at}: the cancelled drag of ${id} left something lit`);
      }
      // Then the same drag, dropped.
      await drag(id, bin);
      await still(template);
      for (const f of sortIssues(item, 'k')) out.push(`${at}, ${i + 1} dragged: ${f}`);
    }
    const dragged = placements(item);
    const dragAnswer = await answer(template);
    if (JSON.stringify(dragged) !== JSON.stringify(tapped)) {
      out.push(`${at}: dragged ${JSON.stringify(dragged)}, tapped ${JSON.stringify(tapped)}`);
    }
    if (!tapAnswer || JSON.stringify(dragAnswer) !== JSON.stringify(tapAnswer)) {
      out.push(`${at}: sent ${JSON.stringify(dragAnswer)}, by taps ${JSON.stringify(tapAnswer)}`);
    }
    out.push(...(await headIssues(c)));
    out.push(...(await sweepIssues(c)));
  }
  return out;
}

// ---------- portrait (the portrait jobs) ----------

describe(`portrait fit at ${PORTRAIT_VIEWPORT}, shape-sort with its cards piled (#332)`, () => {
  it('every sort in both age modes, however its cards are piled: full targets 12 px apart, names whole, nothing scrolls', {
    timeout: 240_000 * SEEDS.length,
  }, async () => {
    expect(sortTemplates().length).toBeGreaterThan(12);
    expect(await everySort(PORTRAIT_VIEWPORT)).toEqual([]);
  });

  it.for(['DAT.01.t1', 'TIM.08.t1'] as const)(
    'a turn of the tablet, there and back, keeps every card where it was put (%s, K)',
    async (template) => {
      const out: string[] = [];
      for (const seed of SEEDS) {
        const item = itemOf({ template, seed });
        let before = '';
        const { lost, m } = await checkRotation(
          { template, seed, mode: 'k' },
          async () => {
            // All but the last card placed, most in one bin.
            const bins = placesOf(item).slice(1);
            const ids = configOf(item).cards.map((x) => x.id);
            for (const [i, id] of ids.slice(0, -1).entries()) {
              await place(id, (i === 0 ? bins[0] : bins.at(-1)) as string);
            }
            await still(template);
            before = JSON.stringify(placements(item));
            padEl(bins[0] as string).focus();
          },
          {
            each: async (viewport) => {
              await still(template);
              const at = `seed ${seed} at ${viewport}`;
              const now = JSON.stringify(placements(item));
              if (now !== before) out.push(`${at}: ${before} became ${now}`);
              for (const f of sortIssues(item, 'k')) out.push(`${at}: ${f}`);
            },
          },
        );
        for (const l of lost) out.push(`seed ${seed}: ${l}`);
        for (const { viewport, m: each } of m) {
          for (const f of findings(each)) out.push(`seed ${seed} at ${viewport}: ${f}`);
        }
      }
      expect(out).toEqual([]);
    },
  );
});

describe.runIf(SEEDS.includes(1))(
  `portrait fit at ${PORTRAIT_VIEWPORT}, the sorts #332 measured under 80 px`,
  () => {
    it(
      'start with every card 80 px or more, and keep one card size and one tray height to the end',
      SHORT,
      async () => {
        const out: string[] = [];
        for (const [template, seed] of ISSUE) {
          const c: FitCase = { template, seed, mode: 'k', viewport: PORTRAIT_VIEWPORT };
          const { item, m } = await renderCase(c);
          const at = `${template} seed ${seed}`;
          for (const f of findings(m)) out.push(`${at}: ${f}`);
          const drawn = () => {
            const card = q('.ni-ssort__card').getBoundingClientRect();
            return `${Math.round(card.width)} px cards, ${Math.round(padEl(TRAY).getBoundingClientRect().height)} px tray`;
          };
          const first = drawn();
          for (const [id, bin] of roundTheBins(item)) {
            await place(id, bin);
            await still(template);
            if (drawn() !== first) out.push(`${at}: ${first} became ${drawn()} with ${id} placed`);
            for (const f of sortIssues(item, 'k')) out.push(`${at}, ${id} placed: ${f}`);
          }
        }
        expect(out).toEqual([]);
      },
    );

    it('end the same by taps and by drags; a cancelled drag moves nothing', SHORT, async () => {
      expect(await tapAndDragIssues(PORTRAIT_VIEWPORT)).toEqual([]);
    });

    it(
      'a turn of the tablet under a drag: the drag is cancelled, the placed cards stay',
      SHORT,
      async () => {
        const [template, seed] = ISSUE[0];
        const { item } = await renderCase({
          template,
          seed,
          mode: 'k',
          viewport: PORTRAIT_VIEWPORT,
        });
        const [first, second] = roundTheBins(item);
        if (!first || !second) throw new Error('too few cards');
        await place(...first);
        await still(template);
        const before = placements(item);
        const card = cardEl(second[0]);
        const from = card.getBoundingClientRect();
        const moved = { x: midX(from), y: midY(from) + 120 };
        finger += 1;
        touch(card, 'pointerdown', { x: midX(from), y: midY(from) }, 1);
        touch(document.body, 'pointermove', moved, 1);
        await frame();
        await setViewport('1280x800');
        touch(document.body, 'pointercancel', moved, 0);
        await still(template);
        expect(placements(item)).toEqual(before);
        expect(sortIssues(item, 'k')).toEqual([]);
      },
    );
  },
);

// ---------- landscape (`stories (fit K)`) ----------

describe('shape-sort layout fit at 960x600 and 1280x800, its cards piled (#332)', () => {
  it.for(['960x600', '1280x800'] as const)(
    'at %s, every sort in both age modes, however its cards are piled: full targets 12 px apart, names whole, nothing scrolls',
    { timeout: 240_000 * SEEDS.length },
    async (viewport) => {
      expect(await everySort(viewport)).toEqual([]);
    },
  );
});

describe.runIf(SEEDS.includes(1))(
  'shape-sort layout fit at 960x600, 1280x800 and 1440x900, the sorts #332 names',
  () => {
    it.for(['960x600', '1280x800', '1440x900'] as const)(
      'at %s: full targets in every pile; taps and drags end the same; a cancelled drag moves nothing',
      SHORT,
      async (viewport) => {
        const out: string[] = [];
        for (const [template, seed] of ISSUE) {
          out.push(...(await pileIssues({ template, seed, mode: 'k', viewport })));
        }
        out.push(...(await tapAndDragIssues(viewport)));
        expect(out).toEqual([]);
      },
    );
  },
);

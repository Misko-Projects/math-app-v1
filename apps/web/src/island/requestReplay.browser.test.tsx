// A request card's replay speaker and its pick, apart (Refs #269), in Chromium at 960 × 600,
// 1280 × 800 and 800 × 1280, in kindergarten and from grade 1. The island's request column is
// rendered as wide as the home's (`--home-column`) with every kind of card: the recommended one,
// an ordinary one, a repeated reward (two rows of pictures in kindergarten on a short screen), one
// with a place's emblem (and caption from grade 1, also under the activity's), a Ten Turtle family
// without and with a place (and a family of one ten, whose row is taller than the speaker, with a
// place), and a Puzzle Tower piece, paged with "more" until every card has been shown. On each card:
// - R1: the speaker is a whole target (80 px in kindergarten, 64 from grade 1), and so is the
//   pick's room beside it;
// - R2: hit testing (`document.elementFromPoint`) finds the speaker at its centre and just inside
//   each edge, nothing at all in the air around it toward the card (left, above and below), and
//   the pick everywhere else on the card (its rounded corners aside), under the speaker too when
//   its captions make the row taller than it. What the pick takes and what the speaker takes stand
//   at least 12 px apart (06 §4), also while the speaker is pressed (its squish keeps an
//   invisible margin, `.ni-btn:active::after`); and as far from every other card's pick, the
//   next card's under it (its recommended star too), by boxes and by hit testing;
// - R3: real presses: the speaker's centre and edges only speak, a press in the air between them
//   does nothing (no hear, no pick, no hover on either), and only the pick starts the job, also
//   20 px under the speaker when the card goes on there;
// - R4: the keyboard: Tab reaches the pick and then its speaker, card after card; Enter and Space
//   press each, with the focus ring showing and the names unchanged. "More" is pressed with Enter:
//   the focus lands on the first card it shows, whose pick and speaker answer Enter and Space.
// No allowance: the air is counted in whole px between the px each side takes, so it can only
// read short. Runs with the other fit checks (`web-fit`).

import type { ItemFormat } from '@number-island/shared';
import {
  type PebblingSpec,
  planLine,
  type RequestCardInfo,
  RequestColumn,
  UiProvider,
} from '@number-island/ui';
import { ActivityPicture } from '@number-island/ui/activity-art';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { type AppContent, loadContent } from '@/app/boot/content';
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@/styles.css';

const VIEWPORTS = [
  [960, 600],
  [1280, 800],
  [800, 1280],
] as const;
const MODES = ['k', 'g1-up'] as const;
/** The least air between independent actions, and the least targets (06 §4). */
const GAP = 12;
const TARGET = { k: 80, 'g1-up': 64 } as const;
/** The pick's rounded corners (`.ni-card__pick`'s 28 px): a press there may find nothing. */
const CORNER = 28;
/** How far around the speaker the probe looks closely (every px). */
const NEAR = 28;

const crab: PebblingSpec = { species: 'crab', palette: 'coral', number: 2 };
const seahorse: PebblingSpec = { species: 'seahorse', palette: 'sea', number: 5 };
const starfish: PebblingSpec = { species: 'starfish', palette: 'sand', number: 4 };
const tens: PebblingSpec = { species: 'turtle', palette: 'leaf', number: 40, family: 'tens' };
const tenley: PebblingSpec = { species: 'turtle', palette: 'sea', number: 10, family: 'tens' };

const card = (
  id: string,
  resident: PebblingSpec,
  pictures: string[],
  place?: string,
  activity?: ItemFormat,
): RequestCardInfo => ({
  id,
  label: `${id} Can you help me make some things?`,
  resident,
  pictures,
  place: place ? { art: `building/${place}`, stage: 3, name: `game.building.${place}` } : null,
  activity: activity
    ? { name: `ui.activity.${activity}`, picture: <ActivityPicture format={activity} /> }
    : null,
});
const many = (n: number, art: string) => Array.from({ length: n }, () => `material/${art}`);
/** Every kind of card, the recommended one first. */
const CARDS = [
  card('Kip', crab, many(3, 'brick')),
  card('Nell', seahorse, many(7, 'stone'), 'road-crew', 'measure-length'),
  card('Bo', starfish, many(8, 'produce')),
  card('Tens', tens, many(4, 'brick')),
  card('TensAt', tens, many(5, 'stone'), 'brick-factory', 'base-ten-trade'),
  // A family of one ten (Tenley): a row taller than the speaker, then the place's row.
  card('Tenley', tenley, many(3, 'brick'), 'ten-boat-dock'),
  card('Tower', starfish, ['decor/sandcastle'], 'puzzle-tower'),
  // Two captions from grade 1 (#363), the longest of each: the row runs taller than the speaker.
  card('Wren', crab, many(4, 'stone'), 'weigh-station', 'balance'),
];

let root: Root | null = null;
let content: AppContent;
let host: HTMLElement;

beforeAll(async () => {
  content = await loadContent();
  document.documentElement.style.height = '100%';
  document.body.style.height = '100%';
  document.body.style.margin = '0';
  host = document.createElement('div');
  host.style.height = '100%';
  document.body.append(host);
  await document.fonts.ready;
});
afterAll(() => {
  root?.unmount();
});

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const frames = async (n = 4) => {
  for (let i = 0; i < n; i += 1) await frame();
};
async function until(test: () => boolean, what: string, ms = 20_000) {
  const end = performance.now() + ms;
  while (!test()) {
    if (performance.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}
/** Every running transition and finite animation at its end (a press's squish, a page's turn). */
function settle() {
  for (const a of document.getAnimations())
    if (a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY) a.finish();
}
type Box = { left: number; top: number; right: number; bottom: number };
const box = (el: Element): Box => el.getBoundingClientRect();
/** The air between two boxes (0 when they touch or overlap). */
function air(a: Box, b: Box): number {
  const dx = Math.max(0, b.left - a.right, a.left - b.right);
  const dy = Math.max(0, b.top - a.bottom, a.top - b.bottom);
  return Math.hypot(dx, dy);
}
const f = (n: number) => n.toFixed(1);

type Hit = 'pick' | 'replay' | 'none' | 'other' | 'out';
function hitAt(li: Element, x: number, y: number): Hit {
  const el = document.elementFromPoint(x, y);
  if (!el) return 'out';
  // Another card's control (its pick, its star) reaching over this card is never air.
  if (!li.contains(el)) return el.closest('button, [role="button"], a, input') ? 'other' : 'out';
  if (el.closest('.ni-card__speaker button')) return 'replay';
  if (el.closest('button.ni-card__pick')) return 'pick';
  if (el.closest('button, [role="button"], a, input')) return 'other';
  return 'none';
}

/** What the pick and the speaker take, probed every px within `NEAR` of the speaker. */
function probeNear(li: Element, speaker: Box) {
  const pick: Array<[number, number]> = [];
  const replay: Box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  const others: string[] = [];
  const c = box(li);
  for (let y = Math.floor(speaker.top - NEAR); y <= Math.ceil(speaker.bottom + NEAR); y += 1)
    for (let x = Math.floor(speaker.left - NEAR); x <= Math.ceil(speaker.right + NEAR); x += 1) {
      if (x < c.left || x >= c.right || y < c.top || y >= c.bottom) continue;
      const hit = hitAt(li, x + 0.5, y + 0.5);
      if (hit === 'pick') pick.push([x, y]);
      else if (hit === 'replay') {
        replay.left = Math.min(replay.left, x);
        replay.top = Math.min(replay.top, y);
        replay.right = Math.max(replay.right, x + 1);
        replay.bottom = Math.max(replay.bottom, y + 1);
      } else if (hit === 'other') others.push(`${x},${y}`);
    }
  // The least air between a px the pick takes and what the speaker takes.
  let least = Infinity;
  for (const [x, y] of pick)
    least = Math.min(least, air({ left: x, top: y, right: x + 1, bottom: y + 1 }, replay));
  return { least, replay, others };
}

/** R1, R2 on one card. */
function cardProblems(li: HTMLElement, mode: (typeof MODES)[number], what: string): string[] {
  const out: string[] = [];
  const pick = li.querySelector<HTMLElement>('button.ni-card__pick');
  const speakerBtn = li.querySelector<HTMLElement>('.ni-card__speaker button');
  if (!pick || !speakerBtn) return [`${what}: no pick or no speaker`];
  const s = box(speakerBtn);
  const c = box(li);
  // R1: the speaker is a whole target.
  const least = TARGET[mode];
  if (s.right - s.left < least - 0.5 || s.bottom - s.top < least - 0.5)
    out.push(`${what}: the speaker is ${f(s.right - s.left)} × ${f(s.bottom - s.top)} px`);
  // And the pick's room beside it, by hit testing: a whole target's square of the pick just left
  // of the speaker's air, level with the speaker, and as wide a run along its centre line.
  const edge = s.left - GAP - 5;
  square: for (let y = s.top + 1; y < s.top + least; y += 4)
    for (let x = edge - least + 1; x < edge; x += 4)
      if (hitAt(li, x, y) !== 'pick') {
        out.push(
          `${what}: the pick's room beside the speaker misses (${f(x - c.left)}, ${f(y - c.top)})`,
        );
        break square;
      }
  let run = 0;
  while (edge - run - 1 > c.left && hitAt(li, edge - run - 1, (s.top + s.bottom) / 2) === 'pick')
    run += 1;
  if (run < least) out.push(`${what}: the pick's room beside the speaker is ${run} px`);
  // R2: the speaker at its centre and just inside each edge (2 px in: its circle's edges).
  const cx = (s.left + s.right) / 2;
  const cy = (s.top + s.bottom) / 2;
  const inside: Array<[string, number, number]> = [
    ['centre', cx, cy],
    ['left edge', s.left + 2, cy],
    ['right edge', s.right - 2, cy],
    ['top edge', cx, s.top + 2],
    ['bottom edge', cx, s.bottom - 2],
  ];
  for (const [where, x, y] of inside) {
    const hit = hitAt(li, x, y);
    if (hit !== 'replay') out.push(`${what}: the speaker's ${where} finds ${hit}`);
  }
  // The air toward the card: left of the speaker, above it and below it, nothing at all.
  for (let d = 1; d < GAP; d += 1) {
    for (const x of [s.left + 4, cx, s.right - 4]) {
      if (s.bottom + d >= c.bottom) continue;
      const hit = hitAt(li, x, s.bottom + d);
      if (hit !== 'none' && hit !== 'out')
        out.push(`${what}: ${d} px below the speaker (x ${f(x - c.left)}) finds ${hit}`);
    }
    for (const y of [s.top + 4, cy, s.bottom - 4]) {
      const hit = hitAt(li, s.left - d, y);
      if (hit !== 'none' && hit !== 'out')
        out.push(`${what}: ${d} px left of the speaker (y ${f(y - c.top)}) finds ${hit}`);
    }
    for (const x of [s.left + 4, cx, s.right - 4]) {
      if (s.top - d < c.top) continue;
      const hit = hitAt(li, x, s.top - d);
      if (hit !== 'none' && hit !== 'out')
        out.push(`${what}: ${d} px above the speaker (x ${f(x - c.left)}) finds ${hit}`);
    }
  }
  // Close round the speaker: the least air between the pick and the speaker, at rest and pressed.
  const rest = probeNear(li, s);
  if (rest.others.length > 0) out.push(`${what}: another control at ${rest.others[0]}`);
  if (rest.least < GAP)
    out.push(`${what}: the pick takes a px ${f(rest.least)} px from the speaker`);
  speakerBtn.setAttribute('data-preview', 'pressed');
  settle();
  const pressed = probeNear(li, s);
  speakerBtn.removeAttribute('data-preview');
  settle();
  if (pressed.least < GAP)
    out.push(`${what}: the pick takes a px ${f(pressed.least)} px from the pressed speaker`);
  // The pick everywhere else: every 6 px over the card, its rounded corners and the speaker with
  // its air (16 px left, above and below it, out to the card's right edge) aside. The air's edge
  // px counts as air: hit testing gives a point on a box's edge px to the box drawn over it (the
  // speaker's own button answers 0.5 px outside its box the same way).
  const zone = {
    left: s.left - GAP - 5,
    top: s.top - GAP - 5,
    right: c.right,
    bottom: s.bottom + GAP + 5,
  };
  for (let y = c.top + 1; y < c.bottom - 1; y += 6)
    for (let x = c.left + 1; x < c.right - 1; x += 6) {
      const inX = Math.min(x - c.left, c.right - x) < CORNER;
      const inY = Math.min(y - c.top, c.bottom - y) < CORNER;
      if (inX && inY) continue;
      if (x >= zone.left && y >= zone.top && x <= zone.right && y <= zone.bottom) continue;
      // The air of the card above's speaker: 4 px over the card's top at its end (not on a page's
      // first card, which keeps its whole pick).
      const above = li.previousElementSibling?.classList.contains('ni-card');
      if (above && x >= c.right - (s.right - s.left) - GAP - 5 && y <= c.top + 5) continue;
      const hit = hitAt(li, x, y);
      if (hit !== 'pick')
        out.push(`${what}: (${f(x - c.left)}, ${f(y - c.top)}) on the card finds ${hit}`);
    }
  return out;
}

/**
 * Neighbouring cards: the least air between each speaker and another card's pick, every px within
 * `NEAR` of the speaker probed (past its own card too), at rest and pressed; and between the boxes.
 */
function neighbourAir(lis: HTMLElement[], what: string) {
  const out: string[] = [];
  const least = { box: Infinity, hit: Infinity };
  for (const li of lis) {
    const speakerBtn = li.querySelector<HTMLElement>('.ni-card__speaker button');
    if (!speakerBtn) continue;
    const s = box(speakerBtn);
    for (const other of lis) {
      const pick = other !== li ? other.querySelector('button.ni-card__pick') : null;
      if (!pick) continue;
      const d = air(s, box(pick));
      least.box = Math.min(least.box, d);
      if (d < GAP)
        out.push(
          `${what} "${idOf(li)}": "${idOf(other)}"'s pick box is ${f(d)} px from its speaker`,
        );
    }
    for (const state of ['rest', 'pressed'] as const) {
      if (state === 'pressed') speakerBtn.setAttribute('data-preview', 'pressed');
      settle();
      const replay: Box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
      const picks: Array<[number, number, string | null | undefined]> = [];
      for (let y = Math.floor(s.top - NEAR); y <= Math.ceil(s.bottom + NEAR); y += 1)
        for (let x = Math.floor(s.left - NEAR); x <= Math.ceil(s.right + NEAR); x += 1) {
          const el = document.elementFromPoint(x + 0.5, y + 0.5);
          if (el?.closest('.ni-card__speaker button') === speakerBtn) {
            replay.left = Math.min(replay.left, x);
            replay.top = Math.min(replay.top, y);
            replay.right = Math.max(replay.right, x + 1);
            replay.bottom = Math.max(replay.bottom, y + 1);
          } else if (el?.closest('button.ni-card__pick') && !li.contains(el))
            picks.push([x, y, el.closest('button.ni-card__pick')?.getAttribute('data-request')]);
        }
      speakerBtn.removeAttribute('data-preview');
      settle();
      for (const [x, y, id] of picks) {
        const d = air({ left: x, top: y, right: x + 1, bottom: y + 1 }, replay);
        least.hit = Math.min(least.hit, d);
        if (d < GAP) {
          out.push(
            `${what} "${idOf(li)}": "${id}"'s pick takes a px ${f(d)} px from its ${state} speaker (at ${f(x - s.left)}, ${f(y - s.top)} from its corner)`,
          );
          break;
        }
      }
    }
  }
  return { least, out };
}

const calls: { pick: string[]; hear: string[] } = { pick: [], hear: [] };

function showColumn(w: number, h: number, ageMode: (typeof MODES)[number], recommended = 0) {
  root?.unmount();
  root = createRoot(host);
  // As wide as the home's column (`--home-column`), and about as tall as its room for the cards,
  // so "more" pages them.
  const width = Math.min(352, Math.max(296, 0.26 * w));
  const height = h >= 1000 ? 860 : h >= 700 ? 652 : 476;
  root.render(
    <UiProvider
      ageMode={ageMode}
      reducedMotion
      narrationText={(k, v) => planLine(content.narration, k, v)?.text}
    >
      <button type="button" data-testid="before">
        before
      </button>
      <div className="flex flex-col" style={{ width, height }}>
        <RequestColumn
          requests={CARDS}
          recommended={recommended}
          screenHeight={h}
          onPick={(id) => calls.pick.push(id)}
          onHear={(id) => calls.hear.push(id)}
        />
      </div>
    </UiProvider>,
  );
}

const cards = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-testid="requests"] > li'));
const idOf = (li: Element) =>
  li.querySelector('button.ni-card__pick')?.getAttribute('data-request') ?? '';

/** R3: real presses at `[x, y]` on the card, and what they started. */
async function pressAt(li: HTMLElement, x: number, y: number) {
  calls.pick.length = 0;
  calls.hear.length = 0;
  const c = box(li);
  await userEvent.click(page.elementLocator(li), { position: { x: x - c.left, y: y - c.top } });
  await frames(2);
  return { pick: [...calls.pick], hear: [...calls.hear] };
}

async function pressProblems(li: HTMLElement, what: string): Promise<string[]> {
  const out: string[] = [];
  const id = idOf(li);
  const pick = li.querySelector('button.ni-card__pick') as HTMLElement;
  const speaker = li.querySelector('.ni-card__speaker button') as HTMLElement;
  const s = box(speaker);
  const b = box(li.querySelector('.ni-bubble') as Element);
  const cx = (s.left + s.right) / 2;
  const cy = (s.top + s.bottom) / 2;
  const presses: Array<[string, number, number, 'hear' | 'pick' | 'nothing']> = [
    ['the speaker’s centre', cx, cy, 'hear'],
    ['the speaker’s left edge', s.left + 3, cy, 'hear'],
    ['the speaker’s top edge', cx, s.top + 3, 'hear'],
    ['the air left of the speaker', s.left - GAP / 2, cy, 'nothing'],
    ['the air above the speaker', cx, s.top - GAP / 2, 'nothing'],
    ['the air below the speaker', cx, s.bottom + GAP / 2, 'nothing'],
    ['20 px under the speaker', cx, s.bottom + 20, 'pick'],
    ['20 px over the speaker', cx, s.top - 20, 'pick'],
    ['the bubble', (b.left + b.right) / 2, (b.top + b.bottom) / 2, 'pick'],
    ['the friend', box(li).left + 40, cy, 'pick'],
  ];
  // Between the row and what follows it (a family's place row), under the speaker: the pick,
  // when that is clear of the speaker's air (a tall family's row).
  const band = li.querySelector('.ni-card__row > .ni-card__band');
  const underRow = band ? box(band).bottom + 6 : 0;
  if (band && underRow >= s.bottom + GAP + 4)
    presses.push(['6 px under the row, under the speaker', cx, underRow, 'pick']);
  const c = box(li);
  for (const [where, x, y, expected] of presses) {
    // Only where the card goes on (under a speaker at the card's foot there is no card).
    if (y >= c.bottom - 2) continue;
    const got = await pressAt(li, x, y);
    const want = {
      pick: expected === 'pick' ? [id] : [],
      hear: expected === 'hear' ? [id] : [],
    };
    if (JSON.stringify(got) !== JSON.stringify(want))
      out.push(`${what}: a press on ${where} started ${JSON.stringify(got)}`);
    if (expected === 'nothing' && (pick.matches(':hover') || speaker.matches(':hover')))
      out.push(
        `${what}: a press on ${where} hovers the ${pick.matches(':hover') ? 'pick' : 'speaker'}`,
      );
  }
  return out;
}

/** R4: Tab, Enter and Space on the first two cards of the page. */
async function keyProblems(what: string): Promise<string[]> {
  const out: string[] = [];
  const [first, second] = cards();
  if (!first) return [`${what}: no card`];
  (document.querySelector('[data-testid="before"]') as HTMLElement).focus();
  // After the speaker, the next card's pick, or "more" when the page holds one card.
  const order = [
    first.querySelector('button.ni-card__pick'),
    first.querySelector('.ni-card__speaker button'),
    second
      ? second.querySelector('button.ni-card__pick')
      : document.querySelector('[data-testid="requests-more"] button'),
  ] as HTMLElement[];
  const id = idOf(first);
  for (const [i, el] of order.entries()) {
    await userEvent.keyboard('{Tab}');
    if (document.activeElement !== el) {
      out.push(`${what}: Tab ${i + 1} reaches ${document.activeElement?.className}`);
      return out;
    }
    if (!el.matches(':focus-visible') || getComputedStyle(el).outlineStyle === 'none')
      out.push(`${what}: no focus ring on Tab ${i + 1}`);
    if (i === 2) break;
    const name = el.getAttribute('aria-label');
    const wanted = i === 0 ? CARDS.find((r) => r.id === id)?.label : 'Hear it again';
    if (name !== wanted) out.push(`${what}: Tab ${i + 1} is named "${name}"`);
    for (const key of ['{Enter}', ' ']) {
      calls.pick.length = 0;
      calls.hear.length = 0;
      await userEvent.keyboard(key);
      await frames(2);
      const got = { pick: [...calls.pick], hear: [...calls.hear] };
      const want = i === 0 ? { pick: [id], hear: [] } : { pick: [], hear: [id] };
      if (JSON.stringify(got) !== JSON.stringify(want))
        out.push(
          `${what}: ${key === ' ' ? 'Space' : 'Enter'} on Tab ${i + 1} started ${JSON.stringify(got)}`,
        );
    }
  }
  return out;
}

/** "More" takes every press on it (its rounded ends aside): every 4 px over its box. */
function moreCovered(more: HTMLElement, what: string): string[] {
  const m = box(more);
  // The pill's whole inside, 2 px in from its outline: its rounded ends too, each row as far as
  // the end's circle reaches.
  const r = (m.bottom - m.top) / 2;
  const cy = (m.top + m.bottom) / 2;
  for (let y = m.top + 2; y < m.bottom - 2; y += 4) {
    const inset = r - Math.sqrt(Math.max(0, (r - 2) ** 2 - (y - cy) ** 2));
    const xs: number[] = [];
    for (let x = m.left + inset; x < m.right - inset; x += 4) xs.push(x);
    xs.push(m.right - inset);
    for (const x of xs) {
      const el = document.elementFromPoint(x, y);
      if (!el || !more.contains(el))
        return [`${what}: (${f(x - m.left)}, ${f(y - m.top)}) on "more" finds ${el?.className}`];
    }
  }
  return [];
}

/** R4 after "more": Enter turns the page, the focus lands on the first card it shows, and its
 * pick and its speaker answer Enter and Space. */
async function moreProblems(more: HTMLElement, before: Set<string>, what: string) {
  const out: string[] = [];
  more.focus();
  calls.pick.length = 0;
  calls.hear.length = 0;
  await userEvent.keyboard('{Enter}');
  await until(() => cards().some((li) => !before.has(idOf(li))), 'the next page');
  await frames(4);
  settle();
  const first = cards()[0];
  const pick = first?.querySelector<HTMLElement>('button.ni-card__pick');
  const speaker = first?.querySelector<HTMLElement>('.ni-card__speaker button');
  if (!first || !pick || !speaker) return [`${what}: no card after "more"`];
  if (calls.pick.length + calls.hear.length > 0)
    out.push(`${what}: "more" started ${JSON.stringify(calls)}`);
  if (document.activeElement !== pick) {
    out.push(`${what}: after "more" the focus is on ${document.activeElement?.className}`);
    return out;
  }
  const id = idOf(first);
  for (const [i, el] of [pick, speaker].entries()) {
    if (i === 1) await userEvent.keyboard('{Tab}');
    if (document.activeElement !== el) {
      out.push(`${what}: Tab after "more" reaches ${document.activeElement?.className}`);
      return out;
    }
    if (!el.matches(':focus-visible') || getComputedStyle(el).outlineStyle === 'none')
      out.push(`${what}: no focus ring on the ${i === 0 ? 'pick' : 'speaker'} after "more"`);
    for (const key of ['{Enter}', ' ']) {
      calls.pick.length = 0;
      calls.hear.length = 0;
      await userEvent.keyboard(key);
      await frames(2);
      const got = { pick: [...calls.pick], hear: [...calls.hear] };
      const want = i === 0 ? { pick: [id], hear: [] } : { pick: [], hear: [id] };
      if (JSON.stringify(got) !== JSON.stringify(want))
        out.push(
          `${what}: ${key === ' ' ? 'Space' : 'Enter'} on the ${i === 0 ? 'pick' : 'speaker'} after "more" started ${JSON.stringify(got)}`,
        );
    }
  }
  return out;
}

/** The least air between a speaker and another card's pick, per viewport and mode. */
const neighbours: Record<string, { box: number; hit: number }> = {};

describe('a request card keeps its speaker apart from its pick at', () => {
  for (const [w, h] of VIEWPORTS)
    it(`${w}x${h}, both modes, every kind of card and every page`, async () => {
      await page.viewport(w, h);
      const failing: string[] = [];
      for (const mode of MODES) {
        showColumn(w, h, mode);
        await until(() => cards().length > 0, 'the cards');
        await frames(8);
        settle();
        failing.push(...(await keyProblems(`${w}x${h} ${mode}`)));
        const seen = new Set<string>();
        for (let pageNo = 1; pageNo <= CARDS.length && seen.size < CARDS.length; pageNo += 1) {
          await frames(4);
          settle();
          const near = neighbourAir(cards(), `${w}x${h} ${mode} page ${pageNo}`);
          failing.push(...near.out);
          const key = `${w}x${h} ${mode}`;
          const was = neighbours[key] ?? { box: Infinity, hit: Infinity };
          neighbours[key] = {
            box: Math.min(was.box, near.least.box),
            hit: Math.min(was.hit, near.least.hit),
          };
          for (const li of cards()) {
            const id = idOf(li);
            if (seen.has(id)) continue;
            seen.add(id);
            const what = `${w}x${h} ${mode} page ${pageNo} "${id}"`;
            failing.push(...cardProblems(li, mode, what), ...(await pressProblems(li, what)));
          }
          const more = document.querySelector<HTMLElement>('[data-testid="requests-more"] button');
          // Nothing of a card (its speaker's air) takes a press meant for "more" under it.
          if (more) failing.push(...moreCovered(more, `${w}x${h} ${mode} page ${pageNo}`));
          // "More" goes round to the first again: every card shown, the round is done.
          if (!more || seen.size >= CARDS.length) break;
          failing.push(...(await moreProblems(more, seen, `${w}x${h} ${mode} page ${pageNo + 1}`)));
        }
        if (seen.size < CARDS.length)
          failing.push(`${w}x${h} ${mode}: only ${[...seen].join(', ')} shown`);
      }
      root?.unmount();
      root = null;
      // For the evidence's claims: the least air to a neighbouring card's pick.
      console.info(`neighbour air ${JSON.stringify(neighbours)}`);
      expect(failing, failing.slice(0, 60).join('\n')).toEqual([]);
    });
});

// The recommended card second (the island recommends past a Puzzle Tower piece at the top): its
// star reaches 18 px over its card's top, over the corner of the first card's speaker.
describe('the recommended card second keeps clear of the first card’s speaker at', () => {
  for (const [w, h] of VIEWPORTS)
    it(`${w}x${h}, both modes`, async () => {
      await page.viewport(w, h);
      const failing: string[] = [];
      for (const mode of MODES) {
        showColumn(w, h, mode, 1);
        await until(() => cards().length > 1, 'two cards');
        await frames(8);
        settle();
        const [first, second] = cards();
        if (!first || !second) throw new Error('two cards');
        const what = `${w}x${h} ${mode} recommended second`;
        if (!second.querySelector('[data-recommended="true"]'))
          failing.push(`${what}: the second card is not the recommended one`);
        failing.push(...neighbourAir([first, second], what).out);
        failing.push(...cardProblems(first, mode, `${what} "${idOf(first)}"`));
        // In the first card's air, in its round speaker's lower right corner (under the star
        // when the speaker stands at the card's foot): no control, and a press starts nothing.
        const c = box(first);
        const speaker = first.querySelector('.ni-card__speaker button');
        if (!speaker) throw new Error('no speaker');
        const s = box(speaker);
        const [x, y] = [s.right - 6, s.bottom - 2];
        const el = document.elementFromPoint(x, y);
        // (A press on the card there waits on whatever lies over it, so it is made only when
        // nothing does.)
        if (el?.closest('button, [role="button"], a, input'))
          failing.push(`${what}: (${f(x - c.left)}, ${f(y - c.top)}) finds ${el.localName}`);
        else {
          const got = await pressAt(first, x, y);
          if (got.pick.length + got.hear.length > 0)
            failing.push(
              `${what}: a press beside the speaker's corner started ${JSON.stringify(got)}`,
            );
        }
      }
      root?.unmount();
      root = null;
      expect(failing, failing.join('\n')).toEqual([]);
    });
});

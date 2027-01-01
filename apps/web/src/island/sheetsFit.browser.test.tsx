// The home's sheets and moment cards fit (Refs #36), in Chromium at 1180 × 820, 960 × 600 and
// 820 × 1180, in both age modes. The real app is booted (its own IndexedDB, no network, no audio),
// a family with big piles and a reached milestone is seeded, and the home is rendered as the play
// route renders it. Then:
// - every sheet with a header (Build, the Storehouse, Name the island): no header caption is
//   overlapped by the sheet's content, at least 8 px between them, and the sheet never scrolls;
// - the Build sheet keeps one size and place on every page, its pager arrows do not move, the
//   cards of a page are equal in height and every recipe line ends at least 12 px above its card's
//   bottom edge;
// - a card whose building has no place now (#357: its room is kept for another, or no spot that
//   large is left, now (#417) or ever) keeps its pictures, its line and its speaker clear of the recipe and inside it;
// - the Storehouse is paged the same way, and no pile is cut by the sheet's edge;
// - the milestone card's close button is a whole target (80 px K, 64 px from G1) inside the card,
//   as far from its top as from its right edge, and the card's contents share one centre line
//   with equal air on both sides;
// - opened and closed by a finger, no focus ring shows; from the keyboard, it does;
// - turning the Build sheet's pages by finger, mouse and keyboard in turn keeps the page and the
//   focus, and every way of closing it gives the focus back to Build (#284);
// - closed from a card that is short of things, a hand points at the edge of a card on screen whose
//   request makes one of them, or at "more", 4 px clear of every picture and control, and moves
//   nothing (#284).
//
// Allowances: 1 px for centres, edges and sizes. Runs with the other fit checks (`web-fit`).

import type { BuildingId, ChildProfile, Plot } from '@number-island/shared';
import { createAudioManager } from '@number-island/ui';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { AppProviders } from '@/app/AppServices';
import { type AppServices, bootApp } from '@/app/boot/boot';
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@/styles.css';
import HelpHand from './building/HelpHand';
import { freeAnchors } from './building/rules';
import { ChildHomePage } from './ChildHomePage';
import { PlayLayout } from './PlayLayout';

const VIEWPORTS = [
  [1180, 820],
  [960, 600],
  [820, 1180],
] as const;
const MODES = [
  ['K', 'kindergarten'],
  ['2', 'text'],
] as const;
const SLACK = 1;
/** The least room between a header caption and the sheet's content (a card's ring included). */
const CAPTION_GAP = 8;
/** The least room under a card's last recipe line. */
const LINE_FLOOR = 12;
/** The ring every card and pile draws outside its box (ring-4). */
const RING = 4;

let root: Root | null = null;
let app: AppServices | null = null;
let host: HTMLElement;

beforeAll(async () => {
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
  app?.dispose();
});

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const frames = async (n = 4) => {
  for (let i = 0; i < n; i += 1) await frame();
};
/** Frames, then every animation that ends at its end (a sheet rises as it opens). */
const settled = async () => {
  await frames(3);
  const ending = document
    .getAnimations()
    .filter((a) => a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY);
  await Promise.all(ending.map((a) => a.finished.catch(() => undefined)));
  await frames(2);
};
async function until(test: () => boolean, what: string, ms = 20_000) {
  const end = performance.now() + ms;
  while (!test()) {
    if (performance.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}
const one = (sel: string, within: ParentNode = document) => within.querySelector<HTMLElement>(sel);
const shown = (el: Element) => {
  const b = el.getBoundingClientRect();
  return b.width > 0 && b.height > 0 && el.checkVisibility({ visibilityProperty: true });
};
const all = (sel: string, within: ParentNode = document) =>
  Array.from(within.querySelectorAll<HTMLElement>(sel)).filter(shown);
const box = (el: Element) => el.getBoundingClientRect();
const near = (a: number, b: number) => Math.abs(a - b) <= SLACK;

/** One of each of nine materials: small base-ten piles, each a loose grid five units wide. */
const NINE = ['stone', 'light', 'plank', 'gem', 'brick', 'produce', 'bread', 'coin', 'ticket'];

type Scene = 'big' | 'small' | 'late' | 'kept' | 'blocked' | 'full' | 'short';
/**
 * The family: big piles; or (`small`) one unit of each of nine materials and the Bridge to East
 * Beach at level 2, whose next level asks four lines of ten; or (`late`) every building at its
 * last level but the Festival Stage at level 2, with its last level's 50 planks, light and coins:
 * the Build sheet's only card, whose lines are five ten-frames each; or (`kept`, `blocked`) the
 * six and the seven buildings of #357: the large sites kept for the shared projects, then none left;
 * or (`full`) a first shore without a large spot until the road reaches 20 (#417);
 * or (`short`) a new island whose first home still misses two stones and two lights.
 */
async function show(grade: ChildProfile['grade'], named: boolean, scene: Scene = 'big') {
  const small = scene === 'small';
  root?.unmount();
  root = null;
  app?.dispose();
  // What this tablet has seen (a milestone's card opens once) goes with the family.
  localStorage.clear();
  await new Promise<void>((resolve) => {
    const del = indexedDB.deleteDatabase('number-island');
    del.onsuccess = del.onerror = del.onblocked = () => resolve();
  });
  const services = await bootApp({
    createAudio: (content) => createAudioManager({ narration: content.narration, manifest: null }),
    sync: { online: () => false, setTimer: () => 0, clearTimer: () => {} },
  });
  app = services;
  const { familyId } = await services.store.device();
  const me: ChildProfile = {
    id: '019c0000-0000-7000-8000-0000000fb010',
    familyId,
    name: 'Robin',
    birthYear: 2019,
    grade,
    advanced: false,
    avatar: {
      skinTone: 's03',
      faceShape: 'round',
      hairStyle: 'short',
      hairColor: 'brown',
      eyeShape: 'round',
      eyeColor: 'brown',
      eyebrows: 'soft',
      glasses: null,
      freckles: false,
      beautyMark: false,
      top: 'tee',
      topColor: 'blue',
      bottom: 'shorts',
      bottomColor: 'green',
      shoes: 'sneakers',
      shoesColor: 'red',
      hat: null,
      accessory: null,
      buddy: 'nib',
    },
    picturePasswordHash: null,
    guide: 'shelly',
    avatarMade: true,
    skipPlacement: true,
    createdAt: 1,
    updatedAt: 1,
  };
  // Pointing (#284) is checked in a family: the row of pictures ends near the column.
  const siblings = scene === 'short' ? ['011', '012'] : [];
  await services.store.putProfiles([
    me,
    ...siblings.map((n) => ({ ...me, id: `019c0000-0000-7000-8000-0000000fb${n}`, name: `R${n}` })),
  ]);
  const by = { childId: me.id };
  // Piles too big for one page in kindergarten's ten-frames (36 frames of stone).
  const materials =
    scene === 'small'
      ? Object.fromEntries(NINE.map((m) => [m, 1]))
      : scene === 'late'
        ? { plank: 50, light: 50, coin: 50 }
        : scene === 'short'
          ? { stone: 3, light: 1 }
          : { stone: 363, light: 279, plank: 160, gem: 40, brick: 6, coin: 18 };
  const made = { sessionId: 'seed', requestId: 'seed', workshopId: 'practice-pier' as const };
  await services.store.append('material.produced', { ...made, materials }, by);
  if (scene === 'late') {
    // Each building on the first free plots for its footprint, as the Build sheet offers them.
    const { gameData } = services.content.store;
    const island = {
      ringsUnlocked: gameData.island.rings.length,
      buildings: {} as Record<string, { buildingId: BuildingId; plot: Plot }>,
    };
    for (const def of gameData.buildings) {
      const plot = freeAnchors(gameData, island as never, def.footprint)[0];
      if (!plot) throw new Error(`late scene: no room for ${def.id}`);
      island.buildings[def.id] = { buildingId: def.id, plot };
      await services.store.append(
        'building.placed',
        { instanceId: def.id, buildingId: def.id, plot: [plot[0], plot[1]] },
        by,
      );
      const top = def.id === 'festival-stage' ? 2 : 3;
      for (let level = 2; level <= top; level += 1)
        await services.store.append(
          'building.upgraded',
          { instanceId: def.id, level: level as 2 | 3 },
          by,
        );
    }
  }
  if (scene === 'full') {
    for (const skillId of ['CPS.04', 'MUL.02', 'ADD.02'])
      await services.store.append('skill.override', { skillId, to: 'mastered' }, by);
    const placed: [BuildingId, [number, number]][] = [
      ['shell-cottage', [3, 4]],
      ['road-crew', [1, 2]],
      ['ten-boat-dock', [3, 3]],
      ['treasure-beach', [6, 2]],
      ['driftwood-hut', [2, 4]],
      ['burrow-house', [5, 5]],
      ['practice-pier', [8, 3]],
    ];
    for (const [id, plot] of placed)
      await services.store.append('building.placed', { instanceId: id, buildingId: id, plot }, by);
    const hobb = { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' as const };
    await services.store.append('resident.arrived', hobb, by);
    await services.store.append('road.extended', { to: 12 }, by);
  }
  if (scene === 'kept' || scene === 'blocked') {
    for (const skillId of ['CPS.03', 'MUL.02', 'ADD.02'])
      await services.store.append('skill.override', { skillId, to: 'mastered' }, by);
    const placed: [BuildingId, [number, number]][] = [
      ['shell-cottage', [3, 4]],
      ['ten-boat-dock', [4, 5]],
      ['storehouse', [2, 1]],
      ['lantern-grove', [4, 1]],
      ['builders-yard', [6, 1]],
      ['brick-factory', [8, 1]],
    ];
    if (scene === 'blocked') placed.push(['puzzle-tower', [2, 3]]);
    for (const [id, plot] of placed)
      await services.store.append('building.placed', { instanceId: id, buildingId: id, plot }, by);
    const hobb = { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' as const };
    await services.store.append('resident.arrived', hobb, by);
    await services.store.append('road.extended', { to: 100 }, by);
  }
  if (small) {
    const bridge = {
      instanceId: 'bridge',
      buildingId: 'east-bridge',
      plot: [1, 5] as [number, number],
    };
    await services.store.append('building.placed', bridge, by);
    await services.store.append('building.upgraded', { instanceId: 'bridge', level: 2 }, by);
    // A cottage at its last level has no card: 21 cards, so kindergarten's last page has one.
    const cottage = { instanceId: 'cottage', buildingId: 'shell-cottage', plot: [6, 2] };
    await services.store.append('building.placed', cottage as typeof bridge, by);
    for (const level of [2, 3] as const)
      await services.store.append('building.upgraded', { instanceId: 'cottage', level }, by);
  }
  if (scene !== 'short') {
    const milestone = { milestoneId: 'm1', label: 'Pancake breakfast', trigger: { building: 'x' } };
    await services.store.append('milestone.defined', milestone, { childId: null });
    await services.store.append('milestone.reached', { milestoneId: 'm1' }, by);
  }
  const name = services.content.store.gameData.island.names?.[0]?.name;
  if (named && name) await services.store.append('island.named', { name }, by);
  const started = await services.session.start(me.id);
  if (!started.ok) throw new Error(`session: ${started.reason}`);
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>picker</p> },
      {
        path: '/play/:childId',
        Component: PlayLayout,
        children: [{ index: true, Component: ChildHomePage }],
      },
    ],
    { initialEntries: [`/play/${me.id}`] },
  );
  root = createRoot(host);
  root.render(
    <AppProviders services={services}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  await until(() => one('[data-testid="requests"] > li') !== null, 'requests');
  await frames(8);
}

/** The focused element shows a focus ring. */
function ringed(): boolean {
  const el = document.activeElement;
  if (!el || el === document.body) return false;
  const s = getComputedStyle(el);
  return (
    s.outlineStyle !== 'none' &&
    Number.parseFloat(s.outlineWidth) > 0 &&
    s.outlineColor !== 'rgba(0, 0, 0, 0)'
  );
}

/** What is wrong with the open sheet: captions covered or crowded, scrolling, content cut. */
function sheetProblems(what: string): string[] {
  const card = one('dialog[open] .ni-sheet__card');
  if (!card) return [`${what}: no sheet open`];
  const out: string[] = [];
  if (
    card.scrollHeight > card.clientHeight + SLACK ||
    card.scrollWidth > card.clientWidth + SLACK
  ) {
    const right = box(card).left + card.clientWidth;
    const wide = Array.from(card.querySelectorAll<HTMLElement>('*'))
      .filter((el) => box(el).right > right + SLACK)
      .map(
        (el) =>
          `${el.closest<HTMLElement>('li[data-card]')?.dataset.card} ${el.tagName} ${Math.round(box(el).width)}`,
      );
    out.push(
      `${what}: the sheet scrolls (${card.scrollWidth} × ${card.scrollHeight} in ${card.clientWidth} × ${card.clientHeight}: ${wide.slice(-3).join(' / ')})`,
    );
  }
  const edge = box(card);
  const content = all('li[data-card], li[data-material], [data-testid="name-sheet"] > *', card);
  for (const c of all('.ni-sheet__header .ni-caption', card))
    for (const item of content) {
      const gap = box(item).top - RING - box(c).bottom;
      if (gap < CAPTION_GAP - SLACK)
        out.push(`${what}: "${c.textContent}" ${gap.toFixed(1)} px over its content`);
    }
  for (const item of content) {
    const b = box(item);
    if (b.bottom + RING > edge.bottom + SLACK || b.right + RING > edge.right + SLACK)
      out.push(
        `${what}: ${item.dataset.material ?? item.dataset.card ?? 'content'} cut by the sheet`,
      );
  }
  return out;
}

/** Every page of the open sheet, by its next arrow: its size and place, and the arrows' places. */
async function pages(id: string, what: string, each: (p: number) => string[]): Promise<string[]> {
  const out: string[] = [];
  const places = new Set<string>();
  for (let p = 0; p < 30; p += 1) {
    const card = one('dialog[open] .ni-sheet__card') as HTMLElement;
    const at = [card, one(`[data-testid="${id}-prev"]`), one(`[data-testid="${id}-next"]`)]
      .map((el) =>
        el
          ? `${Math.round(box(el).left)},${Math.round(box(el).width)},${Math.round(box(el).height)}`
          : '-',
      )
      .join(' ');
    places.add(`${Math.round(box(card).top)} ${at}`);
    out.push(...sheetProblems(`${what} page ${p + 1}`), ...each(p));
    const next = one(`[data-testid="${id}-next"]`);
    if (!next || next.matches('[disabled], [aria-disabled="true"]')) break;
    await userEvent.click(next);
    await settled();
  }
  if (places.size > 1)
    out.push(`${what}: the sheet or its arrows move between pages: ${[...places].join(' | ')}`);
  return out;
}

/** The farthest tick from its line's drawing (the tick column's left less the drawing's last
 * frame's right), by how many cards share the page: filled by `cardProblems`. */
const tickGaps = { alone: 0, pair: 0 };
function farthestTick(card: HTMLElement): number {
  let far = 0;
  for (const line of all(':scope ul > li[data-material]', card)) {
    const [, drawing, , tick] = Array.from(line.children) as HTMLElement[];
    if (!drawing || !tick) continue;
    const ends = Array.from(drawing.children).map((f) => box(f as HTMLElement).right);
    far = Math.max(far, box(tick).left - Math.max(box(drawing).left, ...ends));
  }
  return far;
}

function cardProblems(what: string): string[] {
  const cards = all('[data-testid="build-sheet"] > li[data-card]');
  const out: string[] = [];
  const kind = cards.length === 1 ? 'alone' : 'pair';
  for (const c of cards) tickGaps[kind] = Math.max(tickGaps[kind], farthestTick(c));
  const heights = cards.map((c) => box(c).height);
  if (Math.max(...heights) - Math.min(...heights) > SLACK)
    out.push(`${what}: cards of ${heights.join(' and ')} px`);
  for (const c of cards)
    for (const line of all(':scope ul > li', c)) {
      const floor = box(c).bottom - box(line).bottom;
      if (floor < LINE_FLOOR - SLACK)
        out.push(`${what}: a ${c.dataset.card} line ${floor.toFixed(1)} px from the bottom`);
    }
  return out;
}

/** What is wrong with the reason on the page's cards without a place, and whose cards they are. */
function whyProblems(what: string, seen: Set<string>): string[] {
  const out: string[] = [];
  for (const card of all('[data-testid="build-sheet"] > li[data-state="no-room"]')) {
    const id = card.dataset.card ?? '';
    seen.add(id);
    const why = one('[data-testid="card-why"]', card);
    if (!why) {
      out.push(`${what}: ${id} does not say why`);
      continue;
    }
    const edge = box(card);
    const parts = (Array.from(why.children) as HTMLElement[]).map(box);
    for (const b of parts)
      if (
        b.left < edge.left + LINE_FLOOR - SLACK ||
        b.right > edge.right - LINE_FLOOR + SLACK ||
        b.bottom > edge.bottom - LINE_FLOOR + SLACK
      )
        out.push(`${what}: ${id}'s reason is not inside its card`);
    // Clear of the recipe's lines, of the building's picture, its name and its level's stars.
    const others = all(
      ':scope ul > li, :scope button, :scope [data-name], :scope [role="img"]',
      card,
    );
    for (const other of others.filter((el) => !why.contains(el)))
      for (const b of parts) {
        const l = box(other);
        const [dx, dy] = [
          Math.max(l.left - b.right, b.left - l.right),
          Math.max(l.top - b.bottom, b.top - l.bottom),
        ];
        if (Math.max(dx, dy) < 4 - SLACK)
          out.push(
            `${what}: ${id}'s reason ${Math.max(dx, dy).toFixed(1)} px from ${other.getAttribute('aria-label') ?? other.dataset.material ?? 'its name'}`,
          );
      }
  }
  return out;
}

async function open(testId: string) {
  await userEvent.click(one(`[data-testid="${testId}"]`) as HTMLElement);
  await until(() => one('dialog[open] .ni-sheet__card') !== null, `${testId}'s sheet`);
  await settled();
}
/** A finger's press on an element, as the browser reports one. */
function finger(el: HTMLElement) {
  const b = box(el);
  const press = {
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerType: 'touch',
    pointerId: 7,
    isPrimary: true,
    clientX: b.left + b.width / 2,
    clientY: b.top + b.height / 2,
  };
  el.dispatchEvent(new PointerEvent('pointerdown', press));
  el.dispatchEvent(new PointerEvent('pointerup', press));
  el.dispatchEvent(new PointerEvent('click', press));
}
const middle = (b: DOMRect) => (b.top + b.bottom) / 2;
/** The box of what a picture draws (its shapes), not of its element. */
function painted(el: Element): { left: number; right: number; top: number; bottom: number } {
  const b = Array.from(el.querySelectorAll('path')).map(box);
  return {
    left: Math.min(...b.map((x) => x.left)),
    right: Math.max(...b.map((x) => x.right)),
    top: Math.min(...b.map((x) => x.top)),
    bottom: Math.max(...b.map((x) => x.bottom)),
  };
}
async function closeSheet() {
  await userEvent.click(
    one('dialog[open] .ni-sheet__header > .ni-iconbtn-wrap button') as HTMLElement,
  );
  await until(() => one('dialog[open]') === null, 'the sheet to close');
  await frames(3);
}

describe('the home sheets and moment cards fit at', () => {
  for (const [w, h] of VIEWPORTS)
    it(`${w}x${h}, both modes`, async () => {
      await page.viewport(w, h);
      const failing: string[] = [];
      for (const [grade, mode] of MODES) {
        const what = `${w}x${h} ${mode}`;
        const target = grade === 'K' ? 80 : 64;
        await show(grade, true);
        // The milestone card, which opens as the home does (after the first home's own sheet).
        await until(
          () => one('[data-testid="milestone-card"], dialog[open] .ni-sheet__card') !== null,
          'the first card or sheet',
        );
        if (one('dialog[open] .ni-sheet__card')) await closeSheet();
        await until(() => one('[data-testid="milestone-card"]') !== null, 'the milestone card');
        await frames(6);
        const dialog = one('[data-testid="milestone-card"]') as HTMLElement;
        const card = dialog.firstElementChild as HTMLElement;
        const close = one('[data-testid="milestone-card-close"]') as HTMLElement;
        const [c, x] = [box(card), box(close)];
        if (x.width < target - SLACK || x.height < target - SLACK)
          failing.push(`${what}: the card's close button is ${x.width} × ${x.height}`);
        if (x.top < c.top || x.right > c.right || !near(x.top - c.top, c.right - x.right))
          failing.push(
            `${what}: the close button at ${x.top - c.top} from the top, ${c.right - x.right} from the right`,
          );
        const kids = [...card.children].filter((k) => k !== close && shown(k)).map(box);
        for (const k of kids)
          if (!near(k.top + k.height / 2, c.top + c.height / 2))
            failing.push(`${what}: the card's contents are off its centre line`);
        const [first, last] = [kids[0], kids[kids.length - 1]];
        if (first && last && Math.abs(first.left - c.left - (c.right - last.right)) > 2 * SLACK)
          failing.push(`${what}: the card's contents are not centred`);
        // Closed by a finger: no ring on what is focused after it.
        await userEvent.click(close);
        await until(() => one('[data-testid="milestone-card"]') === null, 'the card to close');
        await frames(4);
        if (ringed()) failing.push(`${what}: a focus ring after the card closed by a tap`);
        // Build, opened by a finger: no ring; every page the same size.
        await open('build-open');
        if (ringed()) failing.push(`${what}: a focus ring as Build opened by a tap`);
        // The arrows: named, without a caption; the close button alone, "Close this" with names.
        // By role and exact accessible name, as assistive technology reads them.
        for (const [id, name] of [
          ['build-prev', 'The ones before'],
          ['build-next', 'Next'],
        ] as const) {
          const arrow = page.getByRole('button', { name, exact: true });
          if (arrow.elements().every((b) => b.getAttribute('data-testid') !== id))
            failing.push(`${what}: no button named "${name}" is ${id}`);
        }
        if (all('.ni-sheet__pager .ni-caption').length > 0)
          failing.push(`${what}: an arrow has a caption`);
        const captions = all('dialog[open] .ni-sheet__header > .ni-iconbtn-wrap .ni-caption').map(
          (c) => c.textContent ?? '',
        );
        const want = grade === 'K' ? [] : ['Close this'];
        if (captions.join('|') !== want.join('|'))
          failing.push(`${what}: the close button's captions are "${captions.join('|')}"`);
        tickGaps.alone = 0;
        tickGaps.pair = 0;
        failing.push(
          ...(await pages('build', `${what} Build`, (p) =>
            cardProblems(`${what} Build page ${p + 1}`),
          )),
        );
        if (ringed()) failing.push(`${what}: a focus ring on Build's arrow after a tap`);
        // The keyboard still shows where it is.
        await userEvent.keyboard('{Tab}');
        if (!ringed()) failing.push(`${what}: no focus ring after Tab`);
        await closeSheet();
        await open('storehouse-open');
        failing.push(...(await pages('storehouse', `${what} Storehouse`, () => [])));
        await closeSheet();
        // Name the island, while it has no name.
        await show(grade, false);
        await until(() => one('[data-testid="name-open"]') !== null, 'the name flag');
        for (let i = 0; i < 3 && one('dialog[open]'); i += 1) {
          await userEvent.keyboard('{Escape}');
          await frames(6);
        }
        await open('name-open');
        failing.push(...sheetProblems(`${what} Name the island`));
        // Small piles, and a card of four lines of ten (the bridge's last level): still no scroll,
        // and every pile a page away at most.
        await show(grade, true, 'small');
        for (let i = 0; i < 4 && one('dialog[open]'); i += 1) {
          await userEvent.keyboard('{Escape}');
          await frames(6);
        }
        await until(() => one('dialog[open]') === null, 'the cards to close');
        await open('build-open');
        let bridge = false;
        failing.push(
          ...(await pages('build', `${what} small Build`, (p) => {
            bridge ||=
              one('[data-testid="build-sheet"] [data-card="east-bridge"][data-level="3"]') !== null;
            return cardProblems(`${what} small Build page ${p + 1}`);
          })),
        );
        if (!bridge) failing.push(`${what}: no page shows the bridge's last level`);
        // Without names, a card alone on its page keeps a two-card page's card width: no tick
        // stands farther from its frames than on a page of two (both scenes' Build pages).
        if (grade === 'K' && tickGaps.alone > tickGaps.pair + SLACK)
          failing.push(
            `${what}: a lone card's tick ${tickGaps.alone.toFixed(0)} px from its frames (${tickGaps.pair.toFixed(0)} on a page of two)`,
          );
        if (grade === 'K' && tickGaps.alone === 0)
          failing.push(`${what}: no kindergarten Build page with a card alone`);
        await closeSheet();
        await open('storehouse-open');
        const piles = new Set<string>();
        failing.push(
          ...(await pages('storehouse', `${what} small Storehouse`, () => {
            for (const li of all('[data-testid="storehouse-piles"] > li'))
              piles.add(li.dataset.material ?? '');
            return [];
          })),
        );
        if (piles.size !== NINE.length)
          failing.push(`${what}: ${piles.size} of the 9 piles reached`);
        await closeSheet();
        // Late: the Festival Stage's last level (three lines of five ten-frames) is the only card;
        // alone on its page it still fits without a scroll.
        await show(grade, true, 'late');
        for (let i = 0; i < 12 && one('dialog[open]'); i += 1) {
          await userEvent.keyboard('{Escape}');
          await frames(6);
        }
        await until(() => one('dialog[open]') === null, 'the late cards to close');
        await open('build-open');
        const only = all('[data-testid="build-sheet"] > li[data-card]').map(
          (c) => `${c.dataset.card}@${c.dataset.level}`,
        );
        if (only.join() !== 'festival-stage@3')
          failing.push(`${what}: the late scene's cards are ${only.join()}`);
        failing.push(...sheetProblems(`${what} late Build`), ...cardProblems(`${what} late Build`));
        await closeSheet();
        // No place now (#357): the room is kept for a shared project, or no spot is large enough.
        for (const [scene, waits] of [
          ['kept', ['garden-terraces', 'rhythm-orchard']],
          ['blocked', ['garden-terraces', 'lighthouse', 'rhythm-orchard']],
          [
            'full',
            [
              'brick-factory',
              'builders-yard',
              'garden-terraces',
              'lantern-grove',
              'rhythm-orchard',
              'storehouse',
            ],
          ],
        ] as const) {
          await show(grade, true, scene);
          for (let i = 0; i < 12 && one('dialog[open]'); i += 1) {
            await userEvent.keyboard('{Escape}');
            await frames(6);
          }
          await until(() => one('dialog[open]') === null, `the ${scene} cards to close`);
          await open('build-open');
          const seen = new Set<string>();
          failing.push(
            ...(await pages('build', `${what} ${scene} Build`, (p) => [
              ...cardProblems(`${what} ${scene} Build page ${p + 1}`),
              ...whyProblems(`${what} ${scene} Build page ${p + 1}`, seen),
            ])),
          );
          if ([...seen].sort().join() !== waits.join())
            failing.push(`${what}: the ${scene} scene's waiting cards are ${[...seen].join()}`);
          await closeSheet();
        }
      }
      root?.unmount();
      root = null;
      expect(failing).toEqual([]);
    });

  it('960x600: the Build sheet keeps its page and the focus as the child changes hands', async () => {
    await page.viewport(960, 600);
    for (const [grade] of MODES) {
      await show(grade, true, 'short');
      const build = one('[data-testid="build-open"]') as HTMLElement;
      const at = () => one('[data-testid="build-sheet"]')?.dataset.page;
      const arrow = (id: string) => one(`[data-testid="build-${id}"]`) as HTMLButtonElement;
      const closed = async (how: string) => {
        await until(() => one('dialog[open]') === null, `the sheet to close by ${how}`);
        await frames(3);
        expect(document.activeElement, `${grade}: after closing by ${how}`).toBe(build);
      };
      // A finger, then the keyboard: Tab shows where the focus is, on the page the finger chose.
      await open('build-open');
      finger(arrow('next'));
      await settled();
      expect(at()).toBe('1');
      expect(ringed()).toBe(false);
      await userEvent.keyboard('{Tab}');
      expect(ringed()).toBe(true);
      expect(one('dialog[open]')?.contains(document.activeElement)).toBe(true);
      expect(at()).toBe('1');
      // The mouse, then the keyboard on the arrow it pressed.
      await userEvent.click(arrow('next'));
      await settled();
      expect(at()).toBe('2');
      expect(document.activeElement).toBe(arrow('next'));
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
      expect(document.activeElement).toBe(arrow('prev'));
      expect(ringed()).toBe(true);
      await userEvent.keyboard('{Enter}');
      await settled();
      expect(at()).toBe('1');
      expect(document.activeElement).toBe(arrow('prev'));
      // At an end the arrow that is spent hands the focus to the other one.
      await userEvent.keyboard('{Enter}');
      await settled();
      expect(at()).toBe('0');
      expect(arrow('prev').disabled).toBe(true);
      expect(document.activeElement).toBe(arrow('next'));
      expect(ringed()).toBe(true);
      // Every way out leads back to Build.
      await userEvent.keyboard('{Escape}');
      await closed('Escape');
      expect(ringed()).toBe(true);
      const cross = () =>
        one('dialog[open] .ni-sheet__header > .ni-iconbtn-wrap button') as HTMLElement;
      await open('build-open');
      await userEvent.click(cross());
      await closed('the cross');
      await open('build-open');
      cross().focus();
      await userEvent.keyboard('{Enter}');
      await closed('a key on the cross');
      await open('build-open');
      const dialog = one('dialog[open]') as HTMLElement;
      dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await closed('the backdrop');
      // A new opening starts on the first page again.
      await open('build-open');
      expect(at()).toBe('0');
      await closeSheet();
    }
    root?.unmount();
    root = null;
  });

  it('the hand follows its request behind "more" when the screen turns smaller', async () => {
    await page.viewport(1280, 800);
    await show('2', true, 'short');
    const ids = () => all('button[data-request]').map((c) => c.dataset.request);
    await until(() => ids().length === 3, 'three cards');
    const last = ids()[2] as string;
    const home = one('[data-testid="child-home"]') as HTMLElement;
    const at = home.appendChild(document.createElement('div'));
    const extra = createRoot(at);
    extra.render(<HelpHand home={{ current: home }} ids={[last]} />);
    const pointed = () => one('[data-testid="help-hand"]')?.dataset.pointsAt;
    await until(() => pointed() === last, 'the hand at the third card');
    await page.viewport(960, 600);
    await until(() => !ids().includes(last), 'the third card to go');
    await until(() => pointed() === 'more', 'the hand to go with it');
    await frames(3);
    const hand = one('[data-testid="help-hand"]') as HTMLElement;
    for (const a of hand.getAnimations()) {
      a.pause();
      a.currentTime = 0;
    }
    const [p, t] = [painted(hand), box(one('[data-testid="requests-more"] button') as HTMLElement)];
    expect(Math.abs(t.right - p.left)).toBeLessThan(14);
    expect(Math.abs((p.top + p.bottom) / 2 - middle(t))).toBeLessThan(24);
    extra.unmount();
    at.remove();
    root?.unmount();
    root = null;
  });

  it('every size: a hand points at a friend who makes what the card misses', async () => {
    const failing: string[] = [];
    let mores = 0;
    /** The hand against what it points at and all it must stay clear of, at both ends of its tap. */
    const placed = (
      what: string,
      hand: HTMLElement,
      target: HTMLElement,
      side: 'left' | 'right',
    ) => {
      const [tap] = hand.getAnimations();
      const half = Number(tap?.effect?.getComputedTiming().duration ?? 0) / 2;
      tap?.pause();
      for (const time of tap ? [0, half] : [0]) {
        if (tap) tap.currentTime = time;
        const [p, t] = [painted(hand), box(target)];
        const past = side === 'left' ? p.right - t.left : t.right - p.left;
        const off = (p.top + p.bottom) / 2 - middle(t);
        if (Math.abs(past) > 14 || Math.abs(off) > 24)
          failing.push(
            `${what}: the hand ends ${past.toFixed(1)} px past the edge, ${off.toFixed(1)} px off the middle`,
          );
        if (p.left < 0 || p.right > innerWidth) failing.push(`${what}: the hand leaves the screen`);
        // Clear of every other control, counted picture, caption and family picture.
        for (const el of all(
          'button, [data-picture], .ni-bubble__text, .ni-caption, [data-island-avatar]',
        )) {
          if (el === target || el.contains(target) || hand.contains(el)) continue;
          const b = box(el);
          const gap = Math.max(
            b.left - p.right,
            p.left - b.right,
            b.top - p.bottom,
            p.top - b.bottom,
          );
          if (gap < 4)
            failing.push(
              `${what}: the hand is ${gap.toFixed(1)} px from ${el.getAttribute('aria-label') ?? el.dataset.picture ?? el.dataset.islandAvatar ?? el.textContent}`,
            );
        }
        const under = document.elementFromPoint((p.left + p.right) / 2, (p.top + p.bottom) / 2);
        if (under && hand.contains(under)) failing.push(`${what}: the hand takes presses`);
      }
      tap?.play();
    };
    for (const [w, h] of [...VIEWPORTS, [800, 1280]] as const) {
      await page.viewport(w, h);
      for (const [grade, mode] of MODES) {
        const what = `${w}x${h} ${mode}`;
        await show(grade, true, 'short');
        // Whatever this plan holds behind "more": the hand of a match that waits there.
        const more = one('[data-testid="requests-more"] button');
        if (more) {
          mores += 1;
          const home = one('[data-testid="child-home"]') as HTMLElement;
          const at = home.appendChild(document.createElement('div'));
          const extra = createRoot(at);
          extra.render(<HelpHand home={{ current: home }} ids={['behind']} />);
          await until(() => one('[data-points-at="more"]') !== null, `${what}: the hand at "more"`);
          placed(`${what}, more`, one('[data-testid="help-hand"]') as HTMLElement, more, 'right');
          extra.unmount();
          at.remove();
        }
        const places = () =>
          all('[data-testid="requests"] > li, [data-testid="home-column"] button')
            .map((el) => `${Math.round(box(el).left)},${Math.round(box(el).top)}`)
            .join(' ');
        const before = places();
        await open('build-open');
        await closeSheet();
        await until(() => one('[data-testid="help-hand"]') !== null, `${what}: the hand`);
        await settled();
        const hand = one('[data-testid="help-hand"]') as HTMLElement;
        const at = hand.dataset.pointsAt ?? '';
        const target =
          at === 'more'
            ? one('[data-testid="requests-more"] button')
            : one(`button[data-request="${at}"] .ni-bubble`);
        if (!target) {
          failing.push(`${what}: the hand points at ${at}, which is not on screen`);
          continue;
        }
        if (at !== 'more') {
          const made = all('[data-picture]', target).map((p) => p.dataset.picture ?? '');
          if (!made.some((m) => /stone|light/.test(m)))
            failing.push(`${what}: that friend makes ${made.join()}`);
        }
        placed(what, hand, target, at === 'more' ? 'right' : 'left');
        // One invitation: no card glows meanwhile, and nothing in the column moved.
        const glow = one('.ni-bubble[data-recommended]');
        if (glow && getComputedStyle(glow).animationName !== 'none')
          failing.push(`${what}: a card glows while the hand points`);
        if (places() !== before) failing.push(`${what}: the column moved: ${before} | ${places()}`);
        finger(one('[data-testid="island-line"] .ni-bubble') as HTMLElement);
        await frames(3);
        if (one('[data-testid="help-hand"]')) failing.push(`${what}: a touch left the hand up`);
        if (places() !== before) failing.push(`${what}: the column moved after the touch`);
      }
    }
    root?.unmount();
    root = null;
    expect(failing).toEqual([]);
    // Captions leave room for two cards at 960 × 600: "more" was there to be pointed at.
    expect(mores).toBeGreaterThan(0);
  });
});

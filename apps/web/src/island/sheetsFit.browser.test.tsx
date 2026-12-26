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
//   large is left) keeps its pictures, its line and its speaker clear of the recipe and inside it;
// - the Storehouse is paged the same way, and no pile is cut by the sheet's edge;
// - the milestone card's close button is a whole target (80 px K, 64 px from G1) inside the card,
//   as far from its top as from its right edge, and the card's contents share one centre line
//   with equal air on both sides;
// - opened and closed by a finger, no focus ring shows; from the keyboard, it does.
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

type Scene = 'big' | 'small' | 'late' | 'kept' | 'blocked';
/**
 * The family: big piles; or (`small`) one unit of each of nine materials and the Bridge to East
 * Beach at level 2, whose next level asks four lines of ten; or (`late`) every building at its
 * last level but the Festival Stage at level 2, with its last level's 50 planks, light and coins:
 * the Build sheet's only card, whose lines are five ten-frames each; or (`kept`, `blocked`) the
 * six and the seven buildings of #357: the large sites kept for the shared projects, then none left.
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
  await services.store.putProfiles([me]);
  const by = { childId: me.id };
  // Piles too big for one page in kindergarten's ten-frames (36 frames of stone).
  const materials =
    scene === 'small'
      ? Object.fromEntries(NINE.map((m) => [m, 1]))
      : scene === 'late'
        ? { plank: 50, light: 50, coin: 50 }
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
  const milestone = { milestoneId: 'm1', label: 'Pancake breakfast', trigger: { building: 'x' } };
  await services.store.append('milestone.defined', milestone, { childId: null });
  await services.store.append('milestone.reached', { milestoneId: 'm1' }, by);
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
        // The arrows: named, without a caption; the close button alone, "Go back" with names.
        // By role and exact accessible name, as assistive technology reads them.
        for (const [id, name] of [
          ['build-prev', 'Back'],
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
        const want = grade === 'K' ? [] : ['Go back'];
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
});

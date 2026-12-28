// The Move screen fits (#358), in Chromium at 1280 × 800, 960 × 600 and 800 × 1280, in both age
// modes, on the issue's island and on a full one with every building. The real app is booted and
// the real home opens it. At every step:
// - nothing scrolls, and every key lies whole on the screen: 80 px (64 from grade 1), 12 px apart;
// - the guide's words take two rows at most and stay clear of the keys;
// - the map, the top row and the keys' place are where they were at the step before;
// - the building's old and new places are clear of the keys and the top row, and the arrow between
//   them covers neither;
// - a full island is on pages, with the kit's arrows, in the same place on every page.
// The Build sheet with its Move key keeps its header on one row and its size.
//
// Allowances: 1 px for edges and sizes. Runs with the other fit checks (`web-fit`).

import type { BuildingId, ChildProfile, NarrationKey, Plot } from '@number-island/shared';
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
import { ChildHomePage } from '../ChildHomePage';
import { PlayLayout } from '../PlayLayout';

const VIEWPORTS = [
  [1280, 800],
  [960, 600],
  [800, 1280],
] as const;
const SLACK = 1;
const GAP = 12;
const KID = '019c0000-0000-7000-8000-0000000fb010';
/** The issue's island: seven buildings on legal plots that leave the Lighthouse no place. */
const SEVEN: [BuildingId, Plot][] = [
  ['shell-cottage', [3, 4]],
  ['ten-boat-dock', [4, 5]],
  ['storehouse', [2, 1]],
  ['lantern-grove', [4, 1]],
  ['builders-yard', [6, 1]],
  ['brick-factory', [8, 1]],
  ['puzzle-tower', [2, 3]],
];
/** Every building, each on a plot the island offered it; ten of them have no other place. */
const FULL: [BuildingId, Plot][] = [
  ['storehouse', [2, 1]],
  ['rhythm-orchard', [6, 2]],
  ['east-bridge', [4, 1]],
  ['reef-house', [5, 5]],
  ['driftwood-hut', [8, 0]],
  ['practice-pier', [0, 0]],
  ['clock-tower', [4, 2]],
  ['lantern-grove', [9, 0]],
  ['ten-boat-dock', [2, 5]],
  ['brick-factory', [10, 6]],
  ['shell-cottage', [6, 0]],
  ['road-crew', [5, 7]],
  ['garden-terraces', [2, 3]],
  ['builders-yard', [10, 2]],
  ['puzzle-tower', [1, 4]],
  ['lighthouse', [10, 4]],
  ['treasure-beach', [3, 0]],
  ['bakery', [7, 7]],
  ['market', [7, 1]],
  ['weigh-station', [3, 7]],
  ['burrow-house', [7, 0]],
  ['festival-stage', [8, 2]],
];
/** Every line the guide can show here (`shownLines`), the longest ways of putting them. */
const LINES: NarrationKey[][] = [
  ['ui.move.pick'],
  ['ui.move.place'],
  ['ui.move.here', 'ui.move.room'],
  ['ui.move.look'],
  ['ui.build.noroom'],
  ['ui.move.closed'],
  ['ui.build.done', 'ui.move.away'],
  ['ui.build.done', 'ui.move.away.more'],
];

let root: Root | null = null;
let app: AppServices | null = null;
let host: HTMLElement;
/** How far the app's clock is ahead of the real one. */
let ahead = 0;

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

const frames = async (n = 4) => {
  for (let i = 0; i < n; i += 1) await new Promise<void>((r) => requestAnimationFrame(() => r()));
};
async function until(test: () => boolean, what: string, ms = 20_000) {
  const end = performance.now() + ms;
  while (!test()) {
    if (performance.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}
const one = (sel: string, within: ParentNode = document) => within.querySelector<HTMLElement>(sel);
const all = (sel: string, within: ParentNode = document) =>
  [...within.querySelectorAll<HTMLElement>(sel)].filter((el) => {
    const b = el.getBoundingClientRect();
    return b.width > 0 && b.height > 0 && el.checkVisibility({ visibilityProperty: true });
  });
const box = (el: Element) => el.getBoundingClientRect();
const apart = (a: DOMRect, b: DOMRect) =>
  Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);
const tap = async (sel: string) => {
  // The element's own click: a card on its way out is never waited for.
  const el = one(sel);
  if (!el) throw new Error(`nothing to tap: ${sel}`);
  el.click();
  await frames();
};

/** The home of a family with these buildings, ten minutes of play behind it. */
async function show(grade: ChildProfile['grade'], full: boolean) {
  root?.unmount();
  root = null;
  app?.dispose();
  localStorage.clear();
  ahead = 0;
  await new Promise<void>((resolve) => {
    const del = indexedDB.deleteDatabase('number-island');
    del.onsuccess = del.onerror = del.onblocked = () => resolve();
  });
  const services = await bootApp({
    createAudio: (content) => createAudioManager({ narration: content.narration, manifest: null }),
    sync: { online: () => false, setTimer: () => 0, clearTimer: () => {} },
    session: { now: () => Date.now() + ahead, monotonic: () => performance.now() + ahead },
  });
  app = services;
  const { store } = services;
  const { familyId } = await store.device();
  const me: ChildProfile = {
    id: KID,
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
  await store.putProfiles([me]);
  const by = { childId: me.id };
  for (const skillId of ['CPS.03', 'MUL.02', 'ADD.02'])
    await store.append('skill.override', { skillId, to: 'mastered' }, by);
  for (const [id, plot] of full ? FULL : SEVEN)
    await store.append(
      'building.placed',
      { instanceId: id, buildingId: id, plot: [plot[0], plot[1]] },
      by,
    );
  const hobb = { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' as const };
  await store.append('resident.arrived', hobb, by);
  await store.append('road.extended', { to: 100 }, by);
  await store.append('island.named', { name: 'Turtle Island' }, by);
  const started = await services.session.start(me.id);
  if (!started.ok) throw new Error(`session: ${started.reason}`);
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>picker</p> },
      {
        path: '/play/:childId',
        Component: PlayLayout,
        children: [
          { index: true, Component: ChildHomePage },
          { path: 'elsewhere', element: <p data-testid="elsewhere">elsewhere</p> },
        ],
      },
    ],
    { initialEntries: [`/play/${me.id}/elsewhere`] },
  );
  root = createRoot(host);
  root.render(
    <AppProviders services={services}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  // Seven minutes of play away from the island: more than two are the island's.
  await until(() => one('[data-testid="elsewhere"]') !== null, 'the play route');
  ahead = 7 * 60_000;
  await router.navigate(`/play/${me.id}`);
  await until(() => one('[data-testid="requests"] > li') !== null, 'requests');
  // Cards and sheets that open by themselves.
  let quiet = 0;
  for (let i = 0; i < 80 && quiet < 6; i += 1) {
    await new Promise((r) => setTimeout(r, 150));
    if (one('dialog[open]')) await userEvent.keyboard('{Escape}');
    else if (one('[data-testid="arrival"]')) one('[data-testid="arrival"]')?.click();
    else quiet += 1;
    if (one('dialog[open]')) quiet = 0;
  }
  if (quiet < 6) throw new Error('the home did not come to rest');
}

/** What a line says. */
const narrationText = (key: NarrationKey) =>
  app?.content.narration[key]?.text ?? `no text for ${key}`;

/** How many rows a bubble's words take. */
function rows(el: Element): number {
  const range = document.createRange();
  range.selectNodeContents(el);
  return new Set(
    [...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top / 8)),
  ).size;
}

let fixed: string | null = null;
/** What is wrong with the step that shows. */
function problems(what: string, target: number): string[] {
  const out: string[] = [];
  const d = one('[data-testid="move-screen"]') as HTMLDialogElement;
  const [w, h] = [innerWidth, innerHeight];
  if (d.scrollHeight > d.clientHeight + SLACK || d.scrollWidth > d.clientWidth + SLACK)
    out.push(`${what}: it scrolls (${d.scrollWidth} × ${d.scrollHeight})`);
  const keys = all('.ni-move__top button:not(.ni-bubble), .ni-move__keys button', d);
  for (const [i, k] of keys.entries()) {
    const b = box(k);
    const name = k.dataset.move ?? k.getAttribute('aria-label');
    if (b.width < target - SLACK || b.height < target - SLACK)
      out.push(`${what}: "${name}" is ${b.width.toFixed(1)} × ${b.height.toFixed(1)}`);
    if (b.left < 0 || b.top < 0 || b.right > w || b.bottom > h)
      out.push(`${what}: "${name}" is not whole on the screen (${b.right}, ${b.bottom})`);
    for (const o of keys.slice(i + 1)) {
      const gap = apart(b, box(o));
      if (gap < GAP - SLACK)
        out.push(
          `${what}: "${name}" and "${o.dataset.move ?? o.getAttribute('aria-label')}" ${gap.toFixed(1)} px apart`,
        );
    }
  }
  const [top, foot] = [one('.ni-move__top', d), one('.ni-move__keys', d)] as HTMLElement[];
  if (!top || !foot) return [...out, `${what}: no rows`];
  for (const el of all('.ni-move__top *', d))
    if (box(el).bottom > box(top).bottom + SLACK && !el.closest('svg'))
      out.push(
        `${what}: ${el.className} ends ${(box(el).bottom - box(top).bottom).toFixed(1)} px under its row`,
      );
  const words = one('.ni-move__top .ni-bubble__text', d);
  if (!words) out.push(`${what}: no bubble`);
  else if (rows(words) > 2) out.push(`${what}: "${words.textContent}" takes ${rows(words)} rows`);
  for (const el of all('.ni-caption', d)) {
    const b = box(el);
    if (b.bottom > h || b.right > w) out.push(`${what}: caption "${el.textContent}" is cut`);
  }
  // Where things are, from step to step.
  const scene = one('[data-scene="island"]', d) as HTMLElement;
  const svg = scene.matches('svg') ? scene : (scene.querySelector('svg') as Element);
  const place = [top, foot].map((el) => {
    const b = box(el);
    return [b.left, b.top, b.right, b.bottom].map(Math.round).join(',');
  });
  const now = [...place, svg.getAttribute('viewBox')].join(' | ');
  if (fixed !== null && fixed !== now) out.push(`${what}: moved from ${fixed} to ${now}`);
  fixed = now;
  const plots = all('[data-move-plot]', d);
  for (const p of plots)
    for (const [name, el] of [
      ['the top row', top],
      ['the keys', foot],
    ] as const)
      if (apart(box(p), box(el)) < 0)
        out.push(`${what}: the plot ${p.dataset.plot} is under ${name}`);
  return out;
}

describe('the Move screen fits at', () => {
  for (const [w, h] of VIEWPORTS)
    for (const grade of ['K', '2'] as const)
      it(`${w}x${h}, grade ${grade}`, async () => {
        await page.viewport(w, h);
        const failing: string[] = [];
        const target = grade === 'K' ? 80 : 64;
        for (const full of [false, true]) {
          const what = `${w}x${h} ${grade} ${full ? 'full' : 'blocked'}`;
          fixed = null;
          await show(grade, full);
          await tap('[data-testid="build-open"]');
          await until(
            () =>
              one(
                'dialog[open] [data-testid="move-open"], dialog[open] [data-testid="build-sheet"]',
              ) !== null,
            'the Build sheet',
          );
          await until(() => one('[data-testid="move-open"]') !== null, 'the Move key');
          await frames(20);
          // One header row (a disabled arrow sits 4 px lower, as everywhere).
          const header = one('dialog[open] .ni-sheet__header') as HTMLElement;
          const tops = all('button', header).map((b) => Math.round(box(b).top));
          if (Math.max(...tops) - Math.min(...tops) > 4 + SLACK)
            failing.push(
              `${what}: the sheet's header takes more than one row (${tops.join(', ')})`,
            );
          const heads = all('button', header);
          for (const [i, a] of heads.entries())
            for (const b of heads.slice(i + 1))
              if (apart(box(a), box(b)) < GAP - SLACK)
                failing.push(
                  `${what}: "${a.getAttribute('aria-label')}" and "${b.getAttribute('aria-label')}" ${apart(box(a), box(b)).toFixed(1)} px apart`,
                );
          const card = one('dialog[open] .ni-sheet__card') as HTMLElement;
          if (card.scrollHeight > card.clientHeight + SLACK)
            failing.push(`${what}: the Build sheet scrolls`);
          if (!full) {
            // The Lighthouse's card: its speaker and its Move key, beside the picture as on main.
            const here = () => one('[data-testid="build-sheet"] [data-card="lighthouse"]');
            for (let p = 0; p < 30 && !here(); p += 1) await tap('[data-testid="build-next"]');
            await until(
              () => one('[data-testid="build-sheet"] [data-testid="move-for"]') !== null,
              'its Move key',
            );
            const why = all('[data-testid="card-why"] button', here() as HTMLElement).map(box);
            const [a, b] = why;
            if (!a || !b || why.length !== 2)
              failing.push(`${what}: ${why.length} keys on the card`);
            else if (apart(a, b) < GAP - SLACK || Math.abs(a.top - b.top) > SLACK)
              failing.push(
                `${what}: the card's keys ${apart(a, b).toFixed(1)} px apart, at ${a.top} and ${b.top}`,
              );
            if (card.scrollHeight > card.clientHeight + SLACK)
              failing.push(`${what}: the Build sheet scrolls at the Lighthouse`);
          }
          await tap('[data-testid="move-open"]');
          await until(() => all('[data-move]').length > 0, 'the building keys');
          // The signs of a full island are known a moment later.
          await new Promise((r) => setTimeout(r, 600));
          failing.push(...problems(`${what} pick`, target));
          if (!full) {
            // Every line in this bubble, whichever step it belongs to.
            const words = one('.ni-move__top .ni-bubble__text')?.firstChild as Text;
            const was = words.data;
            for (const line of LINES) {
              words.data = line.map((key) => narrationText(key)).join(' ');
              await frames(2);
              failing.push(...problems(`${what} line`, target));
            }
            words.data = was;
            await frames(2);
          }
          const next = () => one('[data-testid="move-page-next"]') as HTMLButtonElement | null;
          const seen = new Set(all('[data-move]').map((k) => k.dataset.move));
          for (let p = 2; next()?.matches(':enabled'); p += 1) {
            await tap('[data-testid="move-page-next"]');
            failing.push(...problems(`${what} pick page ${p}`, target));
            for (const k of all('[data-move]')) seen.add(k.dataset.move);
          }
          const standing = Object.keys((await (app as AppServices).store.island()).buildings);
          if (seen.size !== standing.length)
            failing.push(`${what}: ${seen.size} keys for ${standing.length} buildings`);
          if (full && standing.length <= 12) failing.push(`${what}: not a full island`);
          if (full) {
            // A pale building answers too: there is no place for it.
            if (!one('[data-move][data-state="none"]')) await tap('[data-testid="move-page-prev"]');
            await tap('[data-move][data-state="none"]');
            const said = one('.ni-move__top .ni-bubble__text')?.textContent;
            if (said !== narrationText('ui.build.noroom'))
              failing.push(`${what}: it says "${said}"`);
            failing.push(...problems(`${what} no room`, target));
          }
          // The first building that can go somewhere, at its first places.
          for (let p = 0; p < 4 && !one('[data-move]:not([data-state="none"])'); p += 1)
            await tap('[data-testid="move-page-prev"]');
          const free = one('[data-move]:not([data-state="none"])');
          if (!free) throw new Error(`${what}: no building can go anywhere`);
          await tap(`[data-move="${free.dataset.move}"]`);
          await until(() => one('[data-step="look"]') !== null, 'the map with both places');
          const places = new Set<string>();
          for (let i = 0; i < 5; i += 1) {
            const at = one('[data-move-plot="to"]')?.dataset.plot ?? '';
            if (places.has(at)) break;
            places.add(at);
            failing.push(...problems(`${what} ${free.dataset.move} at ${at}`, target));
            if (one('[data-testid="move-next"]')?.matches(':disabled')) break;
            await tap('[data-testid="move-next"]');
          }
          await tap('[data-testid="move-yes"] button');
          await until(() => one('[data-step="done"]') !== null, 'the move');
          await frames();
          failing.push(...problems(`${what} done`, target));
        }
        expect(failing).toEqual([]);
      }, 120_000);
});

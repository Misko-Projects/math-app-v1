// The screen that moves several buildings at once fits (#359), in Chromium at 1280 × 800, 960 × 600
// and 800 × 1280, in both age modes, with plans of two, three and four buildings. The screen is shown
// by itself on made-up islands: the way to it through the home is in rearrangeHome.test.tsx. At every
// step:
// - nothing scrolls, and every key lies whole on the screen: 80 px (64 from grade 1), 12 px apart;
// - the guide's words take two rows at most and stay clear of the keys;
// - the map, the top row and the keys' place are where they were at the step before;
// - every old and new place is clear of the keys and the top row.
//
// Allowances: 1 px for edges and sizes. Runs with the other fit checks (`web-fit`).

import type { BuildingId, ChildProfile, IslandState, Plot } from '@number-island/shared';
import { createAudioManager } from '@number-island/ui';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { AppProviders, ChildUi } from '@/app/AppServices';
import { type AppServices, bootApp } from '@/app/boot/boot';
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@/styles.css';
import { RearrangeScreen } from './RearrangeScreen';

const VIEWPORTS = [
  [1280, 800],
  [960, 600],
  [800, 1280],
] as const;
const SLACK = 1;
const GAP = 12;
type Layout = readonly (readonly [BuildingId, Plot])[];
/** Two have to move. */
const DENSE: Layout = [
  ['shell-cottage', [3, 4]],
  ['ten-boat-dock', [5, 0]],
  ['bakery', [7, 3]],
  ['builders-yard', [4, 1]],
  ['practice-pier', [2, 5]],
  ['rhythm-orchard', [7, 1]],
  ['weigh-station', [0, 0]],
  ['brick-factory', [2, 0]],
  ['lantern-grove', [2, 2]],
  ['burrow-house', [4, 5]],
  ['clock-tower', [1, 3]],
  ['puzzle-tower', [9, 1]],
];
/** Three have to: the island of a simulated family. */
const THREE: Layout = [
  ['shell-cottage', [3, 4]],
  ['lantern-grove', [6, 2]],
  ['clock-tower', [4, 1]],
  ['rhythm-orchard', [1, 4]],
  ['practice-pier', [8, 3]],
  ['road-crew', [6, 7]],
  ['burrow-house', [3, 0]],
  ['garden-terraces', [8, 1]],
  ['builders-yard', [1, 1]],
  ['weigh-station', [4, 3]],
  ['bakery', [1, 0]],
  ['storehouse', [6, 0]],
  ['puzzle-tower', [5, 0]],
];
/** Four have to: the same family, two buildings later. */
const FOUR: Layout = [...THREE, ['ten-boat-dock', [3, 7]], ['driftwood-hut', [4, 0]]];
/** Nothing is found: too many stand on too little land. */
const FULL: Layout = [
  ['shell-cottage', [3, 4]],
  ['road-crew', [6, 3]],
  ['lantern-grove', [7, 1]],
  ['market', [8, 3]],
  ['bakery', [1, 3]],
  ['ten-boat-dock', [3, 5]],
  ['garden-terraces', [1, 4]],
  ['practice-pier', [5, 1]],
  ['rhythm-orchard', [1, 1]],
  ['storehouse', [3, 2]],
  ['treasure-beach', [5, 2]],
  ['burrow-house', [1, 6]],
  ['driftwood-hut', [9, 2]],
  ['weigh-station', [3, 1]],
];
/** A search that takes long, on one more simulated family's island. */
const LONG: Layout = [
  ['shell-cottage', [3, 4]],
  ['bakery', [6, 2]],
  ['rhythm-orchard', [1, 1]],
  ['puzzle-tower', [9, 0]],
  ['practice-pier', [4, 2]],
  ['builders-yard', [4, 0]],
  ['storehouse', [7, 0]],
  ['lantern-grove', [8, 2]],
  ['garden-terraces', [1, 4]],
  ['road-crew', [1, 0]],
  ['clock-tower', [3, 2]],
  ['market', [1, 3]],
  ['ten-boat-dock', [3, 5]],
  ['driftwood-hut', [3, 1]],
  ['treasure-beach', [6, 7]],
  ['weigh-station', [5, 3]],
  ['burrow-house', [3, 7]],
];
const islandOf = (layout: Layout, roadLength: number, ringsUnlocked = 4) =>
  ({
    ringsUnlocked,
    roadLength,
    decor: {},
    buildings: Object.fromEntries(
      layout.map(([id, plot]) => [id, { buildingId: id, plot, level: 1, placedBy: null, ts: 0 }]),
    ),
    residents: Object.fromEntries(
      ['hobb', 'toma', 'nuno', 'fenno'].map((id) => [id, { homeInstanceId: null, arrivedTs: 0 }]),
    ),
  }) as unknown as IslandState;

let app: AppServices;
let root: Root;
let host: HTMLElement;
/** The dense island as the store has it: this one can be rearranged for real. */
let stored: IslandState;

beforeAll(async () => {
  document.documentElement.style.height = '100%';
  document.body.style.height = '100%';
  document.body.style.margin = '0';
  host = document.createElement('div');
  host.style.height = '100%';
  document.body.append(host);
  await document.fonts.ready;
  await new Promise<void>((resolve) => {
    const del = indexedDB.deleteDatabase('number-island');
    del.onsuccess = del.onerror = del.onblocked = () => resolve();
  });
  app = await bootApp({
    createAudio: (content) => createAudioManager({ narration: content.narration, manifest: null }),
    sync: { online: () => false, setTimer: () => 0, clearTimer: () => {} },
  });
  for (const [id, [x, y]] of DENSE)
    await app.store.append(
      'building.placed',
      { instanceId: id, buildingId: id, plot: [x, y] },
      { childId: null },
    );
  await app.store.append(
    'resident.arrived',
    { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
    { childId: null },
  );
  await app.store.append('road.extended', { to: 100 }, { childId: null });
  const bench = { instanceId: 'shell-bench-1', decorId: 'shell-bench' as const };
  await app.store.append('decor.placed', { ...bench, pos: [4, 0] }, { childId: null });
  stored = await app.store.island();
  root = createRoot(host);
});
afterAll(() => {
  root?.unmount();
  app?.dispose();
});

const one = (sel: string, within: ParentNode = document) => within.querySelector<HTMLElement>(sel);
const all = (sel: string, within: ParentNode = document) =>
  [...within.querySelectorAll<HTMLElement>(sel)].filter((el) => {
    const b = el.getBoundingClientRect();
    return b.width > 0 && b.height > 0 && el.checkVisibility({ visibilityProperty: true });
  });
const box = (el: Element) => el.getBoundingClientRect();
const apart = (a: DOMRect, b: DOMRect) =>
  Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);
const frames = async (n = 6) => {
  for (let i = 0; i < n; i += 1) await new Promise<void>((r) => requestAnimationFrame(() => r()));
};
const screen = () => one('[data-testid="rearrange-screen"]') as HTMLDialogElement;
async function at(step: string) {
  const end = performance.now() + 20_000;
  while (one('[data-testid="rearrange-screen"]')?.dataset.step !== step) {
    if (performance.now() > end) throw new Error(`timed out waiting for "${step}"`);
    await new Promise((r) => setTimeout(r, 20));
  }
  await frames();
}

/** How many rows a bubble's words take. */
function rows(el: Element): number {
  const range = document.createRange();
  range.selectNodeContents(el);
  return new Set(
    [...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top / 8)),
  ).size;
}

/** What is wrong with the step that shows; `places`: how many buildings are to move. */
function problems(what: string, target: number, places: number, fixed: { is: string | null }) {
  const out: string[] = [];
  const d = screen();
  const { step } = d.dataset;
  if (d.scrollHeight > d.clientHeight + SLACK || d.scrollWidth > d.clientWidth + SLACK)
    out.push(`${what}: it scrolls (${d.scrollWidth} × ${d.scrollHeight})`);
  const keys = all('.ni-move__top button:not(.ni-bubble), .ni-move__keys button', d);
  for (const [i, k] of keys.entries()) {
    const b = box(k);
    const name = k.getAttribute('aria-label') ?? k.textContent;
    if (b.width < target - SLACK || b.height < target - SLACK)
      out.push(`${what}: "${name}" is ${b.width.toFixed(1)} × ${b.height.toFixed(1)}`);
    if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight)
      out.push(`${what}: "${name}" is not whole on the screen (${b.right}, ${b.bottom})`);
    for (const o of keys.slice(i + 1))
      if (apart(b, box(o)) < GAP - SLACK)
        out.push(`${what}: "${name}" and another key ${apart(b, box(o)).toFixed(1)} px apart`);
  }
  for (const el of all('.ni-caption', d))
    if (box(el).bottom > innerHeight || box(el).right > innerWidth)
      out.push(`${what}: caption "${el.textContent}" is cut`);
  const [top, foot] = [one('.ni-move__top', d), one('.ni-move__keys', d)] as HTMLElement[];
  const words = one('.ni-move__top .ni-bubble__text', d);
  if (!top || !foot || !words) return [...out, `${what}: no rows`];
  if (rows(words) > 2) out.push(`${what}: "${words.textContent}" takes ${rows(words)} rows`);
  if (box(words).bottom > box(top).bottom + SLACK) out.push(`${what}: the words leave their row`);
  const scene = one('[data-scene="island"]', d) as HTMLElement;
  const svg = scene.matches('svg') ? scene : (scene.querySelector('svg') as Element);
  const place = [top, foot].map((el) => {
    const b = box(el);
    return [b.left, b.top, b.right, b.bottom].map(Math.round).join(',');
  });
  const now = [...place, svg.getAttribute('viewBox')].join(' | ');
  if (fixed.is !== null && fixed.is !== now) out.push(`${what}: moved from ${fixed.is} to ${now}`);
  fixed.is = now;
  const plots = all('[data-move-plot]', d);
  if (d.querySelectorAll('[data-move-plot="to"]').length !== places)
    out.push(`${what}: ${places} new places, but not all of them are drawn`);
  for (const p of plots)
    for (const el of [top, ...keys])
      if (apart(box(p), box(el)) < 0) out.push(`${what}: plot ${p.dataset.plot} is covered`);
  // Every building that is to move is seen where it stands, and no arrow goes under the road.
  const old = all('[data-move-plot="from"]', d);
  const copies = all('[data-move-building][opacity="0.4"]', d);
  if (old.length !== copies.length || (step === 'plan' && old.length !== places))
    out.push(`${what}: ${old.length} old places and ${copies.length} faint pictures`);
  const strip = d.querySelector('[data-part="road-strip"]');
  for (const a of all('[data-move-arrow]', d)) {
    if (strip && !(strip.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING))
      out.push(`${what}: an arrow is under the road`);
    const { left, right, top: over, bottom } = a.getBoundingClientRect();
    if (left < 0 || right > window.innerWidth || over < 0 || bottom > window.innerHeight)
      out.push(`${what}: an arrow leaves the screen, ${Math.round(left)} to ${Math.round(right)}`);
  }
  return out;
}

describe('a rearrangement fits at', () => {
  for (const [w, h] of VIEWPORTS)
    for (const grade of ['K', '2'] as const)
      it(`${w}x${h}, grade ${grade}`, async () => {
        await page.viewport(w, h);
        const { familyId } = await app.store.device();
        const collection = await app.store.collection();
        const child = { id: 'kid', familyId, grade, guide: 'shelly' } as unknown as ChildProfile;
        const target = grade === 'K' ? 80 : 64;
        const failing: string[] = [];
        const show = (key: string, island: IslandState) =>
          root.render(
            <AppProviders services={app}>
              <ChildUi ageMode={grade === 'K' ? 'k' : 'g1-up'}>
                <RearrangeScreen
                  key={`${w} ${grade} ${key}`}
                  child={child}
                  forBuilding="lighthouse"
                  tray={null}
                  island={island}
                  collection={collection}
                  onOne={() => {}}
                  onClose={() => {}}
                />
              </ChildUi>
            </AppProviders>,
          );
        const check = (step: string, places: number, fixed: { is: string | null }) =>
          failing.push(...problems(`${w}x${h} ${grade} ${step}`, target, places, fixed));

        for (const [name, layout, places] of [
          ['two', DENSE, 2],
          ['three', THREE, 3],
          ['four', FOUR, 4],
        ] as const) {
          const fixed = { is: null };
          // The screen before is gone first: its plan is not this one's.
          root.render(null);
          await frames(2);
          show(name, islandOf(layout, places === 2 ? 100 : 400));
          await at('plan');
          check(name, places, fixed);
          // Which goes where: three and four come in one after another, and again with the words.
          const turns = () =>
            all('[data-move-arrow]', screen()).map((el) =>
              el.getAnimations().map((a) => a.effect?.getTiming().delay),
            );
          const inTurn =
            places > 2 ? [200, 1200, 2200, 3200].slice(0, places).map((t) => [t]) : [[], []];
          expect(turns()).toEqual(inTurn);
          for (const a of screen().getAnimations({ subtree: true }))
            if (a instanceof CSSAnimation && a.animationName === 'ni-move-turn') a.finish();
          expect(all('[data-move-arrow]').map((el) => getComputedStyle(el).opacity)).toEqual(
            inTurn.map(() => '1'),
          );
          one('.ni-move__top .ni-bubble')?.click();
          await frames(2);
          expect(turns()).toEqual(inTurn);
          if (places > 2) continue;
          // The same screen as the island changes under it: no way is found, or there is a place.
          show(name, { ...islandOf(FULL, 100, 3), ringsUnlocked: 3 });
          await at('none');
          fixed.is = null;
          check('none', 0, fixed);
          show(name, islandOf([['shell-cottage', [3, 4]]], 100, 3));
          await at('place');
          check('place', 0, fixed);
        }
        // From the search to the end, on the island of the store; then all as it was.
        const fixed = { is: null };
        show('search', islandOf(LONG, 1000));
        await at('search');
        check('search', 0, fixed);
        show('stored', stored);
        await at('plan');
        check('plan', 2, fixed);
        const moves = [
          { instanceId: 'ten-boat-dock', from: [6, 0], to: [5, 0] },
          { instanceId: 'builders-yard', from: [4, 0], to: [4, 1] },
        ] as { instanceId: string; from: Plot; to: Plot }[];
        one('[data-testid="rearrange-yes"] button')?.click();
        await at('done');
        check('done', 2, fixed);
        if (!one('[data-testid="move-away"]')) failing.push('no decoration goes back to the tray');
        await app.store.append('building.moved', { moves }, { childId: null });
        expect(failing).toEqual([]);
      });
});

// The home's and the Collection Book's spacing (Refs #36), in Chromium at 1180 × 820, 960 × 600 and
// 820 × 1180, in both age modes. The real app is booted (its own IndexedDB, no network, no audio)
// and the home rendered as the play route renders it, for a young island (nothing built, no name
// yet, a 12-letter child's name) and a well-filled one (every building at its last level, a named
// island, a second child). Both have a present and a treasure chest waiting. Then:
// - S1: no caption and no button of the home crosses the sea's wave bands at its foot: neither a
//   band's scalloped edge (its colour change) nor its stitched line runs through one;
// - S2: the present's and the chest's captions stand 8 px from a neighbouring button beside them
//   and 6 px from one above or below them, as does "All done" above the present;
// - S3: the child's name under their doll is held whole by its caption's box;
// - S4: the Collection Book's list: 12 px between the tab row and the tiles, and between "Go back"
//   and the first tile; its last row ends at least 12 px above the screen's bottom edge;
// - S5: a place's caption on a request card stands 6 px clear of the recommended card's glow ring
//   under it (the column as the home shows it: "Road Crew" over the recommended card).
//
// Rings (ring-4) and the recommended card's 6 px glow ring count as part of what they surround.
// Allowances: 1 px. Runs with the other fit checks (`web-fit`).

import type { ChildProfile, IslandState } from '@number-island/shared';
import {
  type AgeMode,
  createAudioManager,
  planLine,
  type RequestCardInfo,
  RequestColumn,
  UiProvider,
} from '@number-island/ui';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { AppProviders } from '@/app/AppServices';
import { type AppServices, bootApp } from '@/app/boot/boot';
import { type AppContent, loadContent } from '@/app/boot/content';
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@/styles.css';
import CollectionBook from './book/CollectionBook';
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
/** The least air between the bottom row (or the column's foot) and the scallops' tops. */
const BAND_AIR = 6;
/** A caption beside a button, and above or below one. */
const BESIDE = 8;
const STACKED = 6;
/** The Book's air between rows and under its last row. */
const BOOK_GAP = 12;
/** "Go back" over the tiles on a short screen with captions (see `bookProblems`). */
const SHORT_GO_BACK = 8;
/** The recommended card's glow ring (`.ni-bubble[data-recommended]`), and the air outside it. */
const GLOW = 6;
const GLOW_CLEAR = 6;
/** A 12-letter name, the longest the home is checked with. */
const LONG_NAME = 'Maximilianna';

let root: Root | null = null;
let app: AppServices | null = null;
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
  app?.dispose();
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
const one = (sel: string, within: ParentNode = document) => within.querySelector<HTMLElement>(sel);
const shown = (el: Element) => {
  const b = el.getBoundingClientRect();
  return b.width > 0 && b.height > 0 && el.checkVisibility({ visibilityProperty: true });
};
const all = (sel: string, within: ParentNode = document) =>
  Array.from(within.querySelectorAll<HTMLElement>(sel)).filter(shown);
type Box = { left: number; top: number; right: number; bottom: number };
const box = (el: Element): Box => el.getBoundingClientRect();
const grow = (b: Box, by: number): Box => ({
  left: b.left - by,
  top: b.top - by,
  right: b.right + by,
  bottom: b.bottom + by,
});
/** The widest solid ring (a box-shadow with no blur) an element draws outside its box. */
function ring(el: Element): number {
  const s = getComputedStyle(el).boxShadow;
  if (!s || s === 'none') return 0;
  let most = 0;
  for (const m of s.matchAll(/(-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px (-?[\d.]+)px/g))
    if (Number(m[1]) === 0 && Number(m[2]) === 0 && Number(m[3]) === 0)
      most = Math.max(most, Number(m[4]));
  return most;
}
/** What a control paints: its box and its ring. */
const painted = (el: Element) => grow(box(el), ring(el));
/** A text's own glyph box (its line of text, as drawn), joined with its element's box. */
function textBox(el: Element): Box {
  const range = document.createRange();
  range.selectNodeContents(el);
  const rs = Array.from(range.getClientRects()).filter((q) => q.width > 1 && q.height > 1);
  return rs.reduce(
    (a, q) => ({
      left: Math.min(a.left, q.left),
      top: Math.min(a.top, q.top),
      right: Math.max(a.right, q.right),
      bottom: Math.max(a.bottom, q.bottom),
    }),
    box(el),
  );
}
const label = (el: Element) => (el.textContent ?? '').trim() || el.getAttribute('aria-label') || '';
const overlapX = (a: Box, b: Box) => a.left < b.right && b.left < a.right;
const overlapY = (a: Box, b: Box) => a.top < b.bottom && b.top < a.bottom;
/** The air between two boxes: beside each other, or above and below. */
function apart(a: Box, b: Box): { beside: number | null; stacked: number | null } {
  return {
    beside: overlapY(a, b) ? Math.max(b.left - a.right, a.left - b.right) : null,
    stacked: overlapX(a, b) ? Math.max(b.top - a.bottom, a.top - b.bottom) : null,
  };
}

const profile = (id: string, name: string, grade: ChildProfile['grade'], familyId: string) =>
  ({
    id,
    familyId,
    name,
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
  }) satisfies ChildProfile;

/**
 * The home for a `young` island (nothing built, no name) or a well-filled one (every building at
 * its last level, named, a second child); a present and a treasure chest wait on both.
 */
async function showHome(grade: ChildProfile['grade'], scene: 'young' | 'filled') {
  root?.unmount();
  root = null;
  app?.dispose();
  localStorage.clear();
  await new Promise<void>((resolve) => {
    const del = indexedDB.deleteDatabase('number-island');
    del.onsuccess = del.onerror = del.onblocked = () => resolve();
  });
  const services = await bootApp({
    createAudio: (c) => createAudioManager({ narration: c.narration, manifest: null }),
    sync: { online: () => false, setTimer: () => 0, clearTimer: () => {} },
  });
  app = services;
  const { familyId } = await services.store.device();
  const me = profile('019c0000-0000-7000-8000-0000000fc010', LONG_NAME, grade, familyId);
  const profiles = [me];
  if (scene === 'filled')
    profiles.push(profile('019c0000-0000-7000-8000-0000000fc011', 'Ivy', 'K', familyId));
  await services.store.putProfiles(profiles);
  const by = { childId: me.id };
  const made = { sessionId: 'seed', requestId: 'seed', workshopId: 'practice-pier' as const };
  await services.store.append(
    'material.produced',
    { ...made, materials: { stone: 40, brick: 12, plank: 20 } },
    by,
  );
  const { gameData } = services.content.store;
  if (scene === 'filled') {
    // Every friend met and a long road: every ring of land opens with the buildings, so the land
    // is drawn at its smallest and the sea's foot shows highest on the screen.
    for (const r of gameData.residents.filter((x) => !x.starterBuddy))
      await services.store.append(
        'resident.arrived',
        { residentId: r.id, homeInstanceId: null, via: 'home' },
        by,
      );
    await services.store.append('road.extended', { to: 30 }, by);
    const island = {
      ringsUnlocked: gameData.island.rings.length,
      buildings: {} as Record<string, unknown>,
    };
    for (const def of gameData.buildings) {
      const plot = freeAnchors(gameData, island as never, def.footprint)[0];
      if (!plot) continue;
      island.buildings[def.id] = { buildingId: def.id, plot };
      await services.store.append(
        'building.placed',
        { instanceId: def.id, buildingId: def.id, plot: [plot[0], plot[1]] },
        by,
      );
      for (const level of [2, 3] as const)
        await services.store.append('building.upgraded', { instanceId: def.id, level }, by);
    }
    const name = gameData.island.names?.[0]?.name;
    if (name) await services.store.append('island.named', { name }, by);
  }
  await services.store.append(
    'gift.left',
    { giftId: 'gift-1', toChildId: null, decorId: 'star-balloon', message: 'Well done!' },
    { childId: null },
  );
  const milestone = { milestoneId: 'm1', label: 'Pancake breakfast', trigger: { building: 'x' } };
  await services.store.append('milestone.defined', milestone, { childId: null });
  await services.store.append('milestone.reached', { milestoneId: 'm1' }, by);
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
  // The moment cards that open with the home (the present, the milestone), closed.
  for (let i = 0; i < 12; i += 1) {
    await frames(6);
    if (!one('dialog[open]')) continue;
    await userEvent.keyboard('{Escape}');
  }
  await until(() => one('dialog[open]') === null, 'the cards to close');
  await until(() => one('[data-testid="home-treats"] button') !== null, 'the treats');
  await frames(8);
}

/**
 * S1: what of the home the sea's wave bands cross, and the least air between a control or caption
 * and the scallops' tops under it (also when the crop puts the bands below the screen): both bands
 * are drawn, and that air is at least `BAND_AIR`.
 */
function bandProblems(what: string): { out: string[]; air: number } {
  const out: string[] = [];
  const home = one('[data-testid="child-home"]') as HTMLElement;
  const spans: Box[] = [];
  const bands = home.querySelectorAll('[data-part="wave-band"]');
  if (bands.length < 2) out.push(`${what}: ${bands.length} of the sea's two wave bands drawn`);
  for (const band of bands) {
    const [fill, stitch] = Array.from(band.children);
    if (!fill || !stitch) continue;
    // Its scallops' tops to its stitched line's bottom (a DOMRect's fields do not spread).
    const f = box(fill);
    const span = { ...grow(f, 0), bottom: Math.max(box(stitch).bottom, f.top) };
    spans.push(span);
  }
  let air = Number.POSITIVE_INFINITY;
  let nearest = '';
  const things = all('button, .ni-caption, [data-testid="home-corner"] > *', home).filter(
    (el) => !el.closest('dialog') && getComputedStyle(el).visibility !== 'hidden',
  );
  for (const el of things) {
    const b = el.matches('button') ? painted(el) : textBox(el);
    for (const s of spans) {
      if (b.bottom > s.top + SLACK && b.top < s.bottom - SLACK)
        out.push(
          `${what}: "${label(el).slice(0, 24)}" crossed by the sea's wave band (${b.top.toFixed(1)}–${b.bottom.toFixed(1)} over ${s.top.toFixed(1)}–${s.bottom.toFixed(1)})`,
        );
      else if (b.bottom <= s.top + SLACK && s.top - b.bottom < air) {
        air = s.top - b.bottom;
        nearest = label(el).slice(0, 24);
      }
    }
  }
  if (air < BAND_AIR)
    out.push(`${what}: only ${air.toFixed(1)} px between "${nearest}" and the sea's wave band`);
  return { out, air };
}

/** S2: the treats' captions and "All done" against their neighbouring buttons. */
function treatProblems(what: string): string[] {
  const out: string[] = [];
  const treats = one('[data-testid="home-treats"]');
  if (!treats) return [`${what}: no treats row`];
  // The parcel's nudge (a short wobble every few seconds) tilts its box while it runs: measured
  // at rest, with every finite animation finished first.
  for (const a of document.getAnimations())
    if (a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY) a.finish();
  const buttons = [...all('button', treats), ...all('.ni-home-top button')];
  const captions = [...all('.ni-caption', treats), ...all('.ni-home-top .ni-caption')];
  for (const c of captions) {
    const t = textBox(c);
    const own = c.parentElement;
    for (const b of buttons) {
      // Only a treat's caption against any button, or the top row's against a treat.
      if (!treats.contains(c) && !treats.contains(b)) continue;
      const { beside, stacked } = apart(t, painted(b));
      // Beside its own button too (grade 2's treats); a caption under its own is the usual 6 px.
      if (beside !== null && beside < BESIDE - SLACK)
        out.push(
          `${what}: "${label(c)}" ${beside.toFixed(1)} px beside "${label(b)}" (${[t.left, t.right, painted(b).left, painted(b).right].map((n) => n.toFixed(1)).join(' ')})`,
        );
      if (own?.contains(b)) continue;
      if (stacked !== null && stacked < STACKED - SLACK)
        out.push(`${what}: "${label(c)}" ${stacked.toFixed(1)} px above or below "${label(b)}"`);
    }
  }
  return out;
}

/** S3: the child's name held whole by its caption's box (and not cut short). */
function nameProblems(what: string, textMode: boolean): string[] {
  const cap = one('[data-testid="island-change-look"] ~ .ni-caption');
  if (!textMode) return cap ? [`${what}: a name caption in kindergarten`] : [];
  if (!cap) return [`${what}: no name caption`];
  const out: string[] = [];
  if (cap.textContent?.trim() !== LONG_NAME)
    out.push(`${what}: the name reads "${cap.textContent}"`);
  const s = getComputedStyle(cap);
  const c = box(cap);
  const inner = {
    left: c.left + Number.parseFloat(s.borderLeftWidth),
    top: c.top + Number.parseFloat(s.borderTopWidth),
    right: c.left + Number.parseFloat(s.borderLeftWidth) + cap.clientWidth,
    bottom: c.top + Number.parseFloat(s.borderTopWidth) + cap.clientHeight,
  };
  const t = textBox(cap);
  const sides = [
    inner.left - t.left,
    inner.top - t.top,
    t.right - inner.right,
    t.bottom - inner.bottom,
  ];
  if (Math.max(...sides) > 0.5)
    out.push(
      `${what}: the name's line is outside its box by ${sides.map((n) => n.toFixed(1)).join('/')} px (left/top/right/bottom)`,
    );
  if (cap.scrollWidth > cap.clientWidth + 1) out.push(`${what}: the name is cut short`);
  return out;
}

/** S5 on the home too: a place caption over the recommended card keeps clear of its glow. */
function glowProblems(what: string, within: ParentNode = document): string[] {
  const out: string[] = [];
  const glowing = all('button[data-recommended="true"] .ni-bubble', within).map((b) =>
    grow(box(b), GLOW),
  );
  for (const cap of all('[data-place-caption]', within)) {
    const t = textBox(cap);
    for (const g of glowing) {
      if (!overlapX(t, g) || t.top > g.top) continue;
      const air = g.top - t.bottom;
      if (air < GLOW_CLEAR - SLACK)
        out.push(`${what}: "${label(cap)}" ${air.toFixed(1)} px from the recommended card's glow`);
    }
  }
  return out;
}

describe('the home keeps its spacing at', () => {
  for (const [w, h] of VIEWPORTS)
    it(`${w}x${h}, both modes, a young and a well-filled island`, async () => {
      await page.viewport(w, h);
      const failing: string[] = [];
      for (const [grade, mode] of MODES)
        for (const scene of ['young', 'filled'] as const) {
          const what = `${w}x${h} ${mode} ${scene}`;
          await showHome(grade, scene);
          failing.push(
            ...bandProblems(what).out,
            ...treatProblems(what),
            ...nameProblems(what, grade !== 'K'),
            ...glowProblems(what),
          );
        }
      root?.unmount();
      root = null;
      expect(failing).toEqual([]);
    });
});

function showBook(ageMode: AgeMode) {
  const { residents } = content.store.gameData;
  const island: Pick<IslandState, 'residents'> = {
    residents: Object.fromEntries(
      residents
        .filter((r) => !r.starterBuddy)
        .map((r) => [r.id, { arrivedTs: 1, homeInstanceId: null }]),
    ),
  };
  root?.unmount();
  root = createRoot(host);
  root.render(
    <UiProvider
      ageMode={ageMode}
      reducedMotion
      narrationText={(k, v) => planLine(content.narration, k, v)?.text}
    >
      <CollectionBook gameData={content.store.gameData} island={island} onClose={() => {}} />
    </UiProvider>,
  );
}

/** S4: the Book's list: air under the tab row and "Go back", and under its last row. */
function bookProblems(what: string): string[] {
  const out: string[] = [];
  const tiles = all('[data-testid="book-tile"]').map(painted);
  if (tiles.length === 0) return [`${what}: no tiles`];
  const top = Math.min(...tiles.map((t) => t.top));
  const bottom = Math.max(...tiles.map((t) => t.bottom));
  for (const tab of all('[data-testid="book-tab"]')) {
    const air = top - painted(tab).bottom;
    if (air < BOOK_GAP - SLACK) out.push(`${what}: a tab ${air.toFixed(1)} px over the tiles`);
  }
  const close = one('[data-testid="book-close"]');
  const goBack = close?.parentElement?.querySelector('.ni-caption');
  // The one allowance: on a short screen with captions (960 × 600) the Ten Turtle families' tiles
  // have no room to give (bookFit.browser.test.tsx asks their drawings fill 85 % of their box),
  // so "Go back" keeps the 8 px it has, 4 px of its line's own room under its letters.
  const least = goBack && window.innerHeight < 700 ? SHORT_GO_BACK : BOOK_GAP;
  for (const el of [close, goBack]) {
    if (!el) continue;
    // "Go back" by its line box: it has no descender, so its letters end above the line's foot.
    const b = el === close ? painted(el) : box(el);
    const air = top - b.bottom;
    if (air < (el === goBack ? least : BOOK_GAP) - SLACK)
      out.push(`${what}: "${label(el)}" ${air.toFixed(1)} px over the first tile`);
  }
  const foot = window.innerHeight - bottom;
  if (foot < BOOK_GAP - SLACK)
    out.push(`${what}: the last row ends ${foot.toFixed(1)} px above the screen's edge`);
  return out;
}

describe("the Collection Book's list keeps its spacing at", () => {
  for (const [w, h] of VIEWPORTS)
    it(`${w}x${h}, both modes`, async () => {
      await page.viewport(w, h);
      const failing: string[] = [];
      for (const ageMode of ['k', 'g1-up'] as const) {
        showBook(ageMode);
        await until(() => one('[data-testid="book-tile"]') !== null, 'the tiles');
        await frames(8);
        failing.push(...bookProblems(`${w}x${h} ${ageMode}`));
      }
      root?.unmount();
      root = null;
      expect(failing).toEqual([]);
    });
});

/** A request card asked by `species`, played at `place` (its name is the place's caption). */
function card(id: string, species: 'crab' | 'seahorse', art: string, place: string) {
  return {
    id,
    label: `${id} Can you help me?`,
    resident: { species, palette: 'coral', number: 3 },
    pictures: Array.from({ length: 7 }, () => `material/${art}`),
    place: { art: `building/${place}`, stage: 3, name: `game.building.${place}` },
  } satisfies RequestCardInfo;
}

describe("a place's caption keeps clear of the recommended card's glow at", () => {
  for (const [w, h] of VIEWPORTS)
    it(`${w}x${h}, both modes`, async () => {
      await page.viewport(w, h);
      const failing: string[] = [];
      for (const ageMode of ['k', 'g1-up'] as const) {
        root?.unmount();
        root = createRoot(host);
        // The column as wide as the home's (`--home-column`), "Road Crew" over the recommended,
        // tall enough for both cards (at 960 × 600 the home shows them after "more"; the page
        // may scroll here, which moves nothing measured).
        const width = Math.min(352, Math.max(296, 0.26 * w));
        root.render(
          <UiProvider
            ageMode={ageMode}
            reducedMotion
            narrationText={(k, v) => planLine(content.narration, k, v)?.text}
          >
            <div className="flex flex-col p-4" style={{ width, height: Math.max(h, 800) }}>
              <RequestColumn
                requests={[
                  card('stones', 'seahorse', 'stone', 'road-crew'),
                  card('bricks', 'crab', 'brick', 'brick-factory'),
                ]}
                recommended={1}
                screenHeight={h}
                onPick={() => {}}
                onHear={() => {}}
              />
            </div>
          </UiProvider>,
        );
        await until(() => all('[data-testid="requests"] > li').length === 2, 'two cards');
        await frames(8);
        const what = `${w}x${h} ${ageMode}`;
        const caption = all('[data-place-caption]').map(label);
        if (ageMode === 'g1-up' && !caption.includes('Road Crew'))
          failing.push(`${what}: no "Road Crew" caption (${caption.join(', ')})`);
        failing.push(...glowProblems(what));
        // With no place caption above it (kindergarten) the glow takes no more room: the cards
        // stand 12 px apart, so as many fit as before.
        const [upper, lower] = all('[data-testid="requests"] > li').map(box);
        const gap = (lower?.top ?? 0) - (upper?.bottom ?? 0);
        if (ageMode === 'k' && Math.abs(gap - 12) > 0.5)
          failing.push(`${what}: ${gap.toFixed(1)} px between the cards with no caption above`);
      }
      root?.unmount();
      root = null;
      expect(failing).toEqual([]);
    });
});

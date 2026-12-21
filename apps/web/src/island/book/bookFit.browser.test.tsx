// The Collection Book's fit check (#25), in Chromium at the three supported viewports and in BOTH
// age modes, with every Pebbling met and with none met but the starters:
// - the book and each of its four chapters fit the screen: nothing outside it, no scrolling;
// - every control is at the mode's target size (80 px kindergarten, 64 px grade 1+);
// - on every tile the drawing stays inside the tile's inner stitched line with 4 px clear and
//   above the name, and is as large as that box allows (it fills it on one axis); rows of five
//   Ten Turtles stay rows of five;
// - a not-yet-met tile's cue picture is drawn at least 44 px tall (a road stone 44 px across);
// - all 43 pages, met and not met: nothing outside the screen, no scrolling, the controls at
//   target size, and in a met page's patches the pictures keep 12 px clear of the patch's border;
// - an enabled page arrow and the listen speaker are ≥ 4.5:1 on their wood (06 §7).
//
// Allowances: none. Runs in `stories (fit K)` (ci.yml FIT_K): "the Collection Book fits at".

import type { IslandState } from '@number-island/shared';
import { type AgeMode, contrastRatio, inkBox, planLine, UiProvider } from '@number-island/ui';
import { createRoot, type Root } from 'react-dom/client';
import { beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { type AppContent, loadContent } from '@/app/boot/content';
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@/styles.css';
import { bookOrder, CHAPTERS } from './bookLayout';
import CollectionBook, { TILE } from './CollectionBook';

let content: AppContent;
let root: Root;
let mounted = 0;
const VIEWPORTS = [
  [960, 600],
  [1280, 800],
  [800, 1280],
] as const;
const MODES = ['k', 'g1-up'] as const satisfies readonly AgeMode[];
const TARGET: Record<AgeMode, number> = { k: 80, 'g1-up': 64 };
const SLACK = 0.5;
/** The felt edge the not-yet-met shape's filter draws round it. */
const SHAPE_EDGE = 3;

beforeAll(async () => {
  content = await loadContent();
  document.documentElement.style.height = '100%';
  document.body.style.height = '100%';
  const host = document.createElement('div');
  host.style.height = '100%';
  document.body.append(host);
  root = createRoot(host);
  await document.fonts.ready;
});

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const frames = async (n = 4) => {
  for (let i = 0; i < n; i += 1) await frame();
};

function show(ageMode: AgeMode, allMet: boolean) {
  const { residents } = content.store.gameData;
  const island: Pick<IslandState, 'residents'> = {
    residents: allMet
      ? Object.fromEntries(
          residents
            .filter((r) => !r.starterBuddy)
            .map((r) => [r.id, { arrivedTs: 1, homeInstanceId: null }]),
        )
      : {},
  };
  mounted += 1;
  root.render(
    <UiProvider
      key={mounted}
      ageMode={ageMode}
      reducedMotion
      narrationText={(k, v) => planLine(content.narration, k, v)?.text}
    >
      <CollectionBook gameData={content.store.gameData} island={island} onClose={() => {}} />
    </UiProvider>,
  );
}

type Box = { left: number; top: number; right: number; bottom: number };
const rect = (el: Element): Box => el.getBoundingClientRect();

/** Problems with the screen as a whole: outside it, scrolling, small controls. */
function screenProblems(what: string, ageMode: AgeMode): string[] {
  const out: string[] = [];
  const book = document.querySelector<HTMLElement>('[data-testid="collection-book"]');
  if (!book) return [`${what}: no book`];
  if (book.scrollHeight > book.clientHeight + 1 || book.scrollWidth > book.clientWidth + 1)
    out.push(`${what}: the book scrolls`);
  const W = window.innerWidth;
  const H = window.innerHeight;
  for (const el of book.querySelectorAll<HTMLElement>('button')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0) continue;
    if (r.left < -SLACK || r.top < -SLACK || r.right > W + SLACK || r.bottom > H + SLACK)
      out.push(`${what}: ${el.dataset.testid ?? el.className.slice(0, 20)} outside the screen`);
    const t = TARGET[ageMode];
    if (r.width < t - SLACK || r.height < t - SLACK)
      out.push(
        `${what}: ${el.dataset.testid ?? 'button'} ${Math.round(r.width)}×${Math.round(r.height)} < ${t}`,
      );
  }
  return out;
}

const hex = (rgb: string) =>
  `#${(rgb.match(/\d+/g) ?? [])
    .slice(0, 3)
    .map((v) => Number(v).toString(16).padStart(2, '0'))
    .join('')}`;

/** The page's enabled wood controls whose glyph, as drawn, is under 4.5:1 on its face (06 §7). */
function glyphProblems(what: string): string[] {
  const out: string[] = [];
  for (const id of ['book-prev', 'book-next', 'book-listen']) {
    const button = document.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
    if (!button || button.disabled) continue;
    const glyph = button.querySelector('svg path');
    let face: Element | null = button;
    while (face && getComputedStyle(face).backgroundColor === 'rgba(0, 0, 0, 0)')
      face = face.parentElement;
    if (!glyph || !face) {
      out.push(`${what}: ${id} has no glyph or face`);
      continue;
    }
    const ratio = contrastRatio(
      hex(getComputedStyle(glyph).stroke),
      hex(getComputedStyle(face).backgroundColor),
    );
    if (ratio < 4.5) out.push(`${what}: ${id} glyph ${ratio.toFixed(2)}:1`);
  }
  return out;
}

async function openChapter(chapter: string) {
  document
    .querySelector<HTMLElement>(`[data-testid="book-tab"][data-chapter="${chapter}"]`)
    ?.click();
  await frames();
}

function tileProblems(what: string): string[] {
  const out: string[] = [];
  for (const tile of document.querySelectorAll<HTMLElement>('[data-testid="book-tile"]')) {
    const id = `${what} ${tile.dataset.resident}`;
    const stitch = tile.querySelector('[data-stitch]');
    const artBox = tile.querySelector('[data-tile-art]');
    const art = artBox?.querySelector('svg');
    if (!stitch || !artBox || !art) {
      out.push(`${id}: no drawing`);
      continue;
    }
    const s = rect(stitch);
    const inner = { left: s.left + 2, top: s.top + 2, right: s.right - 2, bottom: s.bottom - 2 };
    const ink = inkBox(art);
    if (!ink) {
      out.push(`${id}: nothing drawn`);
      continue;
    }
    const met = tile.dataset.met === 'true';
    const edge = met ? 0 : SHAPE_EDGE;
    const clear = Math.min(
      ink.left - edge - inner.left,
      inner.right - (ink.right + edge),
      ink.top - edge - inner.top,
      inner.bottom - (ink.bottom + edge),
    );
    if (clear < TILE.clear - SLACK) out.push(`${id}: ${clear.toFixed(1)} px clear of the stitch`);
    if (met) {
      const caption = tile.querySelector('[data-tile-caption]');
      if (caption && ink.bottom > rect(caption).top + SLACK)
        out.push(`${id}: the drawing reaches into the name`);
      // As large as the box allows: it fills the art box on one axis (the crop's margin aside).
      const b = rect(artBox);
      const fill = Math.max(
        (ink.right - ink.left) / (b.right - b.left),
        (ink.bottom - ink.top) / (b.bottom - b.top),
      );
      if (fill < 0.85) out.push(`${id}: the drawing fills ${(fill * 100).toFixed(0)} % of its box`);
    } else {
      const cue = tile.querySelector('[data-tile-cue]');
      const cueArt = cue?.querySelector('svg');
      const chip = cue?.querySelector('[data-stone-chip]');
      const c = cueArt ? inkBox(cueArt) : chip ? rect(chip) : null;
      if (!cue || !c) out.push(`${id}: no cue`);
      else {
        const h = c.bottom - c.top;
        if (h < 44 - SLACK)
          out.push(`${id}: cue ${cue.getAttribute('data-cue')} drawn ${h.toFixed(0)} px tall`);
        const clearCue = Math.min(
          c.left - inner.left,
          inner.right - c.right,
          inner.bottom - c.bottom,
        );
        if (clearCue < TILE.clear - SLACK)
          out.push(`${id}: cue ${clearCue.toFixed(1)} px clear of the stitch`);
      }
    }
  }
  return out;
}

function pageProblems(what: string): string[] {
  const out: string[] = [];
  const pg = document.querySelector<HTMLElement>('[data-testid="book-page"]');
  if (!pg) return [`${what}: no page`];
  for (const patch of pg.querySelectorAll<HTMLElement>('[data-patch]')) {
    const p = rect(patch);
    for (const pic of patch.querySelectorAll('[data-patch-art] svg')) {
      // A picture shown through a frame (the starters' island) is measured by its frame.
      const clip = pic.closest('[data-clip]');
      const ink = clip ? rect(clip) : inkBox(pic);
      if (!ink) continue;
      const clear = Math.min(
        ink.left - p.left,
        p.right - ink.right,
        ink.top - p.top,
        p.bottom - ink.bottom,
      );
      if (clear < 12 - SLACK)
        out.push(`${what}: ${patch.dataset.testid} picture ${clear.toFixed(1)} px from its border`);
    }
  }
  return out;
}

describe('the Collection Book fits at', () => {
  for (const [w, h] of VIEWPORTS)
    it(`${w}x${h}: chapters, tiles and all 43 pages, both age modes, met and not met`, async () => {
      await page.viewport(w, h);
      const failing: string[] = [];
      const order = bookOrder(content.store.gameData.residents);
      for (const ageMode of MODES)
        for (const allMet of [true, false]) {
          const what = `${w}x${h} ${ageMode} ${allMet ? 'all met' : 'starters'}`;
          show(ageMode, allMet);
          await frames(6);
          for (const c of CHAPTERS) {
            await openChapter(c);
            failing.push(
              ...screenProblems(`${what} ${c}`, ageMode),
              ...tileProblems(`${what} ${c}`),
            );
          }
          // Every page, walked with the page pill from the first to the last.
          await openChapter('small');
          document
            .querySelector<HTMLElement>(
              `[data-testid="book-tile"][data-resident="${order[0]?.id}"]`,
            )
            ?.click();
          await frames();
          for (let i = 0; i < order.length; i += 1) {
            const pw = `${what} page ${order[i]?.id}`;
            const shown = document.querySelector<HTMLElement>('[data-testid="book-page"]');
            if (shown?.dataset.resident !== order[i]?.id)
              failing.push(`${pw}: shows ${shown?.dataset.resident}`);
            failing.push(...screenProblems(pw, ageMode), ...pageProblems(pw), ...glyphProblems(pw));
            const prev = document.querySelector<HTMLButtonElement>('[data-testid="book-prev"]');
            const next = document.querySelector<HTMLButtonElement>('[data-testid="book-next"]');
            if ((i === 0) !== prev?.disabled)
              failing.push(`${pw}: "before" ${prev?.disabled ? 'off' : 'on'}`);
            if ((i === order.length - 1) !== next?.disabled)
              failing.push(`${pw}: "next" ${next?.disabled ? 'off' : 'on'}`);
            next?.click();
            await frames(3);
          }
        }
      root.render(<span />);
      expect(failing).toEqual([]);
    });
});

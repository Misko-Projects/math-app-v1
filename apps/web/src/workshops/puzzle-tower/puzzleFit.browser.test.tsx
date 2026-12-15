// The Puzzle Tower's fit check (#33 W13), in Chromium at the three supported viewports and in BOTH
// age modes (the tower opens from grade 1 or ten mastered skills, so a kindergartner can play it):
// every template the tower plays, at the smallest and the largest item it makes, keeps the pier's
// room exactly, with nothing outside it, no scrolling and targets at the mode's size (80 px
// kindergarten, 64 px grade 1+); the foot band (beads, the hill, the tower, the star in its pocket)
// fits, never touching and never rising into the room; the band shows no number; the tower stands
// at one place; the star has a run per finished puzzle and closes only at the last; the summary is
// never clipped, at rest or in motion, its piece never meets the tower and stands on the tower's
// ground line, for every piece a tower request pays; the tower is there, still, in every frame;
// the star's points rest on the hill's line. On the island, the tower's card draws its piece
// inside the bubble's stitch with 4 px clear, for every piece in both age modes.
//
// Allowances: none of its own. The pier's kindergarten allowances for tower templates are named
// here with the pier's numbers, so the two lists never drift apart.
// Runs in `stories (fit K)` (ci.yml FIT_K): its own items, seeds unused; about a minute.

import * as engine from '@number-island/engine';
import type { GeneratedItem, ItemTemplate } from '@number-island/shared';
import {
  type AgeMode,
  BigButton,
  HomeButton,
  icons,
  inkBox,
  planLine,
  ReplayButton,
  RequestColumn,
  SpeechBubble,
  UiProvider,
} from '@number-island/ui';
import { createRoot, type Root } from 'react-dom/client';
import { beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { type AppContent, loadContent } from '@/app/boot/content';
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@/styles.css';
import { PlayFrame, PlayItemScreen } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { fitAllowance } from '../practice-pier/pierFitAllowlist';
import {
  K_FIT_ALLOWANCES,
  K_TARGET_EXCEPTIONS,
  type KFitViewport,
} from '../practice-pier/pierKFitAllowlist';
import { puzzleTower } from '.';
import { PuzzleParade } from './PuzzleParade';
import { PuzzleBottom, puzzleGround } from './PuzzleScene';

let content: AppContent;
let root: Root;
let shown = 0;
const SLACK_PX = 1;
const VIEWPORTS = ['960x600', '1280x800', '800x1280'] as const satisfies readonly KFitViewport[];
const MODES = ['k', 'g1-up'] as const satisfies readonly AgeMode[];
const TARGET: Record<AgeMode, number> = { k: 80, 'g1-up': 64 };
/** A long request: the most puzzles (items and a lesson) the planner puts in one. */
const TOTAL = 12;
const RIGHT = { kind: 'right', say: 'fb.correct.1' } as const;
const AGAIN = { kind: 'again', say: 'fb.retry' } as const;
/** A try on screen (the band draws nothing of it). */
const GIVEN = {
  widget: {},
  response: { kind: 'number', value: 0 },
} as unknown as SceneMoment['given'];

/** The pier's kindergarten allowances for tower templates, with the pier's numbers. */
const K_ALLOWED: Readonly<Record<string, string>> = {};
/** The pier's kindergarten target exceptions for tower templates (owner's), with its floors. */
const K_TARGETS_ALLOWED: Readonly<Record<string, number>> = {
  'PUZ.03.t2 ni-pz__cell@960x600': 78,
};

/** The kindergarten target for a template at a viewport: 80 px, or the pier's excepted floor. */
function kTarget(template: ItemTemplate, viewport: KFitViewport): number {
  const e = K_TARGET_EXCEPTIONS.find(
    (x) =>
      x.format === template.format &&
      (x.template === undefined || x.template === template.id) &&
      x.at.includes(viewport),
  );
  return e ? Math.min(TARGET.k, e.floorPx) : TARGET.k;
}

beforeAll(async () => {
  content = await loadContent();
  const { graph } = content.store;
  engine.initContent({
    templates: graph.templates,
    narration: content.narration,
    misconceptions: content.misconceptions,
    templateStats: graph.templateStats,
  });
  document.documentElement.style.height = '100%';
  document.body.style.height = '100%';
  const host = document.createElement('div');
  host.style.height = '100%';
  document.body.append(host);
  root = createRoot(host);
  await document.fonts.ready;
});

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

type Band = { done: number; cue?: SceneMoment['cue']; missed?: boolean };

function show(item: GeneratedItem, ageMode: AgeMode, band?: Band) {
  const { answer: _a, ...presented } = item;
  shown += 1;
  const key = `m${shown}`;
  root.render(
    <UiProvider
      ageMode={ageMode}
      reducedMotion
      narrationText={(k, vars) => planLine(content.narration, k, vars)?.text}
    >
      <PlayItemScreen
        workshop={band ? puzzleTower.id : undefined}
        ground={band ? puzzleGround : undefined}
        bottom={
          band ? (
            <PuzzleBottom
              done={band.done}
              total={TOTAL}
              moment={{
                key,
                cue: band.cue ?? null,
                given: band.cue || band.missed ? GIVEN : null,
                missed: band.missed,
              }}
            />
          ) : undefined
        }
        item={presented}
        tier={item.tier}
        itemKey={shown}
        phase="answer"
        cue={null}
        line={null}
        picture={null}
        progress={{ done: band?.done ?? 3, total: TOTAL }}
        onLeave={() => {}}
        onNext={() => {}}
        onHint={() => {}}
        onReplayPrompt={() => {}}
        onClosePicture={() => {}}
        onResponse={() => {}}
        onInteract={() => {}}
      />
    </UiProvider>,
  );
}

/** Waits for the widget and a layout that holds still for three frames. */
async function settle(what: string) {
  let last = '';
  let same = 0;
  for (let i = 0; i < 240; i += 1) {
    await frame();
    const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
    const widget = stage?.querySelector<HTMLElement>('.ni-widget');
    if (!stage || !widget || widget.querySelector('.ni-widget__loading, [data-judging]')) continue;
    const r = (widget.querySelector(':scope > .ni-widget__work') ?? widget).firstElementChild?.getBoundingClientRect();
    const now = [
      stage.clientWidth,
      stage.clientHeight,
      stage.scrollHeight,
      r?.width,
      r?.height,
    ].join();
    same = now === last ? same + 1 : 0;
    last = now;
    if (same >= 3) return stage;
  }
  throw new Error(`${what}: the layout did not settle`);
}

const box = (sel: string) => document.querySelector(sel)?.getBoundingClientRect();

/** The union of an element's drawn shapes. */
function drawn(el: Element) {
  const boxes = [...el.querySelectorAll('path, ellipse, circle, rect, line, polygon')]
    .map((n) => n.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0);
  const left = Math.min(...boxes.map((r) => r.left));
  const top = Math.min(...boxes.map((r) => r.top));
  const right = Math.max(...boxes.map((r) => r.right));
  const bottom = Math.max(...boxes.map((r) => r.bottom));
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

/** The band's parts do not touch, stay on the screen and below the room. */
function bandMisfits(width: number, height: number): string[] {
  const beads = box('[data-testid="pier-progress"]');
  const tower = box('[data-testid="tower-building"]');
  const star = document.querySelector('[data-testid="tower-star"]');
  const room = box('[data-testid="pier-stage"]');
  if (!beads || !tower || !star) return ['a part of the band is missing'];
  // The star as drawn, with its needle and thread (they may lie past the pocket's box).
  const s = drawn(star);
  const out: string[] = [];
  if (tower.left < beads.right + 8) out.push(`the tower (${tower.left}) meets the beads`);
  if (tower.right > s.left - 4) out.push(`the tower (${tower.right}) meets the star`);
  if (tower.width > 50 + SLACK_PX || tower.height > 50 + SLACK_PX)
    out.push(`the tower is ${tower.width}x${tower.height} (over 50 px)`);
  if (s.right > width + SLACK_PX || beads.left < 0) out.push('the band is off the screen');
  if (Math.max(tower.bottom, s.bottom) > height + SLACK_PX)
    out.push('the band is below the screen');
  if (document.documentElement.scrollWidth > width + SLACK_PX)
    out.push('the band widens the screen');
  if (room && Math.min(tower.top, s.top) < room.bottom - SLACK_PX)
    out.push('the band rises into the room');
  return out;
}

/** The widget fits its room: nothing taller or wider, no button outside. */
function roomMisfits(stage: HTMLElement): string[] {
  const out: string[] = [];
  if (stage.scrollHeight - stage.clientHeight > SLACK_PX)
    out.push(`${Math.round(stage.scrollHeight - stage.clientHeight)} px too tall`);
  if (stage.scrollWidth - stage.clientWidth > SLACK_PX)
    out.push(`${Math.round(stage.scrollWidth - stage.clientWidth)} px too wide`);
  const b = stage.getBoundingClientRect();
  for (const el of stage.querySelectorAll<HTMLElement>('button')) {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    const by = Math.max(b.left - r.left, b.top - r.top, r.right - b.right, r.bottom - b.bottom);
    if (by > SLACK_PX) {
      out.push(`a button ${Math.round(by)} px outside the room`);
      break;
    }
  }
  return out;
}

/** The smallest button in the room that takes a touch, px (its shorter side). */
function smallestTarget(stage: HTMLElement): number {
  const sizes = [...stage.querySelectorAll<HTMLElement>('button:not([disabled])')]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 1 && r.height > 1)
    .map((r) => Math.min(r.width, r.height));
  return sizes.length > 0 ? Math.min(...sizes) : Infinity;
}

/** No number and no "=" anywhere in the band, said or shown (the beads' own label aside). */
function truthMisfits(): string[] {
  const band = document.querySelector('[data-testid="tower-building"]')?.parentElement;
  const beads = band?.querySelector('[data-testid="pier-progress"]');
  const said = [
    ...[...(band?.children ?? [])]
      .filter((c) => !c.contains(beads ?? null))
      .map((c) => c.textContent),
    ...[...(band?.querySelectorAll('[aria-label]') ?? [])]
      .filter((e) => !beads?.contains(e))
      .map((e) => e.getAttribute('aria-label') ?? ''),
  ].join(' ');
  return /[\d=]/.test(said) ? [`the band says "${said.trim()}"`] : [];
}

/** The templates the tower plays: its formats, of its strands. */
function hosted(): ItemTemplate[] {
  const { graph } = content.store;
  const strands = puzzleTower.routeStrands ?? [];
  return Object.values(graph.templates)
    .filter((t) => puzzleTower.formats.includes(t.format))
    .filter((t) => strands.includes(graph.skills[t.skillId]?.strand as never))
    .filter((t) => fitAllowance(t, '960x600')?.kind !== 'no-widget')
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** Of a template's first 40 seeds: seed 1, and the seed of its smallest and largest item. */
function sizesOf(template: ItemTemplate): GeneratedItem[] {
  const items = Array.from({ length: 40 }, (_, i) => engine.generateItem(template, i + 1));
  const weight = (it: GeneratedItem) => JSON.stringify(it.widget).length;
  const sorted = [...items].sort((a, b) => weight(a) - weight(b));
  const picks = [items[0], sorted[0], sorted.at(-1)] as GeneratedItem[];
  return picks.filter((it, i) => it && picks.findIndex((p) => p?.seed === it.seed) === i);
}

describe('the Puzzle Tower’s allowances (#33 W13)', () => {
  it('names exactly the pier’s kindergarten allowances for its templates', () => {
    const ids = new Set(hosted().map((t) => t.id));
    const fromPier = Object.fromEntries(
      K_FIT_ALLOWANCES.filter((a) => ids.has(a.template)).map((a) => [
        `${a.template}@${a.at}`,
        `${a.kinds.join('+')} ${a.seeds.join(',')}`,
      ]),
    );
    expect(fromPier).toEqual(K_ALLOWED);
    const formats = new Set(hosted().map((t) => t.format));
    const targets = Object.fromEntries(
      K_TARGET_EXCEPTIONS.filter(
        (e) => formats.has(e.format) && (e.template === undefined || ids.has(e.template)),
      ).flatMap((e) =>
        e.at.map((at) => [`${e.template ?? e.format} ${e.control}@${at}`, e.floorPx]),
      ),
    );
    expect(targets).toEqual(K_TARGETS_ALLOWED);
    for (const t of hosted()) {
      expect(fitAllowance(t, '960x600'), t.id).toBeFalsy();
      expect(fitAllowance(t, '1280x800'), t.id).toBeFalsy();
    }
  });
});

describe.each(VIEWPORTS)('the Puzzle Tower fits its formats at %s (#33 W13)', (viewport) => {
  const size = () => viewport.split('x').map(Number) as [number, number];

  it.each(MODES)(
    "in age mode %s, every template it plays keeps the pier's room at its smallest and largest item, and the band fits beside it",
    async (ageMode) => {
      const [width, height] = size();
      await page.viewport(width, height);
      const templates = hosted();
      expect(templates.length).toBeGreaterThan(0);
      const failing: string[] = [];
      for (const template of templates) {
        for (const item of sizesOf(template)) {
          const what = `${template.id} seed ${item.seed} (${ageMode})`;
          show(item, ageMode);
          const pier = await settle(what);
          const pierRoom = `${pier.clientWidth}x${pier.clientHeight}`;
          const misfit: string[] = roomMisfits(pier);
          const small = smallestTarget(pier);
          const target = ageMode === 'k' ? kTarget(template, viewport) : TARGET[ageMode];
          if (small < target - 0.5)
            misfit.push(`a target ${Math.round(small)} px (under ${target})`);
          for (const band of [{ done: 3 }, { done: 4, cue: RIGHT }, { done: 4, cue: AGAIN }]) {
            show(item, ageMode, band);
            const stage = await settle(what);
            if (`${stage.clientWidth}x${stage.clientHeight}` !== pierRoom)
              misfit.push(
                `the room is ${stage.clientWidth}x${stage.clientHeight}, the pier's ${pierRoom}`,
              );
            if (
              document.querySelector<HTMLElement>('[data-testid="pier"]')?.dataset.workshop !==
              puzzleTower.id
            )
              misfit.push('not the Puzzle Tower screen');
            misfit.push(...roomMisfits(stage), ...bandMisfits(width, height), ...truthMisfits());
          }
          if (misfit.length > 0)
            failing.push(`${what} (${template.format}): ${[...new Set(misfit)].join('; ')}`);
        }
      }
      expect(failing, 'templates that do not fit the Puzzle Tower screen').toEqual([]);
    },
    300_000,
  );

  it('the tower stands still; the star has a run per finished puzzle and closes only at the last', async () => {
    const [width, height] = size();
    await page.viewport(width, height);
    const template = hosted()[0] as ItemTemplate;
    const item = engine.generateItem(template, 1);
    const cases: [string, Band, string][] = [
      ['nothing yet', { done: 0 }, 'idle'],
      ['a right answer', { done: 4, cue: RIGHT }, 'made'],
      ['a wrong try', { done: 4, cue: AGAIN }, 'waiting'],
      ['a missed lesson turn', { done: 5, missed: true }, 'waiting'],
      ['worked through', { done: 6, cue: { kind: 'onward', say: undefined } as never }, 'made'],
      ['the last', { done: TOTAL, cue: RIGHT }, 'made'],
    ];
    let spot: string | null = null;
    for (const mode of MODES)
      for (const [what, band, view] of cases) {
        show(item, mode, band);
        await settle(what);
        const star = document.querySelector('[data-testid="tower-star"]');
        expect(star?.getAttribute('data-needle'), what).toBe(view);
        expect(star?.getAttribute('data-runs'), what).toBe(String(band.done));
        expect(star?.getAttribute('data-closed'), what).toBe(String(band.done === TOTAL));
        const t = box('[data-testid="tower-building"]');
        const here = `${Math.round(t?.left ?? -1)},${Math.round(t?.top ?? -1)}`;
        spot ??= here;
        expect(here, `${what}: the tower moved`).toBe(spot);
        expect(bandMisfits(width, height), what).toEqual([]);
        expect(truthMisfits(), what).toEqual([]);
      }
  });

  it('the summary fits; the tower and the piece (or the star) are never clipped, never meet, and stand on one ground line, at rest or in motion', async () => {
    const [width, height] = size();
    await page.viewport(width, height);
    const pieces = content.store.gameData.decor
      .filter((d) => d.source === 'puzzle')
      .map((d) => d.art);
    expect(pieces.length).toBe(4);
    const failing: string[] = [];
    for (const ageMode of MODES)
      for (const motion of [false, true])
        for (const piece of [...pieces, null]) {
          const what = `summary ${ageMode}${motion ? ' in motion' : ''}, ${piece ?? 'nothing earned'}`;
          root.render(
            <UiProvider
              ageMode={ageMode}
              reducedMotion={!motion}
              narrationText={(k, vars) => planLine(content.narration, k, vars)?.text}
            >
              <PlayFrame
                top={<HomeButton onPress={() => {}} />}
                testId="pier-summary"
                shore="full"
                workshop={puzzleTower.id}
                ground={puzzleGround}
              >
                <div className="flex h-full flex-col items-center justify-center gap-8">
                  <div className="flex items-center gap-5">
                    <SpeechBubble
                      say={piece ? 'ui.puzzle.done' : 'ui.pier.done'}
                      tail="none"
                      tone="sun"
                      showText
                    />
                    <ReplayButton onPress={() => {}} />
                  </div>
                  <PuzzleParade key={what} piece={piece} done={piece ? TOTAL : 5} total={TOTAL} />
                  <BigButton
                    label="ui.btn.okay"
                    icon={<icons.CheckIcon tone="light" />}
                    tone="leaf"
                    showLabel
                    onPress={() => {}}
                  />
                </div>
              </PlayFrame>
            </UiProvider>,
          );
          for (let i = 0; i < 10; i += 1) await frame();
          const parade = document.querySelector<HTMLElement>('[data-testid="tower-parade"]');
          const p = parade?.getBoundingClientRect();
          const border = 3;
          const tower = () =>
            parade?.querySelector(
              '[data-testid="tower-parade-building"] [data-part="puzzle-tower"]',
            );
          const made = () => [
            ...(parade?.querySelectorAll(
              '[data-parade-piece] svg, [data-part="parade-star"] svg',
            ) ?? []),
          ];
          const inside = (el: Element) => {
            const r = drawn(el);
            return (
              !!p &&
              r.left >= p.left + border - SLACK_PX &&
              r.right <= p.right - border + SLACK_PX &&
              r.top >= p.top + border - SLACK_PX &&
              r.bottom <= p.bottom - border + SLACK_PX
            );
          };
          const motions = parade?.getAnimations({ subtree: true }) ?? [];
          // Only an earned piece moves (the star gives way to it); nothing earned is a still.
          if (motion && piece) expect(motions.length, what).toBeGreaterThan(0);
          const building = parade?.querySelector<HTMLElement>(
            '[data-testid="tower-parade-building"]',
          );
          if ((building?.getAnimations({ subtree: true }).length ?? 0) > 0)
            failing.push(`${what}: the tower moves`);
          const hillTop = () =>
            parade?.querySelector('.ni-ptower-panel__hill')?.getBoundingClientRect().top ?? 0;
          /** The star's lowest drawn point (with its stroke) against the hill's line. */
          const starOnLine = (at: string) => {
            const star = parade?.querySelector('[data-part="parade-star"] svg');
            if (!star) return;
            const ink = inkBox(star);
            const off = (ink?.bottom ?? 0) - hillTop();
            if (Math.abs(off) > 1.5)
              failing.push(
                `${what} at ${at}: the star is ${off.toFixed(1)} px off the hill's line`,
              );
          };
          let towerAt: string | null = null;
          for (const t of motion ? [0, 250, 500, 800, 1100, 1400, 1700, 1999] : [null]) {
            for (const a of motions) {
              a.pause();
              if (t !== null) a.currentTime = t;
            }
            const tb = drawn(tower() as Element);
            const here = `${tb.left.toFixed(1)},${tb.bottom.toFixed(1)}`;
            towerAt ??= here;
            if (here !== towerAt) failing.push(`${what} at ${t}: the tower moved`);
            if (Number(getComputedStyle(building as Element).opacity) < 1)
              failing.push(`${what} at ${t}: the tower is not fully shown`);
            if (t === null || t === 0) starOnLine(String(t));
            for (const m of [tower(), ...made()])
              if (!inside(m as Element)) {
                const r = drawn(m as Element);
                failing.push(
                  `${what} at ${t}: clipped (${Math.round(r.top)}–${Math.round(r.bottom)} in ${Math.round(p?.top ?? 0)}–${Math.round(p?.bottom ?? 0)})`,
                );
              }
            const b = drawn(tower() as Element);
            for (const [i, c] of made().entries()) {
              const r = drawn(c);
              const overlap =
                Math.min(r.right, b.right) - Math.max(r.left, b.left) > SLACK_PX &&
                Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > SLACK_PX;
              if (overlap) failing.push(`${what} at ${t}: ${i} meets the tower`);
            }
          }
          // The parade ends; a piece's own idle loop (motion on) is put at its rest.
          for (const a of motions)
            if (a.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY) a.cancel();
            else a.finish();
          for (let i = 0; i < 3; i += 1) await frame();
          // At rest: the piece stands on the tower's ground line; the star on the hill's line.
          const foot = drawn(tower() as Element).bottom;
          if (piece) {
            const shown = parade?.querySelector('[data-parade-piece] svg');
            expect(shown, what).toBeTruthy();
            const off = drawn(shown as Element).bottom - foot;
            if (Math.abs(off) > 1.5)
              failing.push(`${what}: ${off.toFixed(1)} px off the ground line`);
          } else {
            expect(parade?.querySelector('[data-part="parade-star"] svg'), what).toBeTruthy();
            starOnLine('rest');
          }
          expect(parade?.getAttribute('data-piece'), what).toBe(piece ?? 'none');
          expect(document.body.scrollWidth, what).toBeLessThanOrEqual(width + SLACK_PX);
          expect(document.body.scrollHeight, what).toBeLessThanOrEqual(height + SLACK_PX);
          expect(/\d/.test(parade?.textContent ?? ''), what).toBe(false);
        }
    expect(failing, 'the summary').toEqual([]);
  });

  it('the tower’s card draws its piece inside the bubble’s stitch, 4 px clear, for every piece in both age modes', async () => {
    const [width, height] = size();
    await page.viewport(width, height);
    const pieces = content.store.gameData.decor
      .filter((d) => d.source === 'puzzle')
      .map((d) => d.art);
    expect(pieces.length).toBe(4);
    const failing: string[] = [];
    for (const ageMode of MODES)
      for (const piece of pieces)
        for (const recommended of [0, 1]) {
          const what = `${ageMode}, ${piece}${recommended === 0 ? ', pulsing' : ''}`;
          const draw = (screenHeight: number) =>
            root.render(
              <UiProvider ageMode={ageMode} reducedMotion narrationText={() => undefined}>
                <div style={{ width: 360 }}>
                  <RequestColumn
                    requests={[
                      { id: 'tower', label: 'tower', resident: null, pictures: [piece] },
                      { id: 'pier', label: 'pier', resident: null, pictures: ['material/plank'] },
                    ]}
                    recommended={recommended}
                    onPick={() => {}}
                    onHear={() => {}}
                    screenHeight={screenHeight}
                  />
                </div>
              </UiProvider>,
            );
          // The same mounted card first at the other side of the 700 px breakpoint (a rotated
          // tablet), then at this viewport's height: the piece must be measured afresh.
          draw(height < 700 ? 800 : 600);
          for (let i = 0; i < 6; i += 1) await frame();
          draw(height);
          for (let i = 0; i < 6; i += 1) await frame();
          const card = document.querySelector('[data-request="tower"]');
          const bubble = card?.querySelector<HTMLElement>('.ni-bubble');
          const art = card?.querySelector(`[data-picture="${piece}"] svg`);
          if (!bubble || !art) {
            failing.push(`${what}: no card`);
            continue;
          }
          const css = getComputedStyle(bubble);
          const b = bubble.getBoundingClientRect();
          // The stitch's inner edge: the outline, the stitch's inset and its width.
          const inset =
            Number.parseFloat(css.borderTopWidth) +
            Number.parseFloat(css.getPropertyValue('--stitch-inset')) +
            Number.parseFloat(css.getPropertyValue('--stitch-width'));
          const ink = inkBox(art);
          if (!ink) {
            failing.push(`${what}: nothing drawn`);
            continue;
          }
          const clear = Math.min(
            ink.left - (b.left + inset),
            b.right - inset - ink.right,
            ink.top - (b.top + inset),
            b.bottom - inset - ink.bottom,
          );
          if (clear < 4 - 0.5) failing.push(`${what}: ${clear.toFixed(1)} px clear of the stitch`);
          // Larger than a material's picture, so it reads.
          if (ink.bottom - ink.top < 40)
            failing.push(`${what}: drawn ${Math.round(ink.bottom - ink.top)} px tall`);
        }
    expect(failing, 'the tower’s card').toEqual([]);
  });
});

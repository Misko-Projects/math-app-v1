// The Garden Terraces' fit check (#30 W6), in Chromium at the supported viewports: every template
// the garden plays keeps the pier's room; the foot band (beads, the bed's place, the shed, the
// carrots) fits beside the widest bed and ten carrots without touching and never rises into the
// room; the shed stands at one place; plants, markers and carrots are drawn 22 px or more; the
// fence stands where the split is and reads as a fence; the planting motion ends on the still
// picture; the summary is never clipped. Runs in `stories (fit A)` (ci.yml FIT_SPLIT).

import * as engine from '@number-island/engine';
import type { GeneratedItem, ItemTemplate } from '@number-island/shared';
import {
  BigButton,
  HomeButton,
  icons,
  planLine,
  ReplayButton,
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
import { createTrayTally } from '../play/tray';
import { FIT_VIEWPORTS, type FitViewport, fitAllowance } from '../practice-pier/pierFitAllowlist';
import { gardenTerraces } from '.';
import { GardenParade } from './GardenParade';
import { CRATE_DROP, DUG_W, GardenBottom, gardenGround, PLANT } from './GardenScene';

let content: AppContent;
let root: Root;
let shown = 0;
const SLACK_PX = 1;
/** The most carrots a request makes: one per planned item, 10 at most. */
const CARROTS = 10;
const RIGHT = { kind: 'right', say: 'fb.correct.1' } as const;
const AGAIN = { kind: 'again', say: 'fb.retry' } as const;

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

const ab = (rows: number, cols: number, mode = 'read') =>
  ({
    format: 'array-build',
    maxRows: 10,
    maxCols: 10,
    mode,
    rows,
    cols,
    orientationMatters: true,
    sprite: 'crab',
    gridShown: true,
  }) as const;
const state = (v: object) => ({ kind: 'state', value: v }) as const;
const n0 = { kind: 'number', value: 0 } as const;
type Given = NonNullable<SceneMoment['given']>;
/** The widest bed: 10 rows of 10, the child's line after 5 (its markers, its row and its fence). */
const WIDEST = {
  widget: ab(10, 10, 'split'),
  response: state({ rows: 10, cols: 10, split: 5, value: 100 }),
} as unknown as Given;
const SPLIT_COLS = {
  widget: ab(7, 8, 'split'),
  response: state({ rows: 7, cols: 8, split: 5, value: 56 }),
} as unknown as Given;
const NO_SPLIT = { widget: ab(4, 6), response: n0 } as unknown as Given;
/** `groups` crates of `per` (equal-groups, read): 3 of 9 and, review R1 of PR #179, 4 of 5 and 6 of 4. */
const crates = (groups: number, per: number) =>
  ({
    widget: {
      format: 'equal-groups',
      groups,
      perGroup: per,
      unknown: 'total',
      mode: 'read',
      container: 'basket',
      sprite: 'shell',
      maxGroups: groups,
    },
    response: n0,
  }) as unknown as Given;
const FACT = {
  widget: {
    format: 'number-pad',
    stimulus: { kind: 'none' },
    expression: {
      tokens: [
        { t: 'num', v: 8 },
        { t: 'op', v: '×' },
        { t: 'num', v: 7 },
        { t: 'rel', v: '=' },
        { t: 'blank', id: 'x' },
      ],
    },
    blanks: [{ id: 'x', maxDigits: 2 }],
    unit: null,
  },
  response: { kind: 'number', value: 56 },
} as unknown as Given;
/** 7 × 3 = 5 × 3 + 2 × 3 with its 7 rows of 3 pictured: a split of the rows. */
const SPLIT_ROWS = {
  widget: {
    ...(FACT.widget as object),
    stimulus: { kind: 'array', rows: 7, cols: 3, sprite: 'shell' },
    expression: {
      tokens: [
        { t: 'num', v: 7 },
        { t: 'op', v: '×' },
        { t: 'num', v: 3 },
        { t: 'rel', v: '=' },
        { t: 'num', v: 5 },
        { t: 'op', v: '×' },
        { t: 'num', v: 3 },
        { t: 'op', v: '+' },
        { t: 'num', v: 2 },
        { t: 'op', v: '×' },
        { t: 'num', v: 3 },
        { t: 'rel', v: '=' },
        { t: 'blank', id: 'p' },
      ],
    },
  },
  response: n0,
} as unknown as Given;

function show(
  item: GeneratedItem,
  opts: {
    garden?: { given: Given | null; right?: boolean; made?: number; missed?: boolean };
    reduced?: boolean;
  } = {},
) {
  const { answer: _a, ...presented } = item;
  shown += 1;
  const g = opts.garden;
  const cue = g?.given && !g.missed ? (g.right ? RIGHT : AGAIN) : null;
  root.render(
    <UiProvider
      ageMode={content.store.graph.skills[item.skillId]?.grade === 'K' ? 'k' : 'g1-up'}
      reducedMotion={opts.reduced ?? true}
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      <PlayItemScreen
        workshop={g ? gardenTerraces.id : undefined}
        ground={g ? gardenGround : undefined}
        bottom={
          g ? (
            <GardenBottom
              done={3}
              total={CARROTS + 4}
              reward={CARROTS}
              tally={(() => {
                const t = createTrayTally();
                t.set({ lit: g.made ?? CARROTS - 1 });
                return t;
              })()}
              moment={{ key: `g${shown}`, cue, given: g.given, missed: g.missed }}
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
        progress={{ done: 3, total: CARROTS + 4 }}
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

/** The band's parts do not touch, stay on the screen and below the room. */
function bandMisfits(width: number, height: number): string[] {
  const beads = box('[data-testid="pier-progress"]');
  const bed = box('[data-testid="garden-bed-picture"]') ?? box('[data-testid="garden-bed"]');
  const shed = box('[data-testid="garden-shed"]');
  const tray = box('[data-testid="garden-tray"]');
  const room = box('[data-testid="pier-stage"]');
  if (!beads || !bed || !shed || !tray) return ['a part of the band is missing'];
  const out: string[] = [];
  if (bed.width > 0 && bed.left < beads.right + 8)
    out.push(`the bed (${bed.left}) meets the beads`);
  if (bed.right > shed.left - 4) out.push(`the bed (${bed.right}) meets the shed`);
  if (shed.right > tray.left - 4) out.push(`the shed (${shed.right}) meets the tray`);
  if (tray.right > width + SLACK_PX || beads.left < 0) out.push('the band is off the screen');
  if (Math.max(bed.bottom, shed.bottom, tray.bottom) > height + SLACK_PX)
    out.push('the band is below the screen');
  if (document.documentElement.scrollWidth > width + SLACK_PX)
    out.push('the band widens the screen');
  if (room && Math.min(bed.top, shed.top) < room.bottom - SLACK_PX)
    out.push('the band rises into the room');
  return out;
}

/** The union of an element's drawn shapes. */
function drawn(el: Element) {
  const boxes = [...el.querySelectorAll('path, ellipse, circle, rect')]
    .map((n) => n.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0);
  const left = Math.min(...boxes.map((r) => r.left));
  const top = Math.min(...boxes.map((r) => r.top));
  const right = Math.max(...boxes.map((r) => r.right));
  const bottom = Math.max(...boxes.map((r) => r.bottom));
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

const anItem = (id: string, seed = 1) =>
  engine.generateItem(content.store.graph.templates[id as never] as ItemTemplate, seed);

describe.each([...FIT_VIEWPORTS, '800x1280'] as const)(
  'Garden Terraces fits its formats at %s (#30)',
  (viewport) => {
    const size = () => viewport.split('x').map(Number) as [number, number];

    it("every template it plays (MUL, MEA) keeps the pier's room; the widest bed and ten carrots fit", async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      const { graph } = content.store;
      const strands = gardenTerraces.routeStrands ?? [];
      const templates = Object.values(graph.templates)
        .sort((a, b) => a.id.localeCompare(b.id))
        .filter((t) => gardenTerraces.formats.includes(t.format))
        .filter((t) => strands.includes(graph.skills[t.skillId]?.strand as never))
        .filter(
          (t) => viewport === '800x1280' || !fitAllowance(t, viewport as unknown as FitViewport),
        );
      for (const format of gardenTerraces.formats) {
        expect(
          templates.some((t) => t.format === format),
          format,
        ).toBe(true);
      }
      const failing: string[] = [];
      for (const template of templates) {
        const item = engine.generateItem(template, 1);
        show(item);
        const pier = await settle(template.id);
        const pierRoom = `${pier.clientWidth}x${pier.clientHeight}`;
        show(item, { garden: { given: WIDEST, right: true } });
        const stage = await settle(template.id);
        const misfit: string[] = [];
        if (`${stage.clientWidth}x${stage.clientHeight}` !== pierRoom)
          misfit.push(
            `the room is ${stage.clientWidth}x${stage.clientHeight}, the pier's ${pierRoom}`,
          );
        const frameEl = document.querySelector<HTMLElement>('[data-testid="pier"]');
        if (frameEl?.dataset.workshop !== gardenTerraces.id) misfit.push('not the garden screen');
        if (
          document.querySelector('[data-testid="garden-tray"]')?.getAttribute('data-total') !== '10'
        )
          misfit.push('the carrots are not drawn');
        if (document.querySelectorAll('[data-testid="garden-bed"] [data-plant]').length !== 10)
          misfit.push('the widest bed is not drawn');
        misfit.push(...bandMisfits(width, height));
        if (misfit.length > 0)
          failing.push(`${template.id} (${template.format}): ${misfit.join('; ')}`);
      }
      expect(failing, 'templates that do not fit the garden screen').toEqual([]);
      // Carrots are counted: each drawn 22 px or more.
      for (const c of document.querySelectorAll(
        '[data-testid="garden-tray"] [data-set="true"] svg',
      )) {
        expect(drawn(c).height).toBeGreaterThanOrEqual(22);
        expect(drawn(c).width).toBeGreaterThanOrEqual(22);
      }
    });

    it('the shed stands still; plants, markers, crates and the fence are what they say', async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      const item = anItem('MUL.07.t2', 3);
      const shedAt = new Set<number>();
      for (const [name, given, right, missed] of [
        ['idle', null, false, false],
        ['widest', WIDEST, true, false],
        ['split of columns', SPLIT_COLS, true, false],
        ['split of rows', SPLIT_ROWS, true, false],
        ['no split', NO_SPLIT, true, false],
        ['crates 3x9', crates(3, 9), true, false],
        ['crates 4x5', crates(4, 5), true, false],
        ['crates 6x4', crates(6, 4), true, false],
        ['plain fact', FACT, true, false],
        ['wrong', SPLIT_COLS, false, false],
        ['missed lesson turn', SPLIT_COLS, false, true],
      ] as const) {
        show(item, { garden: { given, right, missed } });
        await settle(name);
        expect(bandMisfits(width, height), name).toEqual([]);
        shedAt.add(Math.round(box('[data-testid="garden-shed"]')?.left ?? -1));
        const bed = document.querySelector('[data-testid="garden-bed"]');
        const said = document.querySelector('[data-testid="garden-said"]')?.textContent ?? '';
        // The live region never says a number, nor calls the band's plants by the room's sprite.
        expect(said, name).not.toMatch(/\d|crab|shell|fish|pebble/i);
        const plants = [...(bed?.querySelectorAll('[data-plant]') ?? [])].map((p) =>
          p.getBoundingClientRect(),
        );
        const markers = [...(bed?.querySelectorAll('[data-marker]') ?? [])].map((m) =>
          m.getBoundingClientRect(),
        );
        const fence = bed?.querySelector('[data-part="fence"]')?.getBoundingClientRect();
        if (name === 'idle' || name === 'plain fact') {
          expect(plants.length, name).toBe(0);
          expect(bed?.querySelector('[data-part="dug-bed"]'), name).toBeNull();
        }
        if (name === 'wrong' || name === 'missed lesson turn') {
          expect(plants.length, name).toBe(0);
          const dug = bed?.querySelector('[data-part="dug-bed"]');
          expect(dug, name).not.toBeNull();
          // An empty bed about the size of a bed of three plants.
          expect(drawn(dug as Element).width, name).toBeGreaterThanOrEqual(3 * PLANT);
          expect(DUG_W).toBeGreaterThanOrEqual(3 * PLANT);
        }
        if (
          name === 'widest' ||
          name === 'split of columns' ||
          name === 'split of rows' ||
          name === 'no split'
        ) {
          const [rows, cols] = {
            widest: [10, 10],
            'split of columns': [7, 8],
            'split of rows': [7, 3],
            'no split': [4, 6],
          }[name];
          expect(plants.length, `${name}: the front row`).toBe(cols);
          expect(markers.length, `${name}: a marker per row`).toBe(rows);
          for (const p of plants) {
            expect(Math.round(p.width), name).toBeGreaterThanOrEqual(22);
            expect(Math.round(p.height), name).toBeGreaterThanOrEqual(22);
          }
          for (const m of markers) expect(Math.round(m.height), name).toBeGreaterThanOrEqual(22);
          // The markers stand on the bed's own soil, at its left end, before the row.
          const soil = bed?.querySelector('[data-part="soil"] rect')?.getBoundingClientRect();
          expect(soil && markers[0] && markers[0].left >= soil.left - SLACK_PX, name).toBe(true);
          expect(soil && markers[0] && markers[0].bottom > soil.top, name).toBe(true);
          expect((markers.at(-1)?.right ?? 0) < (plants[0]?.left ?? 0), name).toBe(true);
          // Five and five: the gap after the fifth plant is the widest of the row's gaps but the fence's.
          const gaps = plants.slice(1).map((p, i) => p.left - (plants[i] as DOMRect).right);
          if (name === 'widest' || name === 'split of columns') {
            // The fence stands in the gap after the fifth plant (the child's line), taller than a plant.
            expect(fence, name).toBeDefined();
            expect((fence as DOMRect).left, name).toBeGreaterThanOrEqual(
              (plants[4] as DOMRect).right - SLACK_PX,
            );
            expect((fence as DOMRect).right, name).toBeLessThanOrEqual(
              (plants[5] as DOMRect).left + SLACK_PX,
            );
            expect((fence as DOMRect).height, name).toBeGreaterThan((plants[0] as DOMRect).height);
            expect((fence as DOMRect).height, name).toBeGreaterThan(gaps[4] as number);
          }
          if (name === 'split of rows') {
            expect(fence, name).toBeDefined();
            expect((fence as DOMRect).left).toBeGreaterThanOrEqual(
              (markers[4] as DOMRect).right - SLACK_PX,
            );
            expect((fence as DOMRect).right).toBeLessThanOrEqual(
              (markers[5] as DOMRect).left + SLACK_PX,
            );
          }
          if (name === 'no split') expect(fence, name).toBeUndefined();
        }
        if (name.startsWith('crates')) {
          const [groups, per] = name.slice(7).split('x').map(Number) as [number, number];
          const found = [...(bed?.querySelectorAll('[data-basket]') ?? [])];
          expect(found.length, name).toBe(groups);
          for (const c of found) {
            const ps = [...c.querySelectorAll('[data-plant]')].map((p) =>
              p.getBoundingClientRect(),
            );
            expect(ps.length, name).toBe(per);
            for (const p of ps) expect(Math.round(p.width), name).toBeGreaterThanOrEqual(22);
            // Each back plant shows at least two thirds of itself above the front row.
            const nBack = per > 2 ? Math.ceil(per / 2) : per;
            const front = ps.slice(nBack);
            for (const b of ps.slice(0, nBack)) {
              if (front.length === 0) break;
              const covered = Math.max(0, b.bottom - Math.min(...front.map((f) => f.top)));
              expect(covered / b.height, name).toBeLessThanOrEqual(1 / 3 + 0.01);
            }
          }
          expect(CRATE_DROP / 22).toBeGreaterThanOrEqual(2 / 3);
        }
      }
      expect([...shedAt], 'the shed keeps one place').toHaveLength(1);
    });

    it('the planting motion: the row, then the markers, then the fence, under a second, ending on the still', async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      const item = anItem('MUL.07.t2', 3);
      for (const given of [SPLIT_COLS, SPLIT_ROWS, WIDEST]) {
        const boxes = () =>
          [
            ...document.querySelectorAll(
              '[data-testid="garden-bed"] [data-plant], [data-testid="garden-bed"] [data-marker], [data-testid="garden-bed"] [data-part="fence"]',
            ),
          ].map((el) => {
            const r = el.getBoundingClientRect();
            return [r.left, r.top, r.width, r.height].map(Math.round).join(',');
          });
        show(item, { garden: { given, right: true } });
        await settle('still');
        const still = boxes();
        show(item, { garden: { given, right: true }, reduced: false });
        for (let i = 0; i < 4; i += 1) await frame();
        const bed = document.querySelector('[data-testid="garden-bed"]') as Element;
        const timing = (sel: string) =>
          [...bed.querySelectorAll(sel)].flatMap((el) =>
            el.getAnimations().map((a) => {
              const t = a.effect?.getComputedTiming();
              return { a, start: Number(t?.delay ?? 0), end: Number(t?.endTime ?? 0) };
            }),
          );
        const plants = timing('.ni-garden-grow');
        const markers = timing('.ni-garden-marker');
        const fence = timing('.ni-garden-fence');
        expect(plants.length).toBeGreaterThan(0);
        expect(markers.length).toBeGreaterThan(0);
        expect(fence.length).toBe(1);
        const all = [...plants, ...markers, ...fence];
        for (const t of all) expect(t.end).toBeLessThanOrEqual(1000);
        expect(Math.max(...plants.map((t) => t.start))).toBeLessThan(
          Math.min(...markers.map((t) => t.start)),
        );
        expect(Math.max(...markers.map((t) => t.start))).toBeLessThan(
          (fence[0] as { start: number }).start,
        );
        // Mid-way nothing leaves the band.
        for (const t of all) {
          t.a.pause();
          t.a.currentTime = 500;
        }
        expect(bandMisfits(width, height)).toEqual([]);
        for (const t of all) t.a.finish();
        await frame();
        expect(boxes(), 'the motion ends on the still picture').toEqual(still);
      }
    });

    it('the summary fits; the shed, the carrots and the Storehouse are never clipped, at rest or in motion', async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      for (const motion of [false, true])
        for (const made of [CARROTS, 3, 0]) {
          const what = `summary${motion ? ' in motion' : ''}, ${made} carrots`;
          root.render(
            <UiProvider
              ageMode="g1-up"
              reducedMotion={!motion}
              narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
            >
              <PlayFrame
                top={<HomeButton onPress={() => {}} />}
                testId="pier-summary"
                shore="full"
                workshop={gardenTerraces.id}
                ground={gardenGround}
              >
                <div className="flex h-full flex-col items-center justify-center gap-8">
                  <div className="flex items-center gap-5">
                    <SpeechBubble say="ui.garden.done" tail="none" tone="sun" showText />
                    <ReplayButton onPress={() => {}} />
                  </div>
                  <GardenParade key={what} made={made} />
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
          const parade = document.querySelector<HTMLElement>('[data-testid="garden-parade"]');
          const p = parade?.getBoundingClientRect();
          const border = 3;
          const pieces = () => [
            ...(parade?.querySelectorAll(
              '[data-testid="garden-parade-shed"] [data-part="shed"], [data-testid="garden-parade-carrots"] > div > svg, [data-part="storehouse"]',
            ) ?? []),
          ];
          const inside = (el: Element) => {
            const r =
              el.getAttribute('data-part') === 'storehouse'
                ? drawn(el)
                : el.getBoundingClientRect();
            return (
              !!p &&
              r.left >= p.left + border - SLACK_PX &&
              r.right <= p.right - border + SLACK_PX &&
              r.top >= p.top + border - SLACK_PX &&
              r.bottom <= p.bottom - border + SLACK_PX
            );
          };
          const motions = parade?.getAnimations({ subtree: true }) ?? [];
          if (motion) expect(motions.length, what).toBeGreaterThan(0);
          for (const t of motion ? [0, 250, 500, 800, 1100, 1400, 1700, 1999] : [null]) {
            for (const a of motions) {
              a.pause();
              if (t !== null) a.currentTime = t;
            }
            for (const m of pieces()) expect(inside(m), `${what} at ${t}: clipped`).toBe(true);
          }
          for (const a of motions) {
            if (a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY) a.finish();
          }
          expect(document.body.scrollWidth, what).toBeLessThanOrEqual(width + SLACK_PX);
          expect(document.body.scrollHeight, what).toBeLessThanOrEqual(height + SLACK_PX);
          const carrots = [
            ...(parade?.querySelectorAll('[data-testid="garden-parade-carrots"] > div > svg') ??
              []),
          ];
          expect(carrots.length, what).toBe(made);
          for (const c of carrots) expect(drawn(c).height, what).toBeGreaterThanOrEqual(36);
          const shed = parade?.querySelector(
            '[data-testid="garden-parade-shed"] [data-part="shed"]',
          );
          expect(drawn(shed as Element).width, `${what}: the shed`).toBeGreaterThanOrEqual(64);
          const house = parade?.querySelector('[data-part="storehouse"]');
          expect(drawn(house as Element).height, `${what}: the Storehouse`).toBeGreaterThanOrEqual(
            72,
          );
        }
    });
  },
);

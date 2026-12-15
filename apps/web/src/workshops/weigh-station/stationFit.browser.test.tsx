// The Weigh Station & Lookout's fit check (#32 W11), in Chromium at the three supported viewports
// and in BOTH age modes (kindergartners play here: patterns, ALG.04, ALG.05, DAT.10): every template
// the station plays, at the smallest and the largest item it makes (and, for a survey, an item of
// each pool: objects and Pebblings), keeps the pier's room exactly, with nothing outside it, no
// scrolling and targets at the mode's size (80 px kindergarten, 64 px grade 1+); the foot band (beads,
// the quay's end, the station, the tray) fits, never touching and never rising into the room; the
// quay's end is empty and silent before an answer and shows the product the answer paid after; the
// band shows no number; the station stands at one place; every piece is drawn 22 px or more; the
// summary is never clipped, at rest or in motion, and its pieces never meet the station or the
// Storehouse.
//
// Allowances: none of its own. The pier's kindergarten allowances for station templates are
// `floor` only (balance pieces at 960 × 600: ALG.06.t1, ALG.07.t1, ALG.08.t1), which this check does
// not measure; they stay named here with the pier's numbers, so the two lists never drift apart.
// Runs in `stories (fit A)` (ci.yml FIT_SPLIT).

import * as engine from '@number-island/engine';
import type {
  GeneratedItem,
  ItemTemplate,
  ResponseValue,
  WidgetConfig,
} from '@number-island/shared';
import {
  type AgeMode,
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
import { createPaidLedger, payOrder } from '../play/payOrder';
import { createTrayTally } from '../play/tray';
import { fitAllowance } from '../practice-pier/pierFitAllowlist';
import { K_FIT_ALLOWANCES, type KFitViewport } from '../practice-pier/pierKFitAllowlist';
import { weighStation } from '.';
import { StationParade } from './StationParade';
import { isStationProduct, StationBottom, stationGround } from './StationScene';

let content: AppContent;
let root: Root;
let shown = 0;
const SLACK_PX = 1;
const VIEWPORTS = ['960x600', '1280x800', '800x1280'] as const satisfies readonly KFitViewport[];
const MODES = ['k', 'g1-up'] as const satisfies readonly AgeMode[];
const TARGET: Record<AgeMode, number> = { k: 80, 'g1-up': 64 };
/** A long request's reward (pay order rope, flag, …): the widest tray a request makes. */
const LONG = payOrder({ rope: 5, flag: 5 }, isStationProduct);
const RIGHT = { kind: 'right', say: 'fb.correct.1' } as const;
const AGAIN = { kind: 'again', say: 'fb.retry' } as const;

/** The pier's kindergarten allowances for station templates, with the pier's numbers. */
const K_FLOOR_ALLOWED: Readonly<Record<string, string>> = {
  'ALG.06.t1@960x600': 'floor 1,2,3,4,5,6,7,8,9',
  'ALG.07.t1@960x600': 'floor 1,2,3,4,6,7,9',
  'ALG.08.t1@960x600': 'floor 1,2,3,4,5,6,7,8,9',
};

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

type Given = { widget: WidgetConfig; response: ResponseValue };
type Quay = { given: Given | null; right?: boolean; made: number; paid?: number; missed?: boolean };

function show(item: GeneratedItem, ageMode: AgeMode, quay?: Quay) {
  const { answer: _a, ...presented } = item;
  shown += 1;
  const key = `m${shown}`;
  const cue = quay?.given && !quay.missed ? (quay.right ? RIGHT : AGAIN) : null;
  const tally = createTrayTally();
  tally.set({ lit: quay?.made ?? 0 });
  const ledger = createPaidLedger();
  if (quay?.paid !== undefined) ledger.set({ key, unit: quay.paid });
  root.render(
    <UiProvider
      ageMode={ageMode}
      reducedMotion
      narrationText={(k, vars) => planLine(content.narration, k, vars)?.text}
    >
      <PlayItemScreen
        workshop={quay ? weighStation.id : undefined}
        ground={quay ? stationGround : undefined}
        bottom={
          quay ? (
            <StationBottom
              done={3}
              total={LONG.length + 4}
              order={LONG}
              tally={tally}
              ledger={ledger}
              moment={{ key, cue, given: quay.given, missed: quay.missed }}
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
        progress={{ done: 3, total: LONG.length + 4 }}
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
const all = (sel: string) => [...document.querySelectorAll(sel)];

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
  const end = box('[data-testid="station-moment"]');
  const station = box('[data-testid="station-building"]');
  const tray = box('[data-testid="station-tray"]');
  const room = box('[data-testid="pier-stage"]');
  if (!beads || !end || !station || !tray) return ['a part of the band is missing'];
  const out: string[] = [];
  if (end.left < beads.right + 8) out.push(`the quay's end (${end.left}) meets the beads`);
  if (end.right > station.left - 4) out.push(`the quay's end (${end.right}) meets the station`);
  if (station.right > tray.left - 4) out.push(`the station (${station.right}) meets the tray`);
  if (station.width > 50 + SLACK_PX || station.height > 50 + SLACK_PX)
    out.push(`the station is ${station.width}x${station.height} (over 50 px)`);
  if (tray.right > width + SLACK_PX || beads.left < 0) out.push('the band is off the screen');
  if (Math.max(end.bottom, station.bottom, tray.bottom) > height + SLACK_PX)
    out.push('the band is below the screen');
  if (document.documentElement.scrollWidth > width + SLACK_PX)
    out.push('the band widens the screen');
  if (room && Math.min(end.top, station.top, tray.top) < room.bottom - SLACK_PX)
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

/** The smallest button in the room, px (its shorter side). */
function smallestTarget(stage: HTMLElement): number {
  const sizes = [...stage.querySelectorAll<HTMLElement>('button')]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 1 && r.height > 1)
    .map((r) => Math.min(r.width, r.height));
  return sizes.length > 0 ? Math.min(...sizes) : Infinity;
}

/** No number and no "=" anywhere in the band (the tray's own label counts, and is not drawn). */
function truthMisfits(): string[] {
  const band = document.querySelector('[data-testid="station-building"]')?.parentElement;
  const said = [
    band?.textContent ?? '',
    ...[...(band?.querySelectorAll('[aria-label]') ?? [])]
      .filter((e) => e.getAttribute('data-testid') !== 'station-tray')
      .map((e) => e.getAttribute('aria-label') ?? ''),
  ].join(' ');
  return /[\d=]/.test(said) ? [`the band says "${said.trim()}"`] : [];
}

/** The templates the station plays: its formats, of its strands. */
function hosted(): ItemTemplate[] {
  const { graph } = content.store;
  const strands = weighStation.routeStrands ?? [];
  return Object.values(graph.templates)
    .filter((t) => weighStation.formats.includes(t.format))
    .filter((t) => strands.includes(graph.skills[t.skillId]?.strand as never))
    .filter((t) => fitAllowance(t, '960x600')?.kind !== 'no-widget')
    .sort((a, b) => a.id.localeCompare(b.id));
}

const isSurvey = (it: GeneratedItem) => JSON.stringify(it.widget).includes('pebbling-');

/**
 * Every size a template makes, bounded: of its first 40 seeds, the seed of its smallest and of its
 * largest item (by what the widget is given), seed 1, and for a survey the first item of each pool.
 */
function sizesOf(template: ItemTemplate): GeneratedItem[] {
  const items = Array.from({ length: 40 }, (_, i) => engine.generateItem(template, i + 1));
  const weight = (it: GeneratedItem) => JSON.stringify(it.widget).length;
  const sorted = [...items].sort((a, b) => weight(a) - weight(b));
  const picks = [items[0], sorted[0], sorted.at(-1)] as GeneratedItem[];
  if (items.some(isSurvey))
    picks.push(
      items.find(isSurvey) as GeneratedItem,
      items.find((it) => !isSurvey(it)) as GeneratedItem,
    );
  return picks.filter((it, i) => it && picks.findIndex((p) => p?.seed === it.seed) === i);
}

describe('the Weigh Station’s allowances (#32 W11)', () => {
  it('names exactly the pier’s kindergarten allowances for its templates, floor only', () => {
    const ids = new Set(hosted().map((t) => t.id));
    const fromPier = Object.fromEntries(
      K_FIT_ALLOWANCES.filter((a) => ids.has(a.template)).map((a) => [
        `${a.template}@${a.at}`,
        `${a.kinds.join('+')} ${a.seeds.join(',')}`,
      ]),
    );
    expect(fromPier).toEqual(K_FLOOR_ALLOWED);
    for (const t of hosted()) {
      expect(fitAllowance(t, '960x600'), t.id).toBeFalsy();
      expect(fitAllowance(t, '1280x800'), t.id).toBeFalsy();
    }
  });

  it('plays both survey pools (DAT.04.t2, DAT.09.t1)', () => {
    const surveys = hosted().filter((t) => sizesOf(t).some(isSurvey));
    expect(surveys.map((t) => t.id)).toEqual(['DAT.04.t2', 'DAT.09.t1']);
  });
});

describe.each(VIEWPORTS)('the Weigh Station fits its formats at %s (#32 W11)', (viewport) => {
  const size = () => viewport.split('x').map(Number) as [number, number];

  it.each(MODES)(
    "in age mode %s, every template it plays keeps the pier's room at its smallest and largest item; the quay's end is empty before an answer and shows the product the answer paid after",
    async (ageMode) => {
      const [width, height] = size();
      await page.viewport(width, height);
      const templates = hosted();
      for (const format of weighStation.formats)
        expect(
          templates.some((t) => t.format === format),
          format,
        ).toBe(true);
      const failing: string[] = [];
      for (const template of templates) {
        for (const item of sizesOf(template)) {
          const what = `${template.id} seed ${item.seed} (${ageMode})`;
          show(item, ageMode);
          const pier = await settle(what);
          const pierRoom = `${pier.clientWidth}x${pier.clientHeight}`;
          const misfit: string[] = roomMisfits(pier);
          const small = smallestTarget(pier);
          if (small < TARGET[ageMode] - 0.5)
            misfit.push(`a target ${Math.round(small)} px (under ${TARGET[ageMode]})`);
          // Before an answer: nothing at the quay's end, nothing said.
          show(item, ageMode, { given: null, made: 0 });
          await settle(what);
          const end = document.querySelector('[data-testid="station-moment"]');
          if (end?.getAttribute('data-view') !== 'idle' || end.querySelector('svg'))
            misfit.push("the quay's end shows something before an answer");
          if (document.querySelector('[data-testid="station-said"]')?.textContent !== '')
            misfit.push('the station speaks before an answer');
          misfit.push(...truthMisfits());
          // After its own accepted answer that paid unit 1 (a flag): the flag, and the tray's
          // second place holds a flag.
          show(item, ageMode, {
            given: { widget: item.widget, response: engine.itemExampleCorrect(item) },
            right: true,
            made: 2,
            paid: 1,
          });
          const stage = await settle(what);
          if (`${stage.clientWidth}x${stage.clientHeight}` !== pierRoom)
            misfit.push(
              `the room is ${stage.clientWidth}x${stage.clientHeight}, the pier's ${pierRoom}`,
            );
          if (
            document.querySelector<HTMLElement>('[data-testid="pier"]')?.dataset.workshop !==
            weighStation.id
          )
            misfit.push('not the Weigh Station screen');
          if (
            document.querySelector('[data-testid="station-moment"]')?.getAttribute('data-view') !==
            'flag-made'
          )
            misfit.push('no flag after a right answer that paid one');
          if (
            document
              .querySelector('[data-station-slot="1"] [data-station-piece="set"]')
              ?.getAttribute('data-product') !== 'flag'
          )
            misfit.push("the tray's second place does not hold a flag");
          const said = document.querySelector('[data-testid="station-said"]')?.textContent ?? '';
          if (said === '' || /\d/.test(said)) misfit.push(`the station says "${said}"`);
          misfit.push(...bandMisfits(width, height), ...truthMisfits());
          if (misfit.length > 0) failing.push(`${what} (${template.format}): ${misfit.join('; ')}`);
        }
      }
      expect(failing, 'templates that do not fit the Weigh Station screen').toEqual([]);
      // The pieces are counted: each drawn 22 px or more.
      for (const c of all('[data-testid="station-tray"] [data-station-piece="set"] svg')) {
        expect(drawn(c).height).toBeGreaterThanOrEqual(22);
        expect(drawn(c).width).toBeGreaterThanOrEqual(22);
      }
    },
    300_000,
  );

  it("the station stands still; the quay's end shows what was paid, or what the next place waits for", async () => {
    const [width, height] = size();
    await page.viewport(width, height);
    const template = content.store.graph.templates['ALG.01.t1' as never] as ItemTemplate;
    const item = engine.generateItem(template, 1);
    const given = { widget: item.widget, response: engine.itemExampleCorrect(item) };
    const cases: [string, Quay, string, string][] = [
      ['idle', { given: null, made: 0 }, 'idle', ''],
      ['right, paid rope', { given, right: true, made: 1, paid: 0 }, 'rope-made', 'A new rope!'],
      ['right, paid a flag', { given, right: true, made: 2, paid: 1 }, 'flag-made', 'A new flag!'],
      ['wrong, rope next', { given, made: 2 }, 'rope-waiting', 'Not yet. Try again!'],
      ['wrong, a flag next', { given, made: 1 }, 'flag-waiting', 'Not yet. Try again!'],
      ['missed lesson turn', { given, missed: true, made: 2 }, 'rope-waiting', 'Not this time.'],
      ['full tray, right that paid nothing', { given, right: true, made: LONG.length }, 'idle', ''],
    ];
    let spot: string | null = null;
    for (const mode of MODES)
      for (const [what, quay, view, line] of cases) {
        show(item, mode, quay);
        await settle(what);
        expect(
          document.querySelector('[data-testid="station-moment"]')?.getAttribute('data-view'),
          what,
        ).toBe(view);
        expect(document.querySelector('[data-testid="station-said"]')?.textContent, what).toBe(
          line,
        );
        const t = box('[data-testid="station-building"]');
        const here = `${Math.round(t?.left ?? -1)},${Math.round(t?.top ?? -1)}`;
        spot ??= here;
        expect(here, `${what}: the station moved`).toBe(spot);
        expect(bandMisfits(width, height), what).toEqual([]);
        expect(truthMisfits(), what).toEqual([]);
        // Every place shows its own product, set or empty, in pay order.
        const places = all('[data-station-slot]').map((s) => s.getAttribute('data-product'));
        expect(places, what).toEqual(LONG);
      }
  });

  it('the summary fits; the station, the rope, the flags and the Storehouse are never clipped and never meet, at rest or in motion', async () => {
    const [width, height] = size();
    await page.viewport(width, height);
    for (const motion of [false, true])
      for (const [rope, flags] of [
        [5, 5],
        [3, 2],
        [1, 0],
        [0, 0],
      ] as const) {
        const what = `summary${motion ? ' in motion' : ''}, ${rope} rope and ${flags} flags`;
        root.render(
          <UiProvider
            ageMode="k"
            reducedMotion={!motion}
            narrationText={(k, vars) => planLine(content.narration, k, vars)?.text}
          >
            <PlayFrame
              top={<HomeButton onPress={() => {}} />}
              testId="pier-summary"
              shore="full"
              workshop={weighStation.id}
              ground={stationGround}
            >
              <div className="flex h-full flex-col items-center justify-center gap-8">
                <div className="flex items-center gap-5">
                  <SpeechBubble say="ui.station.done" tail="none" tone="sun" showText />
                  <ReplayButton onPress={() => {}} />
                </div>
                <StationParade key={what} rope={rope} flags={flags} />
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
        const parade = document.querySelector<HTMLElement>('[data-testid="station-parade"]');
        const p = parade?.getBoundingClientRect();
        const border = 3;
        const pieceArt = () => [...(parade?.querySelectorAll('[data-parade-piece] svg') ?? [])];
        const station = () =>
          parade?.querySelector('[data-testid="station-parade-building"] [data-part="station"]');
        const house = () => parade?.querySelector('[data-part="storehouse"]');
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
        if (motion) expect(motions.length, what).toBeGreaterThan(0);
        for (const t of motion ? [0, 250, 500, 800, 1100, 1400, 1700, 1999] : [null]) {
          for (const a of motions) {
            a.pause();
            if (t !== null) a.currentTime = t;
          }
          for (const m of [station(), house(), ...pieceArt()])
            expect(inside(m as Element), `${what} at ${t}: clipped`).toBe(true);
          const buildings = [station(), house()].map((b) => drawn(b as Element));
          for (const [i, c] of pieceArt().entries()) {
            const r = drawn(c);
            for (const b of buildings) {
              const overlap =
                Math.min(r.right, b.right) - Math.max(r.left, b.left) > SLACK_PX &&
                Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > SLACK_PX;
              expect(overlap, `${what} at ${t}: piece ${i} meets a building`).toBe(false);
            }
          }
        }
        for (const a of motions) a.finish();
        expect(document.body.scrollWidth, what).toBeLessThanOrEqual(width + SLACK_PX);
        expect(document.body.scrollHeight, what).toBeLessThanOrEqual(height + SLACK_PX);
        expect(all('[data-parade-piece="rope"]').length, what).toBe(rope);
        expect(all('[data-parade-piece="flag"]').length, what).toBe(flags);
        for (const c of pieceArt()) expect(drawn(c).height, what).toBeGreaterThanOrEqual(22);
        expect(/\d/.test(parade?.textContent ?? ''), what).toBe(false);
      }
  });
});

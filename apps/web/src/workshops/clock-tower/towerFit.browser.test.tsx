// The Clock Tower & Ferry's fit check (#31 W9), in Chromium at the supported viewports: every
// template the tower plays keeps the pier's room, in its own age mode and (the hour templates an
// advanced kindergartner reaches) in kindergarten mode; the foot band (beads, the open water and
// the short jetty, the tower, ten tickets) fits, never touching and never rising into the room;
// the window is empty and silent before an answer, a stamped ticket after a right one and a blank
// ticket after a wrong one or a missed lesson turn; the band shows no time and no number; the
// tower stands at one place; every ticket is drawn 22 px or more; the summary (the ferry waiting
// or out) is never clipped, at rest or in motion, and its tickets are 40 px or more.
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
import { createTrayTally } from '../play/tray';
import { FIT_VIEWPORTS, type FitViewport, fitAllowance } from '../practice-pier/pierFitAllowlist';
import { clockTower } from '.';
import type { FerryState } from './ferry';
import { TowerParade } from './TowerParade';
import { JETTY_MAX, TowerBottom, towerGround } from './TowerScene';

let content: AppContent;
let root: Root;
let shown = 0;
const SLACK_PX = 1;
/** The most tickets a request brings: one per planned item, 10 at most. */
const TICKETS = 10;
const RIGHT = { kind: 'right', say: 'fb.correct.1' } as const;
const AGAIN = { kind: 'again', say: 'fb.retry' } as const;
/** The second wrong try: no more tries; the worked answer and Next follow. */
const ONWARD = { kind: 'onward', say: 'fb.retry' } as const;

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
type Tower = {
  given: Given | null;
  right?: boolean;
  made?: number;
  missed?: boolean;
  onward?: boolean;
};

const ageOf = (item: GeneratedItem): AgeMode =>
  content.store.graph.skills[item.skillId]?.grade === 'K' ? 'k' : 'g1-up';

function show(item: GeneratedItem, opts: { tower?: Tower; ageMode?: AgeMode } = {}) {
  const { answer: _a, ...presented } = item;
  shown += 1;
  const m = opts.tower;
  const cue = m?.given && !m.missed ? (m.right ? RIGHT : m.onward ? ONWARD : AGAIN) : null;
  root.render(
    <UiProvider
      ageMode={opts.ageMode ?? ageOf(item)}
      reducedMotion
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      <PlayItemScreen
        workshop={m ? clockTower.id : undefined}
        ground={m ? towerGround : undefined}
        bottom={
          m ? (
            <TowerBottom
              done={3}
              total={TICKETS + 4}
              reward={TICKETS}
              tally={(() => {
                const t = createTrayTally();
                t.set({ lit: m.made ?? TICKETS - 1 });
                return t;
              })()}
              moment={{ key: `m${shown}`, cue, given: m.given, missed: m.missed }}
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
        progress={{ done: 3, total: TICKETS + 4 }}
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
    const r = widget.firstElementChild?.getBoundingClientRect();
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
  const boxes = [...el.querySelectorAll('path, ellipse, circle, rect')]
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
  const jetty = box('[data-testid="tower-jetty"]');
  const tower = box('[data-testid="tower-building"]');
  const tickets = box('[data-testid="tower-tray"]');
  const room = box('[data-testid="pier-stage"]');
  if (!beads || !jetty || !tower || !tickets) return ['a part of the band is missing'];
  const out: string[] = [];
  if (jetty.width > JETTY_MAX + SLACK_PX) out.push(`the jetty is ${jetty.width} px long`);
  if (jetty.left < beads.right + 8) out.push(`the jetty (${jetty.left}) meets the beads`);
  if (jetty.right > tower.left - 4) out.push(`the jetty (${jetty.right}) meets the tower`);
  if (tower.right > tickets.left - 4) out.push(`the tower (${tower.right}) meets the tray`);
  if (tickets.right > width + SLACK_PX || beads.left < 0) out.push('the band is off the screen');
  if (Math.max(jetty.bottom, tower.bottom, tickets.bottom) > height + SLACK_PX)
    out.push('the band is below the screen');
  if (document.documentElement.scrollWidth > width + SLACK_PX)
    out.push('the band widens the screen');
  const win = box('[data-testid="tower-window"]');
  if (room && Math.min(jetty.top, tower.top, win?.top ?? Infinity) < room.bottom - SLACK_PX)
    out.push('the band rises into the room');
  return out;
}

/**
 * Known misfits in kindergarten mode (#182; follow-up "Clock widgets overflow the room in
 * kindergarten mode at 960×600 (TIM.01.t2, TIM.01.t3); the pier never checks above-grade templates
 * in kindergarten mode"). The defect is the clock widgets' own kindergarten layout, not the
 * tower's: the room is exactly the pier's, so an advanced kindergartner meets the same overflow on
 * the Practice Pier. Measured at seed 1. Every other template, and these at the other viewports,
 * must fit; an allowance that no longer misfits fails, so it is dropped when the widgets are fixed.
 */
const K_MODE_ALLOWANCE: Partial<Record<string, Record<string, string>>> = {
  '960x600': {
    'TIM.01.t2': 'clock-set: 249 px too tall, a button 242 px outside the room',
    'TIM.01.t3': 'clock-read (digital pad): 295 px too tall, a button 94 px outside the room',
  },
};

/** The widget fits its room (as the pier's fit check asks): nothing taller or wider, no button outside. */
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

/** No time and no number anywhere in the band: no hands on the tower, no digit in its text. */
function truthMisfits(): string[] {
  const out: string[] = [];
  const band = document.querySelector('[data-testid="tower-building"]')?.parentElement;
  // What is drawn or said there (the tray's own label, "Your tickets: n", counts the product).
  const said = [
    band?.textContent ?? '',
    ...[...(band?.querySelectorAll('[aria-label]') ?? [])]
      .filter((e) => e.getAttribute('data-testid') !== 'tower-tray')
      .map((e) => e.getAttribute('aria-label') ?? ''),
  ].join(' ');
  if (/\d/.test(said)) out.push(`the band says "${said.trim()}"`);
  if (document.querySelector('[data-testid="tower-building"] [data-hand]'))
    out.push('the tower shows hands');
  if (all('[data-testid="tower-building"] [data-mark]').length !== 12)
    out.push('the tower face lacks its twelve marks');
  return out;
}

const anItem = (id: string, seed = 1) =>
  engine.generateItem(content.store.graph.templates[id as never] as ItemTemplate, seed);

const hosted = (viewport: string) => {
  const { graph } = content.store;
  const strands = clockTower.routeStrands ?? [];
  return Object.values(graph.templates)
    .sort((a, b) => a.id.localeCompare(b.id))
    .filter((t) => clockTower.formats.includes(t.format))
    .filter((t) => strands.includes(graph.skills[t.skillId]?.strand as never))
    .filter((t) => viewport === '800x1280' || !fitAllowance(t, viewport as unknown as FitViewport));
};

describe.each([...FIT_VIEWPORTS, '800x1280'] as const)(
  'the Clock Tower fits its formats at %s (#31 W9)',
  (viewport) => {
    const size = () => viewport.split('x').map(Number) as [number, number];

    it("every template it plays keeps the pier's room (in kindergarten mode too for the hour), an empty window before an answer, its own answer drawn after", async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      const templates = hosted(viewport);
      for (const format of clockTower.formats)
        expect(
          templates.some((t) => t.format === format),
          format,
        ).toBe(true);
      const runs: [ItemTemplate, AgeMode | undefined][] = templates.flatMap((t) =>
        t.skillId === 'TIM.01'
          ? [
              [t, undefined],
              [t, 'k' as AgeMode],
            ]
          : [[t, undefined]],
      ) as [ItemTemplate, AgeMode | undefined][];
      expect(runs.some(([, m]) => m === 'k')).toBe(true);
      const failing: string[] = [];
      for (const [template, ageMode] of runs) {
        const item = engine.generateItem(template, 1);
        const what = `${template.id}${ageMode ? ' (kindergarten mode)' : ''}`;
        show(item, { ageMode });
        const pier = await settle(what);
        const pierRoom = `${pier.clientWidth}x${pier.clientHeight}`;
        const room = roomMisfits(pier);
        const allowed = ageMode === 'k' ? K_MODE_ALLOWANCE[viewport]?.[template.id] : undefined;
        const misfit: string[] = allowed
          ? room.length > 0
            ? []
            : [`fits in kindergarten mode now: drop its allowance (${allowed})`]
          : [...room];
        // Before an answer: the empty window, and nothing said.
        show(item, { ageMode, tower: { given: null } });
        await settle(what);
        const win = document.querySelector('[data-testid="tower-window"]');
        if (win?.getAttribute('data-view') !== 'idle' || win.querySelector('svg'))
          misfit.push('the window shows a ticket before an answer');
        if (document.querySelector('[data-testid="tower-said"]')?.textContent !== '')
          misfit.push('the tower speaks before an answer');
        misfit.push(...truthMisfits());
        // After its own accepted answer.
        show(item, {
          ageMode,
          tower: {
            given: { widget: item.widget, response: engine.itemExampleCorrect(item) },
            right: true,
          },
        });
        const stage = await settle(what);
        if (`${stage.clientWidth}x${stage.clientHeight}` !== pierRoom)
          misfit.push(
            `the room is ${stage.clientWidth}x${stage.clientHeight}, the pier's ${pierRoom}`,
          );
        if (
          document.querySelector<HTMLElement>('[data-testid="pier"]')?.dataset.workshop !==
          clockTower.id
        )
          misfit.push('not the Clock Tower screen');
        if (
          document.querySelector('[data-testid="tower-tray"]')?.getAttribute('data-total') !== '10'
        )
          misfit.push('the tickets are not drawn');
        if (
          document.querySelector('[data-testid="tower-window"]')?.getAttribute('data-view') !==
          'stamped'
        )
          misfit.push('no stamped ticket after a right answer');
        const said = document.querySelector('[data-testid="tower-said"]')?.textContent ?? '';
        if (said === '' || /\d/.test(said)) misfit.push(`the tower says "${said}"`);
        misfit.push(...bandMisfits(width, height), ...truthMisfits());
        if (misfit.length > 0) failing.push(`${what} (${template.format}): ${misfit.join('; ')}`);
      }
      expect(failing, 'templates that do not fit the Clock Tower screen').toEqual([]);
      // Tickets are counted: each drawn 22 px or more.
      for (const c of all('[data-testid="tower-tray"] [data-set="true"] svg')) {
        expect(drawn(c).height).toBeGreaterThanOrEqual(22);
        expect(drawn(c).width).toBeGreaterThanOrEqual(22);
      }
    });

    it('the tower stands still; the window shows stamped for right, blank for wrong and for a missed lesson turn', async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      const item = anItem('TIM.01.t1');
      const given = { widget: item.widget, response: engine.itemExampleCorrect(item) };
      // What the live region says: a retry is invited only when the child may try again.
      const cases: [string, Tower, string, string][] = [
        ['idle', { given: null, made: 0 }, 'idle', ''],
        ['right', { given, right: true, made: 4 }, 'stamped', 'A new ticket for the boat!'],
        ['wrong', { given, right: false, made: 4 }, 'blank', 'No ticket yet. Try again!'],
        ['no tries left', { given, onward: true, made: 4 }, 'blank', 'No ticket this time.'],
        ['missed lesson turn', { given, missed: true, made: 4 }, 'blank', 'No ticket this time.'],
        [
          'full tray, right',
          { given, right: true, made: TICKETS },
          'stamped',
          'A new ticket for the boat!',
        ],
      ];
      let spot: string | null = null;
      for (const [what, tower, view, line] of cases) {
        show(item, { tower });
        await settle(what);
        const win = document.querySelector('[data-testid="tower-window"]');
        expect(win?.getAttribute('data-view'), what).toBe(view);
        expect(document.querySelector('[data-testid="tower-said"]')?.textContent, what).toBe(line);
        if (view !== 'idle')
          expect(
            win?.querySelector('[data-part="window-ticket"]')?.getAttribute('data-stamped'),
            what,
          ).toBe(view === 'stamped' ? 'true' : 'false');
        const t = box('[data-testid="tower-building"]');
        const here = `${Math.round(t?.left ?? -1)},${Math.round(t?.top ?? -1)}`;
        spot ??= here;
        expect(here, `${what}: the tower moved`).toBe(spot);
        expect(bandMisfits(width, height), what).toEqual([]);
        expect(truthMisfits(), what).toEqual([]);
        // The ferry is the summary's alone: none in the band.
        expect(document.querySelector('[data-testid="pier"] [data-part="ferry"]'), what).toBeNull();
      }
    });

    it('the summary fits; the ferry, the tower, the tickets and the Storehouse are never clipped, at rest or in motion', async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      for (const motion of [false, true])
        for (const [made, ferry] of [
          [TICKETS, 'waiting'],
          [9, 'out'],
          [3, 'out'],
          [0, 'out'],
          [TICKETS, null],
        ] as [number, FerryState | null][]) {
          const what = `summary${motion ? ' in motion' : ''}, ${made} tickets, ferry ${ferry ?? 'pending'}`;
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
                workshop={clockTower.id}
                ground={towerGround}
              >
                <div className="flex h-full flex-col items-center justify-center gap-8">
                  <div className="flex items-center gap-5">
                    <SpeechBubble say="ui.tower.done" tail="none" tone="sun" showText />
                    <ReplayButton onPress={() => {}} />
                  </div>
                  <TowerParade key={what} made={made} ferry={ferry} />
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
          const ticketArt = () => [...(parade?.querySelectorAll('[data-parade-ticket] svg') ?? [])];
          const pieces = () => [
            ...(parade?.querySelectorAll(
              '[data-testid="tower-parade-tower"] [data-part="tower"], [data-part="storehouse"], [data-part="ferry"], [data-part="hammer"]',
            ) ?? []),
            ...ticketArt(),
          ];
          const inside = (el: Element) => {
            const r =
              el.tagName.toLowerCase() === 'svg' || el.getAttribute('data-part') === 'storehouse'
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
          for (const t of motion
            ? [0, 250, 500, 800, 1100, 1400, 1700, 2000, 2300, 2600, 2899]
            : [null]) {
            for (const a of motions) {
              a.pause();
              if (t !== null) a.currentTime = t;
            }
            for (const m of pieces()) expect(inside(m), `${what} at ${t}: clipped`).toBe(true);
            // Every ticket's drawn felt stays clear of the tower and the Storehouse (#182 R1),
            // wherever the slide has it.
            const buildings = [
              parade?.querySelector('[data-testid="tower-parade-tower"] [data-part="tower"]'),
              parade?.querySelector('[data-part="storehouse"]'),
            ].map((b) => drawn(b as Element));
            for (const [i, c] of ticketArt().entries()) {
              const r = drawn(c);
              for (const b of buildings) {
                const overlap =
                  Math.min(r.right, b.right) - Math.max(r.left, b.left) > SLACK_PX &&
                  Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > SLACK_PX;
                expect(overlap, `${what} at ${t}: ticket ${i} meets a building`).toBe(false);
              }
            }
          }
          for (const a of motions) {
            if (a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY) a.finish();
          }
          expect(document.body.scrollWidth, what).toBeLessThanOrEqual(width + SLACK_PX);
          expect(document.body.scrollHeight, what).toBeLessThanOrEqual(height + SLACK_PX);
          const tickets = ticketArt();
          expect(tickets.length, what).toBe(made);
          for (const c of tickets) expect(drawn(c).width, what).toBeGreaterThanOrEqual(40);
          // The ferry's state, and only it: the hammer only beside a waiting ferry.
          expect(parade?.getAttribute('data-ferry'), what).toBe(ferry ?? 'pending');
          expect(!!parade?.querySelector('[data-part="hammer"]'), what).toBe(ferry === 'waiting');
          expect(!!parade?.querySelector('[data-part="ferry"]'), what).toBe(ferry !== null);
          // No number and no time in the picture: its words are its labels, said, not drawn.
          expect(/\d/.test(parade?.textContent ?? ''), what).toBe(false);
          const house = parade?.querySelector('[data-part="storehouse"]');
          expect(drawn(house as Element).height, `${what}: the Storehouse`).toBeGreaterThanOrEqual(
            72,
          );
        }
    });
  },
);

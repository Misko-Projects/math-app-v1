// The Bakery's fit check (#30 W7), in Chromium at the supported viewports: every template the
// Bakery plays keeps the pier's room; the foot band (beads, the counter, the oven, the bread) fits
// with that template's own accepted answer drawn and ten loaves, never touching and never rising
// into the room; before an answer the counter is plain; the baker's sign is never beside a whole
// number's label; the long loaf ends exactly on its tick; the seagull holds exactly the leftovers,
// each 22 px or more; the oven stands at one place; the motion ends on the still picture; the
// summary is never clipped. Runs in `stories (fit A)` (ci.yml FIT_SPLIT).

import * as engine from '@number-island/engine';
import type {
  GeneratedItem,
  ItemTemplate,
  ResponseValue,
  WidgetConfig,
} from '@number-island/shared';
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
import { createTrayTally } from '../play/tray';
import { FIT_VIEWPORTS, type FitViewport, fitAllowance } from '../practice-pier/pierFitAllowlist';
import { bakery } from '.';
import { BakeryParade } from './BakeryParade';
import { BakeryBottom, bakeryGround, LEFTOVER } from './BakeryScene';

let content: AppContent;
let root: Root;
let shown = 0;
const SLACK_PX = 1;
/** The most loaves a request makes: one per planned item, 10 at most. */
const LOAVES = 10;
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

type Given = { widget: WidgetConfig; response: ResponseValue };
const line = (max: 1 | 2 | 3, denominator: number, a: number, b: number): Given => ({
  widget: {
    format: 'fraction-line',
    max,
    denominator,
    ticksShown: true,
    labels: 'ends',
    mode: 'place',
    target: { a, b },
    skin: 'line',
    decimalLabels: false,
  } as WidgetConfig,
  response: { kind: 'placement', value: a / b },
});
const share = (items: number, recipients: number): Given => ({
  widget: {
    format: 'equal-share',
    items,
    recipients,
    sprite: 'fish',
    recipientsKind: 'pebbling',
    allowLeftover: true,
    ask: 'each',
  } as WidgetConfig,
  response: { kind: 'state', value: {} },
});
const FAIR: Given = {
  widget: { ...share(6, 2).widget, ask: 'fair-or-not', predealt: [4, 2] } as WidgetConfig,
  response: { kind: 'choice', id: 'no' },
};

function show(
  item: GeneratedItem,
  opts: {
    bakery?: { given: Given | null; right?: boolean; made?: number; missed?: boolean };
    reduced?: boolean;
  } = {},
) {
  const { answer: _a, ...presented } = item;
  shown += 1;
  const b = opts.bakery;
  const cue = b?.given && !b.missed ? (b.right ? RIGHT : AGAIN) : null;
  root.render(
    <UiProvider
      ageMode={content.store.graph.skills[item.skillId]?.grade === 'K' ? 'k' : 'g1-up'}
      reducedMotion={opts.reduced ?? true}
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      <PlayItemScreen
        workshop={b ? bakery.id : undefined}
        ground={b ? bakeryGround : undefined}
        bottom={
          b ? (
            <BakeryBottom
              done={3}
              total={LOAVES + 4}
              reward={LOAVES}
              tally={(() => {
                const t = createTrayTally();
                t.set({ lit: b.made ?? LOAVES - 1 });
                return t;
              })()}
              moment={{ key: `b${shown}`, cue, given: b.given, missed: b.missed }}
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
        progress={{ done: 3, total: LOAVES + 4 }}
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

/** Waits for the widget and a layout (and the counter's width) that holds still for three frames. */
async function settle(what: string) {
  let last = '';
  let same = 0;
  for (let i = 0; i < 240; i += 1) {
    await frame();
    const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
    const widget = stage?.querySelector<HTMLElement>('.ni-widget');
    if (!stage || !widget || widget.querySelector('.ni-widget__loading, [data-judging]')) continue;
    const r = (widget.querySelector(':scope > .ni-widget__work') ?? widget).firstElementChild?.getBoundingClientRect();
    const counter = document
      .querySelector('[data-testid="bakery-counter"]')
      ?.getBoundingClientRect();
    const now = [
      stage.clientWidth,
      stage.clientHeight,
      stage.scrollHeight,
      r?.width,
      r?.height,
      counter?.width,
    ].join();
    same = now === last ? same + 1 : 0;
    last = now;
    if (same >= 3) return stage;
  }
  throw new Error(`${what}: the layout did not settle`);
}

const box = (sel: string) => document.querySelector(sel)?.getBoundingClientRect();
const all = (sel: string) => [...document.querySelectorAll(sel)];

/** The band's parts do not touch, stay on the screen and below the room. */
function bandMisfits(width: number, height: number): string[] {
  const beads = box('[data-testid="pier-progress"]');
  const counter = box('[data-testid="bakery-counter"]');
  const oven = box('[data-testid="bakery-oven"]');
  const tray = box('[data-testid="bakery-tray"]');
  const room = box('[data-testid="pier-stage"]');
  if (!beads || !counter || !oven || !tray) return ['a part of the band is missing'];
  const out: string[] = [];
  if (counter.width < 200) out.push(`the counter is ${counter.width} px wide`);
  if (counter.left < beads.right + 8) out.push(`the counter (${counter.left}) meets the beads`);
  if (counter.right > oven.left - 4) out.push(`the counter (${counter.right}) meets the oven`);
  if (oven.right > tray.left - 4) out.push(`the oven (${oven.right}) meets the tray`);
  if (tray.right > width + SLACK_PX || beads.left < 0) out.push('the band is off the screen');
  if (Math.max(counter.bottom, oven.bottom, tray.bottom) > height + SLACK_PX)
    out.push('the band is below the screen');
  if (document.documentElement.scrollWidth > width + SLACK_PX)
    out.push('the band widens the screen');
  if (room && Math.min(counter.top, oven.top) < room.bottom - SLACK_PX)
    out.push('the band rises into the room');
  return out;
}

/** What the counter line draws that a child reads: the sign apart from every whole's label, the loaf's end on its tick. */
function lineMisfits(): string[] {
  const out: string[] = [];
  const sign = box('[data-testid="bakery-sign"]');
  const labels = all('[data-testid="bakery-counter"] [data-whole]').map((e) =>
    e.getBoundingClientRect(),
  );
  if (sign) {
    for (const l of labels) {
      // Never adjacent on the same baseline: a clear gap of 12 px or more beside every label.
      const apart = l.left >= sign.right + 12 || l.right <= sign.left - 12;
      if (!apart) out.push(`the sign (${sign.left}–${sign.right}) is beside a label (${l.left})`);
    }
  }
  const loaf = document.querySelector('[data-part="long-loaf"]');
  if (loaf) {
    const x1 = Number(loaf.getAttribute('data-x1'));
    const ticks = all('[data-testid="bakery-counter"] [data-tick]').map((t) =>
      Number(t.getAttribute('data-x')),
    );
    if (!ticks.some((x) => Math.abs(x - x1) < 1e-6)) out.push(`the loaf ends at ${x1}, on no tick`);
    // Every tick stays visible across the loaf: drawn after it.
    const order = all('[data-testid="bakery-counter"] svg > *');
    const li = order.indexOf(loaf);
    if (order.some((n, i) => n.hasAttribute('data-tick') && i < li))
      out.push('a tick is under the loaf');
  }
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
  'the Bakery fits its formats at %s (#30 W7)',
  (viewport) => {
    const size = () => viewport.split('x').map(Number) as [number, number];

    it("every template it plays (FRA, MUL) keeps the pier's room, plain before an answer, its own answer drawn after", async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      const { graph } = content.store;
      const strands = bakery.routeStrands ?? [];
      const templates = Object.values(graph.templates)
        .sort((a, b) => a.id.localeCompare(b.id))
        .filter((t) => bakery.formats.includes(t.format))
        .filter((t) => strands.includes(graph.skills[t.skillId]?.strand as never))
        .filter(
          (t) => viewport === '800x1280' || !fitAllowance(t, viewport as unknown as FitViewport),
        );
      for (const format of bakery.formats)
        expect(
          templates.some((t) => t.format === format),
          format,
        ).toBe(true);
      const failing: string[] = [];
      for (const template of templates) {
        const item = engine.generateItem(template, 1);
        show(item);
        const pier = await settle(template.id);
        const pierRoom = `${pier.clientWidth}x${pier.clientHeight}`;
        const misfit: string[] = [];
        // Before an answer: the plain counter; no tick, number or sign, and nothing said.
        show(item, { bakery: { given: null } });
        await settle(template.id);
        const counter = document.querySelector('[data-testid="bakery-counter"]');
        if (counter?.getAttribute('data-view') !== 'idle')
          misfit.push('the counter is not plain before an answer');
        if (
          counter?.querySelector('[data-tick], [data-whole]') ||
          box('[data-testid="bakery-sign"]')
        )
          misfit.push('the counter shows marks before an answer');
        if (document.querySelector('[data-testid="bakery-said"]')?.textContent !== '')
          misfit.push('the bakery speaks before an answer');
        // After its own accepted answer.
        show(item, {
          bakery: {
            given: { widget: item.widget, response: engine.itemExampleCorrect(item) },
            right: true,
          },
        });
        const stage = await settle(template.id);
        if (`${stage.clientWidth}x${stage.clientHeight}` !== pierRoom)
          misfit.push(
            `the room is ${stage.clientWidth}x${stage.clientHeight}, the pier's ${pierRoom}`,
          );
        if (
          document.querySelector<HTMLElement>('[data-testid="pier"]')?.dataset.workshop !==
          bakery.id
        )
          misfit.push('not the Bakery screen');
        if (
          document.querySelector('[data-testid="bakery-tray"]')?.getAttribute('data-total') !== '10'
        )
          misfit.push('the bread is not drawn');
        const said = document.querySelector('[data-testid="bakery-said"]')?.textContent ?? '';
        if (said === '' || /\d/.test(said)) misfit.push(`the bakery says "${said}"`);
        misfit.push(...bandMisfits(width, height), ...lineMisfits());
        if (misfit.length > 0)
          failing.push(`${template.id} (${template.format}): ${misfit.join('; ')}`);
      }
      expect(failing, 'templates that do not fit the Bakery screen').toEqual([]);
      // Loaves are counted: each drawn 22 px or more.
      for (const c of all('[data-testid="bakery-tray"] [data-set="true"] svg')) {
        expect(drawn(c).height).toBeGreaterThanOrEqual(22);
        expect(drawn(c).width).toBeGreaterThanOrEqual(22);
      }
    });

    it('the oven stands still; the line, the sign, the seagull and its leftovers are what they say', async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      const item = anItem('MUL.12.t2', 1);
      const states: [string, Given | null, boolean, boolean?][] = [
        ['idle', null, true],
        ['3/4 on fourths', line(1, 4, 3, 4), true],
        ['1/2 on eighths', line(1, 8, 1, 2), true],
        ['5/4 on fourths of 2', line(2, 4, 5, 4), true],
        ['3/2 on halves of 3', line(3, 2, 3, 2), true],
        ['4/2 on halves of 3', line(3, 2, 4, 2), true],
        ['gull 0', share(9, 3), true],
        ['gull 1', share(7, 3), true],
        ['gull 2', share(11, 3), true],
        ['gull 3', share(15, 4), true],
        ['fair-or-not', FAIR, true],
        ['wrong', line(1, 4, 3, 4), false],
        ['missed', share(7, 3), false, true],
      ];
      let oven: string | null = null;
      for (const [name, given, right, missed] of states) {
        show(item, { bakery: { given, right, missed } });
        await settle(name);
        expect(bandMisfits(width, height), name).toEqual([]);
        expect(lineMisfits(), name).toEqual([]);
        const o = box('[data-testid="bakery-oven"]');
        const at = `${Math.round(o?.left ?? -1)},${Math.round(o?.top ?? -1)}`;
        oven ??= at;
        expect(at, `${name}: the oven moved`).toBe(oven);
        const view = document
          .querySelector('[data-testid="bakery-counter"]')
          ?.getAttribute('data-view');
        if (name.startsWith('gull')) {
          const n = Number(name.slice(5));
          expect(view, name).toBe('gull');
          const left = all('[data-leftover]').map((e) => e.getBoundingClientRect());
          expect(left.length, name).toBe(n);
          expect(box('[data-testid="bakery-gull"]'), name).toBeDefined();
          for (const [i, l] of left.entries()) {
            expect(
              drawn(all('[data-leftover] svg')[i] as Element).width,
              name,
            ).toBeGreaterThanOrEqual(LEFTOVER - 6);
            if (i > 0)
              expect(l.left, `${name}: leftovers overlap`).toBeGreaterThanOrEqual(
                (left[i - 1] as DOMRect).right,
              );
          }
          const gull = box('[data-testid="bakery-gull"]') as DOMRect;
          if (left.length > 0)
            expect((left.at(-1) as DOMRect).right, name).toBeLessThanOrEqual(gull.left + 4);
        } else if (name.includes('/')) {
          expect(view, name).toBe('line');
          const [a, b] = (name.split(' ')[0] ?? '').split('/').map(Number) as [number, number];
          const sign = document.querySelector('[data-testid="bakery-sign"]');
          expect([sign?.getAttribute('data-a'), sign?.getAttribute('data-b')], name).toEqual([
            `${a}`,
            `${b}`,
          ]);
          // The sign sits before the line's 0, at the counter's left end.
          const zero = document
            .querySelector('[data-whole="0"]')
            ?.getBoundingClientRect() as DOMRect;
          expect((sign as Element).getBoundingClientRect().right, name).toBeLessThan(zero.left);
          expect(document.querySelector('[data-part="long-loaf"]'), name).not.toBeNull();
        } else if (name === 'fair-or-not') {
          expect(document.querySelector('[data-part="oven-loaf"]'), name).not.toBeNull();
        } else if (name === 'wrong' || name === 'missed') {
          expect(view, name).toBe('flat');
          expect(document.querySelector('[data-part="flat-bread"]'), name).not.toBeNull();
        } else {
          expect(view, name).toBe('idle');
        }
      }
    });

    it('with motion the loaf grows from 0 and the leftovers hop to the gull in turn, under a second, ending on the still', async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      const item = anItem('MUL.12.t2', 1);
      const boxes = () =>
        all('[data-part="long-loaf"], [data-leftover]').map((el) => {
          const r = el.getBoundingClientRect();
          return [r.left, r.top, r.width, r.height].map(Math.round).join(',');
        });
      for (const given of [line(2, 4, 5, 4), share(11, 3)]) {
        show(item, { bakery: { given, right: true } });
        await settle('still');
        const still = boxes();
        show(item, { bakery: { given, right: true }, reduced: false });
        for (let i = 0; i < 4; i += 1) await frame();
        const counter = document.querySelector('[data-testid="bakery-counter"]') as Element;
        const motions = counter.getAnimations({ subtree: true }).map((a) => {
          const t = a.effect?.getComputedTiming();
          return { a, start: Number(t?.delay ?? 0), end: Number(t?.endTime ?? 0) };
        });
        expect(motions.length).toBe(given.widget.format === 'equal-share' ? 2 : 1);
        for (const m of motions) expect(m.end).toBeLessThanOrEqual(1000);
        // One at a time.
        const starts = motions.map((m) => m.start).sort((x, y) => x - y);
        for (let i = 1; i < starts.length; i += 1)
          expect(starts[i]).toBeGreaterThan(starts[i - 1] as number);
        for (const m of motions) {
          m.a.pause();
          m.a.currentTime = 300;
        }
        expect(bandMisfits(width, height)).toEqual([]);
        for (const m of motions) m.a.finish();
        await frame();
        expect(boxes(), 'the motion ends on the still picture').toEqual(still);
      }
    });

    it('the summary fits; the oven, the bread and the Storehouse are never clipped, at rest or in motion', async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      for (const motion of [false, true])
        for (const made of [LOAVES, 3, 0]) {
          const what = `summary${motion ? ' in motion' : ''}, ${made} loaves`;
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
                workshop={bakery.id}
                ground={bakeryGround}
              >
                <div className="flex h-full flex-col items-center justify-center gap-8">
                  <div className="flex items-center gap-5">
                    <SpeechBubble say="ui.bakery.done" tail="none" tone="sun" showText />
                    <ReplayButton onPress={() => {}} />
                  </div>
                  <BakeryParade key={what} made={made} />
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
          const parade = document.querySelector<HTMLElement>('[data-testid="bakery-parade"]');
          const p = parade?.getBoundingClientRect();
          const border = 3;
          const pieces = () => [
            ...(parade?.querySelectorAll(
              '[data-testid="bakery-parade-oven"] [data-part="oven"], [data-testid="bakery-parade-bread"] > div > svg, [data-part="storehouse"]',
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
          const loaves = [
            ...(parade?.querySelectorAll('[data-testid="bakery-parade-bread"] > div > svg') ?? []),
          ];
          expect(loaves.length, what).toBe(made);
          for (const c of loaves) {
            expect(drawn(c).height, what).toBeGreaterThanOrEqual(22);
            expect(drawn(c).width, what).toBeGreaterThanOrEqual(40);
          }
          const oven = parade?.querySelector(
            '[data-testid="bakery-parade-oven"] [data-part="oven"]',
          );
          expect(drawn(oven as Element).width, `${what}: the oven`).toBeGreaterThanOrEqual(64);
          const house = parade?.querySelector('[data-part="storehouse"]');
          expect(drawn(house as Element).height, `${what}: the Storehouse`).toBeGreaterThanOrEqual(
            72,
          );
        }
    });
  },
);

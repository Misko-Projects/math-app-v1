// The Market's fit check (#31 W8), in Chromium at the supported viewports: every template the
// Market plays keeps the pier's room; the foot band (beads, the stall's table, the stall, the
// island coins) fits with that template's own accepted answer drawn and ten island coins, never
// touching and never rising into the room; before an answer the table is bare; the held count's
// signs stand apart with a coin over every gap between two of them, its ends wear the room's
// "Buy it for" and "They gave" cards; every coin is drawn 22 px or more; the stall stands at one
// place; the told count ends on the still under 1.5 s; the summary is never clipped and its
// island coins are 40 px or more. Runs in `stories (fit A)` (ci.yml FIT_SPLIT).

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
import { market } from '.';
import { MarketParade } from './MarketParade';
import { MarketBottom, marketGround } from './MarketScene';

let content: AppContent;
let root: Root;
let shown = 0;
const SLACK_PX = 1;
/** The most island coins a request brings: one per planned item, 10 at most. */
const COINS = 10;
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
const tray = (coins: Record<string, number>): ResponseValue => ({
  kind: 'state',
  value: { coins },
});
const change = (price: number, paid: number, coins: Record<string, number>): Given => ({
  widget: {
    format: 'make-change',
    price,
    paid,
    purse: 'unlimited',
    countUpLine: true,
  } as WidgetConfig,
  response: tray(coins),
});
const count = (
  coins: string[],
  bills: number[],
  unit: 'cents' | 'dollars-cents',
  answer: number,
): Given => ({
  widget: {
    format: 'coin-count',
    coins,
    bills,
    arrangement: 'mixed',
    answerUnit: unit,
  } as WidgetConfig,
  response:
    unit === 'cents'
      ? { kind: 'number', value: answer }
      : { kind: 'numbers', values: [Math.floor(answer / 100), answer % 100] },
});
const pay = (target: number, coins: Record<string, number>): Given => ({
  widget: {
    format: 'coin-pay',
    target,
    purse: 'unlimited',
    requireFewest: false,
    mode: 'pay',
    showRunningTotal: true,
  } as WidgetConfig,
  response: tray(coins),
});

function show(
  item: GeneratedItem,
  opts: {
    market?: { given: Given | null; right?: boolean; made?: number; missed?: boolean };
    reduced?: boolean;
  } = {},
) {
  const { answer: _a, ...presented } = item;
  shown += 1;
  const m = opts.market;
  const cue = m?.given && !m.missed ? (m.right ? RIGHT : AGAIN) : null;
  root.render(
    <UiProvider
      ageMode={content.store.graph.skills[item.skillId]?.grade === 'K' ? 'k' : 'g1-up'}
      reducedMotion={opts.reduced ?? true}
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      <PlayItemScreen
        workshop={m ? market.id : undefined}
        ground={m ? marketGround : undefined}
        bottom={
          m ? (
            <MarketBottom
              done={3}
              total={COINS + 4}
              reward={COINS}
              tally={(() => {
                const t = createTrayTally();
                t.set({ lit: m.made ?? COINS - 1 });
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
        progress={{ done: 3, total: COINS + 4 }}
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

/** Waits for the widget and a layout (and the table's width) that holds still for three frames. */
async function settle(what: string) {
  let last = '';
  let same = 0;
  for (let i = 0; i < 240; i += 1) {
    await frame();
    const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
    const widget = stage?.querySelector<HTMLElement>('.ni-widget');
    if (!stage || !widget || widget.querySelector('.ni-widget__loading, [data-judging]')) continue;
    const r = (widget.querySelector(':scope > .ni-widget__work') ?? widget).firstElementChild?.getBoundingClientRect();
    const table = document.querySelector('[data-testid="market-table"]')?.getBoundingClientRect();
    const now = [
      stage.clientWidth,
      stage.clientHeight,
      stage.scrollHeight,
      r?.width,
      r?.height,
      table?.width,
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
  const table = box('[data-testid="market-table"]');
  const stall = box('[data-testid="market-stall"]');
  const coins = box('[data-testid="market-tray"]');
  const room = box('[data-testid="pier-stage"]');
  if (!beads || !table || !stall || !coins) return ['a part of the band is missing'];
  const out: string[] = [];
  if (table.width < 300) out.push(`the table is ${table.width} px wide`);
  if (table.left < beads.right + 8) out.push(`the table (${table.left}) meets the beads`);
  if (table.right > stall.left - 4) out.push(`the table (${table.right}) meets the stall`);
  if (stall.right > coins.left - 4) out.push(`the stall (${stall.right}) meets the tray`);
  if (coins.right > width + SLACK_PX || beads.left < 0) out.push('the band is off the screen');
  if (Math.max(table.bottom, stall.bottom, coins.bottom) > height + SLACK_PX)
    out.push('the band is below the screen');
  if (document.documentElement.scrollWidth > width + SLACK_PX)
    out.push('the band widens the screen');
  if (room && Math.min(table.top, stall.top) < room.bottom - SLACK_PX)
    out.push('the band rises into the room');
  return out;
}

/** The money on the table: inside it, coins 22 px or more, nothing overlapping, signs apart. */
function moneyMisfits(): string[] {
  const out: string[] = [];
  const table = box('[data-testid="market-table"]');
  const held = box('[data-testid="market-count"]') ?? box('[data-testid="market-till"]');
  if (!table) return ['no table'];
  if (held && (held.left < table.left - SLACK_PX || held.right > table.right + SLACK_PX))
    out.push(
      `the money (${held.left}–${held.right}) leaves the table (${table.left}–${table.right})`,
    );
  if (held && (held.top < table.top - SLACK_PX || held.bottom > table.bottom + SLACK_PX))
    out.push('the money rises out of the band');
  for (const c of all('[data-testid="market-table"] [data-money] svg[data-diameter]')) {
    const d = Number((c as SVGElement).dataset.diameter);
    if (d < 22 - 0.01) out.push(`a ${c.getAttribute('data-coin')} is ${d} px`);
  }
  // What a child sees: a coin's drawn felt (not its box, which leaves room for its lift), a sign's frame.
  const pieces = all(
    '[data-testid="market-table"] [data-money], [data-testid="market-table"] [data-sign]',
  )
    .map((e) =>
      (e.hasAttribute('data-money')
        ? e.querySelector('.ni-coin-art__disc circle, .ni-bill-art__note rect')
        : e
      )?.getBoundingClientRect(),
    )
    .filter((r): r is DOMRect => !!r)
    .sort((a, b) => a.left - b.left);
  for (let i = 0; i < pieces.length; i += 1)
    for (let j = i + 1; j < pieces.length; j += 1) {
      const a = pieces[i] as { left: number; right: number; top: number; bottom: number };
      const b = pieces[j] as { left: number; right: number; top: number; bottom: number };
      const overlap =
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
      if (overlap)
        out.push(
          `two pieces overlap: ${[a.left, a.right, a.top, a.bottom].map(Math.round)} and ${[b.left, b.right, b.top, b.bottom].map(Math.round)}`,
        );
    }
  // No coin reaches into the room above the band (the mat and its stitched edge).
  const room = box('[data-testid="pier-stage"]');
  for (const r of pieces)
    if (room && r.top < room.bottom - SLACK_PX)
      out.push(`a coin (top ${r.top}) reaches the room (${room.bottom})`);
  // A held count: no two signs side by side without a coin over the gap between them.
  const signs = all('[data-testid="market-count"] [data-sign]').map((e) =>
    e.getBoundingClientRect(),
  );
  const coinCentres = all('[data-testid="market-count"] [data-count-coin]').map((e) => {
    const r = e.getBoundingClientRect();
    return (r.left + r.right) / 2;
  });
  for (let i = 1; i < signs.length; i += 1) {
    const gapL = (signs[i - 1] as DOMRect).right;
    const gapR = (signs[i] as DOMRect).left;
    if (gapR - gapL < 6) out.push(`signs ${i - 1} and ${i} are ${gapR - gapL} px apart`);
    if (!coinCentres.some((x) => x >= gapL - 1 && x <= gapR + 1))
      out.push(`no coin over the gap between signs ${i - 1} and ${i}`);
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
  'the Market fits its formats at %s (#31 W8)',
  (viewport) => {
    const size = () => viewport.split('x').map(Number) as [number, number];

    it("every template it plays (MON, ADD, MDA) keeps the pier's room, a bare table before an answer, its own answer drawn after", async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      const { graph } = content.store;
      const strands = market.routeStrands ?? [];
      const templates = Object.values(graph.templates)
        .sort((a, b) => a.id.localeCompare(b.id))
        .filter((t) => market.formats.includes(t.format))
        .filter((t) => strands.includes(graph.skills[t.skillId]?.strand as never))
        .filter(
          (t) => viewport === '800x1280' || !fitAllowance(t, viewport as unknown as FitViewport),
        );
      for (const format of market.formats)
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
        // Before an answer: the bare table; no money, no sign, and nothing said.
        show(item, { market: { given: null } });
        await settle(template.id);
        const table = document.querySelector('[data-testid="market-table"]');
        if (table?.getAttribute('data-view') !== 'idle')
          misfit.push('the table is not bare before an answer');
        if (table?.querySelector('[data-money], [data-sign], [data-part="bag"]'))
          misfit.push('the table shows something before an answer');
        if (document.querySelector('[data-testid="market-said"]')?.textContent !== '')
          misfit.push('the market speaks before an answer');
        // After its own accepted answer.
        show(item, {
          market: {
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
          market.id
        )
          misfit.push('not the Market screen');
        if (
          document.querySelector('[data-testid="market-tray"]')?.getAttribute('data-total') !== '10'
        )
          misfit.push('the island coins are not drawn');
        const said = document.querySelector('[data-testid="market-said"]')?.textContent ?? '';
        if (said === '' || /\d/.test(said)) misfit.push(`the market says "${said}"`);
        misfit.push(...bandMisfits(width, height), ...moneyMisfits());
        if (misfit.length > 0)
          failing.push(`${template.id} (${template.format}): ${misfit.join('; ')}`);
      }
      expect(failing, 'templates that do not fit the Market screen').toEqual([]);
      // Island coins are counted: each drawn 22 px or more.
      for (const c of all('[data-testid="market-tray"] [data-set="true"] svg')) {
        expect(drawn(c).height).toBeGreaterThanOrEqual(22);
        expect(drawn(c).width).toBeGreaterThanOrEqual(22);
      }
    });

    it('the stall stands still; the count, the till, the coin and the bag are what they say', async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      const item = anItem('MON.07.t1', 1);
      const states: [string, Given | null, boolean, boolean?][] = [
        ['idle', null, true],
        ['count 5¢ to $1.00, five coins', change(5, 100, { dime: 2, quarter: 3 }), true],
        [
          'count 63¢ to $1.00, pennies first',
          change(63, 100, { penny: 2, dime: 1, quarter: 1 }),
          true,
        ],
        ['count 35¢ to 50¢', change(35, 50, { nickel: 1, dime: 1 }), true],
        ['till: pay $1.10 with a bill', pay(110, { dollar: 1, dime: 1 }), true],
        [
          'till: count 113¢ in cents',
          count(
            [
              'quarter',
              'quarter',
              'quarter',
              'dime',
              'dime',
              'dime',
              'nickel',
              'penny',
              'penny',
              'penny',
            ],
            [],
            'cents',
            113,
          ),
          true,
        ],
        [
          'till: count $1.60 with a bill',
          count(['quarter', 'dime', 'dime', 'dime', 'nickel'], [1], 'dollars-cents', 160),
          true,
        ],
        [
          'story',
          { widget: anItem('MON.03.t1', 1).widget, response: { kind: 'number', value: 1 } },
          true,
        ],
        ['wrong', change(5, 100, { dime: 2 }), false],
        ['missed', change(5, 100, { dime: 2 }), false, true],
      ];
      let stall: string | null = null;
      for (const [name, given, right, missed] of states) {
        show(item, { market: { given, right, missed } });
        await settle(name);
        expect(bandMisfits(width, height), name).toEqual([]);
        expect(moneyMisfits(), name).toEqual([]);
        const s = box('[data-testid="market-stall"]');
        const at = `${Math.round(s?.left ?? -1)},${Math.round(s?.top ?? -1)}`;
        stall ??= at;
        expect(at, `${name}: the stall moved`).toBe(stall);
        const view = document
          .querySelector('[data-testid="market-table"]')
          ?.getAttribute('data-view');
        const texts = all('[data-testid="market-table"] [data-sign]').map((e) => e.textContent);
        // A screen reader can explore the amounts the table shows: exactly its signs, in order.
        const described = document
          .querySelector('[data-testid="market-table"]')
          ?.getAttribute('aria-description');
        expect(described ?? '', name).toBe(texts.join(', '));
        if (name.startsWith('count 5¢')) {
          expect(view, name).toBe('count');
          expect(texts, name).toEqual(['5¢', '15¢', '25¢', '50¢', '75¢', '$1.00']);
          // The ends wear the room's cards: the price as "Buy it for", what was paid as "They gave".
          const css = (sel: string) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const st = getComputedStyle(el);
            return [st.backgroundColor, st.borderTopColor].join(' ');
          };
          expect(css('[data-sign="price"]'), name).toBe(css('.ni-money__tag[data-kind="price"]'));
          expect(css('[data-sign="paid"]'), name).toBe(css('.ni-money__tag[data-kind="paid"]'));
          expect(css('[data-sign="step"]'), name).not.toBe(css('[data-sign="price"]'));
          expect(css('[data-sign="step"]'), name).not.toBe(css('[data-sign="paid"]'));
        } else if (name.startsWith('count 63¢')) {
          expect(texts, name).toEqual(['63¢', '64¢', '65¢', '75¢', '$1.00']);
          expect(
            all('[data-count-coin] [data-money]').map((e) => e.getAttribute('data-money')),
            name,
          ).toEqual(['penny', 'penny', 'dime', 'quarter']);
        } else if (name.startsWith('count 35¢')) {
          expect(texts, name).toEqual(['35¢', '40¢', '50¢']);
        } else if (name.startsWith('till: pay')) {
          expect(view, name).toBe('till');
          expect(texts, name).toEqual(['$1.10']);
          expect(
            all('[data-testid="market-till"] [data-money]').map((e) =>
              e.getAttribute('data-money'),
            ),
            name,
          ).toEqual(['dollar', 'dime']);
        } else if (name.startsWith('till: count 113¢')) {
          expect(texts, name).toEqual(['113¢']);
          expect(all('[data-testid="market-till"] [data-money]').length, name).toBe(10);
        } else if (name.startsWith('till: count $1.60')) {
          expect(texts, name).toEqual(['$1.60']);
        } else if (name === 'story') {
          expect(view, name).toBe('coin');
          expect(document.querySelector('[data-part="stall-coin"]'), name).not.toBeNull();
          expect(texts, name).toEqual([]);
        } else if (name === 'wrong' || name === 'missed') {
          expect(view, name).toBe('bag');
          expect(document.querySelector('[data-part="bag"]'), name).not.toBeNull();
          expect(texts, name).toEqual([]);
        } else {
          expect(view, name).toBe('idle');
        }
      }
    });

    it('with motion the count is told in order, the price first, then each coin and its count, under 1.5 s, ending on the still', async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      const item = anItem('MON.07.t1', 1);
      const given = change(5, 100, { dime: 2, quarter: 3 });
      const boxes = () =>
        all(
          '[data-testid="market-count"] [data-sign], [data-testid="market-count"] [data-count-coin]',
        ).map((el) => {
          const r = el.getBoundingClientRect();
          return [r.left, r.top, r.width, r.height].map(Math.round).join(',');
        });
      show(item, { market: { given, right: true } });
      await settle('still');
      const still = boxes();
      expect(
        document.querySelector('[data-testid="market-table"]')?.getAnimations({ subtree: true })
          .length,
      ).toBe(0);
      show(item, { market: { given, right: true }, reduced: false });
      for (let i = 0; i < 4; i += 1) await frame();
      const table = document.querySelector('[data-testid="market-table"]') as Element;
      const motions = table.getAnimations({ subtree: true }).map((a) => {
        const t = a.effect?.getComputedTiming();
        const el = (a.effect as KeyframeEffect | null)?.target as Element;
        return { a, el, start: Number(t?.delay ?? 0), end: Number(t?.endTime ?? 0) };
      });
      // Five coins and their five counts; the price is there from the start.
      expect(motions.length).toBe(10);
      expect(motions.some((m) => m.el.getAttribute('data-sign') === 'price')).toBe(false);
      for (const m of motions) expect(m.end).toBeLessThan(1500);
      // Left to right: each coin, then the count it reaches, then the next coin.
      const order = [...motions].sort((x, y) => x.start - y.start);
      const lefts = order.map((m) => m.el.getBoundingClientRect().left);
      for (let i = 1; i < lefts.length; i += 1)
        expect(lefts[i]).toBeGreaterThan(lefts[i - 1] as number);
      expect(order[0]?.el.hasAttribute('data-count-coin')).toBe(true);
      expect(order.at(-1)?.el.getAttribute('data-sign')).toBe('paid');
      for (const m of motions) {
        m.a.pause();
        m.a.currentTime = 600;
      }
      expect(bandMisfits(width, height)).toEqual([]);
      for (const m of motions) m.a.finish();
      await frame();
      expect(boxes(), 'the motion ends on the still picture').toEqual(still);
    });

    it('the summary fits; the stall, the island coins and the Storehouse are never clipped, at rest or in motion', async () => {
      const [width, height] = size();
      await page.viewport(width, height);
      for (const motion of [false, true])
        for (const made of [COINS, 3, 0]) {
          const what = `summary${motion ? ' in motion' : ''}, ${made} coins`;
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
                workshop={market.id}
                ground={marketGround}
              >
                <div className="flex h-full flex-col items-center justify-center gap-8">
                  <div className="flex items-center gap-5">
                    <SpeechBubble say="ui.market.done" tail="none" tone="sun" showText />
                    <ReplayButton onPress={() => {}} />
                  </div>
                  <MarketParade key={what} made={made} />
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
          const parade = document.querySelector<HTMLElement>('[data-testid="market-parade"]');
          const p = parade?.getBoundingClientRect();
          const border = 3;
          const coinArt = () => [...(parade?.querySelectorAll('[data-parade-coin] > svg') ?? [])];
          const pieces = () => [
            ...(parade?.querySelectorAll(
              '[data-testid="market-parade-stall"] [data-part="stall"], [data-part="storehouse"]',
            ) ?? []),
            ...coinArt(),
          ];
          const inside = (el: Element) => {
            const r =
              el.getAttribute('data-part') === 'storehouse' || el.closest('[data-parade-coin]')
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
          const coins = coinArt();
          expect(coins.length, what).toBe(made);
          for (const c of coins) {
            expect(drawn(c).height, what).toBeGreaterThanOrEqual(40);
            expect(drawn(c).width, what).toBeGreaterThanOrEqual(40);
          }
          // Each coin apart from the next (a gap of drawn felt between them, never one on another).
          const rects = coins.map((c) => drawn(c));
          for (let i = 1; i < rects.length; i += 1)
            expect((rects[i] as { left: number }).left, what).toBeGreaterThanOrEqual(
              (rects[i - 1] as { right: number }).right - SLACK_PX,
            );
          const stall = parade?.querySelector(
            '[data-testid="market-parade-stall"] [data-part="stall"]',
          );
          expect(drawn(stall as Element).width, `${what}: the stall`).toBeGreaterThanOrEqual(64);
          const house = parade?.querySelector('[data-part="storehouse"]');
          expect(drawn(house as Element).height, `${what}: the Storehouse`).toBeGreaterThanOrEqual(
            72,
          );
        }
    });
  },
);

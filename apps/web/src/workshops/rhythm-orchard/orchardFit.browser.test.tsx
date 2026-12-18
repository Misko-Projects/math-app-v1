// The Rhythm Orchard's fit check (#33 W12), in Chromium at the three supported viewports and in
// BOTH age modes (a kindergartner practises ADD.02 here, and kindergarten mode follows the child,
// not the skill): every template a W12 request focuses on (the ADD and MUL fact-fluency skills'
// number-pad and numeral-pick templates) and its filler (ADD.01.t4), at its first item and the
// smallest and largest it makes, keeps the pier's room exactly, with nothing outside it, no
// scrolling and targets at the mode's size (80 px kindergarten, 64 px grade 1+); the foot band
// (beads, the tree and its basket, the bandstand, the tray) fits, never touching and never rising
// into the room; the band shows no number and says none; the tree waits with one fruit before an
// answer and the fruit is picked after; the bandstand stands at one place; the summary is never
// clipped, at rest or in motion, and its fruit never meets a building. Reviews of other skills
// that a W12 request may hold are number-pad items the pier's own sweep checks in the same room.
//
// Allowances: none of its own. The pier's known touch defects for these templates (MUL.09.t1
// seed 9 and MUL.17.t1 seed 3 at 960 × 600: the number-pad answer at 74.1 px, not exceptions, #268)
// stay named here with the pier's numbers, so the two lists never drift apart; those seeds are
// played here too, and each excuses only the number keys it names (`target ni-number`). Runs in `stories (fit A)` (ci.yml FIT_SPLIT).

import * as engine from '@number-island/engine';
import type {
  GeneratedItem,
  ItemTemplate,
  ResponseValue,
  TemplateId,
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
import {
  isKnownTouchDefect,
  K_FIT_ALLOWANCES,
  type KFitViewport,
  KNOWN_TOUCH_DEFECTS,
} from '../practice-pier/pierKFitAllowlist';
import { rhythmOrchard } from '.';
import { OrchardParade } from './OrchardParade';
import { isOrchardProduct, OrchardBottom, orchardGround } from './OrchardScene';

let content: AppContent;
let root: Root;
let shown = 0;
const SLACK_PX = 1;
const VIEWPORTS = ['960x600', '1280x800', '800x1280'] as const satisfies readonly KFitViewport[];
const MODES = ['k', 'g1-up'] as const satisfies readonly AgeMode[];
const TARGET: Record<AgeMode, number> = { k: 80, 'g1-up': 64 };
/** The longest request W12 plans (G2/G3, 9 fruit) and one more: the widest tray. */
const LONG = payOrder({ fruit: 10 }, isOrchardProduct);
const RIGHT = { kind: 'right', say: 'fb.correct.1' } as const;
const AGAIN = { kind: 'again', say: 'fb.retry' } as const;
/** The filler practice item the planner puts in fluency requests (task 0 sweep). */
const FILLERS = ['ADD.01.t4'];

/**
 * The pier's known touch defects for these templates, with the pier's numbers (#268): not
 * exceptions (06 §4 excuses none), a number-pad follow-up's to fix. A seed listed here may draw its
 * smallest button no more than 1 px under the size recorded; any other under 80 px fails.
 */
const K_KNOWN: Readonly<Record<string, string>> = {
  'MUL.09.t1@960x600 box ni-npw__blank': '9: 74.1',
  'MUL.09.t1@960x600 target ni-number': '9: 74.1',
  'MUL.17.t1@960x600 box ni-npw__blank': '3: 74.1',
  'MUL.17.t1@960x600 target ni-number': '3: 74.1',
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
type Tree = { given: Given | null; right?: boolean; made: number; paid?: number };

function show(item: GeneratedItem, ageMode: AgeMode, tree?: Tree) {
  const { answer: _a, ...presented } = item;
  shown += 1;
  const key = `m${shown}`;
  const cue = tree?.given ? (tree.right ? RIGHT : AGAIN) : null;
  const tally = createTrayTally();
  tally.set({ lit: tree?.made ?? 0 });
  const ledger = createPaidLedger();
  if (tree?.paid !== undefined) ledger.set({ key, unit: tree.paid });
  root.render(
    <UiProvider
      ageMode={ageMode}
      reducedMotion
      narrationText={(k, vars) => planLine(content.narration, k, vars)?.text}
    >
      <PlayItemScreen
        workshop={tree ? rhythmOrchard.id : undefined}
        ground={tree ? orchardGround : undefined}
        bottom={
          tree ? (
            <OrchardBottom
              done={3}
              total={LONG.length}
              order={LONG}
              tally={tally}
              ledger={ledger}
              moment={{
                key,
                cue,
                given: tree.given,
              }}
              beatMs={2000}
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
        progress={{ done: 3, total: LONG.length }}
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
  const tree = box('[data-testid="orchard-moment"]');
  const stand = box('[data-testid="orchard-building"]');
  const tray = box('[data-testid="orchard-tray"]');
  const room = box('[data-testid="pier-stage"]');
  if (!beads || !tree || !stand || !tray) return ['a part of the band is missing'];
  const out: string[] = [];
  if (tree.left < beads.right + 8) out.push(`the tree (${tree.left}) meets the beads`);
  if (tree.right > stand.left - 4) out.push(`the tree (${tree.right}) meets the bandstand`);
  if (stand.right > tray.left - 4) out.push(`the bandstand (${stand.right}) meets the tray`);
  if (stand.width > 50 + SLACK_PX || stand.height > 50 + SLACK_PX)
    out.push(`the bandstand is ${stand.width}x${stand.height} (over 50 px)`);
  if (tray.right > width + SLACK_PX || beads.left < 0) out.push('the band is off the screen');
  if (Math.max(tree.bottom, stand.bottom, tray.bottom) > height + SLACK_PX)
    out.push('the band is below the screen');
  if (document.documentElement.scrollWidth > width + SLACK_PX)
    out.push('the band widens the screen');
  if (room && Math.min(tree.top, stand.top, tray.top) < room.bottom - SLACK_PX)
    out.push(
      `the band rises into the room (tree ${tree.top}, bandstand ${stand.top}, tray ${tray.top}; room ${room.bottom})`,
    );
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

/**
 * The buttons in the room by their first class (`ni-number`, `ni-btn`; `button` without one),
 * each with the smallest shorter side of its kind, px. By kind, so a known defect that names the
 * pad's number keys never excuses another button (#268).
 */
function buttonSizes(stage: HTMLElement): Map<string, number> {
  const out = new Map<string, number>();
  for (const el of stage.querySelectorAll<HTMLElement>('button')) {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    const kind = el.getAttribute('class')?.split(' ')[0] || 'button';
    const px = Math.min(r.width, r.height);
    out.set(kind, Math.min(px, out.get(kind) ?? Number.POSITIVE_INFINITY));
  }
  return out;
}

/** No number, operator or "=" anywhere in the band (the tray's own label counts, and is not drawn). */
function truthMisfits(): string[] {
  const band = document.querySelector('[data-testid="orchard-building"]')?.parentElement;
  const said = [
    band?.textContent ?? '',
    ...[...(band?.querySelectorAll('[aria-label]') ?? [])]
      .filter((e) => e.getAttribute('data-testid') !== 'orchard-tray')
      .map((e) => e.getAttribute('aria-label') ?? ''),
  ].join(' ');
  const out = /[\d=+×÷]/.test(said) ? [`the band says "${said.trim()}"`] : [];
  // One fruit at most in the band outside the tray: never a group.
  const fruit = all('[data-part="tree-fruit"], [data-part="basket-fruit"]').length;
  if (fruit > 1) out.push(`${fruit} fruit outside the tray`);
  return out;
}

/** The templates W12 focuses on: the ADD and MUL fact-fluency skills' W12 formats, and the filler. */
function hosted(): ItemTemplate[] {
  const { graph } = content.store;
  const strands = rhythmOrchard.routeStrands ?? [];
  return Object.values(graph.templates)
    .filter((t) => rhythmOrchard.formats.includes(t.format))
    .filter((t) => {
      const skill = graph.skills[t.skillId];
      return (
        FILLERS.includes(t.id) ||
        (skill?.kind === 'fact-fluency' && strands.includes(skill.strand as never))
      );
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** Of a template's first 40 seeds: seed 1, and the seeds of its smallest and largest item. */
function sizesOf(template: ItemTemplate, also: readonly number[] = []): GeneratedItem[] {
  const items = Array.from({ length: 40 }, (_, i) => engine.generateItem(template, i + 1));
  const weight = (it: GeneratedItem) => JSON.stringify(it.widget).length;
  const sorted = [...items].sort((a, b) => weight(a) - weight(b));
  const picks = [
    items[0],
    sorted[0],
    sorted.at(-1),
    ...also.map((seed) => items[seed - 1]),
  ] as GeneratedItem[];
  return picks.filter((it, i) => it && picks.findIndex((p) => p?.seed === it.seed) === i);
}

/** The seeds the pier records a known touch defect on for this template here (#268): played too. */
const knownSeeds = (id: TemplateId, at: KFitViewport): number[] =>
  KNOWN_TOUCH_DEFECTS.filter(
    (d) => d.template === id && d.viewport === at && d.mode === 'k' && !d.what.startsWith('gap '),
  ).flatMap((d) => Object.keys(d.seeds).map(Number));

/**
 * Whether the pier records this item's buttons of one kind, `px` at their smallest, as a known touch
 * defect in kindergarten mode (`target <kind>`: the number-pad keys, `target ni-number`), at no
 * more than 1 px under its size. Only the kind it names: a Check or Home button stays at 80 px.
 */
const kKnownSmall = (id: TemplateId, seed: number, at: KFitViewport, kind: string, px: number) =>
  isKnownTouchDefect({ viewport: at, mode: 'k', template: id }, seed, `target ${kind}`, px);

describe('the Rhythm Orchard’s allowances (#33 W12)', () => {
  it('names exactly the pier’s known touch defects for its templates, and no allowance', () => {
    const ids = new Set(hosted().map((t) => t.id));
    const fromPier = Object.fromEntries(
      KNOWN_TOUCH_DEFECTS.filter((d) => ids.has(d.template)).map((d) => [
        `${d.template}@${d.viewport} ${d.what}`,
        Object.entries(d.seeds)
          .map(([seed, px]) => `${seed}: ${px}`)
          .join(', '),
      ]),
    );
    expect(fromPier).toEqual(K_KNOWN);
    expect(K_FIT_ALLOWANCES.filter((a) => ids.has(a.template))).toEqual([]);
    for (const t of hosted()) {
      expect(fitAllowance(t, '960x600'), t.id).toBeFalsy();
      expect(fitAllowance(t, '1280x800'), t.id).toBeFalsy();
    }
  });

  it('hosts every ADD and MUL fact-fluency skill', () => {
    const skills = new Set(hosted().map((t) => t.skillId));
    expect([...skills].sort()).toEqual([
      'ADD.01',
      'ADD.02',
      'ADD.06',
      'ADD.14',
      'ADD.22',
      'MUL.09',
      'MUL.17',
    ]);
  });
});

describe.each(VIEWPORTS)('the Rhythm Orchard fits its formats at %s (#33 W12)', (viewport) => {
  const size = () => viewport.split('x').map(Number) as [number, number];

  it.each(MODES)(
    "in age mode %s, every template it focuses on keeps the pier's room at its smallest and largest item; the fruit waits before an answer and is picked after",
    async (ageMode) => {
      const [width, height] = size();
      await page.viewport(width, height);
      const templates = hosted();
      for (const format of rhythmOrchard.formats)
        expect(
          templates.some((t) => t.format === format),
          format,
        ).toBe(true);
      const failing: string[] = [];
      for (const template of templates) {
        const known = ageMode === 'k' ? knownSeeds(template.id, viewport) : [];
        for (const item of sizesOf(template, known)) {
          const what = `${template.id} seed ${item.seed} (${ageMode})`;
          show(item, ageMode);
          const pier = await settle(what);
          const pierRoom = `${pier.clientWidth}x${pier.clientHeight}`;
          const misfit: string[] = roomMisfits(pier);
          for (const [kind, px] of buttonSizes(pier)) {
            if (px >= TARGET[ageMode] - 0.5) continue;
            if (ageMode === 'k' && kKnownSmall(template.id, item.seed, viewport, kind, px))
              continue;
            misfit.push(`a target ${Math.round(px)} px (${kind}, under ${TARGET[ageMode]})`);
          }
          // Before an answer: the one fruit waits on the tree; nothing said.
          show(item, ageMode, { given: null, made: 2 });
          await settle(what);
          const tree = document.querySelector('[data-testid="orchard-moment"]');
          if (
            tree?.getAttribute('data-view') !== 'idle' ||
            !tree.querySelector('[data-part="tree-fruit"]')
          )
            misfit.push('the fruit does not wait on the tree before an answer');
          if (document.querySelector('[data-testid="orchard-said"]')?.textContent !== '')
            misfit.push('the orchard speaks before an answer');
          misfit.push(...truthMisfits());
          // After its own accepted answer that paid unit 3: picked, and the tray's third place set.
          show(item, ageMode, {
            given: { widget: item.widget, response: engine.itemExampleCorrect(item) },
            right: true,
            made: 3,
            paid: 2,
          });
          const stage = await settle(what);
          if (`${stage.clientWidth}x${stage.clientHeight}` !== pierRoom)
            misfit.push(
              `the room is ${stage.clientWidth}x${stage.clientHeight}, the pier's ${pierRoom}`,
            );
          if (
            document.querySelector<HTMLElement>('[data-testid="pier"]')?.dataset.workshop !==
            rhythmOrchard.id
          )
            misfit.push('not the Rhythm Orchard screen');
          if (
            document.querySelector('[data-testid="orchard-moment"]')?.getAttribute('data-view') !==
            'picked'
          )
            misfit.push('no fruit picked after a right answer that paid one');
          if (!document.querySelector('[data-fruit-slot="2"] [data-fruit-piece="set"]'))
            misfit.push("the tray's third place is empty");
          const said = document.querySelector('[data-testid="orchard-said"]')?.textContent ?? '';
          if (said === '' || /\d/.test(said)) misfit.push(`the orchard says "${said}"`);
          misfit.push(...bandMisfits(width, height), ...truthMisfits());
          if (misfit.length > 0) failing.push(`${what} (${template.format}): ${misfit.join('; ')}`);
        }
      }
      expect(failing, 'templates that do not fit the Rhythm Orchard screen').toEqual([]);
      // The fruit is counted: each drawn 22 px or more, in the tray, on the bough and in the basket.
      for (const c of all('[data-fruit-piece="set"] svg, [data-part="basket-fruit"] svg')) {
        expect(drawn(c).height).toBeGreaterThanOrEqual(22);
        expect(drawn(c).width).toBeGreaterThanOrEqual(22);
      }
    },
    300_000,
  );

  it('the bandstand stands still; the tree shows the fruit waiting, picked, or waiting after a wrong try', async () => {
    const [width, height] = size();
    await page.viewport(width, height);
    const template = content.store.graph.templates['ADD.06.t3' as never] as ItemTemplate;
    const item = engine.generateItem(template, 1);
    const given = { widget: item.widget, response: engine.itemExampleCorrect(item) };
    const cases: [string, Tree, string, boolean, string][] = [
      ['idle', { given: null, made: 0 }, 'idle', true, ''],
      [
        'right, picked',
        { given, right: true, made: 1, paid: 0 },
        'picked',
        false,
        'You got a fruit!',
      ],
      ['wrong', { given, made: 2 }, 'waiting', true, 'The fruit is here. Try again!'],
      [
        'full tray, right that paid nothing',
        { given, right: true, made: LONG.length },
        'idle',
        false,
        '',
      ],
      ['full tray, wrong', { given, made: LONG.length }, 'idle', false, ''],
    ];
    let spot: string | null = null;
    for (const mode of MODES)
      for (const [what, tree, view, onBough, line] of cases) {
        show(item, mode, tree);
        await settle(what);
        expect(
          document.querySelector('[data-testid="orchard-moment"]')?.getAttribute('data-view'),
          what,
        ).toBe(view);
        expect(!!document.querySelector('[data-part="tree-fruit"]'), what).toBe(onBough);
        expect(document.querySelector('[data-testid="orchard-said"]')?.textContent, what).toBe(
          line,
        );
        for (const f of all(
          '[data-part="tree-fruit"] > span > svg, [data-part="basket-fruit"] svg',
        ))
          expect(drawn(f).height, `${what}: the fruit's size`).toBeGreaterThanOrEqual(22);
        const t = box('[data-testid="orchard-building"]');
        const here = `${Math.round(t?.left ?? -1)},${Math.round(t?.top ?? -1)}`;
        spot ??= here;
        expect(here, `${what}: the bandstand moved`).toBe(spot);
        expect(bandMisfits(width, height), what).toEqual([]);
        expect(truthMisfits(), what).toEqual([]);
      }
  });

  it('the summary fits; the tree, the bandstand, the fruit and the Storehouse are never clipped and never meet, at rest or in motion', async () => {
    const [width, height] = size();
    await page.viewport(width, height);
    for (const motion of [false, true])
      for (const picked of [10, 9, 7, 1, 0]) {
        const what = `summary${motion ? ' in motion' : ''}, ${picked} fruit`;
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
              workshop={rhythmOrchard.id}
              ground={orchardGround}
            >
              <div className="flex h-full flex-col items-center justify-center gap-8">
                <div className="flex items-center gap-5">
                  <SpeechBubble say="ui.orchard.done" tail="none" tone="sun" showText />
                  <ReplayButton onPress={() => {}} />
                </div>
                <OrchardParade key={what} picked={picked} />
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
        const parade = document.querySelector<HTMLElement>('[data-testid="orchard-parade"]');
        const p = parade?.getBoundingClientRect();
        const border = 3;
        const pieceArt = () => [...(parade?.querySelectorAll('[data-parade-piece] svg') ?? [])];
        const buildings = () =>
          [
            parade?.querySelector('[data-part="tree"]'),
            parade?.querySelector('[data-part="bandstand"]'),
            parade?.querySelector('[data-part="storehouse"]'),
          ] as Element[];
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
          for (const m of [...buildings(), ...pieceArt()])
            expect(inside(m), `${what} at ${t}: clipped`).toBe(true);
          const bs = buildings().map((b) => drawn(b));
          for (const [i, c] of pieceArt().entries()) {
            const r = drawn(c);
            for (const b of bs) {
              const overlap =
                Math.min(r.right, b.right) - Math.max(r.left, b.left) > SLACK_PX &&
                Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > SLACK_PX;
              expect(overlap, `${what} at ${t}: fruit ${i} meets a building`).toBe(false);
            }
          }
        }
        for (const a of motions) a.finish();
        expect(document.body.scrollWidth, what).toBeLessThanOrEqual(width + SLACK_PX);
        expect(document.body.scrollHeight, what).toBeLessThanOrEqual(height + SLACK_PX);
        expect(all('[data-parade-piece="fruit"]').length, what).toBe(picked);
        for (const c of pieceArt()) expect(drawn(c).height, what).toBeGreaterThanOrEqual(22);
        expect(/\d/.test(parade?.textContent ?? ''), what).toBe(false);
      }
  });
});

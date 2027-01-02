// The fit harness (#12, #260): renders one item in the Practice Pier's real play screen and measures
// whether it fits the workshop area. `pierFit.browser.test.tsx` (the landscape and kindergarten
// sweeps and their focused cases) and `pierPortraitFit.browser.test.tsx` (the portrait sweep) use
// it; a widget's own browser test can too. Test-only: nothing in the app imports it.
//
// Usage, in a `*.browser.test.tsx` file (the `web-fit` Vitest project runs every such file in
// Chromium; CI splits it by test name, see ci.yml FIT_SPLIT, FIT_K and FIT_PORTRAIT):
//
//   import { renderCase, setupFitHarness, kindsOf, findings } from '../practice-pier/pierFitHarness';
//   setupFitHarness(); // once, at the top level: loads the content, the fonts and a React root
//
//   it('MDA.07.t1 seed 4 fits in portrait', async () => {
//     const { m } = await renderCase({ template: 'MDA.07.t1', seed: 4, mode: 'g1-up', viewport: '800x1280' });
//     expect(findings(m)).toEqual([]); // or kindsOf(m) for the kinds alone
//   });
//
// - `renderCase` renders one template, seed and age mode at a viewport and returns the item and its
//   `FitMeasurement`: the five conditions measured separately (scroll width, scroll height, nested
//   scrolling, controls outside the room, pieces under their floor) plus the legibility bars
//   (`small`), each with its pixel value, all within the 1 px slack (SLACK_PX), and Check's laid-out
//   bounds compared with its painted edge in the same frame (`check`).
// - Scenarios: `checkFullMat` (the mat after the caller's fill, e.g. `tapUntilDisabled`),
//   `checkAfterMiss` (the longest hint line after a wrong try, the widget keeping its state) and
//   `checkRotation` (landscape to portrait and back with a partial answer: the typed input, focus
//   and the mat must survive). Each returns its measurements and the problems found.
// - `takeStyleConflictWarnings()`: React's "conflicting style property during rerender" warnings
//   (`gap` with `columnGap`) seen since the last call, which forgets them; a check of its own.
// - `VITE_FIT_MEASURE=1` makes `emitMeasurement` print one `FITMEASURE {json}` line per case
//   (template, seed, mode, viewport, each condition in px, the Check comparison); the portrait sweep
//   emits every case it plays. `VITE_FIT_CASES=MDA.07.t1@4,MEA.13.t1@2` plays only those
//   template-and-seed pairs in the sweeps that honour it.

import * as engine from '@number-island/engine';
import type {
  GeneratedItem,
  ItemTemplate,
  ResponseValue,
  StimulusSpec,
} from '@number-island/shared';
import { type AgeMode, IconButton, icons, planLine, UiProvider } from '@number-island/ui';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, beforeAll } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { type AppContent, loadContent } from '@/app/boot/content';
// The app's own faces, as `main.tsx` loads them: without them the layout is measured in whatever
// fallback fonts the machine has, and differs from machine to machine.
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@/styles.css';
import { CargoRow } from '@/placement/CargoArt';
import { brickFactory } from '../brick-factory';
import { FactoryBottom, factoryGround } from '../brick-factory/FactoryScene';
import { lanternGrove } from '../lantern-grove';
import { groveDressing } from '../lantern-grove/dressing';
import { createGroveTally, GroveBottom, groveGround } from '../lantern-grove/GroveScene';
import { PlayItemScreen, type SpokenLine } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { roadCrew } from '../road-crew';
import { RoadCrewBottom, roadGround } from '../road-crew/RoadCrewScene';
import { tenBoatDock } from '../ten-boat-dock';
import { DockBottom, dockGround } from '../ten-boat-dock/DockScene';
import { treasureBeach } from '../treasure-beach';
import { BeachBottom, beachGround } from '../treasure-beach/BeachScene';
import { LEGIBILITY_BARS, type LegibilityBar } from './pierFitAllowlist';
import { type FitKind, PORTRAIT_FIT_KINDS } from './pierPortraitFitTracking';

/**
 * The seeds the check plays for every template: the first one by default. `VITE_FIT_SEEDS=2,3,4`
 * plays those instead; CI runs seeds 1 to 9 across its `stories` jobs (ci.yml), so a template
 * that fits its first item but not others is caught (#35).
 */
export const SEEDS = ((import.meta.env.VITE_FIT_SEEDS as string | undefined) ?? '1')
  .split(',')
  .map(Number);
/**
 * While working on a widget: `VITE_FIT_ONLY=number-pad,dot-flash` checks only those formats (or
 * template ids: `VITE_FIT_ONLY=TIM.03.t2,MON.07.t1`).
 */
export const ONLY: string[] | undefined = (() => {
  // Empty (CI's portrait step sets it so): no filter.
  const raw = import.meta.env.VITE_FIT_ONLY as string | undefined;
  return raw ? raw.split(',') : undefined;
})();
/** `VITE_FIT_SHOTS=ADD.01.t4,…` saves a screenshot of those templates beside this file. */
export const SHOTS = (import.meta.env.VITE_FIT_SHOTS as string | undefined)?.split(',') ?? [];
/** #17 slice 7a's big-number rows: up to six digits, grouped (the Brick Factory plays them). */
export const BIG_NUMBER_ROWS = /^(PV\.2[0-3]|MDA\.23)\./;
/** Rounding: a box may read a fraction of a pixel past its container. */
export const SLACK_PX = 1;
/** Frames with the same measurements before a layout counts as settled. */
export const SETTLED_FRAMES = 3;
export const SETTLE_LIMIT_FRAMES = 240;

/** A registered widget showed its fallback: it failed to load or render, so nothing was checked. */
export const FALLBACK = 'the widget did not render (fallback)';

export const CONTROLS =
  'button, input, select, textarea, [role="button"], [role="slider"], [tabindex="0"]';

/**
 * The widest row the Ten-Boat Dock draws: ten and some built wrong on a rekenrek of 9 + 10, so nine
 * aboard, one seat empty and ten waiting on the pier.
 */
export const WIDEST_BOAT = {
  widget: {
    format: 'rekenrek',
    rows: 2,
    preset: [0, 0],
    mode: 'make-ten',
    target: 20,
    rowRule: 'fill-top-first',
    thenAsk: null,
  },
  response: { kind: 'state', value: { rows: [9, 10] } },
} as const satisfies NonNullable<SceneMoment['given']>;

/** A grove tally with this many lanterns lit. */
export const groveTally = (lit: number) => {
  const tally = createGroveTally();
  tally.set({ lit });
  return tally;
};

export let content: AppContent;
export let host: HTMLDivElement;
export let root: Root;
/**
 * The key of the item on screen (a new item takes the next), and what the screen's Check sent
 * (`onResponse`), oldest first.
 */
export const fitState: { shown: number; responses: ResponseValue[] } = { shown: 0, responses: [] };

/** Registers the harness's setup: once, at the top level of a test file. */
export function setupFitHarness(): void {
  beforeAll(async () => {
    watchStyleConflicts();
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
    host = document.createElement('div');
    host.style.height = '100%';
    document.body.append(host);
    root = createRoot(host);
    // Every declared face, before the first measurement: a face is fetched when it is first used,
    // and a layout measured in its fallback is not the layout a child sees (a slow runner would
    // otherwise measure the first widget that uses a face before the face arrives).
    await Promise.all([...document.fonts].map((face) => face.load().catch(() => undefined)));
    await document.fonts.ready;
  });

  afterAll(() => {
    root.unmount();
    host.remove();
  });
}

export const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/**
 * The feedback state to show an item in: the look-again cue with a line, a hint's picture, or the
 * right-answer screen (`right`: the item locked, "next" in the header).
 */
export interface FeedbackState {
  right?: boolean;
  line?: SpokenLine;
  picture?: StimulusSpec;
}

export function show(
  item: GeneratedItem,
  ageMode: AgeMode,
  feedback: FeedbackState = {},
  /** In Road Crew's screen, with this many stones made. */
  roadCrewStones?: number,
  /** The same item on screen again (the feedback flow after a Check): the widget keeps its state. */
  again = false,
  /** In the placement adventure's screen (#26): its box row of this many, its "not yet" key. */
  placementBoxes?: number,
  /** In Lantern Grove's screen (#27 W2): its ground, its dressing and a string of this many lanterns. */
  groveLanterns?: number,
  /** In the Ten-Boat Dock's screen (#28 W3): this many plank places, the widest boat row. */
  dockPlanks?: number,
  /** In Treasure Beach's screen (#28 W4): this many gem places and what the dig shows. */
  beach?: { gems: number; given: SceneMoment['given'] },
  /** In the Brick Factory's screen (#29 W5): this many brick places, what the kiln's place shows. */
  factory?: { bricks: number; given: SceneMoment['given']; right?: boolean },
) {
  const { answer: _answer, ...presented } = item;
  if (!again) fitState.shown += 1;
  root.render(
    <UiProvider
      ageMode={ageMode}
      reducedMotion
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      <PlayItemScreen
        workshop={
          factory !== undefined
            ? brickFactory.id
            : beach !== undefined
              ? treasureBeach.id
              : dockPlanks !== undefined
                ? tenBoatDock.id
                : groveLanterns !== undefined
                  ? lanternGrove.id
                  : roadCrewStones === undefined
                    ? undefined
                    : roadCrew.id
        }
        ground={
          factory !== undefined
            ? factoryGround
            : beach !== undefined
              ? beachGround
              : dockPlanks !== undefined
                ? dockGround
                : groveLanterns !== undefined
                  ? groveGround
                  : roadCrewStones === undefined
                    ? undefined
                    : roadGround
        }
        dressing={groveLanterns === undefined ? undefined : groveDressing}
        bottom={
          factory !== undefined ? (
            <FactoryBottom
              done={3}
              total={factory.bricks + 4}
              reward={factory.bricks}
              tally={groveTally(factory.bricks - 1)}
              moment={{
                key: fitState.shown,
                cue: factory.given
                  ? factory.right
                    ? { kind: 'right', say: 'fb.correct.1' }
                    : { kind: 'again', say: 'fb.retry' }
                  : null,
                given: factory.given,
              }}
            />
          ) : beach !== undefined ? (
            <BeachBottom
              done={3}
              total={beach.gems + 4}
              reward={beach.gems}
              tally={groveTally(beach.gems - 1)}
              moment={{
                key: fitState.shown,
                cue: beach.given ? { kind: 'again', say: 'fb.retry' } : null,
                given: beach.given,
              }}
            />
          ) : dockPlanks !== undefined ? (
            <DockBottom
              done={3}
              total={dockPlanks + 4}
              reward={dockPlanks}
              tally={groveTally(dockPlanks - 2)}
              moment={{
                key: fitState.shown,
                cue: { kind: 'again', say: 'fb.retry' },
                given: WIDEST_BOAT,
              }}
            />
          ) : groveLanterns !== undefined ? (
            <GroveBottom
              done={3}
              total={groveLanterns + 4}
              reward={groveLanterns}
              tally={groveTally(groveLanterns - 2)}
              moment={{
                key: fitState.shown,
                phase: 'answer',
                cue: null,
                given: null,
                question: { templateId: item.templateId, widget: item.widget },
              }}
            />
          ) : placementBoxes !== undefined ? (
            <CargoRow done={Math.floor(placementBoxes / 2)} total={placementBoxes} />
          ) : roadCrewStones === undefined ? undefined : (
            <RoadCrewBottom
              done={0}
              total={5}
              reward={roadCrewStones}
              tally={groveTally(roadCrewStones)}
              moment={{ key: fitState.shown, cue: null }}
            />
          )
        }
        action={
          placementBoxes === undefined ? undefined : (
            <IconButton
              label="ui.placement.skip"
              icon={<icons.SproutIcon tone="navy" />}
              tone="wood"
              speak="never"
              caption={false}
              data={{ 'data-placement-skip': 'true' }}
            />
          )
        }
        item={presented}
        tier={item.tier}
        itemKey={fitState.shown}
        phase={feedback.right ? 'feedback' : 'answer'}
        cue={
          feedback.right
            ? { kind: 'right', say: 'fb.correct.1' }
            : feedback.line
              ? { kind: 'again', say: feedback.line.say }
              : null
        }
        line={feedback.line ?? null}
        picture={feedback.picture ?? null}
        progress={{ done: 0, total: 5 }}
        onLeave={() => {}}
        onNext={() => {}}
        onHint={placementBoxes === undefined ? () => {} : undefined}
        onReplayPrompt={() => {}}
        onClosePicture={() => {}}
        onResponse={(r) => {
          fitState.responses.push(r);
        }}
        onInteract={() => {}}
      />
    </UiProvider>,
  );
}

/** An edge box in window coordinates. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const boxOf = (r: DOMRect): Box => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
const round1 = (px: number) => Math.round(px * 10) / 10;

/** The room: the stage's padding box, where the widget lays out (the felt mat inside the ring). */
function roomOf(stage: HTMLElement): Box {
  const box = stage.getBoundingClientRect();
  return {
    left: box.left + stage.clientLeft,
    top: box.top + stage.clientTop,
    right: box.left + stage.clientLeft + stage.clientWidth,
    bottom: box.top + stage.clientTop + stage.clientHeight,
  };
}

/** How far a box reaches past another, the most of its four sides (≤ 0 inside). */
const beyond = (r: Box, area: Box) =>
  Math.max(area.left - r.left, area.top - r.top, r.right - area.right, r.bottom - area.bottom);

/**
 * What of an element is painted: its border box (or `rect`, such as its text's own box) clipped
 * by every ancestor that clips its content (any `overflow` but visible, or `contain: paint`) and
 * by the window. Null when nothing is.
 * (An ancestor's clip is its padding box. Out-of-flow escapes, such as a fixed child of a
 * non-transformed ancestor, are not modelled: no control in a widget is fixed.)
 */
export function paintedBox(el: Element, rect: DOMRect = el.getBoundingClientRect()): Box | null {
  const box = boxOf(rect);
  for (let a = el.parentElement; a; a = a.parentElement) {
    const cs = getComputedStyle(a);
    const paint = /paint|strict|content/.test(cs.contain);
    const clipX = paint || cs.overflowX !== 'visible';
    const clipY = paint || cs.overflowY !== 'visible';
    if (!clipX && !clipY) continue;
    const clip = roomOf(a);
    if (clipX) {
      box.left = Math.max(box.left, clip.left);
      box.right = Math.min(box.right, clip.right);
    }
    if (clipY) {
      box.top = Math.max(box.top, clip.top);
      box.bottom = Math.min(box.bottom, clip.bottom);
    }
  }
  box.left = Math.max(box.left, 0);
  box.top = Math.max(box.top, 0);
  box.right = Math.min(box.right, window.innerWidth);
  box.bottom = Math.min(box.bottom, window.innerHeight);
  return box.right - box.left > 0.5 && box.bottom - box.top > 0.5 ? box : null;
}

/** Check's laid-out bounds against its painted edge, read in one frame (#260). */
export interface CheckEdge {
  /** The border box as laid out. */
  bounds: Box;
  /** What of it is painted (`paintedBox`), or null when none of it is. */
  painted: Box | null;
  /** How far the painted edge falls short of the bounds, the most of the four sides, px. */
  clippedPx: number;
  /** How far the bounds reach past the room, px (≤ 0: inside). */
  beyondRoomPx: number;
  /** The stage's scroll offset in the same frame (a scrolled stage moves Check, not the room). */
  scrollTop: number;
  scrollLeft: number;
  /** A press at the painted centre reaches Check (nothing lies over it). */
  hit: boolean;
}

/** The Check button the child presses, as drawn now: the most clipped one when a widget has two. */
export function checkEdge(stage: HTMLElement): CheckEdge | null {
  const room = roomOf(stage);
  let worst: CheckEdge | null = null;
  for (const el of stage.querySelectorAll<HTMLElement>('.ni-check')) {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1 || getComputedStyle(el).visibility === 'hidden') continue;
    const bounds = boxOf(r);
    const painted = paintedBox(el);
    const clippedPx = painted
      ? Math.max(
          painted.left - bounds.left,
          painted.top - bounds.top,
          bounds.right - painted.right,
          bounds.bottom - painted.bottom,
        )
      : Math.max(r.width, r.height);
    const at = painted
      ? document.elementFromPoint(
          (painted.left + painted.right) / 2,
          (painted.top + painted.bottom) / 2,
        )
      : null;
    const edge: CheckEdge = {
      bounds,
      painted,
      clippedPx: round1(clippedPx),
      beyondRoomPx: round1(beyond(bounds, room)),
      scrollTop: stage.scrollTop,
      scrollLeft: stage.scrollLeft,
      hit: at !== null && el.contains(at),
    };
    if (!worst || edge.clippedPx > worst.clippedPx) worst = edge;
  }
  return worst;
}

/** The layout half of a measurement: what needs no item to read (`measureLayout`). */
export interface LayoutMeasurement {
  /** Content wider than the room, the stage's or the page's, px over (0 within SLACK_PX). */
  scrollWidth: number;
  /** Content taller than the room, the stage's or the page's, px over (0 within SLACK_PX). */
  scrollHeight: number;
  /** Of those, the page's own overflow (the document scrolls), px over each way. */
  page: { width: number; height: number };
  /** A part inside the stage that scrolls (its own overflow, px, and its class), or null. */
  nested: { px: number; where: string } | null;
  /**
   * The controls beyond the room: the furthest, px (0 within SLACK_PX), and their names. Check
   * counts by its painted edge too: a Check clipped inside the room is not all there.
   */
  outside: { px: number; controls: string[] };
  /** The widget said it drew its pieces under their floor (`data-fits="false"`). */
  shrunk: boolean;
  check: CheckEdge | null;
}

const over = (px: number) => (px > SLACK_PX ? round1(px) : 0);

/** A control's name in a finding: its accessible name or text, else its first class. */
function controlName(el: HTMLElement): string {
  const name = el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '';
  return (name || el.getAttribute('class')?.split(' ')[0] || el.tagName.toLowerCase()).slice(0, 40);
}

/** The five layout conditions on the stage as laid out now, all read in this frame. */
export function measureLayout(stage: HTMLElement): LayoutMeasurement {
  const doc = document.scrollingElement ?? document.documentElement;
  const page = {
    width: over(doc.scrollWidth - doc.clientWidth),
    height: over(doc.scrollHeight - doc.clientHeight),
  };
  const scrollWidth = Math.max(over(stage.scrollWidth - stage.clientWidth), page.width);
  const scrollHeight = Math.max(over(stage.scrollHeight - stage.clientHeight), page.height);
  const area = roomOf(stage);
  let outsidePx = 0;
  const controls: string[] = [];
  for (const el of stage.querySelectorAll<HTMLElement>(CONTROLS)) {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    const by = beyond(boxOf(r), area);
    if (by > SLACK_PX) {
      outsidePx = Math.max(outsidePx, by);
      controls.push(controlName(el));
    }
  }
  const check = checkEdge(stage);
  if (check && check.clippedPx > SLACK_PX && check.clippedPx > outsidePx) {
    outsidePx = check.clippedPx;
    if (!controls.includes('Check')) controls.push('Check (clipped)');
  }
  let nested: LayoutMeasurement['nested'] = null;
  for (const el of stage.querySelectorAll<HTMLElement>('*')) {
    const tall = el.scrollHeight - el.clientHeight;
    const wide = el.scrollWidth - el.clientWidth;
    if (tall <= SLACK_PX && wide <= SLACK_PX) continue;
    const cs = getComputedStyle(el);
    const scrolls = (v: string) => v === 'auto' || v === 'scroll';
    const px = Math.max(scrolls(cs.overflowY) ? tall : 0, scrolls(cs.overflowX) ? wide : 0);
    if (px > SLACK_PX) {
      nested = { px: round1(px), where: el.className || el.tagName.toLowerCase() };
      break;
    }
  }
  return {
    scrollWidth,
    scrollHeight,
    page,
    nested,
    outside: { px: over(outsidePx), controls },
    shrunk: stage.querySelector('[data-fits="false"]') !== null,
    check,
  };
}

/** What does not fit in the stage as laid out now; empty when everything does. */
export function misfits(stage: HTMLElement): string[] {
  const m = measureLayout(stage);
  const found: string[] = [];
  const px = (n: number) => Math.round(n);
  if (m.scrollHeight > 0) found.push(`${px(m.scrollHeight)} px too tall`);
  if (m.scrollWidth > 0) found.push(`${px(m.scrollWidth)} px too wide`);
  if (m.outside.px > 0) found.push(`a control ${px(m.outside.px)} px outside the area`);
  // A widget that shrank its pieces under the size a child can count says so (base-ten-build).
  if (m.shrunk) found.push('pieces drawn under their floor');
  if (m.nested) found.push(`a scrolling part inside (${m.nested.where})`);
  return found;
}

/** The stage once the item's widget has rendered and its layout has settled; null: the fallback. */
export async function settle(templateId: string): Promise<HTMLElement | null> {
  let last = '';
  let same = 0;
  for (let i = 0; i < SETTLE_LIMIT_FRAMES; i += 1) {
    await frame();
    const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
    const widget = stage?.querySelector<HTMLElement>('.ni-widget');
    // Loading, or a widget still choosing its layout (number-pad `data-judging`): not yet.
    if (!stage || !widget || widget.querySelector('.ni-widget__loading, [data-judging]')) {
      continue;
    }
    const r = widget.firstElementChild?.getBoundingClientRect();
    const now = [
      stage.scrollHeight,
      stage.scrollWidth,
      r?.width,
      r?.height,
      r?.top,
      window.innerWidth,
    ].join();
    same = now === last ? same + 1 : 0;
    last = now;
    if (same >= SETTLED_FRAMES && document.fonts.status === 'loading') {
      // A face still on its way: measure again once it is in.
      await document.fonts.ready;
      same = 0;
      continue;
    }
    if (same >= SETTLED_FRAMES) {
      // Only registered formats get here: the fallback means the widget failed to load or render.
      return widget.querySelector('.ni-placeholder') ? null : stage;
    }
  }
  throw new Error(`${templateId}: the layout did not settle`);
}

/** Waits for the item's widget and a settled layout, then says what does not fit. */
export async function measure(templateId: string): Promise<string[]> {
  const stage = await settle(templateId);
  return stage ? misfits(stage) : [FALLBACK];
}

/** The stage's room and the size of each part of the widget's root (in a failure's message). */
export function describeParts(): string {
  const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
  const root = stage?.querySelector<HTMLElement>('.ni-widget')?.firstElementChild;
  if (!stage || !(root instanceof HTMLElement)) return 'no widget';
  const size = (el: Element) => {
    const r = el.getBoundingClientRect();
    return `${Math.round(r.width)}x${Math.round(r.height)}`;
  };
  const parts = [...root.children].map((el) => `${el.className.split(' ')[0]} ${size(el)}`);
  const cs = getComputedStyle(stage);
  const room = `${stage.clientWidth - 2 * Number.parseFloat(cs.paddingLeft)}x${stage.clientHeight - 2 * Number.parseFloat(cs.paddingTop)}`;
  return `room ${room}; root ${size(root)} ${JSON.stringify(root.dataset)}; ${parts.join(', ')}`;
}

export const ageModeOf = (template: ItemTemplate): AgeMode =>
  content.store.graph.skills[template.skillId]?.grade === 'K' ? 'k' : 'g1-up';

/** The longest line the feedback flow can put in the bubble for an item: a hint or a solution step. */
export function longestLine(item: GeneratedItem): SpokenLine | undefined {
  const lines: SpokenLine[] = [
    ...item.hints
      .filter((h) => h.level >= 2 && h.level <= 4)
      .map((h) => ({ say: h.say, vars: h.vars })),
    ...engine.itemSolution(item).map((s) => ({ say: s.say, vars: s.vars })),
    { say: `fb.${item.format}.retry` },
    { say: 'fb.retry' },
    { say: 'fb.reveal' },
  ];
  const length = (l: SpokenLine) => planLine(content.narration, l.say, l.vars)?.text.length ?? 0;
  return lines.sort((a, b) => length(b) - length(a))[0];
}

/**
 * An estimation item: a scattered picture of more than 20 things (counting draws at most 20), or
 * one whose answer is a range (number-pad, dot-flash) or a pick on a number line (numeral-pick).
 * Its dots are drawn not to be counted, so `counted` does not apply.
 */
export function isEstimate(item: GeneratedItem): boolean {
  const w = item.widget;
  const pic = 'stimulus' in w ? w.stimulus : undefined;
  const many =
    pic?.kind === 'dots'
      ? pic.arrangement === 'scatter' && pic.groups.reduce((a, b) => a + b, 0)
      : pic?.kind === 'objects' && pic.set.layout === 'scatter' && pic.set.count;
  if (many === false || many === undefined || many === 0) return false;
  const ranged = item.answer.kind === 'number' && (item.answer.tolerance ?? 0) > 0;
  const onLine =
    w.format === 'numeral-pick' && w.options.every((o) => o.stimulus?.kind === 'number-line');
  return many > 20 || ranged || (w.format === 'dot-flash' && w.estimate !== undefined) || onLine;
}

/**
 * The counted bar of a thing on an order card, by the card's picture (05 §11): a counter in a
 * ten-frame cell 20 px (a frame is read by its rows of five); a set whose sizes vary on purpose
 * (compare.sets conflict: compare by number, not size) 16 px; anything else the counted bar.
 */
export function cardCountedBar(item: GeneratedItem, el: Element): number {
  const w = item.widget;
  const id = el.closest('[data-card], [data-placed]');
  if (w.format !== 'order' || !id) return LEGIBILITY_BARS.counted;
  const cardId = id.getAttribute('data-card') ?? id.getAttribute('data-placed');
  const spec = w.items.find((it) => it.id === cardId)?.stimulus;
  if (spec?.kind === 'ten-frame') return 20;
  if (spec?.kind === 'dots' && spec.arrangement.includes('frame')) return 20;
  if (spec?.kind === 'objects') {
    if (spec.set.layout === 'ten-frame' || spec.set.layout === 'double-ten-frame') return 20;
    if (spec.set.sizeVaries) return 16;
  }
  return LEGIBILITY_BARS.counted;
}

/**
 * An array beside a sentence that itself writes both its factors (a multiplication strategy,
 * "7 × 6 = 5 × 6 + 2 × 6"): the array models the product, the count is in the sentence, so its
 * dots are not counted things.
 */
export function isFactorModel(item: GeneratedItem): boolean {
  const w = item.widget;
  if (w.format !== 'number-pad' || w.stimulus.kind !== 'array') return false;
  const { rows, cols } = w.stimulus;
  const toks = w.expression?.tokens ?? [];
  return toks.some((t, i) => {
    const a = toks[i - 1];
    const b = toks[i + 1];
    return (
      t.t === 'op' &&
      t.v === '×' &&
      a?.t === 'num' &&
      b?.t === 'num' &&
      ((a.v === rows && b.v === cols) || (a.v === cols && b.v === rows))
    );
  });
}

/**
 * Base-ten pieces the child counts as pieces: on a number-pad screen whose sentence writes no
 * number, or on an order card with no numeral (a sentence or card numeral gives the count).
 */
export function piecesCounted(item: GeneratedItem): boolean {
  const w = item.widget;
  if (w.format === 'number-pad') {
    return (
      w.stimulus.kind === 'base-ten' && !(w.expression?.tokens ?? []).some((t) => t.t === 'num')
    );
  }
  return (
    w.format === 'order' && w.items.some((it) => it.stimulus?.kind === 'base-ten' && !it.label)
  );
}

/**
 * Counted base-ten pieces on a number-pad screen are drawn in the layout that draws them largest:
 * the pad publishes what each layout it judged drew them at (`data-judged`, counted px: a rod at
 * 9 px wide and 6 px from the next counts as 22), and the drawn picture must be the best of them.
 * Null when it is (or nothing was judged).
 */
export function piecesBelowBest(stage: HTMLElement, item: GeneratedItem): string | null {
  if (item.widget.format !== 'number-pad' || !piecesCounted(item)) return null;
  const judged = stage.querySelector<HTMLElement>('[data-judged]')?.dataset.judged;
  if (!judged) return null;
  const best = Math.max(
    ...judged
      .split(';')
      .filter(Boolean)
      .map((s) => Number(s.split(':')[1])),
  );
  const rods = [...stage.querySelectorAll<HTMLElement>('.ni-baseten__block--rod')]
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 0.5);
  let drawn = Number.POSITIVE_INFINITY;
  rods.forEach((r, i) => {
    drawn = Math.min(drawn, (r.width * LEGIBILITY_BARS.counted) / LEGIBILITY_BARS.rod);
    const prev = rods[i - 1];
    if (prev && Math.abs(prev.top - r.top) < 2) {
      drawn = Math.min(
        drawn,
        ((r.left - prev.right) * LEGIBILITY_BARS.counted) / LEGIBILITY_BARS.rodGap,
      );
    }
  });
  if (!Number.isFinite(best) || !Number.isFinite(drawn) || drawn >= best - 0.5) return null;
  return `base-ten pieces drawn at ${drawn.toFixed(1)} counted px, a judged layout drew them at ${best.toFixed(1)} (${judged})`;
}

/**
 * A control's target side: the smaller side of its box, or of a larger hit area it carries (a
 * child drawn round a small picture so a finger can take it, equal-share's `.ni-esw__hit`). The
 * hit area counts only where it receives the pointer: at the middle of each of its edges (2 px in)
 * the topmost element is the area itself, and at its centre the area or the control's own picture,
 * so nothing else lies over it and a press across it reaches the control. (Edge middles, not
 * corners: a hit area is rounded like a pebble, as round buttons are; both count by their box.)
 */
export function hitSide(control: HTMLElement, r: DOMRect): number {
  let side = Math.min(r.width, r.height);
  for (const hit of control.querySelectorAll<HTMLElement>(':scope > *')) {
    const h = hit.getBoundingClientRect();
    const s = Math.min(h.width, h.height);
    if (s <= side || getComputedStyle(hit).pointerEvents === 'none') continue;
    const cx = h.left + h.width / 2;
    const cy = h.top + h.height / 2;
    const edges: [number, number][] = [
      [cx, h.top + 2],
      [cx, h.bottom - 2],
      [h.left + 2, cy],
      [h.right - 2, cy],
    ];
    const centre = document.elementFromPoint(cx, cy);
    if (
      edges.every(([x, y]) => document.elementFromPoint(x, y) === hit) &&
      centre !== null &&
      control.contains(centre)
    )
      side = s;
  }
  return side;
}

export interface LegibilityMiss {
  bar: LegibilityBar;
  px: number;
  what: string;
}

/** A control a pointer can hit, by its first class, and its hit side as drawn (`hitSide`). */
export interface TargetSize {
  what: string;
  px: number;
}

/**
 * Every control in the widget a pointer can hit (an invisible keyboard proxy with no pointer
 * events is not one), each with its hit side: the `target` bar's controls, all of them, so a
 * written touch exception (06 §4) can be matched to each control by name (#268).
 */
export function targetSizes(stage: HTMLElement): TargetSize[] {
  const widget = stage.querySelector<HTMLElement>('.ni-widget');
  if (!widget) return [];
  const out: TargetSize[] = [];
  for (const el of widget.querySelectorAll<HTMLElement>(CONTROLS)) {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden') continue;
    if (cs.pointerEvents === 'none' && Number.parseFloat(cs.opacity) === 0) continue;
    out.push({ what: el.getAttribute('class')?.split(' ')[0] ?? '', px: hitSide(el, r) });
  }
  return out;
}

/**
 * The legibility bars (`LEGIBILITY_BARS`) on the screen as drawn, the smallest miss of each. By
 * role: numerals only in the sentence a child completes and on answer controls that carry a number
 * (a story's read-aloud lines are text, not numerals); targets only among controls a pointer can
 * hit (an invisible keyboard proxy with no pointer events is not one; an output a child does not
 * tap is not a control).
 */
export function legibilityMisses(
  stage: HTMLElement,
  item: GeneratedItem,
  bars: Readonly<Record<LegibilityBar, number>> = LEGIBILITY_BARS,
): LegibilityMiss[] {
  const widget = stage.querySelector<HTMLElement>('.ni-widget');
  if (!widget) return [];
  const worst = new Map<LegibilityBar, LegibilityMiss>();
  const note = (bar: LegibilityBar, px: number, what: string, min = bars[bar]) => {
    const was = worst.get(bar);
    if (px < min - 0.5 && (!was || px < was.px)) {
      worst.set(bar, { bar, px: Math.round(px * 10) / 10, what });
    }
  };
  const scaleOf = (el: HTMLElement) =>
    el.offsetWidth > 0 ? el.getBoundingClientRect().width / el.offsetWidth : 1;
  const fontPx = (el: HTMLElement) =>
    Number.parseFloat(getComputedStyle(el).fontSize) * scaleOf(el);
  // The sentence: number-pad's text, or its stimulus when that is the sentence (`frac.line`).
  const answers =
    '.ni-npw__text, .ni-npw__stimulus .ni-expr, .ni-npw__blank, .ni-pad__key, .ni-ord__card';
  const walker = document.createTreeWalker(widget, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || !/\d/.test(n.textContent ?? '') || !el.closest(answers)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    note(
      'numeral',
      fontPx(el),
      el.getAttribute('class')?.split(' ')[0] || el.tagName.toLowerCase(),
    );
  }
  for (const box of widget.querySelectorAll<HTMLElement>('.ni-npw__blank')) {
    const r = box.getBoundingClientRect();
    if (r.height < 1) continue;
    // The numeral typed into a box, empty or not.
    note('numeral', fontPx(box), 'ni-npw__blank');
    note('box', Math.min(r.width, r.height), 'ni-npw__blank');
  }
  for (const { what, px } of targetSizes(stage)) note('target', px, what);
  if (!isEstimate(item) && !isFactorModel(item)) {
    for (const el of widget.querySelectorAll<SVGElement>('.ni-sprite, [data-part]')) {
      // A character drawn as decoration (the crab walking a fence, `data-decor`) is not counted.
      if (el.closest('[data-decor="true"]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      const bar = cardCountedBar(item, el);
      // A picture graph's half picture (K02 s6c) is the same picture cut in half: it is read as
      // half of a whole one, so the whole picture it is cut from holds the bar (its width ÷ part).
      const part = el.matches('.ni-chart__symbol') ? Number(el.getAttribute('data-part')) : 1;
      note(
        'counted',
        Math.min(r.width / (part > 0 && part < 1 ? part : 1), r.height),
        `${el.getAttribute('data-sprite') ?? 'part'}${bar === LEGIBILITY_BARS.counted ? '' : ` (bar ${bar})`}`,
        bar,
      );
    }
  }
  // Base-ten pieces a child counts: rods, where no numeral gives the count.
  if (piecesCounted(item)) {
    for (const pic of widget.querySelectorAll<HTMLElement>('.ni-baseten')) {
      const rods = [...pic.querySelectorAll<HTMLElement>('.ni-baseten__block--rod')]
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.width > 0.5);
      rods.forEach((r, i) => {
        note('rod', r.width, 'ni-baseten__block--rod');
        const prev = rods[i - 1];
        if (prev && Math.abs(prev.top - r.top) < 2) note('rodGap', r.left - prev.right, 'rod gap');
      });
    }
  }
  return [...worst.values()];
}

// ---------- one case, its conditions measured separately (#260) ----------

/** The kindergarten bars: 80 px for a control and an answer box (06 §4), the rest as grade 1+. */
export const K_BARS: Readonly<Record<LegibilityBar, number>> = {
  ...LEGIBILITY_BARS,
  target: 80,
  box: 80,
};

/** The bars a mode's screens hold. */
export const barsOf = (mode: AgeMode) => (mode === 'k' ? K_BARS : LEGIBILITY_BARS);

/** The portrait baseline (06 §1). */
export const PORTRAIT_VIEWPORT = '800x1280';

/** One screen to check: a template's item on a seed, in an age mode, at a viewport (`WxH`). */
export interface FitCase {
  template: string;
  seed: number;
  mode: AgeMode;
  viewport: string;
}

/** Every condition of a screen, each with its value, read in one frame after the layout settled. */
export interface FitMeasurement extends LayoutMeasurement {
  /** The widget showed its fallback: nothing else was measured. */
  fallback: boolean;
  /** Counted pieces under their floor (the fifth condition): `data-fits`, `counted`, `rod`, `rodGap`. */
  floor: string[];
  /** Targets, answer boxes and numerals under their bar (`barsOf(mode)`). */
  small: string[];
}

const NOTHING: LayoutMeasurement = {
  scrollWidth: 0,
  scrollHeight: 0,
  page: { width: 0, height: 0 },
  nested: null,
  outside: { px: 0, controls: [] },
  shrunk: false,
  check: null,
};

/**
 * Measures the screen on the stage now: the layout conditions and the bars of `mode`. `excuse`
 * leaves out a legibility miss a written exception allows (06 §4's TOUCH_TARGET_EXCEPTIONS,
 * `pierKFitAllowlist.ts`); everything else counts.
 */
export function measureScreen(
  stage: HTMLElement | null,
  item: GeneratedItem,
  mode: AgeMode,
  excuse: (miss: LegibilityMiss) => boolean = () => false,
): FitMeasurement {
  if (!stage) return { ...NOTHING, fallback: true, floor: [], small: [] };
  const layout = measureLayout(stage);
  const floor: string[] = layout.shrunk ? ['pieces drawn under their floor'] : [];
  const worse = piecesBelowBest(stage, item);
  if (worse) floor.push(worse);
  const small: string[] = [];
  for (const miss of legibilityMisses(stage, item, barsOf(mode))) {
    if (excuse(miss)) continue;
    const text = `${miss.bar} ${miss.px} px (${miss.what})`;
    if (miss.bar === 'counted' || miss.bar === 'rod' || miss.bar === 'rodGap') floor.push(text);
    else small.push(text);
  }
  return { ...layout, fallback: false, floor, small };
}

/** Sets the window to `WxH` unless it is that size already. */
export async function setViewport(viewport: string): Promise<void> {
  const [width, height] = viewport.split('x').map(Number) as [number, number];
  if (window.innerWidth !== width || window.innerHeight !== height) {
    await page.viewport(width, height);
  }
}

/** The item a case plays: its template's item on its seed (no difficulty target, as CI plays). */
export function itemOf(c: Pick<FitCase, 'template' | 'seed'>): GeneratedItem {
  const template = content.store.graph.templates[c.template];
  if (!template) throw new Error(`no template ${c.template}`);
  return engine.generateItem(template, c.seed);
}

/** Renders a case in the pier's play screen and measures it once the layout has settled. */
export async function renderCase(
  c: FitCase,
  feedback: FeedbackState = {},
): Promise<{ item: GeneratedItem; m: FitMeasurement }> {
  await setViewport(c.viewport);
  const item = itemOf(c);
  show(item, c.mode, feedback);
  const stage = await settle(c.template);
  return { item, m: measureScreen(stage, item, c.mode) };
}

/** The kinds a measurement breaks, in PORTRAIT_FIT_KINDS order; empty when the screen fits. */
export function kindsOf(m: FitMeasurement): FitKind[] {
  const broken: Record<FitKind, boolean> = {
    'scroll-width': m.scrollWidth > 0,
    'scroll-height': m.scrollHeight > 0,
    'nested-scroll': m.nested !== null,
    outside: m.outside.px > 0,
    floor: m.floor.length > 0,
    small: m.small.length > 0,
  };
  return PORTRAIT_FIT_KINDS.filter((k) => broken[k]);
}

/** Each broken condition in words, with its measurement. */
export function findings(m: FitMeasurement): string[] {
  if (m.fallback) return [FALLBACK];
  const out: string[] = [];
  if (m.scrollWidth > 0) out.push(`scroll-width ${m.scrollWidth} px`);
  if (m.scrollHeight > 0) out.push(`scroll-height ${m.scrollHeight} px`);
  if (m.nested) out.push(`nested-scroll ${m.nested.px} px (${m.nested.where})`);
  if (m.outside.px > 0) {
    out.push(`outside ${m.outside.px} px (${m.outside.controls.slice(0, 6).join(', ')})`);
  }
  if (m.floor.length > 0) out.push(`floor: ${m.floor.join(', ')}`);
  if (m.small.length > 0) out.push(`small: ${m.small.join(', ')}`);
  return out;
}

/** One case as data (`VITE_FIT_MEASURE`): every condition's value and the Check comparison. */
export interface MeasurementRow {
  template: string;
  seed: number;
  mode: AgeMode;
  viewport: string;
  scene?: string;
  fallback: boolean;
  scrollWidth: number;
  scrollHeight: number;
  /** The page's share of the scroll width and height (the document itself scrolls). */
  page: { width: number; height: number };
  nested: number;
  outside: number;
  outsideControls: string[];
  floor: string[];
  small: string[];
  check: {
    bottom: number;
    paintedBottom: number | null;
    clippedPx: number;
    beyondRoomPx: number;
    scrollTop: number;
    hit: boolean;
  } | null;
}

export function measurementRow(c: FitCase, m: FitMeasurement, scene?: string): MeasurementRow {
  const ck = m.check;
  return {
    template: c.template,
    seed: c.seed,
    mode: c.mode,
    viewport: c.viewport,
    ...(scene ? { scene } : {}),
    fallback: m.fallback,
    scrollWidth: m.scrollWidth,
    scrollHeight: m.scrollHeight,
    page: m.page,
    nested: m.nested?.px ?? 0,
    outside: m.outside.px,
    outsideControls: m.outside.controls,
    floor: m.floor,
    small: m.small,
    check: ck && {
      bottom: round1(ck.bounds.bottom),
      paintedBottom: ck.painted && round1(ck.painted.bottom),
      clippedPx: ck.clippedPx,
      beyondRoomPx: ck.beyondRoomPx,
      scrollTop: ck.scrollTop,
      hit: ck.hit,
    },
  };
}

/** `VITE_FIT_MEASURE=1`: the measurements come out as data, one `FITMEASURE {json}` line a case. */
export const EMIT_MEASUREMENTS = import.meta.env.VITE_FIT_MEASURE === '1';

export function emitMeasurement(c: FitCase, m: FitMeasurement, scene?: string): void {
  if (EMIT_MEASUREMENTS) console.info(`FITMEASURE ${JSON.stringify(measurementRow(c, m, scene))}`);
}

/**
 * `VITE_FIT_CASES=MEA.02.t1@1,MDA.07.t1@4`: only these template-and-seed pairs, in the sweeps that
 * honour it (each pair on its own seed, whatever VITE_FIT_SEEDS says). Undefined: no filter.
 */
export const CASES: ReadonlyMap<string, readonly number[]> | undefined = (() => {
  const raw = import.meta.env.VITE_FIT_CASES as string | undefined;
  if (!raw) return undefined;
  const map = new Map<string, number[]>();
  for (const pair of raw.split(',')) {
    const [id, seed] = pair.split('@');
    if (!id || !seed) throw new Error(`VITE_FIT_CASES: "${pair}" is not template@seed`);
    map.set(id, [...(map.get(id) ?? []), Number(seed)]);
  }
  return map;
})();

/** The seeds a sweep plays for a template: VITE_FIT_CASES's, or SEEDS. */
export const seedsFor = (templateId: string): readonly number[] =>
  CASES ? (CASES.get(templateId) ?? []) : SEEDS;

// ---------- scenarios (#260) ----------

/** The stage now. */
export const stageEl = () => document.querySelector<HTMLElement>('[data-testid="pier-stage"]');

/**
 * Presses a control until it is disabled or gone (a mat filled from its tray, a column split to its
 * cap), at most `max` times; the layout settles after each press. Returns how many presses it took.
 */
export async function tapUntilDisabled(
  templateId: string,
  selector: string,
  max = 40,
): Promise<number> {
  let presses = 0;
  for (; presses < max; presses += 1) {
    const el = document.querySelector<HTMLButtonElement>(selector);
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') break;
    el.click();
    await settle(templateId);
  }
  return presses;
}

/**
 * Presses a key of the widget's pad (`0`–`9`, `back`, `.`) by pointer: a real click, so the key
 * takes focus as it does under a child's finger.
 */
export async function pressPadKey(key: string): Promise<void> {
  const el = stageEl()?.querySelector<HTMLElement>(`.ni-pad__key[data-key="${key}"]`);
  if (!el) throw new Error(`no pad key ${key}`);
  await userEvent.click(el);
}

/** The mat after the caller fills it (`fill` presses what a child would), measured. */
export async function checkFullMat(
  c: FitCase,
  fill: () => Promise<void>,
): Promise<{ item: GeneratedItem; m: FitMeasurement }> {
  const { item } = await renderCase(c);
  await fill();
  const stage = await settle(c.template);
  const m = measureScreen(stage, item, c.mode);
  emitMeasurement(c, m, 'full mat');
  return { item, m };
}

/** The bubble's line as drawn: its words, and how much of the bubble and of its words is cut off. */
export interface BubbleMeasurement {
  /** The bubble's words as rendered (empty when it shows no words, as in kindergarten mode). */
  text: string;
  /** The words the line should say (`planLine`). */
  expected: string;
  /** Px of the bubble's box an ancestor or the window clips (0: all of it is painted). */
  clippedPx: number;
  /**
   * Px of the words' own drawn box (their text range, wherever it overflows to) an ancestor or the
   * window clips: words cut off at the screen's edge or under a clipping parent.
   */
  wordsClippedPx: number;
  /**
   * Why the words cannot be seen though drawn in place: `visibility`, an opacity under 0.5 (the
   * product of the words' and their ancestors'), or a colour with no alpha. Null: they can be.
   */
  hidden: string | null;
}

/** Why an element's text cannot be seen though laid out: hidden, faded out or transparent. */
function unseen(el: HTMLElement): string | null {
  const cs = getComputedStyle(el);
  if (cs.visibility !== 'visible') return `visibility ${cs.visibility}`;
  let opacity = 1;
  for (let a: HTMLElement | null = el; a; a = a.parentElement) {
    opacity *= Number(getComputedStyle(a).opacity);
  }
  if (opacity < 0.5) return `opacity ${round1(opacity)}`;
  // `rgb(r, g, b)` has no alpha; `rgba(r, g, b, a)` and `rgb(r g b / a)` carry it fourth.
  const channels = /^rgba?\(([^)]*)\)$/
    .exec(cs.color)?.[1]
    ?.split(/[\s,/]+/)
    .filter(Boolean);
  if (channels?.length === 4 && Number.parseFloat(channels[3] as string) === 0) {
    return 'transparent colour';
  }
  return null;
}

/** How far `painted` falls short of `bounds`, the most of the four sides (all of it: null). */
const shortfall = (bounds: Box, painted: Box | null) =>
  painted
    ? Math.max(
        painted.left - bounds.left,
        painted.top - bounds.top,
        bounds.right - painted.right,
        bounds.bottom - painted.bottom,
      )
    : Math.max(bounds.right - bounds.left, bounds.bottom - bounds.top);

function measureBubble(line: SpokenLine | undefined): BubbleMeasurement | null {
  const bubble = document.querySelector<HTMLElement>('.ni-bubble[data-tone="sun"]');
  if (!bubble || !line) return null;
  const words = bubble.querySelector<HTMLElement>('.ni-bubble__text');
  let wordsClipped = 0;
  let unrendered: string | null = words ? null : 'no words drawn';
  if (words) {
    const range = document.createRange();
    range.selectNodeContents(words);
    const r = range.getBoundingClientRect();
    // Words in the DOM with no box of their own (`display: none`, collapsed) are not on screen.
    if (r.width <= 0.5 || r.height <= 0.5) unrendered = 'no rendered box';
    else wordsClipped = shortfall(boxOf(r), paintedBox(words, r));
  }
  return {
    text: words?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    expected:
      planLine(content.narration, line.say, line.vars)?.text.replace(/\s+/g, ' ').trim() ?? '',
    clippedPx: over(shortfall(boxOf(bubble.getBoundingClientRect()), paintedBox(bubble))),
    wordsClippedPx: over(wordsClipped),
    hidden: unrendered ?? (words ? unseen(words) : 'no words drawn'),
  };
}

/**
 * The item after a wrong try: `miss` leaves the child's answer on the widget and Check sends it
 * (the response is returned), then the screen shows the look-again cue and the longest hint or
 * solution line the item can put in the bubble, the widget keeping its state (06 §6). Measured
 * with that line on screen, the bubble's words and their fit with it.
 */
export async function checkAfterMiss(
  c: FitCase,
  miss: () => Promise<void> = async () => {},
): Promise<{
  item: GeneratedItem;
  line: SpokenLine | undefined;
  /** What Check sent for the wrong try (undefined: it sent nothing). */
  response: ResponseValue | undefined;
  bubble: BubbleMeasurement | null;
  m: FitMeasurement;
}> {
  const { item } = await renderCase(c);
  await miss();
  await settle(c.template);
  fitState.responses.length = 0;
  const check = stageEl()?.querySelector<HTMLElement>('.ni-check button, button.ni-check');
  if (!check) throw new Error(`${c.template}: no Check to send the wrong try`);
  await userEvent.click(check);
  await settle(c.template);
  const response = fitState.responses.at(-1);
  const line = longestLine(item);
  show(item, c.mode, { line }, undefined, true);
  const stage = await settle(c.template);
  const m = measureScreen(stage, item, c.mode);
  emitMeasurement(c, m, 'after a miss');
  return { item, line, response, bubble: measureBubble(line), m };
}

/**
 * The widget's visible state, to compare across a layout change: what is typed (answer boxes,
 * entries, inputs), which controls are pressed, picked or set, and how many pieces of each kind
 * are drawn on the mat. A trading mat's answer step draws a read-only copy of the mat (`read-<place>`)
 * and leaves the tray's waiting pieces (`pending-<place>`) undrawn, so the copy counts as the mat
 * and the tray is left out: both layouts then describe the same mat.
 */
export function widgetState(stage: HTMLElement | null = stageEl()): string {
  const widget = stage?.querySelector<HTMLElement>('.ni-widget');
  if (!widget) return 'no widget';
  const typed = [
    ...widget.querySelectorAll<HTMLElement>(
      // A trading mat's answer: the `=` blank, or the work card's result boxes.
      '.ni-entry__display, .ni-npw__blank, .ni-btt__answer, .ni-btt__box, [role="textbox"], output',
    ),
  ].map((el) => el.textContent?.replace(/\s+/g, ' ').trim() ?? '');
  const inputs = [...widget.querySelectorAll<HTMLInputElement>('input, textarea, select')].map(
    (el) => el.value,
  );
  const pressed = [
    ...widget.querySelectorAll<HTMLElement>(
      '[aria-pressed="true"], [aria-checked="true"], [aria-selected="true"], [data-selected="true"]',
    ),
  ].map((el) => el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '');
  const values = [...widget.querySelectorAll<HTMLElement>('[aria-valuenow]')].map(
    (el) => `${el.getAttribute('aria-label') ?? ''}=${el.getAttribute('aria-valuenow')}`,
  );
  const pieces = new Map<string, number>();
  for (const el of widget.querySelectorAll<HTMLElement>(
    '[data-piece], [data-placed], .ni-sprite',
  )) {
    const kind =
      el.dataset.piece?.replace(/-\d+$/, '') ??
      (el.dataset.placed !== undefined ? 'placed' : (el.getAttribute('data-sprite') ?? 'sprite'));
    if (kind.startsWith('pending-')) continue;
    const place = kind.replace(/^read-/, '');
    pieces.set(place, (pieces.get(place) ?? 0) + 1);
  }
  return JSON.stringify({ typed, inputs, pressed, values, pieces: [...pieces].sort() });
}

/** The focused element in words (for a failure's message). */
const focusName = (el: Element | null) =>
  el instanceof HTMLElement ? `${el.tagName.toLowerCase()} "${controlName(el)}"` : 'nothing';

export interface RotationResult {
  /** Each orientation's measurement, in the order played: from, to, back to from. */
  m: { viewport: string; m: FitMeasurement }[];
  /** What the layout change lost: typed input, focus or mat state. Empty when it kept all three. */
  lost: string[];
}

/**
 * Rotation with a partial answer (06 §1): the case at `from` (landscape by default), `act` enters
 * part of an answer and leaves focus where the child left it, then the window turns to `to`
 * (portrait) and back. After each turn the typed input, the focused element (the same node, still
 * in the document) and the mat (`widgetState`) must be what they were. Fit is measured, not
 * asserted: the caller compares it with the tracking list.
 */
export async function checkRotation(
  c: Omit<FitCase, 'viewport'>,
  act: () => Promise<void>,
  {
    from = '1280x800',
    to = PORTRAIT_VIEWPORT,
    each,
  }: {
    from?: string;
    to?: string;
    /** Called in each orientation once it settles (from, to, back to from): a case's own checks. */
    each?: (viewport: string, stage: HTMLElement | null) => void | Promise<void>;
  } = {},
): Promise<RotationResult> {
  const { item } = await renderCase({ ...c, viewport: from });
  await act();
  await settle(c.template);
  const focused = document.activeElement;
  const state = widgetState();
  const result: RotationResult = { m: [], lost: [] };
  if (!(focused instanceof HTMLElement) || focused === document.body) {
    result.lost.push('the partial answer left nothing focused (act must leave focus on a control)');
  }
  for (const viewport of [from, to, from]) {
    await setViewport(viewport);
    const stage = await settle(c.template);
    const m = measureScreen(stage, item, c.mode);
    emitMeasurement({ ...c, viewport }, m, `rotation ${from} → ${to}`);
    result.m.push({ viewport, m });
    await each?.(viewport, stage);
    const now = widgetState(stage);
    if (now !== state)
      result.lost.push(`at ${viewport}: the widget's state ${state} became ${now}`);
    const active = document.activeElement;
    if (active !== focused || !focused?.isConnected) {
      result.lost.push(
        `at ${viewport}: focus moved from ${focusName(focused)} to ${focusName(active)}`,
      );
    }
  }
  return result;
}

// ---------- React's style-conflict warning (#260) ----------

const styleConflicts: string[] = [];
/**
 * Collects React's warning that a rerender updated a shorthand style next to a conflicting
 * longhand ("Updating a style property during rerender (gap) when a conflicting property is set
 * (columnGap) …"). Installed by `setupFitHarness`; every other console error passes through.
 */
function watchStyleConflicts() {
  const original = console.error;
  console.error = (...args: unknown[]) => {
    const [first] = args;
    if (typeof first === 'string' && first.includes('when a conflicting property is set')) {
      // React formats with %s: "Updating" or "Removing", the shorthand, then the longhand.
      styleConflicts.push(`${String(args[2])} with ${String(args[3])}`);
    }
    original.apply(console, args);
  };
}

/**
 * The style-conflict warnings seen since the last call (each "shorthand with longhand"), and
 * forgets them: call it before a check to start clean and after it to read what the check saw.
 */
export function takeStyleConflictWarnings(): string[] {
  return styleConflicts.splice(0);
}

// The pier fit check (#12): the first seed of every template, rendered in the Practice Pier's
// screen at the two supported landscape viewports (06 §1), must fit the workshop area: nothing
// taller or wider than the area (it would scroll, and can hide Check), no control outside it and
// no scrolling part inside it. Runs in Chromium (vitest.fit.config.ts), as part of `pnpm test`.
//
// A template that does not fit yet is listed in `pierFitAllowlist.ts` with the reason; an entry
// that fits again fails here, so the list only ever shrinks.
//
// The feedback flow (#20 part 2) is checked the same way: every template again with the look-again
// cue and the longest line a hint or its worked solution puts in the bubble (a long line makes
// the top row taller and the area smaller), every hint picture as a card over the area, and the
// break offer.
//
// The lesson player (#20 part 3) too: every example of every shipped lesson, on its own widget
// with the lesson's controls and the longest line the example puts in the bubble. The same pass
// reads which ops each widget animates in demo mode, and holds the lesson steps whose action a
// widget does not show against `LESSON_OPS_NOT_SHOWN` (the line is still spoken).
//
// A themed workshop plays in the same screen with its own bottom row. Road Crew (#27): every K–1
// template of its formats again in its screen, with its row of stones full, plain and under the
// longest line, and the workshop area exactly as large as the pier's.

import * as engine from '@number-island/engine';
import type { GeneratedItem, ItemTemplate, StimulusSpec } from '@number-island/shared';
import { chartPositionId } from '@number-island/shared';
import {
  type AgeMode,
  BigButton,
  createDemoController,
  HomeButton,
  IconButton,
  icons,
  planLine,
  ReplayButton,
  SpeechBubble,
  UiProvider,
  type WidgetDemo,
} from '@number-island/ui';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
import { buildLesson, type LessonExamplePlay } from '@/runner/lesson';
import { brickFactory } from '../brick-factory';
import { FactoryParade } from '../brick-factory/FactoryParade';
import { FactoryBottom, factoryGround } from '../brick-factory/FactoryScene';
import { lanternGrove } from '../lantern-grove';
import { groveDressing } from '../lantern-grove/dressing';
import { GroveParade } from '../lantern-grove/GroveParade';
import { createGroveTally, GroveBottom, groveGround } from '../lantern-grove/GroveScene';
import { BreakOffer, PlayFrame, PlayItemScreen, type SpokenLine } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { roadCrew } from '../road-crew';
import { RoadCrewBottom, roadGround } from '../road-crew/RoadCrewScene';
import { RoadParade } from '../road-crew/RoadParade';
import { tenBoatDock } from '../ten-boat-dock';
import { DockParade } from '../ten-boat-dock/DockParade';
import { DockBottom, dockGround } from '../ten-boat-dock/DockScene';
import { treasureBeach } from '../treasure-beach';
import { BeachParade } from '../treasure-beach/BeachParade';
import { BeachBottom, beachGround } from '../treasure-beach/BeachScene';
import {
  FIT_SEED_EXCEPTIONS,
  FIT_VIEWPORTS,
  type FitViewport,
  fitAllowance,
  LEGIBILITY_BARS,
  LEGIBILITY_EXCEPTIONS,
  LESSON_FIT_EXCEPTIONS,
  LESSON_OPS_NOT_SHOWN,
  type LegibilityBar,
} from './pierFitAllowlist';
import {
  K_FIT_ALLOWANCES,
  K_FIT_VIEWPORTS,
  K_TARGET_EXCEPTIONS,
  type KFitKind,
  type KFitViewport,
} from './pierKFitAllowlist';
import { pierPlayable } from './pierRequest';

/**
 * The seeds the check plays for every template: the first one by default. `VITE_FIT_SEEDS=2,3,4`
 * plays those instead; CI runs seeds 1 to 9 across its `stories` jobs (ci.yml), so a template
 * that fits its first item but not others is caught (#35).
 */
const SEEDS = ((import.meta.env.VITE_FIT_SEEDS as string | undefined) ?? '1')
  .split(',')
  .map(Number);
/**
 * While working on a widget: `VITE_FIT_ONLY=number-pad,dot-flash` checks only those formats (or
 * template ids: `VITE_FIT_ONLY=TIM.03.t2,MON.07.t1`).
 */
const ONLY = (import.meta.env.VITE_FIT_ONLY as string | undefined)?.split(',');
/** `VITE_FIT_SHOTS=ADD.01.t4,…` saves a screenshot of those templates beside this file. */
const SHOTS = (import.meta.env.VITE_FIT_SHOTS as string | undefined)?.split(',') ?? [];
/** #17 slice 7a's big-number rows: up to six digits, grouped (the Brick Factory plays them). */
const BIG_NUMBER_ROWS = /^(PV\.2[0-3]|MDA\.23)\./;
/** Rounding: a box may read a fraction of a pixel past its container. */
const SLACK_PX = 1;
/** Frames with the same measurements before a layout counts as settled. */
const SETTLED_FRAMES = 3;
const SETTLE_LIMIT_FRAMES = 240;

/** A registered widget showed its fallback: it failed to load or render, so nothing was checked. */
const FALLBACK = 'the widget did not render (fallback)';

const CONTROLS =
  'button, input, select, textarea, [role="button"], [role="slider"], [tabindex="0"]';

/**
 * The widest row the Ten-Boat Dock draws: ten and some built wrong on a rekenrek of 9 + 10, so nine
 * aboard, one seat empty and ten waiting on the pier.
 */
const WIDEST_BOAT = {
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
const groveTally = (lit: number) => {
  const tally = createGroveTally();
  tally.set({ lit });
  return tally;
};

let content: AppContent;
let host: HTMLDivElement;
let root: Root;
let shown = 0;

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

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** The feedback state to show an item in: the look-again cue with a line, or a hint's picture. */
interface FeedbackState {
  line?: SpokenLine;
  picture?: StimulusSpec;
}

function show(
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
  if (!again) shown += 1;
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
                key: shown,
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
                key: shown,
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
              moment={{ key: shown, cue: { kind: 'again', say: 'fb.retry' }, given: WIDEST_BOAT }}
            />
          ) : groveLanterns !== undefined ? (
            <GroveBottom
              done={3}
              total={groveLanterns + 4}
              reward={groveLanterns}
              tally={groveTally(groveLanterns - 2)}
              moment={{ key: shown, cue: null }}
            />
          ) : placementBoxes !== undefined ? (
            <CargoRow done={Math.floor(placementBoxes / 2)} total={placementBoxes} />
          ) : roadCrewStones === undefined ? undefined : (
            <RoadCrewBottom
              done={0}
              total={5}
              reward={roadCrewStones}
              tally={groveTally(roadCrewStones)}
              moment={{ key: shown, cue: null }}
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
        itemKey={shown}
        phase="answer"
        cue={feedback.line ? { kind: 'again', say: feedback.line.say } : null}
        line={feedback.line ?? null}
        picture={feedback.picture ?? null}
        progress={{ done: 0, total: 5 }}
        onLeave={() => {}}
        onNext={() => {}}
        onHint={placementBoxes === undefined ? () => {} : undefined}
        onReplayPrompt={() => {}}
        onClosePicture={() => {}}
        onResponse={() => {}}
        onInteract={() => {}}
      />
    </UiProvider>,
  );
}

/** What does not fit in the stage as laid out now; empty when everything does. */
function misfits(stage: HTMLElement): string[] {
  const found: string[] = [];
  const over = (px: number) => Math.round(px);
  if (stage.scrollHeight - stage.clientHeight > SLACK_PX) {
    found.push(`${over(stage.scrollHeight - stage.clientHeight)} px too tall`);
  }
  if (stage.scrollWidth - stage.clientWidth > SLACK_PX) {
    found.push(`${over(stage.scrollWidth - stage.clientWidth)} px too wide`);
  }
  const box = stage.getBoundingClientRect();
  const area = {
    left: box.left + stage.clientLeft,
    top: box.top + stage.clientTop,
    right: box.left + stage.clientLeft + stage.clientWidth,
    bottom: box.top + stage.clientTop + stage.clientHeight,
  };
  let outside = 0;
  for (const el of stage.querySelectorAll<HTMLElement>(CONTROLS)) {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    const by = Math.max(
      area.left - r.left,
      area.top - r.top,
      r.right - area.right,
      r.bottom - area.bottom,
    );
    if (by > SLACK_PX) outside = Math.max(outside, by);
  }
  if (outside > 0) found.push(`a control ${over(outside)} px outside the area`);
  // A widget that shrank its pieces under the size a child can count says so (base-ten-build).
  if (stage.querySelector('[data-fits="false"]')) found.push('pieces drawn under their floor');
  for (const el of stage.querySelectorAll<HTMLElement>('*')) {
    const tall = el.scrollHeight - el.clientHeight > SLACK_PX;
    const wide = el.scrollWidth - el.clientWidth > SLACK_PX;
    if (!tall && !wide) continue;
    const cs = getComputedStyle(el);
    const scrolls = (v: string) => v === 'auto' || v === 'scroll';
    if ((tall && scrolls(cs.overflowY)) || (wide && scrolls(cs.overflowX))) {
      found.push(`a scrolling part inside (${el.className || el.tagName.toLowerCase()})`);
      break;
    }
  }
  return found;
}

/** The stage's room and the size of each part of the widget's root (in a failure's message). */
function describeParts(): string {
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

/** Waits for the item's widget and a settled layout, then says what does not fit. */
async function measure(templateId: string): Promise<string[]> {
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
    const now = [stage.scrollHeight, stage.scrollWidth, r?.width, r?.height, r?.top].join();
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
      if (widget.querySelector('.ni-placeholder')) return [FALLBACK];
      return misfits(stage);
    }
  }
  throw new Error(`${templateId}: the layout did not settle`);
}

const knownMisfit = (templateId: string, seed: number, viewport: FitViewport) =>
  FIT_SEED_EXCEPTIONS.some(
    (k) => k.template === templateId && k.seed === seed && k.at.includes(viewport),
  );

const ageModeOf = (template: ItemTemplate): AgeMode =>
  content.store.graph.skills[template.skillId]?.grade === 'K' ? 'k' : 'g1-up';

/** The longest line the feedback flow can put in the bubble for an item: a hint or a solution step. */
function longestLine(item: GeneratedItem): SpokenLine | undefined {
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

/** A touch target a child can hit (06 §4). */
const MIN_TARGET_PX = 64;
/** Text a child reads (06 §5). */
const MIN_TEXT_PX = 24;

/** What is wrong with a card or screen of buttons laid over, or in, the workshop area. */
function cardMisfits(card: HTMLElement): string[] {
  const found: string[] = [];
  const box = card.getBoundingClientRect();
  for (const el of card.querySelectorAll<HTMLElement>('button, .ni-stimulus, .ni-bubble')) {
    const r = el.getBoundingClientRect();
    const by = Math.max(
      box.left - r.left,
      box.top - r.top,
      r.right - box.right,
      r.bottom - box.bottom,
    );
    const name = el.tagName === 'BUTTON' ? 'a button' : el.className.split(' ')[0];
    if (by > SLACK_PX) found.push(`${name} ${Math.round(by)} px outside`);
    if (r.width <= 1 || r.height <= 1) found.push(`${name} is not drawn`);
    if (el.tagName === 'BUTTON' && !el.classList.contains('ni-bubble')) {
      if (Math.min(r.width, r.height) < MIN_TARGET_PX - SLACK_PX) {
        found.push(`a button of ${Math.round(r.width)}x${Math.round(r.height)} px`);
      }
    }
  }
  return found;
}

/**
 * An estimation item: a scattered picture of more than 20 things (counting draws at most 20), or
 * one whose answer is a range (number-pad, dot-flash) or a pick on a number line (numeral-pick).
 * Its dots are drawn not to be counted, so `counted` does not apply.
 */
function isEstimate(item: GeneratedItem): boolean {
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
function cardCountedBar(item: GeneratedItem, el: Element): number {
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
function isFactorModel(item: GeneratedItem): boolean {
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
function piecesCounted(item: GeneratedItem): boolean {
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
function piecesBelowBest(stage: HTMLElement, item: GeneratedItem): string | null {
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
function hitSide(control: HTMLElement, r: DOMRect): number {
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

interface LegibilityMiss {
  bar: LegibilityBar;
  px: number;
  what: string;
}

/**
 * The legibility bars (`LEGIBILITY_BARS`) on the screen as drawn, the smallest miss of each. By
 * role: numerals only in the sentence a child completes and on answer controls that carry a number
 * (a story's read-aloud lines are text, not numerals); targets only among controls a pointer can
 * hit (an invisible keyboard proxy with no pointer events is not one; an output a child does not
 * tap is not a control).
 */
function legibilityMisses(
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
  for (const el of widget.querySelectorAll<HTMLElement>(CONTROLS)) {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden') continue;
    if (cs.pointerEvents === 'none' && Number.parseFloat(cs.opacity) === 0) continue;
    note('target', hitSide(el, r), el.getAttribute('class')?.split(' ')[0] ?? '');
  }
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

/** A place-value chart's header text, as drawn: at least this size, this far from each divider. */
const PV_HEAD_MIN_PX = 14;
const PV_HEAD_CLEAR_PX = 6;

/**
 * Every place-value chart header text on the stage (column names and period bands, #17 slice 7a)
 * drawn smaller than PV_HEAD_MIN_PX, or closer than PV_HEAD_CLEAR_PX to its column's dividers,
 * measured as rendered (after any scaling of the picture).
 */
function pvChartHeaderMisses(stage: HTMLElement): string[] {
  const out: string[] = [];
  for (const box of stage.querySelectorAll<HTMLElement>('.ni-pvc__name, .ni-pvc__band')) {
    const text = [...box.childNodes]
      .flatMap((n) => (n.nodeType === Node.TEXT_NODE ? [n] : [...n.childNodes]))
      .find((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '');
    if (!text) continue;
    const range = document.createRange();
    range.selectNodeContents(text);
    const t = range.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const scale = box.offsetWidth > 0 ? b.width / box.offsetWidth : 1;
    const style = getComputedStyle(box);
    const px = Number.parseFloat(style.fontSize) * scale;
    // From the inside of the divider (a column's left border), not from its outer edge.
    const left = b.left + Number.parseFloat(style.borderLeftWidth) * scale;
    const right = b.right - Number.parseFloat(style.borderRightWidth) * scale;
    const clear = Math.min(t.left - left, right - t.right);
    const what = `"${text.textContent}"`;
    if (px < PV_HEAD_MIN_PX - 0.05) out.push(`${what} ${px.toFixed(1)} px`);
    if (clear < PV_HEAD_CLEAR_PX - 0.5) out.push(`${what} ${clear.toFixed(1)} px from a divider`);
  }
  return out;
}

/**
 * An expanded-form sum on a screen that groups thousands (#17 slice 7a) that breaks unevenly:
 * every line but the last must end on a sign ("+" or "="), and no line may start with one.
 * Lines are the tokens' rows as drawn. Returns how many lines the checked sums drew, too.
 */
function exprBreakMisses(stage: HTMLElement): { misses: string[]; lines: number } {
  const misses: string[] = [];
  let lines = 0;
  for (const expr of stage.querySelectorAll<HTMLElement>('.ni-efw .ni-expr')) {
    if (expr.dataset.break !== 'after-op') {
      misses.push('an expanded-form sum without data-break="after-op"');
      continue;
    }
    const rows: HTMLElement[][] = [];
    let top = Number.NaN;
    for (const tok of expr.querySelectorAll<HTMLElement>(
      ':scope > .ni-expr__chunk > .ni-expr__token',
    )) {
      const r = tok.getBoundingClientRect();
      const mid = r.top + r.height / 2;
      if (!(Math.abs(mid - top) < r.height / 2)) {
        rows.push([]);
        top = mid;
      }
      rows[rows.length - 1]?.push(tok);
    }
    lines += rows.length;
    const sign = (el: HTMLElement | undefined) => el?.dataset.t === 'op' || el?.dataset.t === 'rel';
    rows.forEach((row, i) => {
      const text = row.map((el) => el.textContent?.trim() || '□').join(' ');
      if (sign(row[0])) misses.push(`line ${i + 1} "${text}" starts with a sign`);
      if (i < rows.length - 1 && !sign(row[row.length - 1]))
        misses.push(`line ${i + 1} "${text}" does not end on a sign`);
    });
  }
  return { misses, lines };
}

/**
 * The numerals of four or more digits drawn without a thousands comma, on a screen whose item
 * groups thousands (#17 slice 7a): every text the stage draws and every accessible name or value
 * it gives. With the setting on, one screen has one style: 4,006, never 4006.
 */
function ungroupedNumerals(stage: HTMLElement): string[] {
  const out: string[] = [];
  const bare = /(?<![\d,.])\d{4,}(?![\d,])/;
  const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent ?? '';
    if (bare.test(text)) out.push(`text "${text.trim()}"`);
  }
  for (const el of stage.querySelectorAll<HTMLElement>('[aria-label], [aria-valuetext], [title]')) {
    for (const attr of ['aria-label', 'aria-valuetext', 'title']) {
      const v = el.getAttribute(attr);
      if (v && bare.test(v)) out.push(`${attr} "${v}"`);
    }
  }
  return out;
}

const legibilityException = (templateId: string, bar: LegibilityBar, viewport: FitViewport) =>
  LEGIBILITY_EXCEPTIONS.find(
    (e) => e.template === templateId && e.bar === bar && e.at === viewport,
  );

describe.each(FIT_VIEWPORTS)('every template fits the pier at %s', (viewport: FitViewport) => {
  it('nothing taller or wider than the workshop area, no control outside it', async () => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    await page.viewport(width, height);
    const templates = Object.values(content.store.graph.templates).sort((a, b) =>
      a.id.localeCompare(b.id),
    );
    expect(templates.length).toBeGreaterThan(400);
    const failing: string[] = [];
    const fitsAgain: string[] = [];
    let allowed = 0;
    // The legibility bars on the same screens (LEGIBILITY_BARS; the list only shrinks).
    const underBars: string[] = [];
    const holdsAgain: string[] = [];
    // Thousands commas on every numeral of a screen that groups them (#17 slice 7a).
    const ungrouped: string[] = [];
    // Place-value chart headers at their size and clearance (#17 slice 7a).
    const smallHeads: string[] = [];
    // Expanded-form sums that wrap break only after a sign (#17 slice 7a).
    const unevenSums: string[] = [];
    let wrappedSums = 0;
    const checkBars = (templateId: string, seed: number, item: GeneratedItem) => {
      const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
      if (!stage) return;
      if (item.widget.groupThousands === true) {
        for (const u of ungroupedNumerals(stage))
          ungrouped.push(`${templateId} seed ${seed}: ${u}`);
        for (const m of pvChartHeaderMisses(stage))
          smallHeads.push(`${templateId} seed ${seed}: ${m}`);
        const breaks = exprBreakMisses(stage);
        for (const m of breaks.misses) unevenSums.push(`${templateId} seed ${seed}: ${m}`);
        wrappedSums += breaks.lines > 1 ? 1 : 0;
      }
      const misses = legibilityMisses(stage, item);
      const worse = piecesBelowBest(stage, item);
      if (worse) underBars.push(`${templateId} seed ${seed}: ${worse}`);
      for (const m of misses) {
        const e = legibilityException(templateId, m.bar, viewport);
        if (!e?.seeds.includes(seed)) {
          underBars.push(`${templateId} seed ${seed}: ${m.bar} ${m.px} px (${m.what})`);
        } else if (m.px < e.floorPx) {
          underBars.push(
            `${templateId} seed ${seed}: ${m.bar} ${m.px} px, under its floor ${e.floorPx}`,
          );
        }
      }
      for (const e of LEGIBILITY_EXCEPTIONS) {
        if (e.template !== templateId || e.at !== viewport || !e.seeds.includes(seed)) continue;
        if (!misses.some((m) => m.bar === e.bar)) {
          holdsAgain.push(`${templateId} seed ${seed} holds the ${e.bar} bar`);
        }
      }
    };
    for (const template of templates) {
      if (ONLY && !ONLY.includes(template.format) && !ONLY.includes(template.id)) continue;
      const allowance = fitAllowance(template, viewport);
      if (allowance?.kind === 'no-widget') {
        allowed += 1;
        continue;
      }
      const found: string[] = [];
      for (const seed of SEEDS) {
        // A seed known not to fit is checked below, in every run.
        if (knownMisfit(template.id, seed, viewport)) continue;
        const item = engine.generateItem(template, seed);
        show(item, ageModeOf(template));
        const misfit = await measure(template.id);
        if (!misfit.includes(FALLBACK)) checkBars(template.id, seed, item);
        if (misfit.length > 0) found.push(...(SEEDS.length > 1 ? [`seed ${seed}`] : []), ...misfit);
      }
      if (SHOTS.includes(template.id)) {
        await page.screenshot({ path: `__fit__/${template.id}-${viewport}.png` });
        console.info(`${template.id} at ${viewport}: ${describeParts()}`);
      }
      // An allowance is for a widget that renders and does not fit, never for one that did not render.
      if (found.includes(FALLBACK) || (found.length > 0 && !allowance)) {
        // With the parts' sizes, so a failure on another machine can be read from its log.
        failing.push(
          `${template.id} (${template.format}, ${template.tier}): ${found.join('; ')} [window ${window.innerWidth}x${window.innerHeight}; ${describeParts()}]`,
        );
      } else if (found.length === 0 && allowance) {
        fitsAgain.push(template.id);
      } else if (allowance) {
        allowed += 1;
      }
    }
    // The seeds known not to fit (the first seed of their template does): still not fitting.
    let knownSeeds = 0;
    for (const known of FIT_SEED_EXCEPTIONS) {
      const template = content.store.graph.templates[known.template];
      if (!known.at.includes(viewport) || !template) continue;
      if (ONLY && !ONLY.includes(template.format) && !ONLY.includes(template.id)) continue;
      show(engine.generateItem(template, known.seed), ageModeOf(template));
      const misfit = await measure(template.id);
      if (misfit.includes(FALLBACK)) {
        failing.push(`${known.template} seed ${known.seed}: ${FALLBACK}`);
      } else if (misfit.length === 0) {
        fitsAgain.push(`${known.template} seed ${known.seed}`);
      } else {
        knownSeeds += 1;
      }
    }
    // The listed legibility seeds this run did not play: every run plays them.
    for (const e of LEGIBILITY_EXCEPTIONS) {
      const template = content.store.graph.templates[e.template];
      if (e.at !== viewport || !template) continue;
      if (ONLY && !ONLY.includes(template.format) && !ONLY.includes(template.id)) continue;
      for (const seed of e.seeds) {
        if (SEEDS.includes(seed)) continue;
        const item = engine.generateItem(template, seed);
        show(item, ageModeOf(template));
        await measure(template.id);
        checkBars(template.id, seed, item);
      }
    }
    console.info(
      `pier fit at ${viewport}: ${templates.length} templates, ${failing.length} do not fit, ${allowed} on the allowlist, ${knownSeeds} other seeds known not to fit`,
    );
    expect(failing, 'templates that do not fit the workshop area').toEqual([]);
    expect(fitsAgain, 'allowlisted templates that fit: remove them from the list').toEqual([]);
    expect(
      [...new Set(ungrouped)],
      'numerals of four or more digits without a comma on a screen that groups thousands',
    ).toEqual([]);
    expect(
      [...new Set(smallHeads)],
      `place-value chart headers under ${PV_HEAD_MIN_PX} px or within ${PV_HEAD_CLEAR_PX} px of a divider`,
    ).toEqual([]);
    console.info(`expanded-form sums with thousands that wrap at ${viewport}: ${wrappedSums}`);
    expect(
      [...new Set(unevenSums)],
      'expanded-form sums that break other than after a sign',
    ).toEqual([]);
    expect(
      [...new Set(underBars)],
      'screens under the legibility bars (LEGIBILITY_BARS, LEGIBILITY_EXCEPTIONS)',
    ).toEqual([]);
    expect(
      [...new Set(holdsAgain)],
      'listed legibility seeds that hold their bar: remove them from LEGIBILITY_EXCEPTIONS',
    ).toEqual([]);
  });
});

/**
 * Kindergarten mode on every grade 1 to 3 template (pierKFitAllowlist.ts says why a kindergartner
 * can meet any of them): the room rule above, and the bars with the kindergarten target (80 px for
 * a control and an answer box, 06 §4). An allowance lets a listed seed break only in its listed
 * kinds; a listed seed that holds fails, so the list only shrinks.
 */
const K_BARS: Readonly<Record<LegibilityBar, number>> = { ...LEGIBILITY_BARS, target: 80, box: 80 };
const K_GRADES = new Set(['1', '2', '3']);

/** The kind of harm of one finding (KFitKind), or null for one no allowance excuses. */
function kFitKind(finding: string): KFitKind | null {
  if (finding === FALLBACK) return null;
  if (/under their floor|^(counted|rod|rodGap) |base-ten pieces drawn/.test(finding))
    return 'floor';
  if (/^(target|box|numeral) /.test(finding)) return 'small';
  return 'outside';
}

describe.each(K_FIT_VIEWPORTS)(
  'in kindergarten mode, every grade 1 to 3 template fits the pier at %s',
  (viewport: KFitViewport) => {
    it(
      'nothing outside the room, no scrolling, 80 px targets, counted things at their floor',
      async () => {
        const [width, height] = viewport.split('x').map(Number) as [number, number];
        await page.viewport(width, height);
        const { graph } = content.store;
        const templates = Object.values(graph.templates)
          .filter((t) => K_GRADES.has(graph.skills[t.skillId]?.grade ?? ''))
          .filter((t) => fitAllowance(t, '960x600')?.kind !== 'no-widget')
          .sort((a, b) => a.id.localeCompare(b.id));
        expect(templates.length).toBeGreaterThan(600);
        const failing: string[] = [];
        const holdsAgain: string[] = [];
        let allowed = 0;
        for (const template of templates) {
          if (ONLY && !ONLY.includes(template.format) && !ONLY.includes(template.id)) continue;
          const allowance = K_FIT_ALLOWANCES.find(
            (a) => a.template === template.id && a.at === viewport,
          );
          // On the pier's own allowlist at this landscape size (both modes): checked there.
          if (viewport !== '800x1280' && fitAllowance(template, viewport)) continue;
          for (const seed of SEEDS) {
            const item = engine.generateItem(template, seed);
            show(item, 'k');
            const misfit = await measure(template.id);
            const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
            const worse = stage && !misfit.includes(FALLBACK) ? piecesBelowBest(stage, item) : null;
            const misses =
              stage && !misfit.includes(FALLBACK) ? legibilityMisses(stage, item, K_BARS) : [];
            const findings = [
              ...misfit,
              ...(worse ? [worse] : []),
              ...misses
                .filter(
                  (m) =>
                    !K_TARGET_EXCEPTIONS.some(
                      (e) =>
                        m.bar === 'target' &&
                        e.format === template.format &&
                        (e.template === undefined || e.template === template.id) &&
                        (e.control === '*' || e.control === m.what) &&
                        e.at.includes(viewport) &&
                        m.px >= e.floorPx - 0.5,
                    ),
                )
                .map((m) => `${m.bar} ${m.px} px (${m.what})`),
            ];
            const listed = allowance?.seeds.includes(seed) ? allowance : undefined;
            if (findings.length === 0) {
              if (listed) holdsAgain.push(`${template.id} seed ${seed}`);
              continue;
            }
            const excused =
              listed &&
              findings.every((f) => {
                const kind = kFitKind(f);
                return kind !== null && (listed.group !== undefined || listed.kinds.includes(kind));
              });
            if (excused) {
              allowed += 1;
              continue;
            }
            failing.push(
              `${template.id} (${template.format}, ${template.tier}) seed ${seed}: ${findings.join('; ')} [${describeParts()}]`,
            );
          }
        }
        console.info(
          `pier fit in kindergarten mode at ${viewport}: ${templates.length} templates, ${failing.length} seeds do not fit, ${allowed} allowed`,
        );
        if (import.meta.env.VITE_FIT_KLIST === '1')
          console.info(`KFITLIST ${viewport} ${JSON.stringify(failing)}`);
        expect(failing, 'grade 1 to 3 screens that do not fit in kindergarten mode').toEqual([]);
        expect(
          holdsAgain,
          'listed kindergarten seeds that fit: remove them from K_FIT_ALLOWANCES',
        ).toEqual([]);
      },
      150_000 * SEEDS.length,
    );
  },
);

// K02 (#17, PR #121). The first render is not the fullest a mat gets: a child trades. For the
// fullest item each place-value template of disks generates (n = 999), every state the child can
// reach by trading is measured too, up to the cap of a column of disks (20), where the widget
// offers no further split.
const count = (sel: string) => document.querySelectorAll(sel).length;
const tradeMat = () =>
  (['hundreds', 'tens', 'ones'] as const).map((c) => count(`.ni-btt__mat [data-piece^="${c}-"]`));
const buildMat = () =>
  (['hundreds', 'tens', 'ones'] as const).map((c) =>
    count(`.ni-btb__col[data-col="${c}"] .ni-btb__piece`),
  );
const button = (sel: string) => document.querySelector<HTMLButtonElement>(sel);

describe.each(FIT_VIEWPORTS)(
  'the fullest mats a child can reach fit the pier at %s (#17)',
  (viewport: FitViewport) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    /** The first item of `templateId` whose number is 999. */
    const fullest = (templateId: string): GeneratedItem => {
      const template = content.store.graph.templates[templateId] as ItemTemplate;
      for (let seed = 1; seed < 5000; seed += 1) {
        const item = engine.generateItem(template, seed);
        if (item.params.n === 999) return item;
      }
      throw new Error(`${templateId}: no item of 999 in 5000 seeds`);
    };
    const shot = async (id: string, state: string) => {
      if (SHOTS.includes(id))
        await page.screenshot({ path: `__fit__/${id}-${state}-${viewport}.png` });
    };

    it('base-ten-trade (PV.16.t2): 999 split to 8 hundreds 19 tens 9 ones, then to 18 tens 19 ones', async () => {
      await page.viewport(width, height);
      show(fullest('PV.16.t2'), 'g1-up');
      expect(await measure('PV.16.t2')).toEqual([]);
      expect(tradeMat()).toEqual([9, 9, 9]);
      const size = () =>
        document.querySelector('.ni-btt__mat [data-piece^="ones-"]')?.getBoundingClientRect().width;
      const before = size();
      button('[data-trade="trade-hundreds-tens"]')?.click();
      expect(await measure('PV.16.t2')).toEqual([]);
      expect(tradeMat()).toEqual([8, 19, 9]);
      await shot('PV.16.t2', 'goal-reached');
      // A second hundred would make 29 tens: no further split is offered.
      expect(button('[data-trade="trade-hundreds-tens"]')?.disabled).toBe(true);
      button('[data-trade="trade-tens-ones"]')?.click();
      expect(await measure('PV.16.t2')).toEqual([]);
      expect(tradeMat()).toEqual([8, 18, 19]);
      await shot('PV.16.t2', 'at-the-caps');
      // Both receiving columns are at their cap: neither split is offered, both groups are.
      expect(button('[data-trade="trade-hundreds-tens"]')?.disabled).toBe(true);
      expect(button('[data-trade="trade-tens-ones"]')?.disabled).toBe(true);
      expect(button('[data-trade="trade-ones-tens"]')?.disabled).toBe(false);
      // The disks keep one size through the trades, never under the floor.
      expect(size()).toBe(before);
      expect(before).toBeGreaterThanOrEqual(26);
    });

    it('base-ten-build (PV.16.t1): 8 hundreds 19 tens 9 ones, the ten tens joined, and split again', async () => {
      await page.viewport(width, height);
      show(fullest('PV.16.t1'), 'g1-up');
      expect(await measure('PV.16.t1')).toEqual([]);
      expect(buildMat()).toEqual([8, 19, 9]);
      expect(document.querySelector('[data-fits="false"]')).toBeNull();
      // At the cap already: a hundred cannot be split into ten more tens, nor a ten into ones
      // beside nine (19 is within the cap, so that split is offered).
      expect(button('[data-trade="split-hundreds"]')?.disabled).toBe(true);
      button('[data-trade="fuse-tens"]')?.click();
      expect(await measure('PV.16.t1')).toEqual([]);
      expect(buildMat()).toEqual([9, 9, 9]);
      await shot('PV.16.t1', 'goal-reached');
      button('[data-trade="split-tens"]')?.click();
      expect(await measure('PV.16.t1')).toEqual([]);
      expect(buildMat()).toEqual([9, 8, 19]);
      expect(button('[data-trade="split-tens"]')?.disabled).toBe(true);
      expect(document.querySelector('[data-fits="false"]')).toBeNull();
    });

    // A column at the cap itself (#35): 990 has no ones, so two splits of a ten make exactly 20.
    const ninetyNineTens = (templateId: string): GeneratedItem => {
      const template = content.store.graph.templates[templateId] as ItemTemplate;
      for (let seed = 1; seed < 20_000; seed += 1) {
        const item = engine.generateItem(template, seed);
        if (item.params.n === 990) return item;
      }
      throw new Error(`${templateId}: no item of 990 in 20000 seeds`);
    };

    it('base-ten-trade (PV.16.t2): 990 split to a column of exactly 20 ones, then 8 hundreds 17 tens 20 ones', async () => {
      await page.viewport(width, height);
      show(ninetyNineTens('PV.16.t2'), 'g1-up');
      expect(await measure('PV.16.t2')).toEqual([]);
      expect(tradeMat()).toEqual([9, 9, 0]);
      const size = () =>
        document.querySelector('.ni-btt__mat [data-piece^="tens-"]')?.getBoundingClientRect().width;
      const before = size();
      button('[data-trade="trade-tens-ones"]')?.click();
      expect(await measure('PV.16.t2')).toEqual([]);
      button('[data-trade="trade-tens-ones"]')?.click();
      expect(await measure('PV.16.t2')).toEqual([]);
      expect(tradeMat()).toEqual([9, 7, 20]);
      // A third split would make 30 ones.
      expect(button('[data-trade="trade-tens-ones"]')?.disabled).toBe(true);
      button('[data-trade="trade-hundreds-tens"]')?.click();
      expect(await measure('PV.16.t2')).toEqual([]);
      expect(tradeMat()).toEqual([8, 17, 20]);
      await shot('PV.16.t2', 'column-of-20');
      expect(size()).toBe(before);
    });

    it('base-ten-build (PV.16.t1): 990 as 8 hundreds 19 tens, split to a column of exactly 20 ones', async () => {
      await page.viewport(width, height);
      show(ninetyNineTens('PV.16.t1'), 'g1-up');
      expect(await measure('PV.16.t1')).toEqual([]);
      expect(buildMat()).toEqual([8, 19, 0]);
      button('[data-trade="split-tens"]')?.click();
      expect(await measure('PV.16.t1')).toEqual([]);
      button('[data-trade="split-tens"]')?.click();
      expect(await measure('PV.16.t1')).toEqual([]);
      expect(buildMat()).toEqual([8, 17, 20]);
      await shot('PV.16.t1', 'column-of-20');
      expect(button('[data-trade="split-tens"]')?.disabled).toBe(true);
      expect(document.querySelector('[data-fits="false"]')).toBeNull();
    });

    // K02 slice 2a (#17): two-digit compute items. The fullest states a child reaches: adding,
    // both numbers' pieces on the mat (8 tens 18 ones) and then the trade; subtracting, the mat
    // after one ten is split (8 tens 18 ones); and the open line after its longest jump path.
    const drawn = (
      templateId: string,
      ok: (a: number, b: number) => boolean,
    ): { item: GeneratedItem; template: ItemTemplate } => {
      const template = content.store.graph.templates[templateId] as ItemTemplate;
      for (let seed = 1; seed < 40_000; seed += 1) {
        const item = engine.generateItem(template, seed);
        if (ok(Number(item.params.a), Number(item.params.b))) return { item, template };
      }
      throw new Error(`${templateId}: no such item in 40000 seeds`);
    };
    const tens = (n: number) => Math.floor(n / 10);
    /** Fits, or (an allowlisted template at this viewport, #17) scrolls with every control kept. */
    const fitsOrAllowed = async (id: string) => {
      const misfit = await measure(id);
      const template = content.store.graph.templates[id] as ItemTemplate;
      if (fitAllowance(template, viewport)) expect(misfit).not.toContain(FALLBACK);
      else expect(misfit).toEqual([]);
    };
    const place = async (c: 'hundreds' | 'tens' | 'ones') => {
      await userEvent.click(document.querySelector(`[data-place-item="pending-${c}"]`) as Element);
      await userEvent.click(document.querySelector(`[data-place-target="col-${c}"]`) as Element);
    };

    // K02 slice 2b (#17): three-column compute on disks, allowlisted at 960 × 600 (they scroll,
    // Check reachable by scrolling) and fitting at 1280 × 800. The fullest states a child reaches:
    // a column of exactly 20 ones (990 − 115, two tens split, then a hundred), the tray at its
    // fullest (699 + 299: 2 hundreds 9 tens 9 ones, the mat at 8 hundreds 18 tens 18 ones before
    // the trades) and the take-away box at its fullest (900 − 899: 8 hundreds 9 tens 9 ones).
    const fromParams = (id: string, params: Record<string, number | string | boolean>) => {
      const template = content.store.graph.templates[id] as ItemTemplate;
      return { item: engine.generateItemFromParams(template, params), template };
    };
    const checkReachable = async () => {
      // A short room's steps (#35): "check" is on the answer step, which must fit too.
      if (document.querySelector('.ni-btt')?.getAttribute('data-step') === 'pieces') {
        await userEvent.click(document.querySelector('[data-cue="next"] button') as Element);
        expect(await measure('the answer step')).toEqual([]);
      }
      const check = button('.ni-btt__checkwrap button');
      expect(check).not.toBeNull();
      check?.scrollIntoView({ block: 'nearest' });
      await frame();
      const r = check?.getBoundingClientRect();
      expect(r).toBeDefined();
      expect((r?.top ?? -1) >= 0 && (r?.bottom ?? 1e9) <= window.innerHeight + SLACK_PX).toBe(true);
    };

    it('base-ten-trade (MDA.17.t1): 990 − 115 split to a column of exactly 20 ones, then a hundred', async () => {
      await page.viewport(width, height);
      const { item, template } = fromParams('MDA.17.t1', { a: 990, b: 115, op: '-' });
      show(item, ageModeOf(template));
      await fitsOrAllowed('MDA.17.t1');
      expect(tradeMat()).toEqual([9, 9, 0]);
      button('[data-trade="trade-tens-ones"]')?.click();
      await fitsOrAllowed('MDA.17.t1');
      button('[data-trade="trade-tens-ones"]')?.click();
      await fitsOrAllowed('MDA.17.t1');
      expect(tradeMat()).toEqual([9, 7, 20]);
      // A third split would make 30 ones.
      expect(button('[data-trade="trade-tens-ones"]')?.disabled).toBe(true);
      button('[data-trade="trade-hundreds-tens"]')?.click();
      await fitsOrAllowed('MDA.17.t1');
      expect(tradeMat()).toEqual([8, 17, 20]);
      await shot('MDA.17.t1', 'column-of-20');
      await checkReachable();
    });

    it.each(['MDA.05.t1', 'MDA.07.t1'])(
      'base-ten-trade (%s): 699 + 299, the tray at its fullest, joined and traded',
      async (id) => {
        await page.viewport(width, height);
        const { item, template } = fromParams(id, { a: 699, b: 299, op: '+' });
        show(item, ageModeOf(template));
        await fitsOrAllowed(id);
        await shot(id, 'tray-full');
        for (const c of ['hundreds', 'tens', 'ones'] as const) await place(c);
        await fitsOrAllowed(id);
        expect(tradeMat()).toEqual([8, 18, 18]);
        button('[data-trade="trade-ones-tens"]')?.click();
        await fitsOrAllowed(id);
        button('[data-trade="trade-tens-hundreds"]')?.click();
        await fitsOrAllowed(id);
        expect(tradeMat()).toEqual([9, 9, 8]);
        await shot(id, 'traded');
        await checkReachable();
        await shot(id, 'scrolled-to-check');
      },
    );

    it.each(['MDA.18.t1', 'MDA.18.t2', 'MDA.21.t1'])(
      'base-ten-trade (%s): 900 − 899, split across the zero, the take-away box at its fullest',
      async (id) => {
        await page.viewport(width, height);
        const params = {
          a: 900,
          b: 899,
          op: '-',
          ...(id.startsWith('MDA.18') ? { zeroTens: true } : {}),
        };
        const { item, template } = fromParams(id, params);
        show(item, ageModeOf(template));
        await fitsOrAllowed(id);
        button('[data-trade="trade-hundreds-tens"]')?.click();
        await fitsOrAllowed(id);
        button('[data-trade="trade-tens-ones"]')?.click();
        await fitsOrAllowed(id);
        expect(tradeMat()).toEqual([8, 9, 10]);
        await shot(id, 'split');
        // The usual layout scrolls at 960 × 600: bring each piece and the box into view first. The
        // box is reached from the keyboard (focus, Enter): once it holds a piece, its "put back"
        // button covers the middle of the drop pad, where a pointer click would land.
        const press = async (sel: string) => {
          const el = document.querySelector<HTMLElement>(sel);
          if (!el) throw new Error(`nothing at ${sel}`);
          el.scrollIntoView({ block: 'nearest' });
          await frame();
          if (el.dataset.placeTarget === 'take') {
            el.focus();
            await userEvent.keyboard('{Enter}');
          } else await userEvent.click(el);
        };
        for (const [c, n] of [
          ['ones', 9],
          ['tens', 9],
          ['hundreds', 8],
        ] as const) {
          for (let i = 0; i < n; i += 1) {
            await press(`[data-place-item^="mat-${c}-"]`);
            await press('[data-place-target="take"]');
          }
        }
        await fitsOrAllowed(id);
        expect(tradeMat()).toEqual([0, 0, 1]);
        expect(count('.ni-btt__nest [data-piece^="taken-"]')).toBe(26);
        await shot(id, 'taken');
        await checkReachable();
      },
      90_000,
    );

    // Review round 1 (#127): the tray's group and a put-back obey the 20-disk cap as a split does.
    it('base-ten-trade (MDA.05.t1): 699 + 299 with a ten split first, the ones wait until grouped', async () => {
      await page.viewport(width, height);
      const { item, template } = fromParams('MDA.05.t1', { a: 699, b: 299, op: '+' });
      show(item, ageModeOf(template));
      await fitsOrAllowed('MDA.05.t1');
      button('[data-trade="trade-tens-ones"]')?.click();
      await fitsOrAllowed('MDA.05.t1');
      expect(tradeMat()).toEqual([6, 8, 19]);
      // Nine more ones would make 28: with the group picked up, the Ones column is not a target.
      await userEvent.click(document.querySelector('[data-place-item="pending-ones"]') as Element);
      const onesPad = () => document.querySelector('[data-place-target="col-ones"]');
      expect(onesPad()?.getAttribute('aria-disabled')).toBe('true');
      expect(tradeMat()).toEqual([6, 8, 19]);
      // Grouped back to 9 ones, the nine fit: the child can still finish.
      button('[data-trade="trade-ones-tens"]')?.click();
      await fitsOrAllowed('MDA.05.t1');
      expect(onesPad()?.getAttribute('aria-disabled')).not.toBe('true');
      await userEvent.click(onesPad() as Element);
      await fitsOrAllowed('MDA.05.t1');
      expect(tradeMat()).toEqual([6, 9, 18]);
    }, 60_000);

    it('base-ten-trade (MDA.17.t1): 991 − 115, a one taken, two tens split: no put-back to 21', async () => {
      await page.viewport(width, height);
      const { item, template } = fromParams('MDA.17.t1', { a: 991, b: 115, op: '-' });
      show(item, ageModeOf(template));
      await fitsOrAllowed('MDA.17.t1');
      button('[data-trade="trade-tens-ones"]')?.click();
      await fitsOrAllowed('MDA.17.t1');
      const one = document.querySelector<HTMLElement>('[data-place-item^="mat-ones-"]');
      one?.scrollIntoView({ block: 'nearest' });
      await userEvent.click(one as Element);
      const nest = document.querySelector<HTMLElement>('[data-place-target="take"]');
      nest?.scrollIntoView({ block: 'nearest' });
      nest?.focus();
      await userEvent.keyboard('{Enter}');
      await fitsOrAllowed('MDA.17.t1');
      expect(tradeMat()).toEqual([9, 8, 10]);
      button('[data-trade="trade-tens-ones"]')?.click();
      await fitsOrAllowed('MDA.17.t1');
      expect(tradeMat()).toEqual([9, 7, 20]);
      // Review round 2: at 20 ones the put-back control is disabled, not silently inert.
      expect(button('[data-back="ones"]')?.disabled).toBe(true);
      button('[data-back="ones"]')?.click();
      await fitsOrAllowed('MDA.17.t1');
      expect(tradeMat()).toEqual([9, 7, 20]);
      // With a one picked up, the nest still takes it (the control stays open to the drop).
      const held = document.querySelector<HTMLElement>('[data-place-item^="mat-ones-"]');
      held?.scrollIntoView({ block: 'nearest' });
      await userEvent.click(held as Element);
      expect(button('[data-back="ones"]')?.disabled).toBe(false);
      await userEvent.click(held as Element);
      expect(button('[data-back="ones"]')?.disabled).toBe(true);
      // Grouped first, the one goes back.
      button('[data-trade="trade-ones-tens"]')?.click();
      await fitsOrAllowed('MDA.17.t1');
      expect(button('[data-back="ones"]')?.disabled).toBe(false);
      button('[data-back="ones"]')?.click();
      await fitsOrAllowed('MDA.17.t1');
      expect(tradeMat()).toEqual([9, 8, 11]);
    }, 60_000);

    it('base-ten-trade (MDA.03.t1): 49 + 49 on the mat as 8 tens 18 ones, then traded', async () => {
      await page.viewport(width, height);
      const { item, template } = drawn(
        'MDA.03.t1',
        (a, b) => a % 10 === 9 && b % 10 === 9 && tens(a) + tens(b) === 8,
      );
      show(item, ageModeOf(template));
      await fitsOrAllowed('MDA.03.t1');
      await place('tens');
      await place('ones');
      await fitsOrAllowed('MDA.03.t1');
      expect(tradeMat()).toEqual([0, 8, 18]);
      await shot('MDA.03.t1', 'joined');
      button('[data-trade="trade-ones-tens"]')?.click();
      await fitsOrAllowed('MDA.03.t1');
      expect(tradeMat()).toEqual([0, 9, 8]);
      await shot('MDA.03.t1', 'traded');
    });

    it('base-ten-trade (MDA.12.t1): 98 − 19 with one ten split, 8 tens 18 ones', async () => {
      await page.viewport(width, height);
      const { item, template } = drawn('MDA.12.t1', (a, b) => a === 98 && b % 10 === 9);
      show(item, ageModeOf(template));
      await fitsOrAllowed('MDA.12.t1');
      button('[data-trade="trade-tens-ones"]')?.click();
      await fitsOrAllowed('MDA.12.t1');
      expect(tradeMat()).toEqual([0, 8, 18]);
      await shot('MDA.12.t1', 'split');
    });

    it('number-line-jump (MDA.12.t2): back 8 tens and the ones, every jump drawn', async () => {
      await page.viewport(width, height);
      const { item, template } = drawn('MDA.12.t2', (_a, b) => tens(b) === 8);
      show(item, ageModeOf(template));
      expect(await measure('MDA.12.t2')).toEqual([]);
      const hop = async (by: number) => {
        for (let i = 0; i < 12; i += 1) {
          const jump = document.querySelector<HTMLButtonElement>(`.ni-nlj__jump[data-by="${by}"]`);
          if (jump) return userEvent.click(jump);
          const now = Number(
            document.querySelector('.ni-nlj__jump[data-by]')?.getAttribute('data-by'),
          );
          const dir = Math.abs(by) > Math.abs(now) ? 'bigger' : 'smaller';
          await userEvent.click(document.querySelector(`[data-dir="${dir}"]`) as Element);
        }
        throw new Error(`no jump of ${by}`);
      };
      const b = Number(item.params.b);
      const jumps = [...new Array<number>(tens(b)).fill(-10), -(b % 10)];
      expect(jumps.length).toBe(9);
      for (const by of jumps) await hop(by);
      expect(await measure('MDA.12.t2')).toEqual([]);
      await shot('MDA.12.t2', 'all-jumps');
      // Nine arcs are drawn; a hop label with no free room is left out (the last one stays).
      expect(document.querySelectorAll('[data-hop]').length).toBeGreaterThan(0);
    });

    it('number-pad (MDA.04.t2): four addends on one line of the equation card, at the usual size', async () => {
      await page.viewport(width, height);
      const nums = () => [
        ...document.querySelectorAll<HTMLElement>(
          '[data-testid="pier-stage"] .ni-npw__expr .ni-expr__num',
        ),
      ];
      const two = drawn('MDA.03.t4', () => true);
      show(two.item, ageModeOf(two.template));
      expect(await measure('MDA.03.t4')).toEqual([]);
      const usual = nums()[0]?.getBoundingClientRect().height ?? 0;
      const template = content.store.graph.templates['MDA.04.t2'] as ItemTemplate;
      let item: GeneratedItem | null = null;
      for (let seed = 1; seed < 5000 && !item; seed += 1) {
        const it4 = engine.generateItem(template, seed);
        if (it4.params.addends === 4) item = it4;
      }
      if (!item) throw new Error('MDA.04.t2: no four-addend item in 5000 seeds');
      show(item, ageModeOf(template));
      expect(await measure('MDA.04.t2')).toEqual([]);
      await shot('MDA.04.t2', 'four-addends');
      const shown = nums();
      expect(shown.length).toBe(4);
      const tops = shown.map((el) => el.getBoundingClientRect().top);
      expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(4);
      // The card scales a long sum to keep it on one line: at 960 × 600 four addends are drawn at
      // 63% of a two-addend item's numerals (decided on #17 slice 2a; a stacked layout is a
      // follow-up), at 1280 × 800 at 83%.
      const least = width < 1280 ? 0.6 : 0.8;
      const el0 = shown[0] as HTMLElement;
      const drawnFont =
        (Number.parseFloat(getComputedStyle(el0).fontSize) * el0.getBoundingClientRect().height) /
        el0.offsetHeight;
      // The project bar for numerals: at least 32 px as drawn (37.5 px here at 960 × 600).
      expect(drawnFont, viewport).toBeGreaterThanOrEqual(32);
      expect(shown[0]?.getBoundingClientRect().height ?? 0).toBeGreaterThanOrEqual(usual * least);
    });

    it('PV.24.t1 shows no goal card: the mat that lacks one digit does not name what it is worth', async () => {
      await page.viewport(width, height);
      const template = content.store.graph.templates['PV.24.t1'] as ItemTemplate;
      for (const seed of [1, 2, 3]) {
        const item = engine.generateItem(template, seed);
        show(item, 'g1-up');
        expect(await measure('PV.24.t1')).toEqual([]);
        expect(document.querySelector('[data-testid="pier-stage"] .ni-btb__goal')).toBeNull();
        const n = Number(item.params.n);
        const place = Number(item.params.place);
        const worth = (Math.floor(n / 10 ** place) % 10) * 10 ** place;
        const stage = document.querySelector('[data-testid="pier-stage"]') as HTMLElement;
        const names = [...stage.querySelectorAll('[aria-label]')].map((e) =>
          e.getAttribute('aria-label'),
        );
        expect(`${stage.textContent} ${names.join(' ')}`).not.toMatch(new RegExp(`\\b${worth}\\b`));
      }
    });
  },
);

// The trade buttons, their pictures and the pieces (Refs #36). For every base-ten-trade template,
// its smallest and largest numbers (over 300 seeds), in kindergarten mode and with text labels, at
// 960 × 600, 1180 × 820 and 1280 × 800: the trade buttons at their target size (06 §4), a trade
// picture's ink at least 4 px inside its button's stitch, and the pieces of each column centred on
// it (2 px).
describe('base-ten-trade: trade pictures inside the stitch, pieces centred (#36)', () => {
  const value = (p?: { hundreds?: number; tens?: number; ones?: number }) =>
    p ? (p.hundreds ?? 0) * 100 + (p.tens ?? 0) * 10 + (p.ones ?? 0) : 0;
  const extremes = (template: ItemTemplate): GeneratedItem[] => {
    let lo: [number, GeneratedItem] | null = null;
    let hi: [number, GeneratedItem] | null = null;
    for (let seed = 1; seed <= 300; seed += 1) {
      const item = engine.generateItem(template, seed);
      const w = item.widget as {
        start?: Parameters<typeof value>[0];
        operation?: { operand?: Parameters<typeof value>[0] };
      };
      const n = Math.max(value(w.start), value(w.operation?.operand));
      if (!lo || n < lo[0]) lo = [n, item];
      if (!hi || n > hi[0]) hi = [n, item];
    }
    return lo && hi ? [lo[1], hi[1]] : [];
  };
  const misses = (age: 'k' | 'g1-up'): string[] => {
    const out: string[] = [];
    const mat = document.querySelector<HTMLElement>('.ni-btt__mat');
    if (!mat) return ['no mat'];
    // K's sizes, unless its parts fit no arrangement and the widget took grade 1's (data-age).
    const g1 = age === 'g1-up' || mat.closest<HTMLElement>('.ni-btt')?.dataset.age === 'g1-up';
    const target = g1 ? 64 : 80;
    for (const btn of mat.querySelectorAll<HTMLElement>('.ni-btt__trade')) {
      const r = btn.getBoundingClientRect();
      if (Math.min(r.width, r.height) < target - 0.5)
        out.push(`${btn.dataset.trade} ${r.width}x${r.height}`);
      // The stitch: the button's ::before, inset inside its border.
      const cs = getComputedStyle(btn);
      const st = getComputedStyle(btn, '::before');
      const bw = Number.parseFloat(cs.borderTopWidth);
      const sw = Number.parseFloat(st.borderTopWidth);
      const inset = (side: 'top' | 'right' | 'bottom' | 'left') =>
        bw + Number.parseFloat(st[side]) + sw;
      const svg = btn.querySelector<SVGSVGElement>('.ni-btt__tradeicon svg');
      if (!svg) continue;
      const k = svgInk(svg);
      const clear = Math.min(
        k.l - (r.left + inset('left')),
        k.t - (r.top + inset('top')),
        r.right - inset('right') - k.r,
        r.bottom - inset('bottom') - k.b,
      );
      if (clear < 4 - 0.05)
        out.push(`${btn.dataset.trade} picture ${clear.toFixed(1)} px from the stitch`);
    }
    for (const col of mat.querySelectorAll<HTMLElement>('.ni-btt__col')) {
      const ps = [...col.querySelectorAll('.ni-btt__body .ni-btt__piece')].map((p) =>
        p.getBoundingClientRect(),
      );
      if (ps.length === 0) continue;
      const c = col.getBoundingClientRect();
      const off =
        (Math.min(...ps.map((p) => p.left)) + Math.max(...ps.map((p) => p.right))) / 2 -
        (c.left + c.right) / 2;
      if (Math.abs(off) > 2)
        out.push(`${ps.length} pieces ${off.toFixed(1)} px off their column's centre`);
    }
    return out;
  };

  it.each(['960x600', '1180x820', '1280x800'])('at %s, K and text labels', async (viewport) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    await page.viewport(width, height);
    const failing: string[] = [];
    let checked = 0;
    for (const template of Object.values(content.store.graph.templates)) {
      if (template.format !== 'base-ten-trade') continue;
      for (const item of extremes(template)) {
        for (const age of ['k', 'g1-up'] as const) {
          show(item, age);
          expect(await measure(template.id)).toEqual([]);
          checked += 1;
          const m = misses(age);
          if (m.length > 0)
            failing.push(`${template.id} seed ${item.seed} ${age}: ${m.join('; ')}`);
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(80);
    expect(failing).toEqual([]);
  });
});

// #35: number-bond new-way (CPS.06.t1, every way but one found) at 960 × 600: where neither the
// flat nor the folded bond fits, the counters are piles (34 px, plan.ts PILE_CELL) and each pool is
// one grab, tap and keyboard area; the found ways two a row beside the bond. At 1280 × 800 nothing
// changes (no piles).
describe('number-bond new-way as piles in a short room (#35)', () => {
  const pool = (slot: string) => `.ni-bondw [data-pool="${slot}"]`;
  const inPool = (slot: string) => count(`${pool(slot)} [data-counter]`);
  type Pt = { x: number; y: number };
  const at = (el: Element, fx: number, fy: number): Pt => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width * fx, y: r.top + r.height * fy };
  };
  const touch = (
    pointerId: number,
    primary: boolean,
    p: Pt,
    buttons: number,
  ): PointerEventInit => ({
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerId,
    pointerType: 'touch',
    isPrimary: primary,
    clientX: p.x,
    clientY: p.y,
    button: 0,
    buttons,
  });
  /**
   * A real touch drag of `el` from `from` to `end`, by way of `via` (clear of both parts); with
   * `second`, another finger touches `el` there right after the press and stays still.
   */
  const drag = async (el: Element, from: Pt, end: Pt, via?: Pt, second?: Pt) => {
    el.dispatchEvent(new PointerEvent('pointerdown', touch(7, true, from, 1)));
    if (second) el.dispatchEvent(new PointerEvent('pointerdown', touch(8, false, second, 1)));
    const path = via ? [via, end] : [end];
    let prev = from;
    for (const p of path) {
      for (let i = 1; i <= 6; i += 1) {
        const q = { x: prev.x + ((p.x - prev.x) * i) / 6, y: prev.y + ((p.y - prev.y) * i) / 6 };
        window.dispatchEvent(new PointerEvent('pointermove', touch(7, true, q, 1)));
        await frame();
      }
      prev = p;
    }
    window.dispatchEvent(new PointerEvent('pointerup', touch(7, true, end, 0)));
    if (second) window.dispatchEvent(new PointerEvent('pointerup', touch(8, false, second, 0)));
    await frame();
    await frame();
  };
  const counts = () => [inPool('whole'), inPool('part-0'), inPool('part-1')];

  // Review rounds 1–2 (#128): a fixed whole of 10 (four ways found) always piles, so CI's default
  // shards exercise every pile interaction.
  it('CPS.06.t1, whole 10: drags land under the finger; taps, keyboard and send-home move one each', async () => {
    await page.viewport(960, 600);
    const template = content.store.graph.templates['CPS.06.t1'] as ItemTemplate;
    const item = engine.generateItemFromParams(template, {
      whole: 10,
      unknown: 'new-way',
      gap: 4,
    });
    show(item, ageModeOf(template));
    expect(await measure('CPS.06.t1')).toEqual([]);
    expect(document.querySelector<HTMLElement>('.ni-bondw')?.dataset.pile).toBe('true');
    const el = (sel: string) => document.querySelector(sel) as Element;
    const whole = () => el(`${pool('whole')} .ni-bondw__grab`);
    const pad = (slot: string) => el(`${pool(slot)} .ni-bondw__pad`);
    const above = () => at(whole(), 0.5, -0.6);
    // Pressed half a pixel inside the whole's left edge, lifted half a pixel inside the left
    // part's right edge: it lands in the left part.
    {
      const r = whole().getBoundingClientRect();
      const p = pad('part-0').getBoundingClientRect();
      const from = { x: r.left + 0.5, y: r.top + r.height / 2 };
      await drag(whole(), from, { x: p.right - 0.5, y: p.top + p.height / 2 }, above());
    }
    expect(counts()).toEqual([9, 1, 0]);
    // Pressed near its right edge while a second finger rests near its left edge: the first
    // finger's counter lands where it lifts, in the right part.
    {
      const p = pad('part-1').getBoundingClientRect();
      const end = { x: p.left + 50, y: p.top + p.height / 2 };
      await drag(whole(), at(whole(), 0.92, 0.5), end, above(), at(whole(), 0.08, 0.5));
    }
    expect(counts()).toEqual([8, 1, 1]);
    // Keyboard only: Enter on the whole, then Tab to a part. Holding a counter, no pool offers
    // a send-home; the counter goes where Enter is pressed.
    (whole() as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    expect(count('.ni-bondw button.ni-bondw__moved:not(:disabled)')).toBe(0);
    for (let i = 0; i < 8; i += 1) {
      if (document.activeElement?.closest(pool('part-1'))) break;
      await userEvent.keyboard('{Tab}');
      expect(document.activeElement?.classList.contains('ni-bondw__moved')).toBe(false);
    }
    expect(document.activeElement?.closest(pool('part-1'))).not.toBeNull();
    await userEvent.keyboard('{Enter}');
    expect(counts()).toEqual([7, 1, 2]);
    // Taps: the whole, then a part; the rest into the left part (the fullest pile a child makes).
    while (inPool('whole') > 0) {
      await tap(`${pool('whole')} .ni-bondw__grab`);
      await tap(`${pool('part-0')} .ni-bondw__pad`);
    }
    expect(counts()).toEqual([0, 8, 2]);
    expect(await measure('CPS.06.t1')).toEqual([]);
    // A tap on a part's pool sends one counter home.
    await tap(`${pool('part-0')} .ni-bondw__grab`);
    expect(counts()).toEqual([1, 7, 2]);
    expect(count('.ni-bondw [data-cue="check"] button')).toBe(1);
    expect(await measure('CPS.06.t1')).toEqual([]);
  });
  // Review round 3 (#128): a hand resting outside the pool, another finger dragging from the
  // pool's right edge: the counter goes with the dragging finger (its anchor is set by the
  // pointer the drag accepts, not by the primary one).
  it('CPS.06.t1, whole 10: a resting hand and a dragging finger, the counter lands under the finger', async () => {
    await page.viewport(960, 600);
    const template = content.store.graph.templates['CPS.06.t1'] as ItemTemplate;
    show(
      engine.generateItemFromParams(template, { whole: 10, unknown: 'new-way', gap: 4 }),
      ageModeOf(template),
    );
    expect(await measure('CPS.06.t1')).toEqual([]);
    const whole = document.querySelector(`${pool('whole')} .ni-bondw__grab`) as Element;
    const resting = document.querySelector('.ni-bondw__found') as Element;
    const rest = at(resting, 0.5, 0.5);
    resting.dispatchEvent(new PointerEvent('pointerdown', touch(9, true, rest, 1)));
    const from = at(whole, 0.92, 0.5);
    const p = (
      document.querySelector(`${pool('part-1')} .ni-bondw__pad`) as Element
    ).getBoundingClientRect();
    const end = { x: p.left + 50, y: p.top + p.height / 2 };
    const via = at(whole, 0.5, -0.6);
    whole.dispatchEvent(new PointerEvent('pointerdown', touch(10, false, from, 1)));
    let prev = from;
    for (const q of [via, end]) {
      for (let i = 1; i <= 6; i += 1) {
        const m = { x: prev.x + ((q.x - prev.x) * i) / 6, y: prev.y + ((q.y - prev.y) * i) / 6 };
        window.dispatchEvent(new PointerEvent('pointermove', touch(10, false, m, 1)));
        await frame();
      }
      prev = q;
    }
    window.dispatchEvent(new PointerEvent('pointerup', touch(10, false, end, 0)));
    window.dispatchEvent(new PointerEvent('pointerup', touch(9, true, rest, 0)));
    await frame();
    await frame();
    expect(counts()).toEqual([9, 0, 1]);
  });

  it('CPS.06.t1 on every seed: one counter per move, every state fits; none at 1280 × 800', async () => {
    const template = content.store.graph.templates['CPS.06.t1'] as ItemTemplate;
    const failing: string[] = [];
    let piled = 0;
    for (const seed of SEEDS) {
      const item = engine.generateItem(template, seed);
      await page.viewport(960, 600);
      show(item, ageModeOf(template));
      const at = async (state: string) => {
        const misfit = await measure('CPS.06.t1');
        if (misfit.length > 0) failing.push(`seed ${seed} ${state}: ${misfit.join('; ')}`);
        if (SHOTS.includes('CPS.06.t1'))
          await page.screenshot({ path: `__fit__/CPS.06.t1-s${seed}-${state}-960x600.png` });
      };
      await at('first');
      const root = document.querySelector<HTMLElement>('.ni-bondw');
      if (root?.dataset.pile !== 'true') continue;
      piled += 1;
      // Countable: every counter drawn 22 px or more, none overlapping its neighbour.
      const sprites = [...document.querySelectorAll('.ni-bondw__counter > *')].map((e) =>
        e.getBoundingClientRect(),
      );
      for (const r of sprites) expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(22);
      // Each pool is one control a target wide, named with its count.
      for (const slot of ['whole', 'part-0', 'part-1']) {
        const r = document.querySelector(`${pool(slot)} .ni-bondw__pad`)?.getBoundingClientRect();
        expect(Math.min(r?.width ?? 0, r?.height ?? 0)).toBeGreaterThanOrEqual(MIN_TARGET_PX);
        expect(
          document.querySelector(`${pool(slot)} .ni-bondw__pad`)?.getAttribute('aria-label'),
        ).toMatch(new RegExp(`: ${inPool(slot)}$`));
      }
      // A tap on the whole, a tap on a part: one counter moves.
      const whole = inPool('whole');
      await tap(`${pool('whole')} .ni-bondw__grab`);
      await tap(`${pool('part-0')} .ni-bondw__pad`);
      expect(inPool('part-0')).toBe(1);
      expect(inPool('whole')).toBe(whole - 1);
      await at('one-moved');
      // From the keyboard: the whole's control, Enter; the other part's pool, Enter.
      document.querySelector<HTMLElement>(`${pool('whole')} .ni-bondw__grab`)?.focus();
      await userEvent.keyboard('{Enter}');
      document.querySelector<HTMLElement>(`${pool('part-1')} .ni-bondw__pad`)?.focus();
      await userEvent.keyboard('{Enter}');
      expect(inPool('part-1')).toBe(1);
      // The rest into the first part (the fullest pool a child makes), then one sent home.
      while (inPool('whole') > 0) {
        await tap(`${pool('whole')} .ni-bondw__grab`);
        await tap(`${pool('part-0')} .ni-bondw__pad`);
      }
      await at('all-moved');
      await tap(`${pool('part-0')} .ni-bondw__grab`);
      expect(inPool('whole')).toBe(1);
      expect(count('.ni-bondw [data-cue="check"] button')).toBe(1);
      await page.viewport(1280, 800);
      show(item, ageModeOf(template));
      const big = await measure('CPS.06.t1');
      if (big.length > 0) failing.push(`seed ${seed} at 1280 × 800: ${big.join('; ')}`);
      expect(document.querySelector<HTMLElement>('.ni-bondw')?.dataset.pile).toBeUndefined();
    }
    expect(failing).toEqual([]);
    if (SEEDS.length > 1) expect(piled).toBeGreaterThan(0);
  }, 120_000);
});

// #35: regrouping with a typed answer in a short room (960 × 600) is played in two steps, the
// pieces then the answer (base-ten-trade layout.ts planSteps). Every seed CI plays, operated as a
// child would: the tray emptied or the take-away filled, the trade, Next, the one-row pad, Check, a
// wrong answer's look-again cue, Back and Next. At 1280 × 800 the usual layout stays.
const STEP_TEMPLATES = ['MDA.08.t1', 'MDA.03.t1', 'MDA.10.t1', 'MDA.12.t1'] as const;
const stepsRoot = () => document.querySelector<HTMLElement>('.ni-btt');
const tap = async (sel: string) => {
  const el = document.querySelector(sel);
  if (!el) throw new Error(`nothing at ${sel}`);
  await userEvent.click(el);
};
const typedAnswer = () => document.querySelector('.ni-btt__stepside .ni-btt__answer')?.textContent;
const DISK_TEMPLATES = [
  'MDA.05.t1',
  'MDA.07.t1',
  'MDA.17.t1',
  'MDA.18.t1',
  'MDA.18.t2',
  'MDA.21.t1',
] as const;
/** Disks drawn under 26 px (DISK_FLOOR) or labelled under 12 px, anywhere a child sees them. */
const disksUnderFloor = () => {
  const bad: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('.ni-btt [data-piece]')) {
    if (el.closest('.ni-btt__measure') || el.dataset.arriving === 'true') continue;
    const r = el.getBoundingClientRect();
    const font = Number.parseFloat(getComputedStyle(el).fontSize);
    if (r.width < 26 - SLACK_PX) bad.push(`${el.dataset.piece} ${Math.round(r.width)} px`);
    if (font < 12) bad.push(`${el.dataset.piece} label ${font} px`);
  }
  return bad;
};

describe('regrouping in a short room: the pieces, then the answer (#35)', () => {
  const shot = async (id: string, state: string) => {
    if (SHOTS.includes(id)) await page.screenshot({ path: `__fit__/${id}-${state}-960x600.png` });
  };

  it.each(STEP_TEMPLATES)('%s on every seed, in every step a child reaches', async (id) => {
    await page.viewport(960, 600);
    const template = content.store.graph.templates[id] as ItemTemplate;
    const failing: string[] = [];
    const check = async (seed: number, state: string) => {
      const misfit = await measure(id);
      if (misfit.length > 0)
        failing.push(`seed ${seed} ${state}: ${misfit.join('; ')} [${describeParts()}]`);
      await shot(id, `s${seed}-${state}`);
    };
    for (const seed of SEEDS) {
      const item = engine.generateItem(template, seed);
      const a = Number(item.params.a);
      const b = Number(item.params.b);
      const plus = item.params.op === '+';
      const result = plus ? a + b : a - b;
      show(item, ageModeOf(template));
      await check(seed, 'first');
      expect(stepsRoot()?.dataset.arrange, `${id} seed ${seed}`).toBe('steps');
      expect(stepsRoot()?.dataset.step).toBe('pieces');
      // Neither the numbers nor the result reach 100: no Hundreds column, and no pad yet.
      expect(count('.ni-btt__mat [data-col="hundreds"]')).toBe(0);
      expect(count('.ni-pad__key')).toBe(0);
      if (plus) {
        for (const c of ['tens', 'ones'] as const) {
          if (document.querySelector(`[data-place-item="pending-${c}"]`)) {
            await tap(`[data-place-item="pending-${c}"]`);
            await tap(`[data-place-target="col-${c}"]`);
          }
        }
        await check(seed, 'joined');
        expect(tradeMat()).toEqual([
          0,
          Math.floor(a / 10) + Math.floor(b / 10),
          (a % 10) + (b % 10),
        ]);
        button('[data-trade="trade-ones-tens"]')?.click();
        await check(seed, 'traded');
      } else {
        button('[data-trade="trade-tens-ones"]')?.click();
        await check(seed, 'split');
        for (const c of ['tens', 'ones'] as const) {
          const n = c === 'tens' ? Math.floor(b / 10) : b % 10;
          for (let i = 0; i < n; i += 1) {
            await tap(`[data-place-item^="mat-${c}-"]`);
            await tap('[data-place-target="take"]');
          }
        }
        await check(seed, 'taken');
        expect(count('.ni-btt__takebox [data-piece^="taken-"]')).toBe(
          Math.floor(b / 10) + (b % 10),
        );
      }
      // Next stands where "check" will: the answer step, focus on the answer box.
      await tap('[data-cue="next"] button');
      await check(seed, 'answer');
      expect(stepsRoot()?.dataset.step).toBe('answer');
      expect(document.activeElement?.classList.contains('ni-btt__answer')).toBe(true);
      expect(document.querySelector('.ni-btt [role="status"]')?.textContent).not.toBe('');
      const keys = [...document.querySelectorAll<HTMLElement>('.ni-pad__key')];
      expect(keys.map((k) => k.dataset.key)).toEqual([...'1234567890'.split(''), 'back']);
      for (const [i, k] of keys.entries()) {
        const r = k.getBoundingClientRect();
        expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(MIN_TARGET_PX - SLACK_PX);
        const next = keys[i + 1]?.getBoundingClientRect();
        if (next) expect(next.left - r.right).toBeGreaterThanOrEqual(12 - SLACK_PX);
      }
      // A wrong answer typed on the keyboard and the pad, checked: the look-again cue and a line,
      // the item on screen again with its state.
      const wrong = String(result + 1);
      await userEvent.keyboard(wrong.slice(0, 1));
      for (const d of wrong.slice(1)) await tap(`.ni-pad__key[data-key="${d}"]`);
      expect(typedAnswer()).toBe(wrong);
      expect(button('.ni-btt__stepside .ni-btt__checkwrap button')?.disabled).toBe(false);
      await tap('.ni-btt__stepside .ni-btt__checkwrap button');
      show(item, ageModeOf(template), { line: longestLine(item) }, undefined, true);
      await check(seed, 'look-again');
      expect(stepsRoot()?.dataset.step).toBe('answer');
      expect(typedAnswer()).toBe(wrong);
      // Back to the mat (focus on it), the pieces as they were; Next again keeps the answer.
      await tap('[data-cue="back"] button');
      await check(seed, 'back');
      expect(document.activeElement?.classList.contains('ni-btt__mat')).toBe(true);
      expect(count('.ni-pad__key')).toBe(0);
      await tap('[data-cue="next"] button');
      expect(typedAnswer()).toBe(wrong);
    }
    expect(failing, `${id} steps that do not fit`).toEqual([]);
  });

  // Three columns of disks (#35, layout.ts UnderPlan): the tray or the take-away box under the mat,
  // then the answer beside the read-only columns. Every seed CI plays, operated as a child would.
  it.each(DISK_TEMPLATES)(
    '%s (three columns of disks) on every seed, in both steps',
    async (id) => {
      await page.viewport(960, 600);
      const template = content.store.graph.templates[id] as ItemTemplate;
      const failing: string[] = [];
      const check = async (seed: number, state: string) => {
        const misfit = [...(await measure(id)), ...disksUnderFloor()];
        if (misfit.length > 0)
          failing.push(`seed ${seed} ${state}: ${misfit.join('; ')} [${describeParts()}]`);
        await shot(id, `s${seed}-${state}`);
      };
      const work = id === 'MDA.07.t1' || id === 'MDA.18.t2' || id === 'MDA.21.t1';
      for (const seed of SEEDS) {
        const item = engine.generateItem(template, seed);
        const plus = item.params.op === '+';
        show(item, ageModeOf(template));
        await check(seed, 'first');
        expect(stepsRoot()?.dataset.arrange, `${id} seed ${seed}`).toBe('steps');
        expect(stepsRoot()?.dataset.under).toBe('true');
        expect(stepsRoot()?.dataset.step).toBe('pieces');
        expect(count('.ni-pad__key')).toBe(0);
        if (plus) {
          for (const c of ['hundreds', 'tens', 'ones'] as const) {
            if (document.querySelector(`[data-place-item="pending-${c}"]`)) {
              await tap(`[data-place-item="pending-${c}"]`);
              await tap(`[data-place-target="col-${c}"]`);
            }
          }
          await check(seed, 'joined');
        } else {
          // A one taken by tapping it and then the box (its put-back controls let the tap through).
          if (document.querySelector('[data-place-item^="mat-ones-"]')) {
            await tap('[data-place-item^="mat-ones-"]');
            await tap('[data-place-target="take"]');
            expect(count('.ni-btt__takebox [data-piece^="taken-"]')).toBe(1);
          }
          await check(seed, 'taken');
        }
        await tap('[data-cue="next"] button');
        await check(seed, 'answer');
        expect(stepsRoot()?.dataset.step).toBe('answer');
        // The answer place has the focus; the read-only columns are named and hold no control.
        expect(
          document.activeElement?.matches(work ? '.ni-btt__box' : '.ni-btt__answer'),
          `${id} seed ${seed} focus`,
        ).toBe(true);
        const read = document.querySelector('.ni-btt__readmat');
        expect(read?.getAttribute('aria-label')).toBeTruthy();
        expect(read?.querySelectorAll('button, [tabindex]').length).toBe(0);
        expect(read?.textContent).toMatch(/Hundreds: \d+.*Tens: \d+.*Ones: \d+/);
        expect(count('.ni-btt__mat')).toBe(0);
        const said = document.querySelector('.ni-btt [role="status"]')?.textContent ?? '';
        expect(said).not.toBe('');
        expect(said.includes('Your work')).toBe(work);
        // A wrong answer typed and checked: the look-again cue, still the answer step.
        const a = Number(item.params.a);
        const b = Number(item.params.b);
        const wrong = String((plus ? a + b : a - b) + 1);
        await userEvent.keyboard(wrong);
        expect(button('.ni-btt__checkwrap button')?.disabled).toBe(false);
        await tap('.ni-btt__checkwrap button');
        show(item, ageModeOf(template), { line: longestLine(item) }, undefined, true);
        await check(seed, 'look-again');
        expect(stepsRoot()?.dataset.step).toBe('answer');
        // Back to the mat (focus on it); Next again, the answer kept.
        const typed = () =>
          work
            ? [...document.querySelectorAll('.ni-btt__work .ni-btt__box')].map((e) => e.textContent)
            : typedAnswer();
        const before = JSON.stringify(typed());
        await tap('[data-cue="back"] button');
        await check(seed, 'back');
        expect(document.activeElement?.classList.contains('ni-btt__mat')).toBe(true);
        await tap('[data-cue="next"] button');
        expect(JSON.stringify(typed())).toBe(before);
        // Said once: the second Next does not repeat it.
        if (work) {
          expect(
            document.querySelector('.ni-btt [role="status"]')?.textContent?.includes('Your work'),
          ).toBe(false);
        }
      }
      expect(failing, `${id} steps that do not fit`).toEqual([]);
    },
    120_000,
  );

  it('three columns of disks: a resize between the steps keeps them, Back and Next work', async () => {
    await page.viewport(960, 600);
    const template = content.store.graph.templates['MDA.17.t1'] as ItemTemplate;
    show(engine.generateItemFromParams(template, { a: 990, b: 115, op: '-' }), 'g1-up');
    expect(await measure('MDA.17.t1')).toEqual([]);
    button('[data-trade="trade-tens-ones"]')?.click();
    button('[data-trade="trade-tens-ones"]')?.click();
    expect(await measure('MDA.17.t1')).toEqual([]);
    expect(tradeMat()).toEqual([9, 7, 20]);
    await tap('[data-cue="next"] button');
    await page.viewport(1280, 800);
    expect(await measure('MDA.17.t1')).toEqual([]);
    await page.viewport(960, 600);
    expect(await measure('MDA.17.t1')).toEqual([]);
    expect(stepsRoot()?.dataset.arrange).toBe('steps');
    expect(disksUnderFloor()).toEqual([]);
    if (stepsRoot()?.dataset.step === 'answer') await tap('[data-cue="back"] button');
    expect(await measure('MDA.17.t1')).toEqual([]);
    expect(tradeMat()).toEqual([9, 7, 20]);
  });

  it('a three-column compute mat of disks plays in steps, disks 26 px, labels 12 px', async () => {
    await page.viewport(960, 600);
    const base = engine.generateItem(content.store.graph.templates['MDA.12.t1'] as ItemTemplate, 1);
    const item = {
      ...base,
      widget: {
        format: 'base-ten-trade',
        start: { hundreds: 9, tens: 9, ones: 0 },
        operation: { op: '-', operand: { hundreds: 0, tens: 1, ones: 5 } },
        goal: 'compute',
        showAlgorithm: false,
        thenAsk: true,
      },
    } as GeneratedItem;
    show(item, 'g1-up');
    expect(await measure('990 − 15')).toEqual([]);
    expect(stepsRoot()?.dataset.arrange).toBe('steps');
    button('[data-trade="trade-tens-ones"]')?.click();
    expect(await measure('990 − 15')).toEqual([]);
    button('[data-trade="trade-tens-ones"]')?.click();
    expect(await measure('990 − 15')).toEqual([]);
    expect(tradeMat()).toEqual([9, 7, 20]);
    const disk = document.querySelector('.ni-btt__mat [data-piece^="hundreds-"]') as Element;
    // The largest unit the steps fit, the floor at least ("990 − 15" leaves the mat a little more).
    expect(Math.round(disk.getBoundingClientRect().width)).toBeGreaterThanOrEqual(26);
    expect(Number.parseFloat(getComputedStyle(disk).fontSize)).toBeGreaterThanOrEqual(12);
    expect(disksUnderFloor()).toEqual([]);
    await shot('disks-990-15', 'column-of-20');
  });

  it('the usual layout stays at 1280 × 800', async () => {
    await page.viewport(1280, 800);
    for (const id of STEP_TEMPLATES) {
      const template = content.store.graph.templates[id] as ItemTemplate;
      show(engine.generateItem(template, 1), ageModeOf(template));
      expect(await measure(id)).toEqual([]);
      expect(stepsRoot()?.dataset.arrange, id).not.toBe('steps');
      expect(count('.ni-btt__mat [data-col="hundreds"]')).toBe(1);
    }
  });

  // Review round 1 (#126): these templates are concrete, and the hint builder draws no picture
  // overlay for a concrete tier, so their hints are lines only: measured on every seed with the
  // look-again cue above. Should one ever draw a picture, this fails and its fit is to be checked.
  it('these concrete templates show no hint picture on any seed (their hints are lines)', () => {
    const pictures: string[] = [];
    for (const id of STEP_TEMPLATES) {
      const template = content.store.graph.templates[id] as ItemTemplate;
      for (const seed of SEEDS) {
        const item = engine.generateItem(template, seed);
        const picture = item.hints.find((h) => h.overlay && h.overlay.kind !== 'none')?.overlay;
        if (picture) pictures.push(`${id} seed ${seed}: ${picture.kind}`);
      }
    }
    expect(pictures).toEqual([]);
  });

  it.each(['MDA.03', 'MDA.12'])('the %s lesson, step by step, fits', async (skillId) => {
    await page.viewport(960, 600);
    const { graph } = content.store;
    const skill = graph.skills[skillId];
    const lesson = skill ? buildLesson(engine, graph, skill, pierPlayable) : null;
    if (!lesson) throw new Error(`no lesson for ${skillId}`);
    const failing: string[] = [];
    let steps = 0;
    for (const example of lesson.examples) {
      if (example.template.format !== 'base-ten-trade') continue;
      const demo = createDemoController({ strict: false, warn: () => {} });
      const line = example.steps[0]
        ? { say: example.steps[0].say, vars: example.steps[0].vars }
        : { say: lesson.intro };
      showLesson(example, 'g1-up', line, demo);
      const name = `${skillId} ${example.phase} ${example.example + 1}`;
      const first = await measure(name);
      if (first.length > 0) failing.push(`${name} first: ${first.join('; ')}`);
      for (const [i, step] of example.steps.entries()) {
        if (!step.action) continue;
        // Worked: the demo plays it; faded: the child is invited to it.
        if (example.phase === 'worked') await demo.play(step.action);
        else demo.invite(step.action);
        const misfit = await measure(name);
        steps += 1;
        if (misfit.length > 0)
          failing.push(
            `${name} step ${i + 1} (${step.action.op}): ${misfit.join('; ')} [${describeParts()}]`,
          );
        if (example.phase !== 'worked') {
          // The invited control is on screen (its step shown).
          const want =
            step.action.op === 'answer' || step.action.op === 'write-digit' ? 'answer' : 'pieces';
          expect(stepsRoot()?.dataset.step, `${name} step ${i + 1}`).toBe(want);
          demo.invite(null);
          await demo.play(step.action);
        }
      }
    }
    console.info(`${skillId} lesson at 960x600: ${steps} steps played`);
    expect(steps).toBeGreaterThan(3);
    expect(failing).toEqual([]);
  });
});

describe.each(FIT_VIEWPORTS)('Road Crew fits its formats at %s (#27)', (viewport: FitViewport) => {
  /** More stones than a request makes (one per item). */
  const STONES = 12;
  const stageSize = () => {
    const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
    return stage ? `${stage.clientWidth}x${stage.clientHeight}` : 'no stage';
  };

  it('every K–1 template of its formats fits its screen, which gives the widget the room the pier does', async () => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    await page.viewport(width, height);
    const { graph } = content.store;
    const templates = Object.values(graph.templates)
      .sort((a, b) => a.id.localeCompare(b.id))
      .filter((t) => roadCrew.formats.includes(t.format))
      .filter((t) => ['K', '1'].includes(String(graph.skills[t.skillId]?.grade)))
      // What does not fit the pier yet (`pierFitAllowlist.ts`) does not fit here either.
      .filter((t) => !fitAllowance(t, viewport));
    for (const format of roadCrew.formats) {
      expect(
        templates.some((t) => t.format === format),
        format,
      ).toBe(true);
    }
    const failing: string[] = [];
    for (const template of templates) {
      const item = engine.generateItem(template, 1);
      const ageMode = ageModeOf(template);
      show(item, ageMode);
      await measure(template.id);
      const pierRoom = stageSize();
      // In K the bubble shows no words (06 §5), so a line cannot change the layout.
      const states: FeedbackState[] = ageMode === 'k' ? [{}] : [{}, { line: longestLine(item) }];
      for (const state of states) {
        show(item, ageMode, state, STONES);
        const misfit = await measure(template.id);
        if (!state.line && stageSize() !== pierRoom) {
          misfit.push(`the workshop area is ${stageSize()}, the pier's is ${pierRoom}`);
        }
        const frame = document.querySelector<HTMLElement>('[data-testid="pier"]');
        const tray = document.querySelector<HTMLElement>('[data-testid="road-crew-tray"]');
        const box = tray?.getBoundingClientRect();
        if (frame?.dataset.workshop !== roadCrew.id) misfit.push('not the Road Crew screen');
        if (tray?.dataset.made !== String(STONES)) misfit.push('the row of stones is not drawn');
        if (
          !box ||
          box.left < 0 ||
          box.right > width + SLACK_PX ||
          box.bottom > height + SLACK_PX
        ) {
          misfit.push('the row of stones is off the screen');
        }
        if (misfit.length > 0) {
          failing.push(
            `${template.id} (${template.format}, ${template.tier})${state.line ? ' under a line' : ''}: ${misfit.join('; ')} [${describeParts()}]`,
          );
        }
      }
      if (SHOTS.includes(template.id)) {
        await page.screenshot({ path: `__fit__/${template.id}-road-crew-${viewport}.png` });
      }
    }
    console.info(
      `Road Crew fit at ${viewport}: ${templates.length} K–1 templates, ${failing.length} do not fit`,
    );
    expect(failing, 'templates that do not fit the Road Crew screen').toEqual([]);
  });

  it('a set stone differs from the road in fill as well as in edge', async () => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    await page.viewport(width, height);
    const template = Object.values(content.store.graph.templates).find(
      (t) => t.format === 'tap-count',
    ) as ItemTemplate;
    show(engine.generateItem(template, 1), ageModeOf(template), {}, STONES);
    for (let i = 0; i < 5; i += 1) await frame();
    const face = document.querySelector('[data-testid="road-crew-tray"] [data-part="stone-face"]');
    const road = document.querySelector<HTMLElement>('[data-part="road-way"]');
    const ratio = contrastRatio(
      face?.getAttribute('fill') ?? '',
      road ? getComputedStyle(road).backgroundColor : '',
    );
    console.info(`Road Crew set stone on the road: ${ratio.toFixed(2)}:1`);
    expect(ratio).toBeGreaterThanOrEqual(1.5);
  });

  it('the summary fits; the new stone, its ring and sparkle are never clipped by the picture', async () => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    await page.viewport(width, height);
    // The most stones a request makes (10), a hundredth stone (three digits and its flag), the first.
    const cases = [
      { made: 10, laid: 7 },
      { made: 10, laid: 100 },
      { made: 2, laid: 1 },
    ];
    for (const motion of [false, true])
      for (const ageMode of ['k', 'g1-up'] as const) {
        for (const { made, laid } of cases) {
          const what = `summary ${ageMode}${motion ? ' in motion' : ''}, ${made} made, stone ${laid}`;
          root.render(
            <UiProvider
              ageMode={ageMode}
              reducedMotion={!motion}
              narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
            >
              <PlayFrame
                top={<HomeButton onPress={() => {}} />}
                testId="pier-summary"
                shore="full"
                workshop={roadCrew.id}
                ground={roadGround}
              >
                <div className="flex h-full flex-col items-center justify-center gap-8">
                  <div className="flex items-center gap-5">
                    <SpeechBubble say="ui.roadcrew.done" tail="none" tone="sun" showText />
                    <ReplayButton onPress={() => {}} />
                  </div>
                  <RoadParade key={what} made={made} laid={laid} />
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
          const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
          expect(stage && misfits(stage), what).toEqual([]);
          const parade = document.querySelector<HTMLElement>('[data-testid="road-crew-parade"]');
          const p = parade?.getBoundingClientRect();
          const border = 3;
          const laidStone = parade?.querySelector<SVGSVGElement>(
            '[data-testid="road-crew-laid"] svg',
          );
          // Painted bounds: the geometry plus half its stroke (the ring's 4-unit stroke included).
          const inside = (el: Element) => {
            const r = el.getBoundingClientRect();
            const vb = laidStone?.viewBox.baseVal;
            const scale =
              el.closest('svg') === laidStone && vb?.height
                ? (laidStone?.getBoundingClientRect().height ?? 0) / vb.height
                : 0;
            const half = (Number(el.getAttribute('stroke-width') ?? 0) / 2) * scale;
            return (
              !!p &&
              r.left - half >= p.left + border - SLACK_PX &&
              r.right + half <= p.right - border + SLACK_PX &&
              r.top - half >= p.top + border - SLACK_PX &&
              r.bottom + half <= p.bottom - border + SLACK_PX
            );
          };
          // Everything the new stone draws: its ring, its sparkle, its flag, the stone and its number.
          const marks = [...(laidStone?.querySelectorAll('ellipse, path, text') ?? [])];
          expect(marks.length, what).toBeGreaterThan(2);
          const motions =
            parade?.querySelector('[data-testid="road-crew-laid"]')?.getAnimations() ?? [];
          if (motion)
            expect(motions.length, `${what}: the stone is set with motion`).toBeGreaterThan(0);
          // In motion, every frame of the stone's arrival, not only where it rests.
          for (const t of motion ? [0, 150, 300, 450, 585, 700, 800, 899] : [null]) {
            for (const a of motions) {
              a.pause();
              if (t !== null) a.currentTime = t;
            }
            for (const m of marks) {
              expect(
                inside(m),
                `${what}${t === null ? '' : ` at ${t} ms`}: ${m.tagName} clipped`,
              ).toBe(true);
            }
          }
          // The stones settle (the ring's and the sparkle's endless pulses aside).
          for (const a of parade?.getAnimations({ subtree: true }) ?? []) {
            if (a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY) a.finish();
          }
          const stored = [
            ...(parade?.querySelectorAll('[data-testid="road-crew-stored"] svg') ?? []),
          ];
          expect(stored.length, what).toBe(made - 1);
          for (const s of stored) {
            // A child can count them: 48 px wide or more, inside the picture.
            expect(s.getBoundingClientRect().width).toBeGreaterThanOrEqual(48);
            expect(inside(s), `${what}: a stored stone is clipped`).toBe(true);
          }
        }
      }
  });
});

describe.each(FIT_VIEWPORTS)(
  'Ten-Boat Dock fits its formats at %s (#28)',
  (viewport: FitViewport) => {
    /** The most planks a request makes: one per planned item, 10 at most (grade 2). */
    const PLANKS = 10;
    const stageSize = () => {
      const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
      return stage ? `${stage.clientWidth}x${stage.clientHeight}` : 'no stage';
    };
    /** A drawn Pebbling's painted box: its shapes, not its padded drawing box. */
    const painted = (el: Element) => {
      const boxes = [...el.querySelectorAll('path, ellipse, circle, rect')]
        .filter((n) => !n.closest('defs, pattern, clipPath, mask'))
        .map((n) => n.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0);
      return {
        left: Math.min(...boxes.map((r) => r.left)),
        right: Math.max(...boxes.map((r) => r.right)),
      };
    };

    it("every template it plays (CPS, ADD) fits with the pier's room; ten seats in two fives and the widest row fit", async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      const { graph } = content.store;
      const strands = tenBoatDock.routeStrands ?? [];
      const templates = Object.values(graph.templates)
        .sort((a, b) => a.id.localeCompare(b.id))
        .filter((t) => tenBoatDock.formats.includes(t.format))
        .filter((t) => strands.includes(graph.skills[t.skillId]?.strand as never))
        .filter((t) => !(ONLY && !ONLY.includes(t.format) && !ONLY.includes(t.id)))
        // What does not fit the pier yet (`pierFitAllowlist.ts`) does not fit here either.
        .filter((t) => !fitAllowance(t, viewport));
      for (const format of tenBoatDock.formats) {
        expect(
          templates.some((t) => t.format === format),
          format,
        ).toBe(true);
      }
      const failing: string[] = [];
      for (const template of templates) {
        const item = engine.generateItem(template, 1);
        const ageMode = ageModeOf(template);
        show(item, ageMode);
        await measure(template.id);
        const pierRoom = stageSize();
        const states: FeedbackState[] = ageMode === 'k' ? [{}] : [{}, { line: longestLine(item) }];
        for (const state of states) {
          show(item, ageMode, state, undefined, false, undefined, undefined, PLANKS);
          const misfit = await measure(template.id);
          if (!state.line && stageSize() !== pierRoom) {
            misfit.push(`the workshop area is ${stageSize()}, the pier's is ${pierRoom}`);
          }
          const frameEl = document.querySelector<HTMLElement>('[data-testid="pier"]');
          if (frameEl?.dataset.workshop !== tenBoatDock.id) misfit.push('not the dock screen');
          const tray = document.querySelector<HTMLElement>('[data-testid="dock-tray"]');
          if (tray?.dataset.total !== String(PLANKS)) misfit.push('the planks are not drawn');
          for (const [what, el] of [
            ['the planks', tray],
            ['the boat', document.querySelector('[data-testid="dock-boat"]')],
            ['the pier crew', document.querySelector('[data-testid="dock-pier-wait"]')],
          ] as const) {
            const box = el?.getBoundingClientRect();
            if (
              !box ||
              box.left < 0 ||
              box.right > width + SLACK_PX ||
              box.bottom > height + SLACK_PX
            ) {
              misfit.push(`${what} off the screen`);
            }
          }
          if (misfit.length > 0) {
            failing.push(
              `${template.id} (${template.format}, ${template.tier})${state.line ? ' under a line' : ''}: ${misfit.join('; ')} [${describeParts()}]`,
            );
          }
        }
        if (SHOTS.includes(template.id)) {
          await page.screenshot({ path: `__fit__/${template.id}-ten-boat-dock-${viewport}.png` });
        }
      }
      // The boat on the last screen: nine aboard and one seat empty, in two fives, none of them
      // drawn narrower than 22 px; the gap between the fives is clear; the mast is beside the seats.
      const boat = document.querySelector<HTMLElement>('[data-testid="dock-boat"]');
      const seats = [...(boat?.querySelectorAll('[data-seat]') ?? [])].sort(
        (a, b) => Number(a.getAttribute('data-seat')) - Number(b.getAttribute('data-seat')),
      );
      expect(seats.map((s) => s.getAttribute('data-taken'))).toEqual([
        ...Array(9).fill('true'),
        'false',
      ]);
      const boxes = seats.map((s) =>
        s.getAttribute('data-taken') === 'true' ? painted(s) : s.getBoundingClientRect(),
      );
      for (const [i, b] of boxes.entries()) {
        expect(
          b.right - b.left,
          `seat ${i} is ${(b.right - b.left).toFixed(1)} px wide`,
        ).toBeGreaterThanOrEqual(22);
      }
      const gap = (boxes[5]?.left ?? 0) - (boxes[4]?.right ?? 0);
      const within = Math.min(
        ...[0, 1, 2, 3, 5, 6, 7, 8].map((i) => (boxes[i + 1]?.left ?? 0) - (boxes[i]?.right ?? 0)),
      );
      console.info(
        `dock at ${viewport}: gap between the fives ${gap.toFixed(1)} px, within a five ≥ ${within.toFixed(1)} px`,
      );
      expect(gap).toBeGreaterThan(within + 6);
      const mast = boat?.querySelector('[data-part="mast"]')?.getBoundingClientRect();
      expect(mast && mast.left).toBeGreaterThan(boxes[9]?.right ?? Number.POSITIVE_INFINITY);
      console.info(
        `Ten-Boat Dock fit at ${viewport}: ${templates.length} templates, ${failing.length} do not fit`,
      );
      expect(failing, 'templates that do not fit the dock screen').toEqual([]);
    });

    it('the summary fits; the boat and the planks are never clipped, at rest or in motion', async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      for (const motion of [false, true])
        for (const ageMode of ['k', 'g1-up'] as const)
          for (const made of [PLANKS, 3, 0]) {
            const what = `summary ${ageMode}${motion ? ' in motion' : ''}, ${made} planks`;
            root.render(
              <UiProvider
                ageMode={ageMode}
                reducedMotion={!motion}
                narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
              >
                <PlayFrame
                  top={<HomeButton onPress={() => {}} />}
                  testId="pier-summary"
                  shore="full"
                  workshop={tenBoatDock.id}
                  ground={dockGround}
                >
                  <div className="flex h-full flex-col items-center justify-center gap-8">
                    <div className="flex items-center gap-5">
                      <SpeechBubble say="ui.dock.done" tail="none" tone="sun" showText />
                      <ReplayButton onPress={() => {}} />
                    </div>
                    <DockParade key={what} made={made} />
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
            const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
            expect(stage && misfits(stage), what).toEqual([]);
            const parade = document.querySelector<HTMLElement>('[data-testid="dock-parade"]');
            const p = parade?.getBoundingClientRect();
            const border = 3;
            const inside = (el: Element) => {
              const r = el.getBoundingClientRect();
              return (
                !!p &&
                r.left >= p.left + border - SLACK_PX &&
                r.right <= p.right - border + SLACK_PX &&
                r.top >= p.top + border - SLACK_PX &&
                r.bottom <= p.bottom - border + SLACK_PX
              );
            };
            const pieces = () => [
              ...(parade?.querySelectorAll(
                '[data-testid="dock-parade-boat"] [data-seat], [data-testid="dock-parade-boat"] svg, [data-plank-piece="flat"], [data-part="storehouse"]',
              ) ?? []),
            ];
            const motions = parade?.getAnimations({ subtree: true }) ?? [];
            if (motion) expect(motions.length, `${what}: it moves`).toBeGreaterThan(0);
            for (const t of motion ? [0, 250, 500, 800, 1000, 1300, 1600, 1999] : [null]) {
              for (const a of motions) {
                a.pause();
                if (t !== null) a.currentTime = t;
              }
              for (const m of pieces()) {
                expect(
                  inside(m),
                  `${what}${t === null ? '' : ` at ${t} ms`}: ${m.tagName} ${m.getAttribute('data-part') ?? m.closest('[data-testid]')?.getAttribute('data-testid')} clipped: ${[m.getBoundingClientRect(), p].map((r) => (r ? [r.left, r.top, r.right, r.bottom].map(Math.round).join(',') : '')).join(' in ')}`,
                ).toBe(true);
              }
            }
            // The motion settles (the Pebblings' endless idle loops aside).
            for (const a of motions) {
              if (a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY) a.finish();
            }
            const planks = [...(parade?.querySelectorAll('[data-plank-piece="flat"]') ?? [])];
            expect(planks.length, what).toBe(made);
            for (const s of planks) {
              // A child can count them: 48 px long or more, 14 px thick or more, in the picture.
              const box = s.getBoundingClientRect();
              expect(box.width).toBeGreaterThanOrEqual(48);
              expect(box.height, `${what}: plank thickness`).toBeGreaterThanOrEqual(14);
              expect(inside(s), `${what}: a plank is clipped`).toBe(true);
            }
            // Stacks of five, as the boat seats its crew: two stacks for ten.
            const stacks = [...(parade?.querySelectorAll('[data-stack]') ?? [])].map((x) =>
              Number(x.getAttribute('data-stack')),
            );
            expect(stacks, what).toEqual(
              Array.from({ length: Math.ceil(made / 5) }, (_, i) => Math.min(5, made - i * 5)),
            );
            expect(
              parade?.querySelectorAll('[data-testid="dock-parade-boat"] [data-taken="true"]')
                .length,
              `${what}: the boat comes home with its crew`,
            ).toBe(10);
          }
    });
  },
);

/** A far miss on a 0–20 line: the coolest dig, one ring of rays (the smallest thing the beach draws). */
const COOL_DIG = {
  widget: {
    format: 'number-line-place',
    min: 0,
    max: 20,
    ticksEvery: 1,
    labelsEvery: 5,
    target: 3,
    mode: 'place',
    snap: 'tick',
    vertical: false,
    valueScale: 1,
  },
  response: { kind: 'placement', value: 15 },
} as const satisfies NonNullable<SceneMoment['given']>;

/** A wrong compare answer: the chest stays closed, with a heap of sand beside it. */
const WRONG_CHEST = {
  widget: { format: 'compare', mode: 'numbers', left: 3, right: 5, ask: 'more' } as never,
  response: { kind: 'choice', id: 'left' },
} as const satisfies NonNullable<SceneMoment['given']>;

describe.each(FIT_VIEWPORTS)(
  'Treasure Beach fits its formats at %s (#28)',
  (viewport: FitViewport) => {
    /** The most gems a request makes: one per planned item, 10 at most (grade 2). */
    const GEMS = 10;
    const stageSize = () => {
      const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
      return stage ? `${stage.clientWidth}x${stage.clientHeight}` : 'no stage';
    };

    it("every template it plays (CMP, PV) fits with the pier's room; the dig, the chest and ten gems fit", async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      const { graph } = content.store;
      const strands = treasureBeach.routeStrands ?? [];
      const templates = Object.values(graph.templates)
        .sort((a, b) => a.id.localeCompare(b.id))
        .filter((t) => treasureBeach.formats.includes(t.format))
        .filter((t) => strands.includes(graph.skills[t.skillId]?.strand as never))
        .filter((t) => !(ONLY && !ONLY.includes(t.format) && !ONLY.includes(t.id)))
        .filter((t) => !fitAllowance(t, viewport));
      for (const format of treasureBeach.formats) {
        expect(
          templates.some((t) => t.format === format),
          format,
        ).toBe(true);
      }
      const failing: string[] = [];
      for (const template of templates) {
        const item = engine.generateItem(template, 1);
        const ageMode = ageModeOf(template);
        show(item, ageMode);
        await measure(template.id);
        const pierRoom = stageSize();
        const states: FeedbackState[] = ageMode === 'k' ? [{}] : [{}, { line: longestLine(item) }];
        for (const state of states) {
          show(item, ageMode, state, undefined, false, undefined, undefined, undefined, {
            gems: GEMS,
            given: COOL_DIG,
          });
          const misfit = await measure(template.id);
          if (!state.line && stageSize() !== pierRoom) {
            misfit.push(`the workshop area is ${stageSize()}, the pier's is ${pierRoom}`);
          }
          const frameEl = document.querySelector<HTMLElement>('[data-testid="pier"]');
          if (frameEl?.dataset.workshop !== treasureBeach.id) misfit.push('not the beach screen');
          const tray = document.querySelector<HTMLElement>('[data-testid="beach-tray"]');
          if (tray?.dataset.total !== String(GEMS)) misfit.push('the gems are not drawn');
          for (const [what, el] of [
            ['the gems', tray],
            ['the dig', document.querySelector('[data-testid="beach-dig"]')],
            ['the beads', document.querySelector('[data-testid="pier-progress"]')],
          ] as const) {
            const box = el?.getBoundingClientRect();
            if (
              !box ||
              box.left < 0 ||
              box.right > width + SLACK_PX ||
              box.bottom > height + SLACK_PX
            ) {
              misfit.push(`${what} off the screen`);
            }
          }
          if (misfit.length > 0) {
            failing.push(
              `${template.id} (${template.format}, ${template.tier})${state.line ? ' under a line' : ''}: ${misfit.join('; ')} [${describeParts()}]`,
            );
          }
        }
        if (SHOTS.includes(template.id)) {
          await page.screenshot({ path: `__fit__/${template.id}-treasure-beach-${viewport}.png` });
        }
      }
      console.info(
        `Treasure Beach fit at ${viewport}: ${templates.length} templates, ${failing.length} do not fit`,
      );
      expect(failing, 'templates that do not fit the beach screen').toEqual([]);

      // The coolest dig (the last screen) reads as a dig: its one ring of rays is 22 px or more
      // across, and the hole is drawn inside it.
      const dig = document.querySelector<HTMLElement>('[data-testid="beach-dig"]');
      expect(dig?.dataset.warmth).toBe('cool');
      expect(dig?.dataset.rays).toBe('1');
      const rays = [...(dig?.querySelectorAll('[data-part="ray"]') ?? [])].map((r) =>
        r.getBoundingClientRect(),
      );
      const across = Math.max(...rays.map((r) => r.right)) - Math.min(...rays.map((r) => r.left));
      const tall = Math.max(...rays.map((r) => r.bottom)) - Math.min(...rays.map((r) => r.top));
      console.info(
        `beach at ${viewport}: the coolest dig is ${across.toFixed(1)} × ${tall.toFixed(1)} px`,
      );
      expect(across).toBeGreaterThanOrEqual(22);
      expect(tall).toBeGreaterThanOrEqual(22);
      // Gems are counted: each is 22 px or more.
      for (const g of document.querySelectorAll('[data-testid="beach-tray"] svg')) {
        expect(g.getBoundingClientRect().width).toBeGreaterThanOrEqual(22);
      }
    });

    it('a wrong compare answer holds a visible state: the band differs from the idle band', async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      const template = content.store.graph.templates['CMP.02.t1' as never] as ItemTemplate;
      const item = engine.generateItem(template, 1);
      const drawn = () => {
        const dig = document.querySelector<HTMLElement>('[data-testid="beach-dig"]');
        return [...(dig?.querySelectorAll('[data-part]') ?? [])]
          .map((el) => el.getAttribute('data-part'))
          .filter((p) => p !== 'puff')
          .join(',');
      };
      show(item, 'k', {}, undefined, false, undefined, undefined, undefined, {
        gems: GEMS,
        given: null,
      });
      await measure(template.id);
      const idle = drawn();
      show(item, 'k', {}, undefined, false, undefined, undefined, undefined, {
        gems: GEMS,
        given: WRONG_CHEST,
      });
      await measure(template.id);
      const wrong = drawn();
      expect(wrong).toContain('sand-heap');
      expect(wrong).not.toEqual(idle);
      const heap = document.querySelector('[data-part="sand-heap"]')?.getBoundingClientRect();
      expect(heap && heap.width >= 22 && heap.right <= width && heap.bottom <= height).toBe(true);
    });

    it('the summary fits; the chest, the gems and the Storehouse are never clipped, at rest or in motion', async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      for (const motion of [false, true])
        for (const ageMode of ['k', 'g1-up'] as const)
          for (const made of [GEMS, 3, 0]) {
            const what = `summary ${ageMode}${motion ? ' in motion' : ''}, ${made} gems`;
            root.render(
              <UiProvider
                ageMode={ageMode}
                reducedMotion={!motion}
                narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
              >
                <PlayFrame
                  top={<HomeButton onPress={() => {}} />}
                  testId="pier-summary"
                  shore="full"
                  workshop={treasureBeach.id}
                  ground={beachGround}
                >
                  <div className="flex h-full flex-col items-center justify-center gap-8">
                    <div className="flex items-center gap-5">
                      <SpeechBubble say="ui.beach.done" tail="none" tone="sun" showText />
                      <ReplayButton onPress={() => {}} />
                    </div>
                    <BeachParade key={what} made={made} />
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
            const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
            expect(stage && misfits(stage), what).toEqual([]);
            const parade = document.querySelector<HTMLElement>('[data-testid="beach-parade"]');
            const p = parade?.getBoundingClientRect();
            const border = 3;
            /** The drawn art's box (its shapes), not its padded drawing box. */
            const drawn = (el: Element) => {
              const boxes = [...el.querySelectorAll('path, ellipse, circle, rect, polygon')]
                .filter((n) => !n.closest('defs, pattern, clipPath, mask'))
                .map((n) => n.getBoundingClientRect())
                .filter((r) => r.width > 0 && r.height > 0);
              const left = Math.min(...boxes.map((r) => r.left));
              const top = Math.min(...boxes.map((r) => r.top));
              const right = Math.max(...boxes.map((r) => r.right));
              const bottom = Math.max(...boxes.map((r) => r.bottom));
              return { left, top, right, bottom, width: right - left, height: bottom - top };
            };
            const boxOf = (el: Element) =>
              el.getAttribute('data-part') === 'storehouse'
                ? drawn(el)
                : el.getBoundingClientRect();
            const inside = (el: Element) => {
              const r = boxOf(el);
              return (
                !!p &&
                r.left >= p.left + border - SLACK_PX &&
                r.right <= p.right - border + SLACK_PX &&
                r.top >= p.top + border - SLACK_PX &&
                r.bottom <= p.bottom - border + SLACK_PX
              );
            };
            const pieces = () => [
              ...(parade?.querySelectorAll(
                '[data-testid="beach-parade-chest"] svg, [data-testid="beach-parade-gems"] svg, [data-part="storehouse"]',
              ) ?? []),
            ];
            const house = parade?.querySelector('[data-part="storehouse"]');
            const motions = parade?.getAnimations({ subtree: true }) ?? [];
            if (motion) expect(motions.length, `${what}: it moves`).toBeGreaterThan(0);
            for (const t of motion ? [0, 250, 500, 800, 1100, 1400, 1700, 1999] : [null]) {
              for (const a of motions) {
                a.pause();
                if (t !== null) a.currentTime = t;
              }
              for (const m of pieces()) {
                expect(
                  inside(m),
                  `${what}${t === null ? '' : ` at ${t} ms`}: ${m.tagName} ${m.getAttribute('data-part') ?? m.closest('[data-testid]')?.getAttribute('data-testid')} clipped: ${[boxOf(m), p].map((r) => (r ? [r.left, r.top, r.right, r.bottom].map(Math.round).join(',') : '')).join(' in ')}`,
                ).toBe(true);
              }
            }
            for (const a of motions) {
              if (a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY) a.finish();
            }
            const gems = [
              ...(parade?.querySelectorAll('[data-testid="beach-parade-gems"] svg') ?? []),
            ];
            expect(gems.length, what).toBe(made);
            for (const g of gems) {
              // A child can count them: 40 px or more, in the picture.
              expect(g.getBoundingClientRect().width, `${what}: gem size`).toBeGreaterThanOrEqual(
                40,
              );
            }
            // Groups of five.
            const groups = [...(parade?.querySelectorAll('[data-group]') ?? [])].map((x) =>
              Number(x.getAttribute('data-group')),
            );
            expect(groups, what).toEqual(
              Array.from({ length: Math.ceil(made / 5) }, (_, i) => Math.min(5, made - i * 5)),
            );
            // The Storehouse is as large as the panel allows: its drawing is 72 px tall or more.
            const store = house ? drawn(house) : null;
            console.info(`${what} at ${viewport}: Storehouse drawn ${store?.height.toFixed(1)} px`);
            expect(store?.height ?? 0, `${what}: Storehouse height`).toBeGreaterThanOrEqual(72);
            expect(
              parade?.querySelector('[data-chest]')?.getAttribute('data-chest'),
              `${what}: the chest`,
            ).toBe(made > 0 ? 'open' : 'shut');
          }
    });
  },
);

describe.each(FIT_VIEWPORTS)(
  'Lantern Grove fits its formats at %s (#27)',
  (viewport: FitViewport) => {
    /** The most lanterns a request has: one per planned item, 10 at most (grade 2). */
    const LANTERNS = 10;
    const stageSize = () => {
      const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
      return stage ? `${stage.clientWidth}x${stage.clientHeight}` : 'no stage';
    };

    it("every template of its formats, dressed, fits its screen with the pier's room; the lantern string fits", async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      const { graph } = content.store;
      const templates = Object.values(graph.templates)
        .sort((a, b) => a.id.localeCompare(b.id))
        .filter((t) => lanternGrove.formats.includes(t.format))
        .filter((t) => !(ONLY && !ONLY.includes(t.format) && !ONLY.includes(t.id)))
        // What does not fit the pier yet (`pierFitAllowlist.ts`) does not fit here either.
        .filter((t) => !fitAllowance(t, viewport));
      for (const format of lanternGrove.formats) {
        expect(
          templates.some((t) => t.format === format),
          format,
        ).toBe(true);
      }
      const failing: string[] = [];
      for (const template of templates) {
        const item = engine.generateItem(template, 1);
        const ageMode = ageModeOf(template);
        show(item, ageMode);
        await measure(template.id);
        const pierRoom = stageSize();
        const states: FeedbackState[] = ageMode === 'k' ? [{}] : [{}, { line: longestLine(item) }];
        for (const state of states) {
          show(item, ageMode, state, undefined, false, undefined, LANTERNS);
          const misfit = await measure(template.id);
          if (!state.line && stageSize() !== pierRoom) {
            misfit.push(`the workshop area is ${stageSize()}, the pier's is ${pierRoom}`);
          }
          const frame = document.querySelector<HTMLElement>('[data-testid="pier"]');
          const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
          const tray = document.querySelector<HTMLElement>('[data-testid="grove-tray"]');
          const box = tray?.getBoundingClientRect();
          const lanterns = [...(tray?.querySelectorAll<HTMLElement>('[data-grove-lantern]') ?? [])];
          if (frame?.dataset.workshop !== lanternGrove.id)
            misfit.push('not the Lantern Grove screen');
          if (lanterns.length !== LANTERNS) misfit.push(`${lanterns.length} lanterns drawn`);
          if (lanterns.some((l) => l.getBoundingClientRect().height < 44)) {
            misfit.push('a lantern under 44 px tall');
          }
          // Clear of the ferns in the frame's bottom corners (40 px wide).
          if (box && box.right > width - 40) misfit.push('the lantern string is over the ferns');
          if (
            !box ||
            box.left < 0 ||
            box.right > width + SLACK_PX ||
            box.bottom > height + SLACK_PX ||
            (stage && box.top < stage.getBoundingClientRect().bottom)
          ) {
            misfit.push('the lantern string is off the screen or over the mat');
          }
          if (misfit.length > 0) {
            failing.push(
              `${template.id} (${template.format}, ${template.tier})${state.line ? ' under a line' : ''}: ${misfit.join('; ')} [${describeParts()}]`,
            );
          }
        }
        if (SHOTS.includes(template.id)) {
          await page.screenshot({ path: `__fit__/${template.id}-lantern-grove-${viewport}.png` });
        }
      }
      console.info(
        `Lantern Grove fit at ${viewport}: ${templates.length} templates, ${failing.length} do not fit`,
      );
      expect(failing, 'templates that do not fit the Lantern Grove screen').toEqual([]);
    });

    it('the summary fits with the parade of the most lanterns a request makes', async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      for (const ageMode of ['k', 'g1-up'] as const) {
        root.render(
          <UiProvider
            ageMode={ageMode}
            reducedMotion
            narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
          >
            <PlayFrame
              top={<HomeButton onPress={() => {}} />}
              testId="pier-summary"
              shore="full"
              workshop={lanternGrove.id}
              ground={groveGround}
            >
              <div className="flex h-full flex-col items-center justify-center gap-8">
                <div className="flex items-center gap-5">
                  <SpeechBubble say="ui.grove.done" tail="none" tone="sun" showText />
                  <ReplayButton onPress={() => {}} />
                </div>
                <GroveParade made={10} />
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
        const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
        expect(stage && misfits(stage), `summary ${ageMode}`).toEqual([]);
        const parade = document.querySelector<HTMLElement>('[data-testid="grove-parade"]');
        const lit = [...(parade?.querySelectorAll('[data-lantern="lit"]') ?? [])];
        expect(lit.length).toBe(10);
        // A child can count them: every lantern drawn 48 px tall or more (cap to cap, 24 of
        // its 28 units; the hanger is the rest), inside the picture.
        const panel = parade?.getBoundingClientRect();
        for (const l of lit) {
          const r = l.getBoundingClientRect();
          expect((r.height * 24) / 28).toBeGreaterThanOrEqual(48);
          expect(panel && r.right <= panel.right + 1 && r.bottom <= panel.bottom + 1).toBe(true);
        }
      }
    });
  },
);

describe.each(FIT_VIEWPORTS)(
  'the placement adventure fits its probes at %s (#26)',
  (viewport: FitViewport) => {
    const stageSize = () => {
      const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
      return stage ? `${stage.clientWidth}x${stage.clientHeight}` : 'no stage';
    };

    it('every probe template gets the pier\'s room; the box row and the "not yet" key fit', async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      const { graph } = content.store;
      // The templates a probe can draw (04 §5 step 2), as the placement runner picks them.
      const ids = new Set(
        Object.keys(graph.skills).flatMap((s) => engine.probeTemplates(graph, s)),
      );
      const templates = [...ids]
        .map((id) => graph.templates[id])
        .filter(
          (t): t is ItemTemplate =>
            t !== undefined && pierPlayable(t) && !fitAllowance(t, viewport),
        )
        .filter((t) => !(ONLY && !ONLY.includes(t.format)))
        .sort((a, b) => a.id.localeCompare(b.id));
      expect(templates.length).toBeGreaterThan(100);
      const failing: string[] = [];
      for (const template of templates) {
        const item = engine.generateItem(template, 1, { difficulty: 0 });
        const ageMode = ageModeOf(template);
        show(item, ageMode);
        await measure(template.id);
        const pierRoom = stageSize();
        // Grade 2 has 20 boxes a day, kindergarten 12.
        const boxes = ageMode === 'k' ? 12 : 20;
        show(item, ageMode, {}, undefined, false, boxes);
        const misfit = await measure(template.id);
        if (stageSize() !== pierRoom) {
          const rows = [
            ...document.querySelectorAll<HTMLElement>(
              '[data-testid=pier] > header, [data-testid=pier] > footer',
            ),
          ]
            .map((e) => Math.round(e.getBoundingClientRect().height))
            .join('/');
          misfit.push(
            `the workshop area is ${stageSize()}, the pier's is ${pierRoom} (header/footer ${rows})`,
          );
        }
        const row = document.querySelector<HTMLElement>('[data-testid="placement-progress"]');
        const r = row?.getBoundingClientRect();
        const box = row?.querySelector('svg')?.getBoundingClientRect();
        if (!r || r.left < 0 || r.right > width + SLACK_PX || r.bottom > height + SLACK_PX) {
          misfit.push('the row of boxes is off the screen');
        } else if (r.height > (box?.height ?? 0) + SLACK_PX) {
          misfit.push('the row of boxes wraps');
        }
        if ((box?.width ?? 0) < 22) misfit.push('a box is drawn under 22 px');
        const skip = document.querySelector<HTMLElement>('header [data-placement-skip]');
        const k = skip?.getBoundingClientRect();
        const min = ageMode === 'k' ? 80 : 64;
        if (!k || k.width < min || k.height < min || k.right > width + SLACK_PX) {
          misfit.push(
            `the "not yet" key is ${k ? `${Math.round(k.width)}x${Math.round(k.height)}` : 'missing'}`,
          );
        }
        if (misfit.length > 0) {
          failing.push(
            `${template.id} (${template.format}, ${template.tier}): ${misfit.join('; ')}`,
          );
        }
      }
      console.info(
        `placement fit at ${viewport}: ${templates.length} probe templates, ${failing.length} do not fit`,
      );
      expect(failing, 'probe templates that do not fit the placement screen').toEqual([]);
    });
  },
);

/** A painted svg's ink box: its shapes, with half of any stroke. */
function svgInk(svg: SVGSVGElement) {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const n of svg.querySelectorAll<SVGGraphicsElement>(
    'path, rect, circle, ellipse, line, polygon, polyline',
  )) {
    if (n.closest('defs, clipPath, mask, pattern')) continue;
    const q = n.getBoundingClientRect();
    const st = getComputedStyle(n);
    const stroked = st.stroke !== 'none' && st.stroke !== '';
    if ((q.width <= 0 && q.height <= 0) || (st.fill === 'none' && !stroked)) continue;
    const m = n.getScreenCTM();
    const half = stroked
      ? ((Number.parseFloat(st.strokeWidth) || 0) / 2) * (m ? Math.hypot(m.a, m.b) : 1)
      : 0;
    [l, t, r, b] = [
      Math.min(l, q.left - half),
      Math.min(t, q.top - half),
      Math.max(r, q.right + half),
      Math.max(b, q.bottom + half),
    ];
  }
  return { l, t, r, b };
}

// The guide's look at a wrong try (#34) stands at the stage's corner; on a widget with a control
// there (CPS.09.t2's "↑") its painted box once covered the control's corner. The feedback state of
// each format's first and last template and CPS.09.t2, K templates in K and the rest with their
// longest line, at 960 × 600, 1180 × 820 and 1280 × 800: the guide is painted, and its ink stays
// at least 4 px clear of every control's box.
describe('the guide during feedback stays clear of every control (#36)', () => {
  const CONTROLS =
    'button, [role="button"], [role="slider"], input, select, a[href], [draggable="true"], .ni-draggable';
  const misses = (): string[] => {
    const svg = document.querySelector<SVGSVGElement>('[data-testid="guide-think"] svg');
    if (!svg) return ['no guide'];
    const g = svgInk(svg);
    // Not painted is a miss, unless guideSpot found no clear spot anywhere (data-spot="none",
    // counted apart and capped below): never placed, or hidden by a regression, fails.
    const shown = svg.closest<HTMLElement>('[data-testid="guide-think"]');
    if (shown?.dataset.spot === 'none') return ['no room'];
    if (!Number.isFinite(g.l) || (shown && getComputedStyle(shown).visibility === 'hidden'))
      return ['guide not painted'];
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(CONTROLS)) {
      if (el.closest('[aria-hidden="true"], [inert]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') continue;
      const gap = Math.max(r.left - g.r, g.l - r.right, r.top - g.b, g.t - r.bottom);
      if (gap < 4 - 0.05) {
        const name = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 12) ?? '';
        out.push(`"${name}" ${gap.toFixed(1)} px`);
      }
    }
    return out;
  };

  it.each(['960x600', '1180x820', '1280x800'])('at %s', async (viewport) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    await page.viewport(width, height);
    const failing: string[] = [];
    const noRoom: string[] = [];
    let checked = 0;
    // Each format's first and last template (fit B's time limit: every template takes minutes),
    // and CPS.09.t2, whose "↑" the guide covered (#36).
    const byFormat = new Map<string, ItemTemplate[]>();
    for (const t of Object.values(content.store.graph.templates).sort((a, b) =>
      a.id.localeCompare(b.id),
    ))
      byFormat.set(t.format, [...(byFormat.get(t.format) ?? []), t]);
    const sample = new Set<ItemTemplate>();
    for (const ts of byFormat.values()) {
      sample.add(ts[0] as ItemTemplate);
      sample.add(ts[ts.length - 1] as ItemTemplate);
    }
    const cps = content.store.graph.templates['CPS.09.t2'];
    if (cps) sample.add(cps);
    for (const template of sample) {
      if (ONLY && !ONLY.includes(template.format) && !ONLY.includes(template.id)) continue;
      const item = engine.generateItem(template, 1);
      const k = ageModeOf(template) === 'k';
      // As in play: the item on screen, then a wrong try's feedback over it (the guide comes in).
      show(item, k ? 'k' : 'g1-up');
      await measure(template.id);
      const line = k ? { say: 'fb.retry' as const } : longestLine(item);
      show(item, k ? 'k' : 'g1-up', { line }, undefined, true);
      await measure(template.id);
      checked += 1;
      const m = misses();
      if (m[0] === 'no room') noRoom.push(template.id);
      else if (m.length > 0) failing.push(`${template.id} (${template.format}): ${m.join('; ')}`);
    }
    console.info(
      `guide at ${viewport}: ${checked} feedback states, ${failing.length} overlap, no room: ${noRoom.join(', ')}`,
    );
    console.info(failing.join('\n'));
    // The whole sample unless VITE_FIT_ONLY narrows it to some formats or templates.
    expect(checked).toBeGreaterThan(ONLY ? 0 : 60);
    expect(failing).toEqual([]);
    // Not drawn for want of room only rarely (at 960 × 600: two shape-sort sorts fill the stage).
    expect(noRoom.length, noRoom.join(', ')).toBeLessThanOrEqual(4);
  });
});

describe.each(FIT_VIEWPORTS)('the feedback flow fits the pier at %s', (viewport: FitViewport) => {
  const [width, height] = viewport.split('x').map(Number) as [number, number];
  const templates = () =>
    Object.values(content.store.graph.templates)
      .sort((a, b) => a.id.localeCompare(b.id))
      .filter((t) => !(ONLY && !ONLY.includes(t.format)) && !fitAllowance(t, viewport));

  it('every template still fits with the look-again cue and its longest hint or solution line', async () => {
    await page.viewport(width, height);
    const failing: string[] = [];
    let checked = 0;
    for (const template of templates()) {
      // In K the bubble shows no words (06 §5), so a line cannot change the layout.
      if (ageModeOf(template) === 'k') continue;
      const item = engine.generateItem(template, 1);
      const line = longestLine(item);
      show(item, 'g1-up', { line });
      const misfit = await measure(template.id);
      checked += 1;
      if (SHOTS.includes(template.id)) {
        await page.screenshot({ path: `__fit__/${template.id}-line-${viewport}.png` });
      }
      if (misfit.length > 0) {
        failing.push(
          `${template.id} (${template.format}) with "${line ? planLine(content.narration, line.say, line.vars)?.text : ''}": ${misfit.join('; ')} [${describeParts()}]`,
        );
      }
    }
    expect(checked).toBeGreaterThan(100);
    console.info(
      `pier feedback fit at ${viewport}: ${checked} templates with a line, ${failing.length} do not fit`,
    );
    expect(failing, 'templates that do not fit under a hint line').toEqual([]);
  });

  it('every hint picture fits its card, with a close button a child can hit', async () => {
    await page.viewport(width, height);
    const failing: string[] = [];
    let checked = 0;
    for (const template of templates()) {
      const item = engine.generateItem(template, 1);
      const picture = item.hints.find((h) => h.overlay && h.overlay.kind !== 'none')?.overlay;
      if (!picture) continue;
      show(item, ageModeOf(template), { picture });
      await measure(template.id);
      let card: HTMLElement | null = null;
      for (let i = 0; i < SETTLE_LIMIT_FRAMES && !card?.querySelector('.ni-stimulus'); i += 1) {
        await frame();
        card = document.querySelector<HTMLElement>('[data-testid="pier-hint-picture"]');
      }
      checked += 1;
      const misfit = card?.querySelector('.ni-stimulus')
        ? cardMisfits(card)
        : ['the picture did not render'];
      if (SHOTS.includes(template.id)) {
        await page.screenshot({ path: `__fit__/${template.id}-picture-${viewport}.png` });
      }
      if (misfit.length > 0) failing.push(`${template.id} (${picture.kind}): ${misfit.join('; ')}`);
    }
    expect(checked).toBeGreaterThan(100);
    console.info(
      `pier hint pictures at ${viewport}: ${checked} pictures, ${failing.length} do not fit`,
    );
    expect(failing, 'hint pictures that do not fit their card').toEqual([]);
  });

  it.each(['k', 'g1-up'] as const)(
    'the break offer and the hint button fit (%s)',
    async (ageMode) => {
      await page.viewport(width, height);
      root.render(
        <UiProvider
          ageMode={ageMode}
          reducedMotion
          narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
        >
          <BreakOffer onKeep={() => {}} onBreak={() => {}} onLeave={() => {}} />
        </UiProvider>,
      );
      let screen: HTMLElement | null = null;
      for (let i = 0; i < SETTLE_LIMIT_FRAMES && !screen; i += 1) {
        await frame();
        screen = document.querySelector<HTMLElement>('[data-testid="pier-break"]');
      }
      if (!screen) throw new Error('the break offer did not render');
      await frame();
      const stage = screen.querySelector<HTMLElement>('[data-testid="pier-stage"]') as HTMLElement;
      expect(stage.scrollHeight - stage.clientHeight).toBeLessThanOrEqual(SLACK_PX);
      expect(stage.scrollWidth - stage.clientWidth).toBeLessThanOrEqual(SLACK_PX);
      expect(cardMisfits(stage)).toEqual([]);
      expect(stage.querySelectorAll('button:not(.ni-bubble)')).toHaveLength(2);
      const words = stage.querySelector<HTMLElement>('.ni-bubble');
      expect(words?.textContent).toMatch(/stop/);
      expect(
        Number.parseFloat(getComputedStyle(words as HTMLElement).fontSize),
      ).toBeGreaterThanOrEqual(MIN_TEXT_PX);
      if (SHOTS.includes('break')) {
        await page.screenshot({ path: `__fit__/break-${ageMode}-${viewport}.png` });
      }

      // The lightbulb in the top row of an item.
      const template = Object.values(content.store.graph.templates).find(
        (t) => t.format === 'number-pad' && !fitAllowance(t, viewport),
      ) as ItemTemplate;
      show(engine.generateItem(template, 1), ageMode);
      await measure(template.id);
      const hint = document.querySelector<HTMLElement>('[data-testid="pier"] header .ni-hint');
      const r = hint?.getBoundingClientRect();
      expect(Math.min(r?.width ?? 0, r?.height ?? 0)).toBeGreaterThanOrEqual(MIN_TARGET_PX);
    },
  );
});

/** A lesson example on screen as the lesson player shows it: input off, the lesson's controls. */
function showLesson(
  example: LessonExamplePlay,
  ageMode: AgeMode,
  line: SpokenLine,
  demo: WidgetDemo,
  /** `turn`: the child's turn at the end of a faded example (RequestPlay), the widget theirs. */
  phase: 'lesson' | 'turn' = 'lesson',
) {
  shown += 1;
  root.render(
    <UiProvider
      ageMode={ageMode}
      reducedMotion
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      <PlayItemScreen
        item={{
          templateId: example.item.templateId,
          widget: example.item.widget,
          prompt: { narration: line.say, vars: line.vars },
        }}
        lesson={{
          onReplay: () => {},
          // "I can try" is offered during the worked examples, from grade 1 (03 §6.2).
          onSkip: ageMode === 'k' || example.phase !== 'worked' ? null : () => {},
        }}
        tier={example.item.tier}
        itemKey={shown}
        phase={phase}
        cue={null}
        line={line}
        demo={demo}
        progress={{ done: 0, total: 5 }}
        onLeave={() => {}}
        onNext={() => {}}
        onResponse={() => {}}
        onInteract={() => {}}
      />
    </UiProvider>,
  );
}

describe.each(FIT_VIEWPORTS)('every lesson fits the pier at %s', (viewport: FitViewport) => {
  it('each example on its widget, with the lesson controls and its longest line', async () => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    await page.viewport(width, height);
    const { graph } = content.store;
    const length = (l: SpokenLine) => planLine(content.narration, l.say, l.vars)?.text.length ?? 0;
    const failing: string[] = [];
    const notShown: string[] = [];
    const fitsAgain: string[] = [];
    // The example that fits with the least room to spare (named in the log, for evidence).
    let tightest = { id: '', spare: Number.POSITIVE_INFINITY };
    let lessons = 0;
    let examples = 0;
    let allowed = 0;
    for (const skillId of [...graph.nodes].sort()) {
      const skill = graph.skills[skillId];
      const lesson = skill ? buildLesson(engine, graph, skill, pierPlayable) : null;
      if (!skill || !lesson) continue;
      if (ONLY && !lesson.examples.some((e) => ONLY.includes(e.template.format))) continue;
      lessons += 1;
      const ageMode: AgeMode = skill.grade === 'K' ? 'k' : 'g1-up';
      for (const example of lesson.examples) {
        const lines: SpokenLine[] = example.steps.map((s) => ({ say: s.say, vars: s.vars }));
        // The first example also carries the intro, and the last one the outro.
        if (example === lesson.examples[0]) lines.push({ say: lesson.intro });
        if (example === lesson.examples.at(-1) && lesson.outro) lines.push({ say: lesson.outro });
        const line = lines.sort((a, b) => length(b) - length(a))[0] as SpokenLine;
        const demo = createDemoController({ strict: false, warn: () => {} });
        showLesson(example, ageMode, line, demo);
        const id = `${skillId} ${example.phase} ${example.example + 1} (${example.template.id}, ${example.template.format})`;
        const misfit = await measure(id);
        examples += 1;
        if (SHOTS.includes(`${skillId}:${example.phase}:${example.example}`)) {
          await page.screenshot({
            path: `__fit__/lesson-${skillId}-${example.phase}${example.example}-${viewport}.png`,
          });
        }
        // The lesson's own buttons: a child can hit them, and the line can be read. No widget's
        // allowance covers these.
        const controls: string[] = [];
        const header = document.querySelector<HTMLElement>('[data-testid="pier"] header');
        for (const button of header?.querySelectorAll<HTMLElement>('button:not(.ni-bubble)') ??
          []) {
          const r = button.getBoundingClientRect();
          if (Math.min(r.width, r.height) < MIN_TARGET_PX - SLACK_PX) {
            controls.push(`a lesson button of ${Math.round(r.width)}x${Math.round(r.height)} px`);
          }
        }
        const words = header?.querySelector<HTMLElement>('.ni-bubble__text');
        if (words && Number.parseFloat(getComputedStyle(words).fontSize) < MIN_TEXT_PX) {
          controls.push(`the line is set in ${getComputedStyle(words).fontSize}`);
        }
        if (header && header.scrollWidth - header.clientWidth > SLACK_PX) {
          controls.push(`the top row is ${header.scrollWidth - header.clientWidth} px too wide`);
        }
        if (controls.length > 0) failing.push(`${id}: ${controls.join('; ')}`);
        if (misfit.includes(FALLBACK)) {
          failing.push(`${id}: ${FALLBACK}`);
          continue;
        }
        const known = LESSON_FIT_EXCEPTIONS.find(
          (x) =>
            x.example === `${skillId}:${example.phase}:${example.example}` &&
            x.at.includes(viewport),
        );
        if (known && misfit.length === 0) fitsAgain.push(known.example);
        const stageEl = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
        const rootEl = stageEl?.querySelector<HTMLElement>('.ni-widget')?.firstElementChild;
        if (misfit.length === 0 && stageEl && rootEl) {
          const pad = 2 * Number.parseFloat(getComputedStyle(stageEl).paddingTop);
          const spare = stageEl.clientHeight - pad - rootEl.getBoundingClientRect().height;
          const parts = [...rootEl.children].reduce(
            (sum, el) => sum + el.getBoundingClientRect().height,
            0,
          );
          // Room the widget's own parts leave in the area, whatever the root stretches to.
          const free = Math.min(spare, stageEl.clientHeight - pad - parts);
          if (Number.isFinite(free) && Math.abs(free) < Math.abs(tightest.spare)) {
            tightest = { id, spare: Math.round(free) };
          }
        }
        // A template the item check already lists for this viewport is not held against the lesson.
        if (misfit.length > 0 && (known || fitAllowance(example.template, viewport))) allowed += 1;
        else if (misfit.length > 0)
          failing.push(`${id}: ${misfit.join('; ')} [${describeParts()}]`);
        // Demo mode: the ops this widget animates, against the ops the example's steps ask for.
        example.steps.forEach((step, i) => {
          if (step.action && !demo.ops.includes(step.action.op)) {
            notShown.push(
              `${skillId} ${example.phase} ${example.example + 1} step ${i + 1}: ${step.action.op} (${example.template.format})`,
            );
          }
        });
      }
    }
    console.info(
      `pier lesson fit at ${viewport}: ${lessons} lessons, ${examples} examples, ${failing.length} do not fit, ${allowed} on the allowlist, ${notShown.length} steps a widget cannot show; tightest fit: ${tightest.id} (${tightest.spare} px to spare)`,
    );
    if (!ONLY) {
      expect(lessons).toBeGreaterThan(50);
      expect(notShown, 'lesson steps whose action the widget does not animate').toEqual([
        ...LESSON_OPS_NOT_SHOWN,
      ]);
    }
    expect(failing, 'lesson examples that do not fit the workshop area').toEqual([]);
    expect(fitsAgain, 'listed lesson examples that fit: remove them from the list').toEqual([]);
  });
});

// A worked step says what the demo does ("This piece fits here."), so the demo must be seen to do
// it: after each worked step's action the widget shows something it did not show before. Held for
// the shape widgets, whose seeded examples are other shapes and outlines now that the examples aim
// at the built template stats (#11): a demo that could not place a piece in the new outline would
// leave the words over an unchanged picture.
/** A right 701 − 516: two trades (a pallet into rods, then a rod into units), the widest band. */
const TWO_TRADES = {
  widget: {
    format: 'base-ten-trade',
    start: { hundreds: 7, tens: 0, ones: 1 },
    operation: { op: '-', operand: { hundreds: 5, tens: 1, ones: 6 } },
    goal: 'compute',
    showAlgorithm: true,
    thenAsk: true,
  },
  response: { kind: 'number', value: 185 },
} as const satisfies NonNullable<SceneMoment['given']>;
/** A right 65 + 15 on the number pad: one fuse (ten units into a rod). */
const ONE_FUSE = {
  widget: {
    format: 'number-pad',
    stimulus: { kind: 'none' },
    expression: {
      tokens: [
        { t: 'num', v: 65 },
        { t: 'op', v: '+' },
        { t: 'num', v: 15 },
        { t: 'rel', v: '=' },
        { t: 'blank', id: 'x' },
      ],
    },
    blanks: [{ id: 'x', maxDigits: 3 }],
    unit: null,
  },
  response: { kind: 'number', value: 80 },
} as const satisfies NonNullable<SceneMoment['given']>;
/** A right 93 − 18 on the number pad: one trade (a rod into units). */
const ONE_TRADE = {
  ...ONE_FUSE,
  widget: {
    ...ONE_FUSE.widget,
    expression: {
      tokens: [
        { t: 'num', v: 93 },
        { t: 'op', v: '-' },
        { t: 'num', v: 18 },
        { t: 'rel', v: '=' },
        { t: 'blank', id: 'x' },
      ],
    },
  },
  response: { kind: 'number', value: 75 },
} as const satisfies NonNullable<SceneMoment['given']>;
/** A right 34 + 25: no regrouping, so the kiln with its new brick only. */
const NO_REGROUP = {
  ...ONE_FUSE,
  widget: {
    ...ONE_FUSE.widget,
    expression: {
      tokens: [
        { t: 'num', v: 34 },
        { t: 'op', v: '+' },
        { t: 'num', v: 25 },
        { t: 'rel', v: '=' },
        { t: 'blank', id: 'x' },
      ],
    },
  },
  response: { kind: 'number', value: 59 },
} as const satisfies NonNullable<SceneMoment['given']>;

describe.each(FIT_VIEWPORTS)(
  'Brick Factory fits its formats at %s (#29)',
  (viewport: FitViewport) => {
    /** The most bricks a request makes: one per planned item, 10 at most (grade 2). */
    const BRICKS = 10;
    const stageSize = () => {
      const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
      return stage ? `${stage.clientWidth}x${stage.clientHeight}` : 'no stage';
    };
    const boxOf = (sel: string) => document.querySelector(sel)?.getBoundingClientRect();
    /** The band's parts do not touch: the beads, the kiln's place and the tray, left to right. */
    const bandMisfits = (width: number, height: number): string[] => {
      const beads = boxOf('[data-testid="pier-progress"]');
      const kiln = boxOf('[data-testid="factory-kiln"]');
      const tray = boxOf('[data-testid="factory-tray"]');
      const room = boxOf('[data-testid="pier-stage"]');
      if (!beads || !kiln || !tray) return ['a part of the band is missing'];
      const out: string[] = [];
      if (kiln.left < beads.right + 8) out.push(`the kiln's place (${kiln.left}) meets the beads`);
      if (kiln.right > tray.left - 8) out.push(`the kiln's place (${kiln.right}) meets the tray`);
      if (tray.right > width + SLACK_PX || beads.left < 0) out.push('the band is off the screen');
      if (kiln.bottom > height + SLACK_PX) out.push('the kiln is off the screen');
      if (room && kiln.top < room.bottom - SLACK_PX) out.push('the band rises into the room');
      return out;
    };

    it("every template it plays (PV, MDA) fits with the pier's room; the widest band and ten bricks fit", async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      const { graph } = content.store;
      const strands = brickFactory.routeStrands ?? [];
      const templates = Object.values(graph.templates)
        .sort((a, b) => a.id.localeCompare(b.id))
        .filter((t) => brickFactory.formats.includes(t.format))
        .filter((t) => strands.includes(graph.skills[t.skillId]?.strand as never))
        .filter((t) => !(ONLY && !ONLY.includes(t.format) && !ONLY.includes(t.id)))
        .filter((t) => !fitAllowance(t, viewport));
      for (const format of brickFactory.formats) {
        expect(
          templates.some((t) => t.format === format),
          format,
        ).toBe(true);
      }
      const failing: string[] = [];
      // The big-number rows (#17 slice 7a: up to six digits, grouped) on seeds 1–9, the rest on
      // seed 1 (#17 slice 7b).
      const runs = templates.flatMap((template) =>
        (BIG_NUMBER_ROWS.test(template.id) ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [1]).map((seed) => ({
          template,
          seed,
        })),
      );
      expect(runs.filter((r) => BIG_NUMBER_ROWS.test(r.template.id)).length).toBeGreaterThan(50);
      for (const { template, seed } of runs) {
        const item = engine.generateItem(template, seed);
        const ageMode = ageModeOf(template);
        show(item, ageMode);
        await measure(template.id);
        const pierRoom = stageSize();
        const states: FeedbackState[] = ageMode === 'k' ? [{}] : [{}, { line: longestLine(item) }];
        for (const state of states) {
          show(item, ageMode, state, undefined, false, undefined, undefined, undefined, undefined, {
            bricks: BRICKS,
            given: TWO_TRADES,
            right: true,
          });
          const misfit = await measure(template.id);
          if (!state.line && stageSize() !== pierRoom) {
            misfit.push(`the workshop area is ${stageSize()}, the pier's is ${pierRoom}`);
          }
          const frameEl = document.querySelector<HTMLElement>('[data-testid="pier"]');
          if (frameEl?.dataset.workshop !== brickFactory.id) misfit.push('not the factory screen');
          const tray = document.querySelector<HTMLElement>('[data-testid="factory-tray"]');
          if (tray?.dataset.total !== String(BRICKS)) misfit.push('the bricks are not drawn');
          misfit.push(...bandMisfits(width, height));
          if (misfit.length > 0) {
            failing.push(
              `${template.id} seed ${seed} (${template.format}, ${template.tier})${state.line ? ' under a line' : ''}: ${misfit.join('; ')} [${describeParts()}]`,
            );
          }
        }
        if (SHOTS.includes(template.id)) {
          await page.screenshot({ path: `__fit__/${template.id}-brick-factory-${viewport}.png` });
        }
      }
      console.info(
        `Brick Factory fit at ${viewport}: ${templates.length} templates (${runs.length} draws), ${failing.length} do not fit`,
      );
      expect(failing, 'templates that do not fit the factory screen').toEqual([]);
      // Bricks are counted: each is 22 px or more.
      for (const g of document.querySelectorAll('[data-testid="factory-tray"] svg')) {
        expect(g.getBoundingClientRect().height).toBeGreaterThanOrEqual(22);
      }
    });

    it('the kiln stands still, its brick is a tray brick, ten units stay ten at a glance', async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      const template = content.store.graph.templates['MDA.03.t4' as never] as ItemTemplate;
      const item = engine.generateItem(template, 1);
      const kilnAt: Record<string, number> = {};
      const rows: string[] = [];
      for (const [name, given, right] of [
        ['idle', null, false],
        ['no regrouping', NO_REGROUP, true],
        ['wrong', ONE_FUSE, false],
        ['one fuse', ONE_FUSE, true],
        ['one trade', ONE_TRADE, true],
        ['two trades', TWO_TRADES, true],
      ] as const) {
        show(item, 'g1-up', {}, undefined, false, undefined, undefined, undefined, undefined, {
          bricks: BRICKS,
          given,
          right,
        });
        await measure(template.id);
        expect(bandMisfits(width, height), name).toEqual([]);
        const place = boxOf('[data-testid="factory-kiln"]');
        const oven = boxOf('[data-testid="factory-kiln-oven"]');
        rows.push(
          `${name}: kiln's place ${Math.round(place?.left ?? 0)}–${Math.round(place?.right ?? 0)}, kiln ${oven ? `${Math.round(oven.left)}–${Math.round(oven.right)}` : 'aside'}`,
        );
        if (name === 'two trades') {
          expect(oven, 'two pairs take the kiln’s room').toBeUndefined();
          continue;
        }
        expect(oven, name).toBeDefined();
        kilnAt[name] = Math.round(oven?.left ?? 0);
        if (name === 'no regrouping') {
          // The brick just made, in the kiln's mouth, is drawn the size of a brick in the tray.
          const made = document
            .querySelector('[data-part="kiln-brick"] svg')
            ?.getBoundingClientRect();
          const inTray = document
            .querySelector('[data-testid="factory-tray"] [data-set="true"] svg')
            ?.getBoundingClientRect();
          expect(made?.width).toBeCloseTo(inTray?.width ?? 0, 0);
          expect(made?.height).toBeCloseTo(inTray?.height ?? 0, 0);
        }
        if (name === 'one fuse' || name === 'one trade') {
          // Ten units, five and five: the gap after the fifth is wider than the others, every unit
          // is drawn 22 px or more (its edge included), and the rod is as long as the row.
          const units = [
            ...document.querySelectorAll(
              '[data-testid="factory-pair"] :is([data-part="before"], [data-part="after"]) [data-unit] rect[data-part="clay-face"]',
            ),
          ].map((u) => u.getBoundingClientRect());
          expect(units.length, name).toBe(10);
          const edge = 1.8;
          for (const u of units) expect(u.width + edge, name).toBeGreaterThanOrEqual(22);
          const gaps = units.slice(1).map((u, i) => u.left - (units[i] as DOMRect).right);
          const five = gaps[4] as number;
          for (const [i, g] of gaps.entries())
            if (i !== 4) expect(five, name).toBeGreaterThan(g + 3);
          const rod = boxOf(
            '[data-testid="factory-pair"] :is([data-part="before"], [data-part="after"]) [data-clay="rod"]',
          );
          const row = boxOf(
            '[data-testid="factory-pair"] :is([data-part="before"], [data-part="after"]) [data-clay="ten-units"]',
          );
          expect(rod?.width).toBeCloseTo(row?.width ?? 0, 0);
          expect(rod?.left).toBeCloseTo(row?.left ?? 0, 0);
        }
      }
      console.info(`Brick Factory band at ${viewport}:\n${rows.join('\n')}`);
      // One fixed spot: idle, no regrouping, wrong and one pair.
      expect(new Set(Object.values(kilnAt)).size, JSON.stringify(kilnAt)).toBe(1);
    });

    it('the fuse and the trade move one way and end on the still picture', async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      const template = content.store.graph.templates['MDA.03.t4' as never] as ItemTemplate;
      const item = engine.generateItem(template, 1);
      for (const given of [ONE_FUSE, ONE_TRADE, TWO_TRADES]) {
        const boxes = () =>
          [
            ...document.querySelectorAll(
              '[data-testid="factory-pair"] [data-part="before"], [data-testid="factory-pair"] [data-part="after"]',
            ),
          ].map((el) => {
            const r = el.getBoundingClientRect();
            return [r.left, r.top, r.width, r.height].map(Math.round).join(',');
          });
        show(item, 'g1-up', {}, undefined, false, undefined, undefined, undefined, undefined, {
          bricks: BRICKS,
          given,
          right: true,
        });
        await measure(template.id);
        const still = boxes();
        // The same answer with motion allowed.
        root.render(
          <UiProvider
            ageMode="g1-up"
            reducedMotion={false}
            narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
          >
            <PlayItemScreen
              workshop={brickFactory.id}
              ground={factoryGround}
              bottom={
                <FactoryBottom
                  done={3}
                  total={BRICKS + 4}
                  reward={BRICKS}
                  tally={groveTally(BRICKS - 1)}
                  moment={{ key: `m${shown}`, cue: { kind: 'right', say: 'fb.correct.1' }, given }}
                />
              }
              item={(({ answer: _a, ...rest }) => rest)(item)}
              tier={item.tier}
              itemKey={shown}
              phase="feedback"
              cue={{ kind: 'right', say: 'fb.correct.1' }}
              line={null}
              picture={null}
              progress={{ done: 3, total: BRICKS + 4 }}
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
        for (let i = 0; i < 6; i += 1) await frame();
        const pairs = [...document.querySelectorAll('[data-testid="factory-pair"]')];
        const motions = pairs.flatMap((p) => p.getAnimations({ subtree: true }));
        expect(motions.length, `${given.response.value}: it moves`).toBeGreaterThan(0);
        // Each pair's motion takes under a second.
        for (const a of motions) {
          const timing = a.effect?.getComputedTiming();
          expect(Number(timing?.duration ?? 0)).toBeLessThan(1000);
        }
        // Mid-flight the ghost is on screen and inside the band.
        for (const a of motions) {
          a.pause();
          a.currentTime = Number(a.effect?.getComputedTiming().delay ?? 0) + 300;
        }
        for (const g of document.querySelectorAll('[data-part="ghost"]')) {
          const r = g.getBoundingClientRect();
          expect(r.right <= width + SLACK_PX && r.bottom <= height + SLACK_PX).toBe(true);
        }
        for (const a of motions) a.finish();
        await frame();
        for (const g of document.querySelectorAll('[data-part="ghost"]')) {
          expect(getComputedStyle(g).opacity, 'the ghost ends unseen').toBe('0');
        }
        for (const el of document.querySelectorAll('[data-part="after"]')) {
          expect(getComputedStyle(el).opacity).toBe('1');
          expect(getComputedStyle(el).transform).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
        }
        expect(boxes(), 'the motion ends on the still picture').toEqual(still);
      }
    });

    it('the summary fits; the kiln, the bricks and the Storehouse are never clipped, at rest or in motion', async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      for (const motion of [false, true])
        for (const ageMode of ['k', 'g1-up'] as const)
          for (const made of [BRICKS, 3, 0]) {
            const what = `summary ${ageMode}${motion ? ' in motion' : ''}, ${made} bricks`;
            root.render(
              <UiProvider
                ageMode={ageMode}
                reducedMotion={!motion}
                narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
              >
                <PlayFrame
                  top={<HomeButton onPress={() => {}} />}
                  testId="pier-summary"
                  shore="full"
                  workshop={brickFactory.id}
                  ground={factoryGround}
                >
                  <div className="flex h-full flex-col items-center justify-center gap-8">
                    <div className="flex items-center gap-5">
                      <SpeechBubble say="ui.factory.done" tail="none" tone="sun" showText />
                      <ReplayButton onPress={() => {}} />
                    </div>
                    <FactoryParade key={what} made={made} />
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
            const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
            expect(stage && misfits(stage), what).toEqual([]);
            const parade = document.querySelector<HTMLElement>('[data-testid="factory-parade"]');
            const p = parade?.getBoundingClientRect();
            const border = 3;
            const drawn = (el: Element) => {
              const boxes = [...el.querySelectorAll('path, ellipse, circle, rect, polygon')]
                .filter((n) => !n.closest('defs, pattern, clipPath, mask'))
                .map((n) => n.getBoundingClientRect())
                .filter((r) => r.width > 0 && r.height > 0);
              const left = Math.min(...boxes.map((r) => r.left));
              const top = Math.min(...boxes.map((r) => r.top));
              const right = Math.max(...boxes.map((r) => r.right));
              const bottom = Math.max(...boxes.map((r) => r.bottom));
              return { left, top, right, bottom, width: right - left, height: bottom - top };
            };
            const boxOfPiece = (el: Element) =>
              el.getAttribute('data-part') === 'storehouse'
                ? drawn(el)
                : el.getBoundingClientRect();
            const inside = (el: Element) => {
              const r = boxOfPiece(el);
              return (
                !!p &&
                r.left >= p.left + border - SLACK_PX &&
                r.right <= p.right - border + SLACK_PX &&
                r.top >= p.top + border - SLACK_PX &&
                r.bottom <= p.bottom - border + SLACK_PX
              );
            };
            const pieces = () => [
              ...(parade?.querySelectorAll(
                '[data-testid="factory-parade-kiln"] svg, [data-testid="factory-parade-bricks"] > div > svg, [data-part="storehouse"]',
              ) ?? []),
            ];
            const house = parade?.querySelector('[data-part="storehouse"]');
            const motions = parade?.getAnimations({ subtree: true }) ?? [];
            if (motion) expect(motions.length, `${what}: it moves`).toBeGreaterThan(0);
            for (const t of motion ? [0, 250, 500, 800, 1100, 1400, 1700, 1999] : [null]) {
              for (const a of motions) {
                a.pause();
                if (t !== null) a.currentTime = t;
              }
              for (const m of pieces()) {
                expect(
                  inside(m),
                  `${what}${t === null ? '' : ` at ${t} ms`}: ${m.tagName} ${m.getAttribute('data-part') ?? m.closest('[data-testid]')?.getAttribute('data-testid')} clipped`,
                ).toBe(true);
              }
            }
            for (const a of motions) {
              if (a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY) a.finish();
            }
            const bricks = [
              ...(parade?.querySelectorAll('[data-testid="factory-parade-bricks"] > div > svg') ??
                []),
            ];
            expect(bricks.length, what).toBe(made);
            for (const b of bricks) {
              expect(b.getBoundingClientRect().width, `${what}: brick size`).toBeGreaterThanOrEqual(
                40,
              );
            }
            const groups = [...(parade?.querySelectorAll('[data-group]') ?? [])].map((x) =>
              Number(x.getAttribute('data-group')),
            );
            expect(groups, what).toEqual(
              Array.from({ length: Math.ceil(made / 5) }, (_, i) => Math.min(5, made - i * 5)),
            );
            const store = house ? drawn(house) : null;
            expect(store?.height ?? 0, `${what}: Storehouse height`).toBeGreaterThanOrEqual(72);
            expect(
              Boolean(parade?.querySelector('[data-part="kiln-brick"]')),
              `${what}: the kiln's brick`,
            ).toBe(made > 0);
          }
    });
  },
);

describe('Brick Factory fits its formats at 800x1280, two pairs in portrait (#29, review R1)', () => {
  it('two pairs, ten bricks and fourteen beads do not overlap, still or in motion', async () => {
    await page.viewport(800, 1280);
    const template = content.store.graph.templates['MDA.18.t3' as never] as ItemTemplate;
    const item = engine.generateItem(template, 1);
    const box = (sel: string) => document.querySelector(sel)?.getBoundingClientRect();
    const overlaps = (when: string): string[] => {
      const beads = box('[data-testid="pier-progress"]');
      const kiln = box('[data-testid="factory-kiln"]');
      const tray = box('[data-testid="factory-tray"]');
      const room = box('[data-testid="pier-stage"]');
      if (!beads || !kiln || !tray) return [`${when}: a part of the band is missing`];
      const out: string[] = [];
      // Every drawn piece of the pairs, ghosts included, stays between the beads and the tray.
      const pieces = [...document.querySelectorAll('[data-testid="factory-kiln"] svg')].map((s) =>
        s.getBoundingClientRect(),
      );
      const left = Math.min(kiln.left, ...pieces.map((p) => p.left));
      const right = Math.max(kiln.right, ...pieces.map((p) => p.right));
      if (left < beads.right + 8)
        out.push(`${when}: the pairs (${left}) meet the beads (${beads.right})`);
      if (right > tray.left - 8)
        out.push(`${when}: the pairs (${right}) meet the tray (${tray.left})`);
      if (tray.right > 800 + SLACK_PX || beads.left < 0) out.push(`${when}: off the screen`);
      if (room && kiln.top < room.bottom - SLACK_PX)
        out.push(`${when}: the band rises into the room`);
      return out;
    };
    for (const [given, motion] of [
      [TWO_TRADES, false],
      [TWO_TRADES, true],
      [ONE_FUSE, false],
    ] as const) {
      root.render(
        <UiProvider
          ageMode="g1-up"
          reducedMotion={!motion}
          narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
        >
          <PlayItemScreen
            workshop={brickFactory.id}
            ground={factoryGround}
            bottom={
              <FactoryBottom
                done={3}
                total={14}
                reward={10}
                tally={groveTally(9)}
                moment={{ key: `p${shown++}`, cue: { kind: 'right', say: 'fb.correct.1' }, given }}
              />
            }
            item={(({ answer: _a, ...rest }) => rest)(item)}
            tier={item.tier}
            itemKey={shown}
            phase="feedback"
            cue={{ kind: 'right', say: 'fb.correct.1' }}
            line={null}
            picture={null}
            progress={{ done: 3, total: 14 }}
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
      for (let i = 0; i < 10; i += 1) await frame();
      const what = `${given.response.value}${motion ? ' in motion' : ''}`;
      expect(document.querySelectorAll('[data-testid="factory-pair"]').length, what).toBe(
        given === TWO_TRADES ? 2 : 1,
      );
      expect(overlaps(what)).toEqual([]);
      // Two rows of five bricks, each brick 22 px or more.
      const fives = [...document.querySelectorAll('[data-testid="factory-tray"] [data-five]')].map(
        (f) => f.getBoundingClientRect(),
      );
      expect(fives.length, what).toBe(2);
      expect((fives[1] as DOMRect).top, what).toBeGreaterThan((fives[0] as DOMRect).bottom - 1);
      if (motion) {
        const motions = [...document.querySelectorAll('[data-testid="factory-pair"]')].flatMap(
          (p) => p.getAnimations({ subtree: true }),
        );
        expect(motions.length).toBeGreaterThan(0);
        for (const t of [0, 300, 600, 900, 1200, 1500, 1800]) {
          for (const a of motions) {
            a.pause();
            a.currentTime = t;
          }
          expect(overlaps(`${what} at ${t} ms`)).toEqual([]);
        }
      }
    }
  });
});

describe('a worked step of a shape lesson changes what the widget shows', () => {
  const SHAPES = ['shape-compose', 'shape-sort'];

  it('each action of each worked example, played in order', async () => {
    await page.viewport(960, 600);
    const { graph } = content.store;
    const unchanged: string[] = [];
    let actions = 0;
    for (const skillId of [...graph.nodes].sort()) {
      const skill = graph.skills[skillId];
      const lesson = skill ? buildLesson(engine, graph, skill, pierPlayable) : null;
      if (!skill || !lesson) continue;
      for (const example of lesson.examples) {
        if (example.phase !== 'worked' || !SHAPES.includes(example.template.format)) continue;
        const demo = createDemoController({ strict: true });
        showLesson(example, skill.grade === 'K' ? 'k' : 'g1-up', { say: lesson.intro }, demo);
        const id = `${skillId} worked ${example.example + 1} (${example.template.format})`;
        await measure(id);
        const widget = () =>
          document.querySelector<HTMLElement>('[data-testid="pier-stage"] .ni-widget')?.outerHTML;
        for (const [i, step] of example.steps.entries()) {
          if (!step.action) continue;
          const before = widget();
          await demo.play(step.action);
          await frame();
          await frame();
          actions += 1;
          if (widget() === before) unchanged.push(`${id} step ${i + 1}: ${step.action.op}`);
        }
      }
    }
    console.info(`shape lessons: ${actions} worked actions played`);
    expect(actions).toBeGreaterThan(10);
    expect(unchanged, 'worked steps whose action left the widget as it was').toEqual([]);
  });
});

// A guard (#35, #11): `CPS.06:worked:0` once gave two answers. A seeded lesson example aims at its
// template's median difficulty from `template-stats.json` (03 §6.1), and that file used to be in
// `dist/` only after `pnpm content:validate`, so the example was one item inside `pnpm verify`
// and another in every built app. The stats are now a `pnpm content:build` output the app cannot
// start without, so there is one item, and it must fit: the whole-5 bond that once stacked and
// scrolled at 960 × 600.
describe('a seeded lesson example aims at the built template stats', () => {
  it('CPS.06 worked 1 is the median item, not the fallback one, and fits at 960×600', async () => {
    await page.viewport(960, 600);
    const { graph } = content.store;
    const skill = graph.skills['CPS.06'];
    if (!skill) throw new Error('no CPS.06');
    expect(Object.keys(graph.templateStats).sort()).toEqual(Object.keys(graph.templates).sort());
    const lesson = buildLesson(engine, graph, skill, pierPlayable);
    const example = lesson?.examples[0];
    if (!example) throw new Error('no worked example');
    const fallback = buildLesson(engine, { ...graph, templateStats: {} }, skill, pierPlayable);
    expect(JSON.stringify(example.item.widget)).not.toBe(
      JSON.stringify(fallback?.examples[0]?.item.widget),
    );
    expect(example.item.widget).toMatchObject({ format: 'number-bond', whole: 5 });
    const demo = createDemoController({ strict: false, warn: () => {} });
    showLesson(example, 'g1-up', { say: lesson.intro }, demo);
    expect(await measure('CPS.06 worked 1')).toEqual([]);
  });
});

// K02 (#17) slice 3b. States a child reaches by acting, fuller than the first render: the whole
// array-build board built, a split placed on the largest split arrays, and the most rods a
// mul.tens read lays on the mat (12, as in 4 × 30).
describe.each(FIT_VIEWPORTS)(
  'multiplication states a child reaches fit at %s (#17)',
  (viewport) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    const itemOf = (id: string, params: Record<string, string | number | boolean>) =>
      engine.generateItemFromParams(content.store.graph.templates[id] as ItemTemplate, params);
    const padTap = async (dir: 'down' | 'right', times: number) => {
      for (let k = 0; k < times; k += 1) {
        // A direct click: the pad's own handler, with no wait for pointer actionability.
        document.querySelector<HTMLElement>(`[data-cue="pad-${dir}"] button`)?.click();
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
    };
    const shot = async (id: string, state: string) => {
      if (SHOTS.includes(id))
        await page.screenshot({ path: `__fit__/${id}-${state}-${viewport}.png` });
    };

    it('array-build (MUL.03.t1): the fullest built state, every row and column of the board', async () => {
      await page.viewport(width, height);
      const item = itemOf('MUL.03.t1', { groups: 5, perGroup: 5, unknown: 'total', mode: 'build' });
      if (item.widget.format !== 'array-build') throw new Error('array-build');
      show(item, 'g1-up');
      expect(await measure('MUL.03.t1')).toEqual([]);
      await padTap('down', item.widget.maxRows);
      await padTap('right', item.widget.maxCols);
      expect(document.querySelectorAll('[data-ab-sprite]').length).toBe(
        item.widget.maxRows * item.widget.maxCols,
      );
      expect(await measure('MUL.03.t1')).toEqual([]);
      await shot('MUL.03.t1', 'fullest-built');
    });

    it.each([
      ['MUL.07.t2', { a: 9, b: 9, strategy: 'break-apart', mode: 'split' }, 5],
      ['MUL.14.t1', { a: 8, b: 10, family: 'x8', strategy: 'double', mode: 'split' }, 4],
    ] as const)(
      'array-build split (%s): the largest array with its split line',
      async (id, params, at) => {
        await page.viewport(width, height);
        show(itemOf(id, params), 'g1-up');
        expect(await measure(id)).toEqual([]);
        await padTap('right', at);
        expect(document.querySelector('[data-split]')?.getAttribute('data-split')).toBe(String(at));
        expect(await measure(id)).toEqual([]);
        await shot(id, 'split');
      },
    );

    it('base-ten-build read (MUL.11.t1): the most rods, 12', async () => {
      await page.viewport(width, height);
      for (const params of [
        { a: 4, b: 30, steps: false },
        { a: 6, b: 20, steps: false },
      ]) {
        show(itemOf('MUL.11.t1', params), 'g1-up');
        expect(await measure('MUL.11.t1')).toEqual([]);
      }
      await shot('MUL.11.t1', 'twelve-rods');
    });
  },
);

// #17 slice 4e: the fullest draws of the grade 2 puzzles at 960 × 600, played as a child would.
// - PUZ.07: the clues live only in the prompt bubble. The longest three-clue draws show every word
//   (nothing clipped, text at the reading size), the bubble is a button that says the prompt again,
//   and it stays on screen while the child searches the chart.
// - PUZ.04: a cage grid with every box empty fits, its cage totals are readable, a child fills a
//   box and clears it again.
// - PUZ.09: the record of the ways found fits its fullest draw (two ways of three and four coins).
describe('grade 2 puzzles at their fullest (#17 slice 4e)', () => {
  const shot = async (id: string, state: string) => {
    if (SHOTS.includes(id)) await page.screenshot({ path: `__fit__/${id}-${state}-960x600.png` });
  };
  const bubbleIssues = (): string[] => {
    const bubble = document.querySelector<HTMLElement>('.ni-bubble');
    const words = bubble?.querySelector<HTMLElement>('.ni-bubble__text');
    if (!bubble || !words) return ['no prompt bubble'];
    const bad: string[] = [];
    if (bubble.tagName !== 'BUTTON') bad.push('the bubble cannot be tapped to hear it again');
    const font = Number.parseFloat(getComputedStyle(words).fontSize);
    if (font < MIN_TEXT_PX) bad.push(`the clues are set in ${font} px`);
    // Every line of the words inside the bubble, and nothing hidden by its overflow.
    const r = bubble.getBoundingClientRect();
    const w = words.getBoundingClientRect();
    const hidden = bubble.scrollHeight - bubble.clientHeight;
    if (w.bottom > r.bottom + SLACK_PX || w.top < r.top - SLACK_PX || hidden > SLACK_PX) {
      bad.push(
        `the clues are clipped (words ${Math.round(w.top)}–${Math.round(w.bottom)}, bubble ${Math.round(r.top)}–${Math.round(r.bottom)}, hidden ${hidden})`,
      );
    }
    if (r.bottom > window.innerHeight + SLACK_PX || r.right > window.innerWidth + SLACK_PX) {
      bad.push('the bubble runs off the screen');
    }
    return bad;
  };

  it.each([
    ['PUZ.07.t2', { variant: 'clues', clues: 'near', n: 98 }],
    ['PUZ.07.t1', { variant: 'clues', clues: 'fives', t: 9 }],
    ['PUZ.07.t3', { variant: 'clues', clues: 'near', n: 97 }],
  ] as const)(
    '%s: every clue shows in the bubble and stays while the child searches',
    async (id, params) => {
      await page.viewport(960, 600);
      const template = content.store.graph.templates[id] as ItemTemplate;
      const item = engine.generateItemFromParams(template, params);
      show(item, ageModeOf(template));
      expect(await measure(id)).toEqual([]);
      expect(bubbleIssues()).toEqual([]);
      const text = document.querySelector('.ni-bubble__text')?.textContent ?? '';
      expect(text).toContain(item.prompt.text);
      await shot(id, 'clues');
      // A tap on the chart: the clues are still there to read.
      const cell = document.querySelector<HTMLElement>('.ni-widget button');
      if (cell) await userEvent.click(cell);
      expect(document.querySelector('.ni-bubble__text')?.textContent ?? '').toBe(text);
      expect(bubbleIssues()).toEqual([]);
    },
  );

  it('PUZ.04.t2: an empty cage grid fits, its totals are readable, a box fills and clears', async () => {
    await page.viewport(960, 600);
    const id = 'PUZ.04.t2';
    const template = content.store.graph.templates[id] as ItemTemplate;
    const item = engine.generateItemFromParams(template, {
      variant: 'cage-sum',
      square: 3,
      layout: 3,
      givens: 0,
    });
    show(item, ageModeOf(template));
    expect(await measure(id)).toEqual([]);
    const labels = [...document.querySelectorAll<HTMLElement>('.ni-pz__cage-label')];
    expect(labels).toHaveLength(4);
    for (const label of labels) {
      expect(Number.parseFloat(getComputedStyle(label).fontSize)).toBeGreaterThanOrEqual(
        MIN_TEXT_PX,
      );
    }
    // Fill the top row and the first box of the middle row (a grid half filled), then clear one.
    const card = (v: string) =>
      [...document.querySelectorAll<HTMLElement>('.ni-pz__tray button')].find(
        (b) => b.textContent?.trim() === v,
      ) as HTMLElement;
    const cell = (r: number, c: number) =>
      document.querySelector<HTMLElement>(
        `.ni-pz__cell[data-r="${r}"][data-c="${c}"]`,
      ) as HTMLElement;
    const fills: [number, number, string][] = [
      [0, 0, '1'],
      [0, 1, '2'],
      [0, 2, '3'],
      [1, 0, '2'],
      [1, 1, '1'],
    ];
    for (const [r, c, v] of fills) {
      await userEvent.click(cell(r, c));
      await userEvent.click(card(v));
    }
    expect(document.querySelectorAll('.ni-pz__cell[data-kind="filled"]').length).toBe(5);
    expect(await measure(id)).toEqual([]);
    await shot(id, 'half-filled');
    await userEvent.click(cell(1, 1));
    await userEvent.click(document.querySelector('.ni-pz__card--clear') as HTMLElement);
    expect(cell(1, 1).dataset.kind).toBe('empty');
  });

  it('PUZ.09.t1: the ways found fit their fullest draw', async () => {
    await page.viewport(960, 600);
    const id = 'PUZ.09.t1';
    const template = content.store.graph.templates[id] as ItemTemplate;
    const item = engine.generateItemFromParams(template, {
      mode: 'ways',
      cents: 25,
      kinds: 'dn',
      found: 2,
    });
    show(item, ageModeOf(template));
    expect(await measure(id)).toEqual([]);
    const record = document.querySelector<HTMLElement>('.ni-cpay__found');
    expect(record).not.toBeNull();
    const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]') as HTMLElement;
    const r = (record as HTMLElement).getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    expect(r.bottom).toBeLessThanOrEqual(s.bottom + SLACK_PX);
    expect(r.right).toBeLessThanOrEqual(s.right + SLACK_PX);
    await shot(id, 'found');
  });
});

// K02 slice 6c (#17): DAT.06 and DAT.07, scaled graphs, on seeds 1–9. Every bar ends on a drawn
// gridline, drawn gridlines are at least 22 px apart, the key's number is at least 32 px; a build
// is measured after every tap a child makes to finish it (pictures, a half, bar steps).
describe.each(FIT_VIEWPORTS)(
  'DAT.06 and DAT.07 scaled graphs fit at %s (#17 slice 6c)',
  (viewport) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    const SEEDS9 = [1, 2, 3, 4, 5, 6, 7, 8, 9];

    /** Bars on drawn gridlines, gridlines ≥ 22 px apart, the key ≥ 32 px (empty: all hold). */
    const scaleMarks = (where: string): string[] => {
      const out: string[] = [];
      const root = document.querySelector(where);
      if (!root) return [`no ${where}`];
      const grid = [...root.querySelectorAll<SVGLineElement>('.ni-chart__grid')].map((l) => ({
        v: Number(l.dataset.value),
        r: l.getBoundingClientRect(),
      }));
      if (grid.length > 0) {
        const vertical = grid[0] !== undefined && grid[0].r.width > grid[0].r.height;
        const pos = grid.map((g) => (vertical ? g.r.top : g.r.left)).sort((a, b) => a - b);
        for (let i = 1; i < pos.length; i += 1) {
          const gap = (pos[i] as number) - (pos[i - 1] as number);
          if (gap < 22) out.push(`gridlines ${gap.toFixed(1)} px apart`);
        }
        for (const bar of root.querySelectorAll<SVGElement>('.ni-chart__bar')) {
          const v = Number(bar.dataset.value);
          if (v > 0 && !grid.some((g) => Math.abs(g.v - v) < 1e-6))
            out.push(`a bar of ${v} ends between gridlines`);
        }
      }
      const key = root.querySelector<HTMLElement>('.ni-chart__keytext');
      if (key) {
        // the key's size as drawn: its font size times the scale the chart is drawn at
        const k = key.offsetWidth > 0 ? key.getBoundingClientRect().width / key.offsetWidth : 1;
        const px = Number.parseFloat(getComputedStyle(key).fontSize) * k;
        if (px < 32) out.push(`the key is ${px.toFixed(1)} px`);
        // evidence R1: tiles in rows of five, a half exactly half a tile, 12 px under the key
        const keyBox = root.querySelector('.ni-chart__key')?.getBoundingClientRect();
        const firstRow = [
          ...root.querySelectorAll('.ni-bgb__lane, .ni-chart__symbols, .ni-chart__lane'),
        ]
          .map((e) => e.getBoundingClientRect())
          .filter((r) => r.height > 0)
          .sort((a, b) => a.top - b.top)[0];
        if (keyBox && firstRow && firstRow.top - keyBox.bottom < 12 - 0.5)
          out.push(`key ${(firstRow.top - keyBox.bottom).toFixed(1)} px above the first row`);
        const tiles = [...root.querySelectorAll<HTMLElement>('.ni-chart__symbol')];
        if (tiles.some((t) => t.dataset.bare === 'true')) out.push('a bare picture row with a key');
        const whole = tiles.find((t) => !t.dataset.part)?.getBoundingClientRect().width ?? 0;
        for (const t of tiles.filter((x) => x.dataset.part)) {
          const w = t.getBoundingClientRect().width;
          if (Math.abs(w - whole / 2) > 1)
            out.push(`a half tile ${w.toFixed(1)} of ${whole.toFixed(1)}`);
        }
      }
      return out;
    };

    it('DAT.06.t1/t2, DAT.07.t1–t3: every read graph keeps its marks', async () => {
      await page.viewport(width, height);
      const failing: string[] = [];
      for (const id of ['DAT.06.t1', 'DAT.06.t2', 'DAT.07.t1', 'DAT.07.t2', 'DAT.07.t3']) {
        const template = content.store.graph.templates[id] as ItemTemplate;
        for (const seed of SEEDS9) {
          show(engine.generateItem(template, seed), ageModeOf(template));
          const misfit = [...(await measure(id)), ...scaleMarks('.ni-bgr')];
          if (misfit.length > 0) failing.push(`${id} seed ${seed}: ${misfit.join('; ')}`);
        }
      }
      expect(failing).toEqual([]);
    });

    it('DAT.06.t3 and t4: every tap that builds the graph keeps it inside the area', async () => {
      await page.viewport(width, height);
      const failing: string[] = [];
      for (const id of ['DAT.06.t3', 'DAT.06.t4']) {
        const template = content.store.graph.templates[id] as ItemTemplate;
        for (const seed of SEEDS9) {
          const item = engine.generateItem(template, seed);
          show(item, ageModeOf(template));
          const first = [...(await measure(id)), ...scaleMarks('.ni-bgb__chart')];
          if (first.length > 0) failing.push(`${id} seed ${seed} first: ${first.join('; ')}`);
          const w = item.widget;
          if (w.format !== 'bar-graph-build') throw new Error(`${id} builds`);
          // a screen reader reads the table's counts from its name (K02 s6c review R1)
          const table = document
            .querySelector('.ni-bgb__data [role="img"]')
            ?.getAttribute('aria-label');
          for (const v of w.data.values) {
            if (!table?.includes(`: ${v}`))
              failing.push(`${id} seed ${seed}: table name lacks ${v}`);
          }
          // evidence R1: each tray picture inside its tile; the half is the left half
          for (const chip of document.querySelectorAll('.ni-bgb__chip')) {
            const c = chip.getBoundingClientRect();
            const art = chip.querySelector('.ni-bgb__stamp')?.getBoundingClientRect();
            if (!art) continue;
            if (
              art.top < c.top ||
              art.bottom > c.bottom ||
              art.left < c.left ||
              art.right > c.right
            )
              failing.push(`${id} seed ${seed}: a tray picture outside its tile`);
          }
          const scale = w.chart.scale;
          // the supply stays picked up after a placement: pick a chip only to change it
          let held: 'mark' | 'half' | null = null;
          for (const [i, c] of w.chart.categories.entries()) {
            const steps = (w.data.values[i] as number) / scale;
            const taps: ('mark' | 'half')[] = [
              ...Array.from({ length: Math.floor(steps) }, () => 'mark' as const),
              ...(steps % 1 === 0.5 ? (['half'] as const) : []),
            ];
            for (const [k, chip] of taps.entries()) {
              if (held !== chip) {
                await userEvent.click(
                  document.querySelector(`.ni-bgb__chip[data-item="${chip}"]`) as Element,
                );
                held = chip;
              }
              await userEvent.click(
                document.querySelector(`.ni-bgb__lane[data-slot="${c.id}"]`) as Element,
              );
              const misfit = [...(await measure(id)), ...scaleMarks('.ni-bgb__chart')];
              if (misfit.length > 0)
                failing.push(`${id} seed ${seed} ${c.id} tap ${k + 1}: ${misfit.join('; ')}`);
            }
          }
          if (SHOTS.includes(id))
            await page.screenshot({ path: `__fit__/${id}-s${seed}-built-${viewport}.png` });
        }
      }
      expect(failing).toEqual([]);
    });
  },
);

/**
 * How close a board caption's ink comes to its board (#36, as #249 for the home): each gap in CSS
 * px from the glyphs actually drawn (a Range for the sides, canvas measureText for the top and
 * bottom) to the border's inner edge, the inner corner curve, and the nearest drawn shape under it.
 * Null when the caption draws no words.
 */
function captionGaps(title: HTMLElement): Record<string, number> | null {
  const board = title.closest<HTMLElement>('.ni-bgb__board');
  const ctx = document.createElement('canvas').getContext('2d');
  if (!board || !ctx) return null;
  const range = document.createRange();
  range.selectNodeContents(title);
  const box = range.getBoundingClientRect();
  const cs = getComputedStyle(title);
  // Read out only (kindergarten mode): clipped to nothing, so it draws no words.
  if (box.width < 2 || cs.visibility === 'hidden' || cs.clip === 'rect(0px, 0px, 0px, 0px)')
    return null;
  ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const m = ctx.measureText(title.textContent ?? '');
  const baseline = box.top + m.fontBoundingBoxAscent;
  const ink = {
    left: box.left,
    right: box.right,
    top: baseline - m.actualBoundingBoxAscent,
    bottom: baseline + m.actualBoundingBoxDescent,
  };
  const b = board.getBoundingClientRect();
  const bs = getComputedStyle(board);
  const edge = Number.parseFloat(bs.borderTopWidth);
  const inner = { left: b.left + edge, top: b.top + edge, right: b.right - edge };
  // The inner edge's corner curve: the border radius less the border, about its own centre.
  const r = Number.parseFloat(bs.borderTopLeftRadius) - edge;
  // A top corner of the ink inside a corner's square is measured to the curve; elsewhere the
  // straight edges' gaps above already hold.
  const cy = inner.top + r;
  const curve = (x: number, cx: number) =>
    ink.top < cy ? r - Math.hypot(x - cx, ink.top - cy) : Number.POSITIVE_INFINITY;
  const leftCurve = ink.left < inner.left + r ? curve(ink.left, inner.left + r) : Infinity;
  const rightCurve = ink.right > inner.right - r ? curve(ink.right, inner.right - r) : Infinity;
  let under = Number.POSITIVE_INFINITY;
  for (const s of board.querySelectorAll<Element>(
    'svg rect, svg line, svg path, svg circle, svg ellipse, svg polygon, svg text, svg image, .ni-bgb__length, .ni-bgb__object',
  )) {
    if (title.contains(s) || s.closest('defs, clipPath, mask, pattern')) continue;
    const o = s.getBoundingClientRect();
    if (o.width <= 0 && o.height <= 0) continue;
    const st = getComputedStyle(s);
    if (st.visibility === 'hidden' || st.display === 'none' || st.opacity === '0') continue;
    if (s instanceof SVGElement && st.fill === 'none' && st.stroke === 'none') continue;
    if (o.right <= ink.left || o.left >= ink.right || o.bottom <= ink.top) continue;
    under = Math.min(under, o.top - ink.bottom);
  }
  return {
    top: ink.top - inner.top,
    left: ink.left - inner.left,
    right: inner.right - ink.right,
    corner: Math.min(leftCurve, rightCurve),
    under,
  };
}

// #36: every bar-graph-build caption (the boards' captions and the full-row note) keeps its ink
// at least 8 CSS px clear of its board's border, corner curve and the cells under it at the iPad
// sizes, 6 px at 960 × 600 (where 8 would cost a column graph its axis labelling), in both modes,
// at rest and with a full row. In kindergarten mode the captions are read out only.
describe('bar-graph-build captions clear their board (#36)', () => {
  const VIEWPORTS = ['960x600', '1180x820', '1280x800'] as const;
  const clearAt = (viewport: string) => (viewport === '960x600' ? 6 : 8);
  const ids = () =>
    Object.values(content.store.graph.templates)
      .filter((t) => engine.generateItem(t, 1).widget.format === 'bar-graph-build')
      .map((t) => t.id);

  it('at rest and with a full row, seeds 1–3', async () => {
    const failing: string[] = [];
    const check = (where: string, viewport: string) => {
      for (const title of document.querySelectorAll<HTMLElement>('.ni-bgb__title')) {
        const gaps = captionGaps(title);
        if (!gaps) continue;
        for (const [side, gap] of Object.entries(gaps)) {
          if (gap < clearAt(viewport) - 0.05)
            failing.push(`${where} "${title.textContent}": ${side} ${gap.toFixed(1)} px`);
        }
      }
    };
    const templates = ids();
    expect(templates.length).toBeGreaterThan(0);
    for (const viewport of VIEWPORTS) {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      for (const mode of ['k', 'g1-up'] as const) {
        for (const id of templates) {
          const template = content.store.graph.templates[id] as ItemTemplate;
          for (const seed of [1, 2, 3]) {
            const item = engine.generateItem(template, seed);
            show(item, mode);
            const where = `${id} seed ${seed} ${mode} ${viewport}`;
            const misfit = await measure(id);
            if (misfit.length > 0) failing.push(`${where}: ${misfit.join('; ')}`);
            check(where, viewport);
            const w = item.widget;
            if (w.format !== 'bar-graph-build') throw new Error(`${id} is not bar-graph-build`);
            // Fill the first row (a line plot's first place) past its top: the full-row note
            // takes the caption's place. A mark (an X) adds at least one, so axisMax + 1 taps
            // always get there.
            await userEvent.click(
              document.querySelector('.ni-bgb__chip[data-item="mark"]') as Element,
            );
            const lane = document.querySelector('.ni-bgb__lane') as Element;
            for (let k = 0; k <= w.chart.axisMax; k += 1) {
              if (document.querySelector('.ni-bgb__title[data-full]')) break;
              await userEvent.click(lane);
            }
            const full = await measure(id);
            if (!document.querySelector('.ni-bgb__title[data-full]')) {
              failing.push(`${where}: no full-row note after ${w.chart.axisMax + 1} taps`);
              continue;
            }
            if (full.length > 0) failing.push(`${where} full: ${full.join('; ')}`);
            check(`${where} full`, viewport);
          }
        }
      }
    }
    expect(failing).toEqual([]);
  });
});

// K02 slice 6c (#17): MEA.17 and MEA.18 reads, seeds 1–9. The gauge as drawn: numerals at 32 px
// or more, neighbouring marks at least 22 px apart, the needle or the surface on its mark.
describe.each(FIT_VIEWPORTS)('MEA.17 and MEA.18 gauges fit at %s (#17 slice 6c)', (viewport) => {
  const [width, height] = viewport.split('x').map(Number) as [number, number];
  const gaugeMarks = (): string[] => {
    const out: string[] = [];
    const svg = document.querySelector<SVGSVGElement>('.ni-gauge__svg');
    if (!svg) return ['no gauge'];
    const k = svg.getBoundingClientRect().width / svg.width.baseVal.value;
    for (const n of svg.querySelectorAll<SVGTextElement>('.ni-gauge__numeral')) {
      const px = Number(n.getAttribute('font-size')) * k;
      if (px < 32 - 0.5) out.push(`numeral ${n.textContent} at ${px.toFixed(1)} px`);
    }
    // the jug's numerals are drawn over its surface on a halo (K02 s6c review R1)
    const surface = svg.querySelector('.ni-gauge__surface');
    if (surface) {
      for (const n of svg.querySelectorAll('.ni-gauge__numeral')) {
        if (!(surface.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING))
          out.push(`numeral ${n.textContent} drawn under the surface`);
        if (!n.classList.contains('ni-gauge__numeral--halo'))
          out.push(`numeral ${n.textContent} has no halo`);
      }
    }
    const centre = (l: Element) => {
      const r = l.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2] as const;
    };
    const ticks = [...svg.querySelectorAll('.ni-gauge__tick')].map(centre);
    for (let i = 1; i < ticks.length; i += 1) {
      const [a, b] = [ticks[i - 1], ticks[i]] as [
        readonly [number, number],
        readonly [number, number],
      ];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d < 22 - 0.5) out.push(`marks ${d.toFixed(1)} px apart`);
    }
    return out;
  };

  it('every read draws its gauge at 32 px numerals and 22 px marks', async () => {
    await page.viewport(width, height);
    const failing: string[] = [];
    for (const id of ['MEA.17.t1', 'MEA.17.t2', 'MEA.18.t1']) {
      const template = content.store.graph.templates[id] as ItemTemplate;
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
        show(engine.generateItem(template, seed), ageModeOf(template));
        const misfit = [...(await measure(id)), ...gaugeMarks()];
        if (misfit.length > 0)
          failing.push(`${id} seed ${seed}: ${[...new Set(misfit)].join('; ')}`);
      }
    }
    expect(failing).toEqual([]);
  });
});

// K02 slice 4c-1 (#17): DAT.03 line plots. The build is measured after every X the child adds
// (seeds 1–9 at both viewports, the stacks at their fullest at the end); the reads on seeds 1–9.
// An X is at least 22 px.
describe.each(FIT_VIEWPORTS)('DAT.03 line plots fit at %s (#17 slice 4c-1)', (viewport) => {
  const [width, height] = viewport.split('x').map(Number) as [number, number];
  const xsAtLeast22 = (where: string): string[] =>
    [...document.querySelectorAll(`${where} .ni-chart__x`)]
      .map((x) => x.getBoundingClientRect().width)
      .filter((w) => w < 22)
      .map((w) => `an X is ${w.toFixed(1)} px`);

  it('DAT.03.t2: every X a child adds keeps the build inside the area', async () => {
    await page.viewport(width, height);
    const id = 'DAT.03.t2';
    const template = content.store.graph.templates[id] as ItemTemplate;
    const failing: string[] = [];
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      const item = engine.generateItem(template, seed);
      show(item, ageModeOf(template));
      const first = await measure(id);
      if (first.length > 0) failing.push(`seed ${seed} first: ${first.join('; ')}`);
      if (item.widget.format !== 'bar-graph-build') throw new Error('DAT.03.t2 builds');
      await userEvent.click(document.querySelector('.ni-bgb__chip[data-item="mark"]') as Element);
      for (const [k, at] of item.widget.data.values.entries()) {
        await userEvent.click(
          document.querySelector(`.ni-bgb__lane[data-slot="${chartPositionId(at)}"]`) as Element,
        );
        const misfit = [...(await measure(id)), ...xsAtLeast22('.ni-bgb__chart')];
        if (misfit.length > 0) failing.push(`seed ${seed} after ${k + 1} Xs: ${misfit.join('; ')}`);
      }
      expect(document.querySelectorAll('.ni-bgb__chart .ni-chart__x').length).toBe(
        item.widget.data.values.length,
      );
      if (SHOTS.includes(id))
        await page.screenshot({ path: `__fit__/${id}-s${seed}-built-${viewport}.png` });
    }
    expect(failing).toEqual([]);
  });

  it('DAT.03.t1 and t3: every read plot fits with Xs of 22 px or more', async () => {
    await page.viewport(width, height);
    const failing: string[] = [];
    for (const id of ['DAT.03.t1', 'DAT.03.t3']) {
      const template = content.store.graph.templates[id] as ItemTemplate;
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
        show(engine.generateItem(template, seed), ageModeOf(template));
        const misfit = [...(await measure(id)), ...xsAtLeast22('.ni-bgr')];
        if (misfit.length > 0) failing.push(`${id} seed ${seed}: ${misfit.join('; ')}`);
      }
    }
    expect(failing).toEqual([]);
  });
});

// K02 slice 4c-1 (#17): MEA.09 two rulers. Every length the template draws (2, 3, 5, 7, 8 cm) at
// both viewports, first render and with both boxes typed: it fits, every centimeter (0–10) and
// every inch (0–4) keeps its numeral, 12+ px apart. The pad item on seeds 1–9.
describe.each(FIT_VIEWPORTS)('MEA.09 two rulers fit at %s (#17 slice 4c-1)', (viewport) => {
  const [width, height] = viewport.split('x').map(Number) as [number, number];
  const labelIssues = (scope: string, last: number): string[] => {
    const nums = [...document.querySelectorAll(`${scope} .ni-ruler__numeral`)];
    const out: string[] = [];
    if (
      nums.map((n) => n.textContent).join(',') !==
      Array.from({ length: last + 1 }, (_, i) => i).join(',')
    )
      out.push(`${scope} labels ${nums.map((n) => n.textContent).join(',')}`);
    const boxes = nums.map((n) => n.getBoundingClientRect());
    for (let i = 1; i < boxes.length; i += 1) {
      const gap = (boxes[i] as DOMRect).left - (boxes[i - 1] as DOMRect).right;
      if (gap < 12) out.push(`${scope} numerals ${i - 1}/${i} ${gap.toFixed(1)} px apart`);
    }
    return out;
  };

  it('MEA.09.t1: every drawn length, before and after typing', async () => {
    await page.viewport(width, height);
    const id = 'MEA.09.t1';
    const template = content.store.graph.templates[id] as ItemTemplate;
    const failing: string[] = [];
    for (const length of [2, 3, 5, 7, 8]) {
      const item = engine.generateItemFromParams(template, {
        mode: 'two-units',
        ask: 'longer',
        unit: 'cm',
        altUnit: 'in',
        length,
      });
      show(item, ageModeOf(template));
      const first = [
        ...(await measure(id)),
        ...labelIssues('.ni-mlen__ruler', 10),
        ...labelIssues('.ni-mlen__inch-ruler', 4),
      ];
      if (first.length > 0) failing.push(`${length} cm first: ${first.join('; ')}`);
      if (SHOTS.includes(id))
        await page.screenshot({ path: `__fit__/${id}-${length}cm-${viewport}.png` });
      const answer = item.answer.kind === 'numbers' ? item.answer.values : [];
      for (const [box, v] of answer.entries()) {
        await userEvent.click(document.querySelector(`button[data-box="${box}"]`) as Element);
        for (const d of String(v))
          await userEvent.click(document.querySelector(`.ni-pad__key[data-key="${d}"]`) as Element);
      }
      const typed = await measure(id);
      if (typed.length > 0) failing.push(`${length} cm typed: ${typed.join('; ')}`);
    }
    expect(failing).toEqual([]);
  });

  it('MEA.09.t2: the pad item fits on seeds 1–9', async () => {
    await page.viewport(width, height);
    const id = 'MEA.09.t2';
    const template = content.store.graph.templates[id] as ItemTemplate;
    const failing: string[] = [];
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      show(engine.generateItem(template, seed), ageModeOf(template));
      const misfit = await measure(id);
      if (misfit.length > 0) failing.push(`seed ${seed}: ${misfit.join('; ')}`);
    }
    expect(failing).toEqual([]);
  });
});

// K02 slice 4c-1 (#17): MEA.08. The sorts and the estimates on seeds 1–9 at both viewports; an
// estimate draws the object exactly `length` units of the reference's width (one scale), with
// no ruler, and the reference at least 22 px.
describe.each(FIT_VIEWPORTS)(
  'MEA.08 estimates and unit sorts fit at %s (#17 slice 4c-1)',
  (viewport) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    it('MEA.08.t1–t4 on seeds 1–9', async () => {
      await page.viewport(width, height);
      const failing: string[] = [];
      for (const id of ['MEA.08.t1', 'MEA.08.t2', 'MEA.08.t3', 'MEA.08.t4']) {
        const template = content.store.graph.templates[id] as ItemTemplate;
        for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
          const item = engine.generateItem(template, seed);
          show(item, ageModeOf(template));
          const misfit = await measure(id);
          if (item.widget.format === 'measure-length') {
            const obj = document.querySelector('.ni-mlen__object')?.getBoundingClientRect();
            const ref = document
              .querySelector('.ni-mlen__reference .ni-unit')
              ?.getBoundingClientRect();
            const length = item.widget.object.length;
            if (!obj || !ref || Math.abs(obj.width - length * ref.width) > 1.5)
              misfit.push(`object ${obj?.width} is not ${length} × ${ref?.width}`);
            if ((ref?.width ?? 0) < 22) misfit.push(`reference ${ref?.width} px`);
            if (document.querySelector('.ni-mlen .ni-ruler')) misfit.push('a ruler is drawn');
          }
          if (misfit.length > 0) failing.push(`${id} seed ${seed}: ${misfit.join('; ')}`);
          if (SHOTS.includes(id) && seed <= 2)
            await page.screenshot({ path: `__fit__/${id}-s${seed}-${viewport}.png` });
        }
      }
      expect(failing).toEqual([]);
    });
  },
);

// K02 slice 4c-2 (#17): the states a child reaches by acting on the new screens, at both
// viewports: a growing shape built to the biggest stack, a function table with both outputs typed,
// digit cards all placed under their place names, and the biggest grid-parts picture.
describe.each(FIT_VIEWPORTS)(
  'slice 4c-2 screens after acting fit the pier at %s (#17)',
  (viewport: FitViewport) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    const first = (templateId: string, ok: (p: GeneratedItem['params']) => boolean) => {
      const template = content.store.graph.templates[templateId] as ItemTemplate;
      for (let seed = 1; seed < 20_000; seed += 1) {
        const item = engine.generateItem(template, seed);
        if (ok(item.params)) return { item, template };
      }
      throw new Error(`${templateId}: no such item in 20000 seeds`);
    };
    const stage = () =>
      document.querySelector<HTMLElement>('[data-testid="pier-stage"]') as HTMLElement;
    const shot = async (id: string, state: string) => {
      if (SHOTS.includes(id))
        await page.screenshot({ path: `__fit__/${id}-${state}-${viewport}.png` });
    };

    it('ALG.10.t1: the widest and the tallest shapes built up to the biggest stack, tiles ≥ 22 px', async () => {
      await page.viewport(width, height);
      for (const [start, step] of [
        [2, 1],
        [4, 3],
      ] as const) {
        const { item, template } = first('ALG.10.t1', (p) => p.start === start && p.step === step);
        show(item, ageModeOf(template));
        expect(await measure('ALG.10.t1')).toEqual([]);
        const more = stage().querySelector<HTMLButtonElement>(
          '[data-key="more"]',
        ) as HTMLButtonElement;
        for (let i = 0; i < 20; i += 1) await userEvent.click(more);
        expect(await measure('ALG.10.t1')).toEqual([]);
        await shot('ALG.10.t1', `built-${start}-${step}`);
        for (const tile of stage().querySelectorAll('.ni-pattern__tile')) {
          const r = tile.getBoundingClientRect();
          expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(22);
        }
      }
    });

    it('ALG.09.t2: both missing outputs typed (two-digit numbers)', async () => {
      await page.viewport(width, height);
      const { item, template } = first(
        'ALG.09.t2',
        (p) => Number(p.out2) >= 10 && Number(p.out4) >= 10,
      );
      show(item, ageModeOf(template));
      expect(await measure('ALG.09.t2')).toEqual([]);
      await userEvent.keyboard(String(item.params.out2));
      const second = stage().querySelector('.ni-pattern__blank[data-index="3"]') as HTMLElement;
      await userEvent.click(second);
      await userEvent.keyboard(String(item.params.out4));
      expect(await measure('ALG.09.t2')).toEqual([]);
      await shot('ALG.09.t2', 'typed');
    });

    it('PUZ.06.t1: three digit cards placed under hundreds, tens and ones', async () => {
      await page.viewport(width, height);
      const { item, template } = first('PUZ.06.t1', (p) => p.count === 3);
      show(item, ageModeOf(template));
      expect(await measure('PUZ.06.t1')).toEqual([]);
      for (const place of ['hundreds', 'tens', 'ones']) {
        const card = stage().querySelector('.ni-ord__tray .ni-ord__card') as HTMLElement;
        await userEvent.click(card);
        await userEvent.click(
          stage().querySelector(`[aria-label="The ${place} place"]`) as HTMLElement,
        );
      }
      expect(stage().querySelectorAll('.ni-ord__tray .ni-ord__card')).toHaveLength(0);
      expect(await measure('PUZ.06.t1')).toEqual([]);
      await shot('PUZ.06.t1', 'placed');
    });

    it('FRA.16.t2 and t3: the biggest grids (8 × 4 and 6 × 4), squares ≥ 22 px', async () => {
      await page.viewport(width, height);
      for (const [id, cut] of [
        ['FRA.16.t2', 7],
        ['FRA.16.t2', 5],
        ['FRA.16.t3', 7],
      ] as const) {
        const { item, template } = first(id, (p) => p.cut === cut);
        show(item, ageModeOf(template));
        expect(await measure(id)).toEqual([]);
        await shot(id, `cut-${cut}`);
        const svg = stage().querySelector<SVGSVGElement>('svg.ni-grid-parts') as SVGSVGElement;
        const scale = svg.getBoundingClientRect().width / Number(svg.getAttribute('width'));
        expect(Number(svg.dataset.squarePx) * scale, `${id} cut ${cut}`).toBeGreaterThanOrEqual(22);
      }
    });
  },
);

// K02 (#17) slice 5a. Grade 3 fractions: the hardest draws and the states a child reaches by
// acting (a shape cut into eighths with one part filled, a typed name, a wrong answer with its
// line), at both viewports; `VITE_FIT_SHOTS` captures them for the evidence.
describe.each(FIT_VIEWPORTS)('grade 3 fraction states fit at %s (#17 slice 5a)', (viewport) => {
  const [width, height] = viewport.split('x').map(Number) as [number, number];
  const itemOf = (id: string, params: Record<string, string | number | boolean>) =>
    engine.generateItemFromParams(content.store.graph.templates[id] as ItemTemplate, params);
  const shot = async (id: string, state: string) => {
    if (SHOTS.includes(id))
      await page.screenshot({ path: `__fit__/${id}-${state}-${viewport}.png` });
  };
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const typeName = async (top: number, bottom: number) => {
    const tap = async (sel: string, text?: string) => {
      const el = [...document.querySelectorAll<HTMLElement>(sel)].find(
        (k) => text === undefined || k.textContent?.trim() === text,
      );
      if (!el) throw new Error(`no ${sel} ${text ?? ''}`);
      await userEvent.click(el);
    };
    // The item renders on the next frames.
    const boxes = () => [...document.querySelectorAll<HTMLElement>('.ni-fentry__box')];
    for (let k = 0; k < 120 && boxes().length < 2; k += 1) await frame();
    await userEvent.click(boxes()[0] as HTMLElement);
    await tap('.ni-fentry__key', String(top));
    await userEvent.click(boxes()[1] as HTMLElement);
    await tap('.ni-fentry__key', String(bottom));
  };

  it('fraction-cut (FRA.03.t1): a rectangle cut into eighths, one part filled', async () => {
    await page.viewport(width, height);
    show(itemOf('FRA.03.t1', { mode: 'cut', shape: 'rect', den: 8, num: 1 }), 'g1-up');
    expect(await measure('FRA.03.t1')).toEqual([]);
    for (let line = 0; line < 7; line += 1) {
      document.querySelector<HTMLElement>(`.ni-fcut__knife[data-knife="${line}"]`)?.click();
      await frame();
    }
    const parts = document.querySelectorAll<SVGPathElement>('path.ni-fcut__part');
    expect(parts.length).toBe(8);
    parts[0]?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    parts[0]?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    parts[0]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await frame();
    expect(await measure('FRA.03.t1')).toEqual([]);
    await shot('FRA.03.t1', 'eighths-one-filled');
  });

  it('fraction-pick name (FRA.09.t2): a strip in eighths, 3/8 typed on the pads', async () => {
    await page.viewport(width, height);
    show(itemOf('FRA.09.t2', { mode: 'name', shape: 'bar', den: 8, num: 3 }), 'g1-up');
    await typeName(3, 8);
    expect([...document.querySelectorAll('.ni-fentry__digits')].map((d) => d.textContent)).toEqual([
      '3',
      '8',
    ]);
    expect(await measure('FRA.09.t2')).toEqual([]);
    await shot('FRA.09.t2', 'typed-3-8');
  });

  it('fraction-pick name (FRA.09.t3): a circle in sixths, half shaded', async () => {
    await page.viewport(width, height);
    show(itemOf('FRA.09.t3', { mode: 'name', shape: 'circle', den: 6, num: 3 }), 'g1-up');
    expect(await measure('FRA.09.t3')).toEqual([]);
    await shot('FRA.09.t3', 'sixths-half');
  });

  it.each([
    ['FRA.06.t1', { kind: 'sameDen', symbols: true, shape: 'bar', den: 8, num: 3, num2: 4 }],
    ['FRA.13.t1', { kind: 'sameNum', symbols: true, shape: 'bar', num: 2, den: 6, den2: 8 }],
    ['FRA.06.t2', { kind: 'sameDen', symbols: true, shape: 'bar', den: 8, num: 3, num2: 4 }],
    ['FRA.13.t3', { kind: 'sameNum', symbols: true, shape: 'bar', num: 2, den: 6, den2: 8 }],
  ] as const)('%s: the closest pair', async (id, params) => {
    await page.viewport(width, height);
    show(itemOf(id, params), 'g1-up');
    expect(await measure(id)).toEqual([]);
    // Strips of one whole: one width, every part at least 22 px.
    const strips = [...document.querySelectorAll<SVGElement>('.ni-fraction svg')].map(
      (s) => s.getBoundingClientRect().width,
    );
    if (strips.length > 0) {
      expect(Math.max(...strips) - Math.min(...strips)).toBeLessThan(1);
      expect(Math.min(...strips) / 8).toBeGreaterThanOrEqual(22);
    }
    await shot(id, 'closest');
  });

  it('a wrong name with its line (FRA.09.t2): 3/5 typed for 3 of 8', async () => {
    await page.viewport(width, height);
    const item = itemOf('FRA.09.t2', { mode: 'name', shape: 'bar', den: 8, num: 3 });
    show(item, 'g1-up');
    await typeName(3, 5);
    show(item, 'g1-up', { line: { say: 'fb.mc.fraction-part-to-part' } }, undefined, true);
    await frame();
    expect(await measure('FRA.09.t2')).toEqual([]);
    await shot('FRA.09.t2', 'wrong-3-5');
  });
});

describe.each(FIT_VIEWPORTS)(
  'fractions on the number line fit at %s (#17 slice 5b)',
  (viewport) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    const itemOf = (id: string, params: Record<string, string | number | boolean>) =>
      engine.generateItemFromParams(content.store.graph.templates[id] as ItemTemplate, params);
    const shot = async (id: string, state: string) => {
      if (SHOTS.includes(id))
        await page.screenshot({ path: `__fit__/${id}-${state}-${viewport}.png` });
    };
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    /** The fraction-line's drawn ticks, left to right, in px. */
    const lineTicks = () =>
      [...document.querySelectorAll<SVGLineElement>('.ni-fline line[data-tick]')]
        .map((l) => l.getBoundingClientRect().left + l.getBoundingClientRect().width / 2)
        .sort((a, b) => a - b);
    const minGap = (xs: number[]) => Math.min(...xs.slice(1).map((x, i) => x - (xs[i] as number)));
    /** Moves the line's dot by keyboard, k ticks from 0 (the way a screen-reader child places it). */
    const placeBy = async (k: number) => {
      let range: HTMLElement | null = null;
      for (let i = 0; i < 120 && !range; i += 1) {
        await frame();
        range = document.querySelector<HTMLElement>('.ni-fline__range');
      }
      (range as HTMLElement).focus();
      for (let i = 0; i < k; i += 1) await userEvent.keyboard('{ArrowRight}');
      return range as HTMLElement;
    };

    it('FRA.04.t1: a strip in eighths, one eighth placed; each strip part is one jump', async () => {
      await page.viewport(width, height);
      show(itemOf('FRA.04.t1', { mode: 'place', skin: 'strip', den: 8, num: 1, max: 1 }), 'g1-up');
      const range = await placeBy(1);
      expect(range.getAttribute('aria-valuetext')).toBe('Tick 1 of 8 between 0 and 1');
      expect(await measure('FRA.04.t1')).toEqual([]);
      const xs = lineTicks();
      expect(xs).toHaveLength(9);
      expect(minGap(xs)).toBeGreaterThanOrEqual(64);
      // The strip's parts are the jumps: its bar starts at 0 and ends at 1.
      const bar = document.querySelector('.ni-fline__strip')?.getBoundingClientRect();
      expect(Math.abs((bar?.left ?? 0) - (xs[0] as number))).toBeLessThan(2);
      expect(Math.abs((bar?.right ?? 0) - (xs[8] as number))).toBeLessThan(2);
      expect(document.querySelector('.ni-fline__dot--on')).not.toBeNull();
      await shot('FRA.04.t1', 'eighths-one-placed');
    });

    it.each([
      ['FRA.11.t2', { mode: 'place', skin: 'line', den: 4, num: 7, max: 2 }, 7],
      ['FRA.11.t2', { mode: 'place', skin: 'line', den: 2, num: 5, max: 3 }, 5],
      ['FRA.11.t1', { mode: 'place', skin: 'strip', den: 4, num: 7, max: 2 }, 7],
      ['FRA.12.t1', { mode: 'place', skin: 'strip', den: 2, num: 4, max: 3 }, 4],
    ] as const)(
      '%s %o: the longest lines past 1, the dot placed, ticks ≥ 64 px',
      async (id, params, k) => {
        await page.viewport(width, height);
        show(itemOf(id, params), 'g1-up');
        await placeBy(k);
        expect(await measure(id)).toEqual([]);
        expect(minGap(lineTicks())).toBeGreaterThanOrEqual(64);
        await shot(id, `placed-${params.num}-${params.den}-to-${params.max}`);
      },
    );

    it.each([
      ['FRA.11.t3', { mode: 'read', skin: 'line', den: 4, num: 7, max: 2 }],
      ['FRA.12.t2', { mode: 'read', skin: 'line', den: 4, num: 4, max: 2 }],
      ['FRA.04.t2', { mode: 'read', skin: 'ruler', den: 8, num: 1, max: 1 }],
    ] as const)('%s %o: a read line, ticks ≥ 22 px', async (id, params) => {
      await page.viewport(width, height);
      show(itemOf(id, params), 'g1-up');
      for (let i = 0; i < 120 && lineTicks().length === 0; i += 1) await frame();
      expect(await measure(id)).toEqual([]);
      expect(minGap(lineTicks())).toBeGreaterThanOrEqual(22);
      await shot(id, `read-${params.num}-${params.den}`);
    });

    it('FRA.10.t3: a number line in eighths with a dot, ticks ≥ 22 px beside the pads', async () => {
      await page.viewport(width, height);
      show(itemOf('FRA.10.t3', { mode: 'name', den: 8, num: 7, max: 1 }), 'g1-up');
      const ticks = () =>
        [...document.querySelectorAll<SVGLineElement>('.ni-numberline__tick')]
          .map((l) => l.getBoundingClientRect().left)
          .sort((a, b) => a - b);
      for (let i = 0; i < 120 && ticks().length === 0; i += 1) await frame();
      const misfit = await measure('FRA.10.t3');
      await shot('FRA.10.t3', 'eighths-dot-7');
      expect(misfit).toEqual([]);
      expect(ticks()).toHaveLength(9);
      expect(minGap(ticks())).toBeGreaterThanOrEqual(22);
      expect(
        document.querySelector(
          '[aria-label="A number line from 0 to 1. Each whole is cut into 8 equal parts. A dot is on tick 7 after 0."]',
        ),
      ).not.toBeNull();
    });

    it('a wrong placement stays with its line (FRA.11.t2): seven fourths put at three fourths', async () => {
      await page.viewport(width, height);
      const item = itemOf('FRA.11.t2', { mode: 'place', skin: 'line', den: 4, num: 7, max: 2 });
      show(item, 'g1-up');
      await placeBy(3);
      show(item, 'g1-up', { line: { say: 'fb.mc.fraction-over-one' } }, undefined, true);
      await frame();
      expect(document.querySelector('.ni-fline__dot--on')).not.toBeNull();
      expect(await measure('FRA.11.t2')).toEqual([]);
      await shot('FRA.11.t2', 'wrong-3-4');
    });
  },
);

describe.each(FIT_VIEWPORTS)(
  'equivalent fractions, benchmarks and equal areas fit at %s (#17 slice 5c)',
  (viewport) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    const itemOf = (id: string, params: Record<string, string | number | boolean>) =>
      engine.generateItemFromParams(content.store.graph.templates[id] as ItemTemplate, params);
    const shot = async (id: string, state: string) => {
      if (SHOTS.includes(id))
        await page.screenshot({ path: `__fit__/${id}-${state}-${viewport}.png` });
    };
    const until = async (sel: string) => {
      for (let i = 0; i < 120 && !document.querySelector(sel); i += 1) await frame();
    };
    const padType = async (digit: number) => {
      await until('.ni-pad__key');
      await userEvent.click(
        document.querySelector(`.ni-pad__key[data-key="${digit}"]`) as HTMLElement,
      );
      await frame();
    };
    /** The drawn digit height of a stacked fraction's numbers: about 0.7 of the font size. */
    const fracDigitPx = () =>
      Math.min(
        ...[...document.querySelectorAll<HTMLElement>('.ni-npw .ni-expr__frac > span')].map(
          (s) => Number.parseFloat(getComputedStyle(s).fontSize) * 0.7,
        ),
      );
    const lineTicks = () =>
      [...document.querySelectorAll<SVGLineElement>('.ni-fline line[data-tick]')]
        .map((l) => l.getBoundingClientRect().left + l.getBoundingClientRect().width / 2)
        .sort((a, b) => a - b);
    const minGap = (xs: number[]) => Math.min(...xs.slice(1).map((x, i) => x - (xs[i] as number)));
    const placeBy = async (k: number) => {
      // The previous item's line may still be on screen: let this item render first.
      for (let i = 0; i < 4; i += 1) await frame();
      await until('.ni-fline__range');
      const range = document.querySelector<HTMLElement>('.ni-fline__range') as HTMLElement;
      range.focus();
      for (let i = 0; i < k; i += 1) await userEvent.keyboard('{ArrowRight}');
      return range;
    };

    it('FRA.05.t1: two strips, three fourths over eighths, six typed in the box', async () => {
      await page.viewport(width, height);
      const params = { mode: 'pad', missing: 'num', picture: true, num: 3, den: 4, mult: 2 };
      show(itemOf('FRA.05.t1', params), 'g1-up');
      await until('.ni-stimulus--two-strips');
      expect(await measure('FRA.05.t1')).toEqual([]);
      const svgs = [...document.querySelectorAll<SVGElement>('.ni-stimulus--two-strips svg')].map(
        (s) => s.getBoundingClientRect(),
      );
      expect(svgs).toHaveLength(2);
      const [top, bottom] = svgs as [DOMRect, DOMRect];
      // One length, one height, one left edge; the bottom's eighths at least 22 px.
      expect(Math.abs(top.width - bottom.width)).toBeLessThan(1);
      expect(Math.abs(top.height - bottom.height)).toBeLessThan(1);
      expect(Math.abs(top.left - bottom.left)).toBeLessThan(1);
      expect(bottom.width / 8).toBeGreaterThanOrEqual(22);
      expect(fracDigitPx()).toBeGreaterThanOrEqual(24);
      expect(
        document.querySelector(
          '[aria-label="Two strips of the same length, one above the other. The top strip is in 4 equal parts, 3 of them shaded. The bottom strip is in 8 equal parts, 0 of them shaded."]',
        ),
      ).not.toBeNull();
      // The box is drawn once, inside the fraction.
      expect(document.querySelectorAll('.ni-npw__blank')).toHaveLength(1);
      await padType(6);
      expect(document.querySelector('.ni-npw__blank')?.textContent).toBe('6');
      expect(await measure('FRA.05.t1')).toEqual([]);
      await shot('FRA.05.t1', 'typed-6-8');
    });

    it('a wrong top number with its line (FRA.05.t1): seven for three fourths in eighths', async () => {
      await page.viewport(width, height);
      const item = itemOf('FRA.05.t1', {
        mode: 'pad',
        missing: 'num',
        picture: true,
        num: 3,
        den: 4,
        mult: 2,
      });
      show(item, 'g1-up');
      await padType(7);
      show(item, 'g1-up', { line: { say: 'fb.mc.fraction-equiv-add' } }, undefined, true);
      await frame();
      expect(await measure('FRA.05.t1')).toEqual([]);
      await shot('FRA.05.t1', 'wrong-7');
    });

    it('FRA.05.t4: two thirds equal four over a box, six typed', async () => {
      await page.viewport(width, height);
      show(itemOf('FRA.05.t4', { mode: 'pad', missing: 'den', num: 2, den: 3, mult: 2 }), 'g1-up');
      await padType(6);
      expect(fracDigitPx()).toBeGreaterThanOrEqual(24);
      expect(await measure('FRA.05.t4')).toEqual([]);
      await shot('FRA.05.t4', 'typed-den-6');
    });

    it.each([
      ['FRA.05.t2', { mode: 'place', skin: 'strip', num: 3, den: 4, mult: 2, max: 1 }, 6],
      ['FRA.17.t1', { mode: 'place', skin: 'line', num: 1, den: 4, mult: 2, max: 1 }, 2],
      ['FRA.17.t2', { mode: 'place', skin: 'line', num: 3, den: 2, mult: 2, max: 2 }, 6],
    ] as const)('%s %o: the dot placed on a finer line, ticks ≥ 64 px', async (id, params, k) => {
      await page.viewport(width, height);
      show(itemOf(id, params), 'g1-up');
      const range = await placeBy(k);
      if (params.max === 1)
        expect(range.getAttribute('aria-valuetext')).toMatch(/^Tick \d+ of \d+ between/);
      expect(document.querySelector('.ni-fline__dot--on')).not.toBeNull();
      expect(await measure(id)).toEqual([]);
      expect(minGap(lineTicks())).toBeGreaterThanOrEqual(64);
      await shot(id, `placed-${params.num}-${params.den}`);
    });

    it.each([
      [
        'FRA.15.t1',
        { kind: 'benchmark', bench: 'half', symbols: true, shape: 'bar', num: 4, den: 8 },
      ],
      [
        'FRA.15.t2',
        { kind: 'benchmark', bench: 'half', symbols: true, shape: 'bar', num: 3, den: 8 },
      ],
      [
        'FRA.15.t3',
        { kind: 'benchmark', bench: 'half', symbols: true, shape: 'bar', num: 4, den: 8 },
      ],
      [
        'FRA.15.t4',
        { kind: 'benchmark', bench: 'one', symbols: true, shape: 'bar', num: 8, den: 8 },
      ],
      [
        'FRA.15.t5',
        {
          kind: 'benchmark',
          bench: 'half',
          pair: true,
          symbols: true,
          shape: 'bar',
          num: 3,
          den: 8,
          num2: 5,
          den2: 6,
        },
      ],
    ] as const)('%s: a benchmark item at its fullest', async (id, params) => {
      await page.viewport(width, height);
      show(itemOf(id, params), 'g1-up');
      for (
        let i = 0;
        i < 120 && !document.querySelector('.ni-fraction, .ni-expr, [data-id]');
        i += 1
      )
        await frame();
      expect(await measure(id)).toEqual([]);
      const strips = [...document.querySelectorAll<SVGElement>('.ni-fraction svg')].map(
        (s) => s.getBoundingClientRect().width,
      );
      if (strips.length > 0) {
        expect(Math.max(...strips) - Math.min(...strips)).toBeLessThan(1);
        expect(Math.min(...strips) / 8).toBeGreaterThanOrEqual(22);
      }
      await shot(id, 'fullest');
    });

    it('FRA.14.t3: each part of an 8 × 4 grid named as eight thirty-seconds', async () => {
      await page.viewport(width, height);
      show(itemOf('FRA.14.t3', { name: true, cut: 7, mirror: false }), 'g1-up');
      const boxes = () => [...document.querySelectorAll<HTMLElement>('.ni-fentry__box')];
      for (let k = 0; k < 120 && boxes().length < 2; k += 1) await frame();
      const key = (d: string) =>
        [...document.querySelectorAll<HTMLElement>('.ni-fentry__key')].find(
          (k) => k.textContent?.trim() === d,
        ) as HTMLElement;
      await userEvent.click(boxes()[0] as HTMLElement);
      await userEvent.click(key('8'));
      await userEvent.click(boxes()[1] as HTMLElement);
      await userEvent.click(key('3'));
      await userEvent.click(key('2'));
      expect(
        [...document.querySelectorAll('.ni-fentry__digits')].map((d) => d.textContent),
      ).toEqual(['8', '32']);
      expect(await measure('FRA.14.t3')).toEqual([]);
      await shot('FRA.14.t3', 'typed-8-32');
    });
  },
);

describe.each(FIT_VIEWPORTS)('area and perimeter fit at %s (#17 slice 6a)', (viewport) => {
  const [width, height] = viewport.split('x').map(Number) as [number, number];
  const itemOf = (id: string, params: Record<string, string | number | boolean>) =>
    engine.generateItemFromParams(content.store.graph.templates[id] as ItemTemplate, params);
  const shot = async (id: string, state: string) => {
    if (SHOTS.includes(id))
      await page.screenshot({ path: `__fit__/${id}-${state}-${viewport}.png` });
  };
  /** Misfits and legibility misses of the screen as drawn now (no exception applies here). */
  const issues = async (id: string, item: GeneratedItem): Promise<string[]> => {
    const out = await measure(id);
    const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
    if (stage) {
      for (const m of legibilityMisses(stage, item)) out.push(`${m.bar} ${m.px} px (${m.what})`);
    }
    return out;
  };
  // Every MEA.14 reference a design item can draw (mea.perimeter accepts: it fits the 12 × 5 grid
  // and has another answer; MEA.14.t1 leaves out the 4 × 3, which is 19 px too tall at 960 × 600).
  // Areas 4, 6, 8, 9, 10, 12; perimeters 8 to 22.
  const AREA_REFS: [number, number][] = [
    [4, 1],
    [2, 2],
    [6, 1],
    [3, 2],
    [8, 1],
    [4, 2],
    [9, 1],
    [3, 3],
    [10, 1],
    [5, 2],
    [12, 1],
    [6, 2],
  ];
  const AROUND_REFS: [number, number][] = [];
  for (let half = 4; half <= 11; half += 1) {
    for (let short = 1; short <= Math.min(5, Math.floor(half / 2)); short += 1) {
      if (half - short <= 12) AROUND_REFS.push([half - short, short]);
    }
  }

  it.each([
    ['MEA.14.t1', 'area', AREA_REFS],
    ['MEA.14.t2', 'perimeter', AROUND_REFS],
  ] as const)(
    '%s: every reference (keep %s) fits, at rest and fully built',
    async (id, keep, refs) => {
      await page.viewport(width, height);
      const failing: string[] = [];
      for (const [w, h] of refs) {
        const item = itemOf(id, { mode: 'design', keep, shape: 'rect', w, h });
        show(item, 'g1-up');
        const rest = await issues(id, item);
        if (rest.length > 0) failing.push(`${w}x${h} rest: ${rest.join('; ')}`);
      }
      expect(failing).toEqual([]);
    },
  );

  it('MEA.14.t1: the largest build (12 squares, 12 × 1 on a 12 × 3 grid) fits once built', async () => {
    await page.viewport(width, height);
    const item = itemOf('MEA.14.t1', { mode: 'design', keep: 'area', shape: 'rect', w: 6, h: 2 });
    show(item, 'g1-up');
    // Four frames first, or the query finds the previous item's controls (recipe).
    for (let i = 0; i < 4; i += 1) await frame();
    for (let i = 0; i < 120 && !document.querySelector('.ni-pwalk__step'); i += 1) await frame();
    const step = (s: string) =>
      document.querySelector<HTMLButtonElement>(`.ni-pwalk__step[data-step="${s}"]`);
    for (let i = 0; i < 12 && !step('w-more')?.disabled; i += 1)
      await userEvent.click(step('w-more') as HTMLElement);
    expect(await issues('MEA.14.t1', item)).toEqual([]);
    await shot('MEA.14.t1', 'built-wide');
  });

  it.each([
    ['MEA.05.t2', { mode: 'count', shape: 'rect', w: 8, h: 6 }],
    ['MEA.13.t2', { mode: 'count', shape: 'L', w: 10, h: 10, nw: 6, nh: 6 }],
    ['MEA.13.t2', { mode: 'count', shape: 'L', w: 10, h: 10, nw: 1, nh: 1 }],
    ['MEA.12.t2', { mode: 'multiply', grid: false, shape: 'rect', w: 10, h: 10 }],
    ['MEA.12.t1', { mode: 'multiply', grid: true, shape: 'rect', w: 9, h: 9 }],
    ['MEA.20.t1', { mode: 'multiply', grid: false, unit: 'sq-ft', shape: 'rect', w: 10, h: 8 }],
    ['MEA.13.t1', { mode: 'decompose', shape: 'L', w: 10, h: 6, nw: 5, nh: 4 }],
    ['MEA.05.t1', { mode: 'tile', shape: 'rect', w: 6, h: 4 }],
    ['MEA.06.t1', { mode: 'total', shape: 'rect', grid: true, w: 10, h: 6 }],
    ['MEA.06.t2', { mode: 'total', shape: 'L', grid: false, w: 12, h: 8, nw: 5, nh: 4 }],
    ['MEA.06.t2', { mode: 'total', shape: 'L', grid: false, w: 4, h: 3, nw: 1, nh: 1 }],
    ['MEA.06.t2', { mode: 'total', shape: 'poly', n: 5, s1: 9, s2: 9, s3: 9, s4: 9, s5: 9 }],
    ['MEA.06.t2', { mode: 'total', shape: 'poly', n: 3, s1: 3, s2: 9, s3: 9 }],
    [
      'MEA.11.t1',
      { mode: 'missing-side', shape: 'poly', n: 5, s1: 9, s2: 4, s3: 9, s4: 3, s5: 9, missing: 1 },
    ],
    [
      'MEA.11.t1',
      { mode: 'missing-side', shape: 'poly', n: 4, s1: 4, s2: 9, s3: 3, s4: 9, missing: 0 },
    ],
  ] as const)('%s %j: the largest or narrowest draw fits at the bars', async (id, params) => {
    await page.viewport(width, height);
    const item = itemOf(id, params as Record<string, string | number | boolean>);
    show(item, 'g1-up');
    expect(await issues(id, item)).toEqual([]);
    await shot(id, Object.values(params).join('-'));
  });

  it('MEA.06.t2: every side walked (the thick fence, sunny plaques) still fits', async () => {
    await page.viewport(width, height);
    const id = 'MEA.06.t2';
    const item = itemOf(id, { mode: 'total', shape: 'L', grid: false, w: 12, h: 8, nw: 5, nh: 4 });
    show(item, 'g1-up');
    for (let i = 0; i < 4; i += 1) await frame();
    for (let i = 0; i < 120 && !document.querySelector('.ni-pwalk__label'); i += 1) await frame();
    for (const l of [...document.querySelectorAll<HTMLElement>('.ni-pwalk__label')]) {
      await userEvent.click(l);
    }
    for (
      let i = 0;
      i < 120 && document.querySelectorAll('.ni-pwalk__side--walked').length < 6;
      i += 1
    )
      await frame();
    expect(document.querySelectorAll('.ni-pwalk__side--walked')).toHaveLength(6);
    expect(await issues(id, item)).toEqual([]);
    await shot(id, 'walked');
  });

  it('MEA.12.t3: a wrong answer (the perimeter for the area) fits with its line', async () => {
    await page.viewport(width, height);
    const id = 'MEA.12.t3';
    const item = itemOf(id, { shape: 'rect', w: 7, h: 4 });
    show(item, 'g1-up', { line: { say: 'fb.mc.area-perimeter-swap' } });
    expect(await issues(id, item)).toEqual([]);
    await shot(id, 'swap-line');
  });
});

// K02 slice 6b (#17): grade 3 time and money, in every state a child reaches.
// - TIM.03 (lens): for every minute 0–59 (the pick: every minute off a five), at both viewports,
//   the screen fits; the lens's minute ticks are at least 22 px apart; the lens covers neither the
//   face nor an answer control; its leader never comes inside the face's numbers (r 92 of 100).
// - TIM.06 / TIM.07 timelines: start and end on, across and to the o'clock; after each hop to
//   the end, the screen fits.
// - MON.07: the tray at its fullest (five coins counted up) fits, with and without the line.
// - TIM.07 clock-set (find the start): after the hands are turned back, the screen fits.
describe.each(FIT_VIEWPORTS)('grade 3 time and money (#17 slice 6b) at %s', (viewport) => {
  const size = () => viewport.split('x').map(Number) as [number, number];
  const shot = async (id: string, state: string) => {
    if (SHOTS.includes(id))
      await page.screenshot({ path: `__fit__/${id}-${state}-${viewport}.png` });
  };
  const overlaps = (a: DOMRect, b: DOMRect) =>
    a.left < b.right - SLACK_PX &&
    b.left < a.right - SLACK_PX &&
    a.top < b.bottom - SLACK_PX &&
    b.top < a.bottom - SLACK_PX;
  const lensIssues = (): string[] => {
    const bad: string[] = [];
    const lens = document.querySelector<SVGSVGElement>('.ni-clock-lens');
    const dial = document.querySelector<SVGSVGElement>('.ni-cread__face .ni-clock');
    const leader = document.querySelector<SVGPathElement>('.ni-cread__leader path');
    if (!lens || !dial || !leader) return ['no lens, face or leader'];
    const tickPx = Number(lens.dataset.tickPx);
    if (!(tickPx >= 22)) bad.push(`lens ticks ${tickPx} px apart`);
    if (lens.querySelectorAll('[data-tick="five"]').length !== 2) bad.push('not two long ticks');
    if (lens.querySelectorAll('[data-tick="one"]').length !== 4) bad.push('not four minute ticks');
    if (lens.querySelector('text')) bad.push('the lens has a number in it');
    const l = lens.getBoundingClientRect();
    const f = dial.getBoundingClientRect();
    const fx = f.left + f.width / 2;
    const fy = f.top + f.width / 2;
    const unit = f.width / 200;
    // The lens's circle stays off the face's case (r 98).
    const lx = l.left + l.width / 2;
    const ly = l.top + l.height / 2;
    if (Math.hypot(lx - fx, ly - fy) < l.width / 2 + 98 * unit - SLACK_PX) {
      bad.push('the lens covers the face');
    }
    const controls = document.querySelectorAll<HTMLElement>(
      '.ni-widget button, .ni-widget .ni-padbox, .ni-widget .ni-pick, .ni-widget [role="button"]',
    );
    for (const c of controls) {
      if (overlaps(l, c.getBoundingClientRect())) bad.push(`the lens covers ${c.className}`);
    }
    // The leader, sampled along its length, keeps outside the numbers and the hour hand.
    const root = document.querySelector<HTMLElement>('.ni-cread') as HTMLElement;
    const r = root.getBoundingClientRect();
    const k = r.width / root.offsetWidth;
    const len = leader.getTotalLength();
    for (let s = 0; s <= len; s += 4) {
      const p = leader.getPointAtLength(s);
      const d = Math.hypot(r.left + p.x * k - fx, r.top + p.y * k - fy) / unit;
      if (d < 92) {
        bad.push(`the leader comes in to r ${d.toFixed(1)}`);
        break;
      }
    }
    return bad;
  };

  it('TIM.03.t2 and TIM.03.t3: the lens at every minute', async () => {
    const [w, h] = size();
    await page.viewport(w, h);
    const failing: string[] = [];
    for (const id of ['TIM.03.t2', 'TIM.03.t3']) {
      const template = content.store.graph.templates[id] as ItemTemplate;
      for (let m = 0; m < 60; m += 1) {
        const pick = id === 'TIM.03.t3';
        if (pick && m % 5 === 0) continue;
        // An hour whose short hand sits right of the face and one left of it.
        for (const hour of [2, 10]) {
          const item = engine.generateItemFromParams(template, { h: hour, m });
          show(item, ageModeOf(template));
          const misfit = await measure(id);
          const issues = [...misfit, ...lensIssues()];
          if (issues.length > 0) failing.push(`${id} ${hour}:${m}: ${issues.join('; ')}`);
        }
      }
      await shot(id, 'last-minute');
    }
    expect(failing).toEqual([]);
  });

  it.each([
    ['TIM.06.t2', { span: 'within', unknown: 'duration', h: 3, m: 0, minutes: 10 }],
    ['TIM.06.t2', { span: 'within', unknown: 'duration', h: 12, m: 5, minutes: 55 }],
    ['TIM.06.t2', { span: 'within', unknown: 'duration', h: 7, m: 40, minutes: 20 }],
    ['TIM.07.t3', { span: 'across', unknown: 'duration', h: 12, m: 55, minutes: 20 }],
    ['TIM.07.t3', { span: 'across', unknown: 'duration', h: 9, m: 15, minutes: 50 }],
    ['TIM.07.t3', { span: 'across', unknown: 'duration', h: 11, m: 55, minutes: 10 }],
  ] as const)('%s %o: hop to the end dot, every hop fits', async (id, params) => {
    const [w, h] = size();
    await page.viewport(w, h);
    const template = content.store.graph.templates[id] as ItemTemplate;
    const item = engine.generateItemFromParams(template, params);
    show(item, ageModeOf(template));
    expect(await measure(id)).toEqual([]);
    const dots = document.querySelectorAll('.ni-numberline__mark');
    expect(dots.length).toBe(2);
    const labels = [...document.querySelectorAll('.ni-numberline__numeral')].map(
      (n) => n.textContent,
    );
    expect(labels.every((t) => /^\d{1,2}:00$/.test(t ?? ''))).toBe(true);
    for (const by of engine.elapsedHops(params.m, params.minutes)) {
      const jump = document.querySelector<HTMLButtonElement>(`.ni-nlj__jump[data-by="${by}"]`);
      expect(jump).not.toBeNull();
      await userEvent.click(jump as HTMLButtonElement);
      expect(await measure(id)).toEqual([]);
    }
    await shot(id, `hopped-${params.h}-${params.m}`);
  });

  it.each([
    ['MON.07.t1', { mode: 'change', paid: 100, price: 20, line: true }],
    ['MON.07.t2', { mode: 'change', paid: 100, price: 23, line: false }],
    ['MON.07.t2', { mode: 'change', paid: 50, price: 33, line: false }],
  ] as const)('%s %o: the change counted up, coin by coin, fits', async (id, params) => {
    const [w, h] = size();
    await page.viewport(w, h);
    const template = content.store.graph.templates[id] as ItemTemplate;
    const item = engine.generateItemFromParams(template, params);
    show(item, ageModeOf(template));
    expect(await measure(id)).toEqual([]);
    const coins = engine.changeHops(params.price, params.paid) ?? [];
    const name = { 1: 'penny', 5: 'nickel', 10: 'dime', 25: 'quarter' } as const;
    for (const c of coins) {
      const piece = document.querySelector<HTMLElement>(
        `[data-id="purse-${name[c as 1 | 5 | 10 | 25]}"]`,
      );
      expect(piece).not.toBeNull();
      await userEvent.click(piece as HTMLElement);
      await userEvent.click(
        document.querySelector('[data-zone="tray"] .ni-money__pad') as HTMLElement,
      );
      expect(await measure(id)).toEqual([]);
    }
    expect(
      document.querySelector('[data-zone="tray"] .ni-money__pad')?.getAttribute('data-count'),
    ).toBe(String(coins.length));
    await shot(id, `counted-${params.price}`);
  });

  it('TIM.07.t2: the hands turned back from the end fit, and say where they point', async () => {
    const [w, h] = size();
    await page.viewport(w, h);
    const id = 'TIM.07.t2';
    const template = content.store.graph.templates[id] as ItemTemplate;
    const item = engine.generateItemFromParams(template, {
      span: 'across',
      unknown: 'start',
      h: 12,
      m: 55,
      minutes: 20,
    });
    show(item, ageModeOf(template));
    expect(await measure(id)).toEqual([]);
    const card = document.querySelector<HTMLElement>('[data-card="elapsed"]');
    expect(card?.dataset.before).toBe('true');
    const hand = document.querySelector<HTMLElement>('.ni-cset__handbtn[data-hand="minute"]');
    (hand as HTMLElement).focus();
    for (let i = 0; i < 4; i += 1) await userEvent.keyboard('{ArrowLeft}');
    expect(await measure(id)).toEqual([]);
    const said =
      document.querySelector('.ni-cset .ni-visually-hidden[aria-live]')?.textContent ?? '';
    expect(said).toContain('The long hand');
    expect(said).not.toMatch(/\d:\d\d/);
    await shot(id, 'turned-back');
  });
});

// K02 slice 6c (#17), evidence R1: a picture graph with a key draws the same tiles before and
// after a wrong answer (9 and a half pictures of 2 answered 10, MC.graph-scale-ignored), and the
// build screen with a whole and a half placed. `VITE_FIT_SHOTS=s6c` saves the screens.
describe('grade 3 scaled graphs (#17 slice 6c): the same picture graph in every state', () => {
  // each tile against the chart it is drawn in: the drawing, not where the feedback frame puts
  // the whole board (it moves the board by a pixel in every widget)
  const tiles = () => {
    const box = document.querySelector('.ni-chart')?.getBoundingClientRect();
    return [...document.querySelectorAll('.ni-chart__symbol')].map((e) => {
      const r = e.getBoundingClientRect();
      const x = r.x - (box?.x ?? 0);
      const y = r.y - (box?.y ?? 0);
      return [x, y, r.width, r.height].map((n) => n.toFixed(1)).join(',');
    });
  };

  it('DAT.06.t1: the question and its wrong-answer line draw identical tiles', async () => {
    await page.viewport(960, 600);
    const id = 'DAT.06.t1';
    const template = content.store.graph.templates[id] as ItemTemplate;
    const item = engine.generateItemFromParams(template, {
      kind: 'picture',
      scale: 2,
      half: 'a',
      question: 'how-many',
      categories: 2,
      a: 9,
      b: 7,
    });
    show(item, ageModeOf(template));
    expect(await measure(id)).toEqual([]);
    const before = tiles();
    expect(before).toHaveLength(17);
    if (SHOTS.includes('s6c'))
      await page.screenshot({ path: `__fit__/${id}-question-960x600.png` });
    for (const d of ['1', '0']) {
      await userEvent.click(document.querySelector(`.ni-pad__key[data-key="${d}"]`) as Element);
    }
    show(
      item,
      ageModeOf(template),
      { line: { say: 'fb.mc.graph-scale-ignored' } },
      undefined,
      true,
    );
    expect(await measure(id)).toEqual([]);
    expect(tiles()).toEqual(before);
    if (SHOTS.includes('s6c'))
      await page.screenshot({ path: `__fit__/${id}-wrong-10-960x600.png` });
  });

  it('DAT.06.t3: a whole and a half placed, each picture in its tile', async () => {
    await page.viewport(960, 600);
    const id = 'DAT.06.t3';
    const template = content.store.graph.templates[id] as ItemTemplate;
    const item = engine.generateItemFromParams(template, {
      kind: 'picture',
      scale: 2,
      half: 'a',
      data: 'table',
      mode: 'pictures',
      categories: 2,
      a: 3,
      b: 4,
    });
    show(item, ageModeOf(template));
    expect(await measure(id)).toEqual([]);
    if (item.widget.format !== 'bar-graph-build') throw new Error('builds');
    const row = item.widget.chart.categories[0]?.id ?? '';
    for (const chip of ['mark', 'half'] as const) {
      await userEvent.click(
        document.querySelector(`.ni-bgb__chip[data-item="${chip}"]`) as Element,
      );
      await userEvent.click(document.querySelector(`.ni-bgb__lane[data-slot="${row}"]`) as Element);
    }
    expect(await measure(id)).toEqual([]);
    const placed = [...document.querySelectorAll<HTMLElement>('.ni-bgb__chart .ni-chart__symbol')];
    expect(placed.map((p) => p.dataset.part ?? '1')).toEqual(['1', '0.5']);
    if (SHOTS.includes('s6c'))
      await page.screenshot({ path: `__fit__/${id}-whole-and-half-960x600.png` });
  });

  it('MEA.17.t1: the scale with its felt pan', async () => {
    await page.viewport(960, 600);
    const id = 'MEA.17.t1';
    const template = content.store.graph.templates[id] as ItemTemplate;
    const item = engine.generateItemFromParams(template, {
      instrument: 'scale',
      unit: 'kg',
      ticksEvery: 1,
      value: 5,
    });
    show(item, ageModeOf(template));
    expect(await measure(id)).toEqual([]);
    const pan = document.querySelector('.ni-gauge__pan')?.getBoundingClientRect();
    expect(pan && pan.height >= 18 && pan.width >= 180).toBe(true);
    if (SHOTS.includes('s6c')) await page.screenshot({ path: `__fit__/${id}-pan-960x600.png` });
  });
});

describe('grade 3 time and money (#17 slice 6b): a wrong answer with its line', () => {
  it('TIM.07.t4: 3:50 to 4:10 answered 60 (MC.elapsed-hundred) fits with its line', async () => {
    await page.viewport(960, 600);
    const id = 'TIM.07.t4';
    const template = content.store.graph.templates[id] as ItemTemplate;
    const item = engine.generateItemFromParams(template, {
      span: 'across',
      unknown: 'duration',
      h: 3,
      m: 50,
      minutes: 20,
    });
    // Review R3: the wrong answer is typed first, then the line shows on the same widget.
    show(item, ageModeOf(template));
    expect(await measure(id)).toEqual([]);
    for (const d of ['6', '0']) {
      await userEvent.click(document.querySelector(`.ni-pad__key[data-key="${d}"]`) as Element);
    }
    expect(document.querySelector('.ni-npw__ask')?.textContent ?? '').toContain('60');
    show(item, ageModeOf(template), { line: { say: 'fb.mc.elapsed-hundred' } }, undefined, true);
    expect(document.querySelector('.ni-npw__ask')?.textContent ?? '').toContain('60');
    expect(await measure(id)).toEqual([]);
    if (SHOTS.includes(id)) await page.screenshot({ path: `__fit__/${id}-wrong-960x600.png` });
  });
});

// K02 slice 6d (#17): MEA.21 rulers to the half and quarter inch and DAT.08 line plots in halves
// and quarters, at both viewports. The reads on seeds 1–9 and at their longest draw (8 in by
// halves, 6 in by quarters), first render and with the reading built (keys and part chip); the
// told length marked; quarter marks 22+ px apart. Line plots on seeds 1–9: every mark labelled,
// labels 12+ px clear, fraction digits 24+ px, Xs 22+ px; the build after every X. A wrong answer
// with its line keeps the same drawing.
describe.each(FIT_VIEWPORTS)(
  'rulers and line plots in parts of an inch fit at %s (#17 slice 6d)',
  (viewport) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    const tplOf = (id: string) => content.store.graph.templates[id] as ItemTemplate;
    const itemOf = (id: string, params: Record<string, string | number | boolean>) =>
      engine.generateItemFromParams(tplOf(id), params);
    const shot = async (id: string, state: string) => {
      if (SHOTS.includes(id))
        await page.screenshot({ path: `__fit__/${id}-${state}-${viewport}.png` });
    };
    const settle = async (sel: string) => {
      for (let k = 0; k < 120 && !document.querySelector(sel); k += 1) await frame();
    };
    /** Quarter or half marks the child counts on the ruler: 22+ px apart. */
    const rulerMarks = (): string[] => {
      const xs = [...document.querySelectorAll('.ni-mlen .ni-ruler__tick')]
        .map((t) => t.getBoundingClientRect().left)
        .sort((a, b) => a - b);
      const out: string[] = [];
      for (let i = 1; i < xs.length; i += 1) {
        const d = (xs[i] as number) - (xs[i - 1] as number);
        if (d < 22 - 0.5) out.push(`ruler marks ${d.toFixed(1)} px apart`);
      }
      return out;
    };
    /** The reading as built: the chosen whole key and part chip, then the composed "2 ¾ in". */
    const build = async (v: number) => {
      const whole = Math.floor(v);
      const q = Math.round((v - whole) * 4);
      await userEvent.click(
        document.querySelector(`.ni-mlen__wholes .ni-pick[data-id="whole-${whole}"]`) as Element,
      );
      await userEvent.click(
        document.querySelector(`.ni-mlen__partchips .ni-pick[data-id="part-${q}"]`) as Element,
      );
    };
    /** Line-plot labels: every mark, 12+ px clear, fraction digits 24+ px, Xs 22+ px. */
    const plotIssues = (scope: string): string[] => {
      const out: string[] = [];
      const ticks = document.querySelectorAll(`${scope} .ni-chart__tick`).length;
      const labels = [...document.querySelectorAll(`${scope} [data-label]`)]
        .map((l) => l.getBoundingClientRect())
        .sort((a, b) => a.left - b.left);
      if (labels.length !== ticks) out.push(`${labels.length} labels for ${ticks} marks`);
      for (let i = 1; i < labels.length; i += 1) {
        const gap = (labels[i] as DOMRect).left - (labels[i - 1] as DOMRect).right;
        if (gap < 12 - 0.5) out.push(`labels ${gap.toFixed(1)} px apart`);
      }
      for (const d of document.querySelectorAll<SVGTextElement>(`${scope} .ni-chart__fracdigit`)) {
        const px =
          Number.parseFloat(getComputedStyle(d).fontSize) * (d.getScreenCTM()?.a ?? 1) * 0.7;
        if (px < 24 - 0.5) out.push(`a fraction digit is ${px.toFixed(1)} px`);
      }
      for (const x of document.querySelectorAll(`${scope} .ni-chart__x`)) {
        const w = x.getBoundingClientRect().width;
        if (w < 22 - 0.5) out.push(`an X is ${w.toFixed(1)} px`);
      }
      return out;
    };

    it('MEA.21.t1 and t2: seeds 1–9 and the longest, before and after the reading is built', async () => {
      await page.viewport(width, height);
      const failing: string[] = [];
      const cases: [string, GeneratedItem][] = [];
      for (const id of ['MEA.21.t1', 'MEA.21.t2']) {
        for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9])
          cases.push([`${id} s${seed}`, engine.generateItem(tplOf(id), seed)]);
      }
      cases.push([
        'MEA.21.t1 8in',
        itemOf('MEA.21.t1', { mode: 'read', unit: 'in', precision: 2, length: 128 }),
      ]);
      cases.push([
        'MEA.21.t1 7.5in',
        itemOf('MEA.21.t1', { mode: 'read', unit: 'in', precision: 2, length: 120 }),
      ]);
      cases.push([
        'MEA.21.t2 6in',
        itemOf('MEA.21.t2', { mode: 'read', unit: 'in', precision: 4, length: 96 }),
      ]);
      cases.push([
        'MEA.21.t2 5.75in',
        itemOf('MEA.21.t2', { mode: 'read', unit: 'in', precision: 4, length: 92 }),
      ]);
      for (const [what, item] of cases) {
        const id = what.split(' ')[0] as string;
        show(item, 'g1-up');
        await settle('.ni-mlen__parts');
        const first = [...(await measure(id)), ...rulerMarks()];
        if (first.length > 0) failing.push(`${what} first: ${first.join('; ')}`);
        if (item.answer.kind !== 'number') throw new Error(what);
        await build(item.answer.value);
        const built = [...(await measure(id)), ...rulerMarks()];
        if (built.length > 0) failing.push(`${what} built: ${built.join('; ')}`);
        if (what.endsWith('in')) await shot(id, what.split(' ')[1] as string);
      }
      expect(failing).toEqual([]);
    });

    it('MEA.21.t2: the longest quarter-inch object, its question and wrong-answer states', async () => {
      await page.viewport(width, height);
      // The longest quarter-inch read (6 in): a flat-ended plank or log (PR #160 evidence review).
      const item = itemOf('MEA.21.t2', { mode: 'read', unit: 'in', precision: 4, length: 96 });
      show(item, 'g1-up');
      // The previous item may still be on screen: let this one render first.
      for (let k = 0; k < 4; k += 1) await frame();
      await settle('.ni-mlen__parts');
      const before = document.querySelector('.ni-mlen__stage')?.getBoundingClientRect();
      // Both ends of the object sit on their marks: 0 and 6.
      const tickX = (v: number) =>
        document
          .querySelector(`.ni-mlen .ni-ruler__tick[data-tick="${v}"]`)
          ?.getBoundingClientRect().left ?? Number.NaN;
      const obj = document.querySelector('.ni-mlen__object svg')?.getBoundingClientRect();
      expect(Math.abs((obj?.left ?? 0) - tickX(0))).toBeLessThanOrEqual(2);
      expect(Math.abs((obj?.right ?? 0) - tickX(6))).toBeLessThanOrEqual(2);
      expect(await measure('MEA.21.t2')).toEqual([]);
      await shot('MEA.21.t2', 'longest-question');
      // Counting the marks, not the spaces: 6 and one fourth.
      await build(6.25);
      show(item, 'g1-up', { line: { say: 'fb.mc.ruler-count-ticks' } }, undefined, true);
      await frame();
      const after = document.querySelector('.ni-mlen__stage')?.getBoundingClientRect();
      expect(after?.width).toBeCloseTo(before?.width ?? 0, 0);
      expect(document.querySelector('.ni-mlen__reading')?.getAttribute('data-reading')).toBe(
        '6.25',
      );
      expect(await measure('MEA.21.t2')).toEqual([]);
      await shot('MEA.21.t2', 'longest-wrong-6-1-4');
    });

    it('MEA.21.t3: the told length marked on an empty ruler, seeds 1–9 and the longest', async () => {
      await page.viewport(width, height);
      const failing: string[] = [];
      const id = 'MEA.21.t3';
      const cases: [string, GeneratedItem][] = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((seed) => [
        `s${seed}`,
        engine.generateItem(tplOf(id), seed),
      ]);
      cases.push([
        '6.75in',
        itemOf(id, { mode: 'read', unit: 'in', precision: 4, input: 'tap-tick', length: 108 }),
      ]);
      for (const [what, item] of cases) {
        show(item, 'g1-up');
        await settle('.ni-mlen [role="slider"]');
        const first = [...(await measure(id)), ...rulerMarks()];
        if (first.length > 0) failing.push(`${what} first: ${first.join('; ')}`);
        const slider = document.querySelector<HTMLElement>(
          '.ni-mlen [role="slider"]',
        ) as HTMLElement;
        slider.focus();
        const v = item.answer.kind === 'placement' ? item.answer.value : 0;
        for (let k = 0; k < Math.round(v * 4); k += 1) await userEvent.keyboard('{ArrowRight}');
        const marked = [...(await measure(id)), ...rulerMarks()];
        if (!document.querySelector(`.ni-ruler__mark[data-mark="${v}"]`)) marked.push('no mark');
        if (marked.length > 0) failing.push(`${what} marked: ${marked.join('; ')}`);
        if (what === '6.75in') await shot(id, 'marked-6-3-4');
      }
      expect(failing).toEqual([]);
    });

    it('MEA.21.t4: the one-inch ruler (fraction-line) on seeds 1–9', async () => {
      await page.viewport(width, height);
      const failing: string[] = [];
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
        show(engine.generateItem(tplOf('MEA.21.t4'), seed), 'g1-up');
        const misfit = await measure('MEA.21.t4');
        if (misfit.length > 0) failing.push(`seed ${seed}: ${misfit.join('; ')}`);
      }
      expect(failing).toEqual([]);
    });

    it('DAT.08.t1 and t3: every read plot labels every mark, seeds 1–9', async () => {
      await page.viewport(width, height);
      const failing: string[] = [];
      for (const id of ['DAT.08.t1', 'DAT.08.t3']) {
        for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
          show(engine.generateItem(tplOf(id), seed), 'g1-up');
          await settle('.ni-bgr .ni-chart__tick');
          const misfit = [...(await measure(id)), ...plotIssues('.ni-bgr')];
          if (misfit.length > 0) failing.push(`${id} seed ${seed}: ${misfit.join('; ')}`);
        }
      }
      // The densest draw: quarters from 6, stacks of 4.
      const dense = itemOf('DAT.08.t1', {
        question: 'at-least',
        min: 6,
        positions: 5,
        precision: 4,
        x1: 4,
        x2: 4,
        x3: 0,
        x4: 4,
        x5: 4,
        at: 2,
      });
      show(dense, 'g1-up');
      await settle('.ni-bgr .ni-chart__tick');
      const misfit = [...(await measure('DAT.08.t1')), ...plotIssues('.ni-bgr')];
      if (misfit.length > 0) failing.push(`dense: ${misfit.join('; ')}`);
      await shot('DAT.08.t1', 'dense');
      show(dense, 'g1-up', { line: { say: 'h.lineplot-range.longer' } }, undefined, true);
      await frame();
      const wrong = [...(await measure('DAT.08.t1')), ...plotIssues('.ni-bgr')];
      if (wrong.length > 0) failing.push(`dense wrong: ${wrong.join('; ')}`);
      await shot('DAT.08.t1', 'dense-wrong');
      expect(failing).toEqual([]);
    });

    it('DAT.08.t2: every X a child adds keeps the build inside the area', async () => {
      await page.viewport(width, height);
      const id = 'DAT.08.t2';
      const failing: string[] = [];
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
        const item = engine.generateItem(tplOf(id), seed);
        show(item, 'g1-up');
        await settle('.ni-bgb__chip[data-item="mark"]');
        const first = [...(await measure(id)), ...plotIssues('.ni-bgb__chart')];
        if (first.length > 0) failing.push(`seed ${seed} first: ${first.join('; ')}`);
        if (item.widget.format !== 'bar-graph-build') throw new Error('DAT.08.t2 builds');
        await userEvent.click(document.querySelector('.ni-bgb__chip[data-item="mark"]') as Element);
        for (const [k, at] of item.widget.data.values.entries()) {
          await userEvent.click(
            document.querySelector(`.ni-bgb__lane[data-slot="${chartPositionId(at)}"]`) as Element,
          );
          const misfit = [...(await measure(id)), ...plotIssues('.ni-bgb__chart')];
          if (misfit.length > 0)
            failing.push(`seed ${seed} after ${k + 1} Xs: ${misfit.join('; ')}`);
        }
        if (seed === 1) await shot(id, 'built');
      }
      expect(failing).toEqual([]);
    });

    it('DAT.08.t2: the densest lists (nine cards) keep the board in the stage', async () => {
      await page.viewport(width, height);
      const id = 'DAT.08.t2';
      const item = itemOf(id, {
        question: 'build',
        min: 5,
        positions: 3,
        precision: 2,
        x1: 3,
        x2: 3,
        x3: 3,
      });
      if (item.widget.format !== 'bar-graph-build') throw new Error('DAT.08.t2 builds');
      const misfit: string[] = [];
      // PR #160 review R1: a half in every row, and three halves in one row.
      for (const values of [
        [5.5, 5, 6, 5.5, 5, 6, 5.5, 5, 6],
        [5.5, 5.5, 5.5, 5, 5, 5, 6, 6, 6],
      ]) {
        const dense = {
          ...item,
          widget: { ...item.widget, data: { kind: 'measurements' as const, values } },
        };
        show(dense, 'g1-up');
        await settle('.ni-bgb__chip[data-item="mark"]');
        misfit.push(...(await measure(id)), ...plotIssues('.ni-bgb__chart'));
        await shot(id, `dense-${values[1]}`);
        show(dense, 'g1-up', { line: { say: 'h.lineplot.one-each' } }, undefined, true);
        await frame();
        misfit.push(...(await measure(id)));
      }
      expect(misfit).toEqual([]);
    });
  },
);

// K02 slice 6e (#17): grade 3 quadrilaterals (GEO.13) and shape families (GEO.14), at both
// viewports. Seeds 1–9 of every quads3 template, first render; then every state a child reaches:
// a find-all with the square left out and its line, then every hit tapped; a sort with every card
// piled in one bin (cards drawn smaller: the marks shrink with them), with every card in its bin,
// and with the square moved to a one-family bin and its line; a pick with a wrong choice and its
// line. In every state each card keeps its marks inside its picture, and a card drawn at sort
// size or larger keeps them full size (3 px strokes).
describe.each(FIT_VIEWPORTS)('grade 3 quadrilaterals fit at %s (#17 slice 6e)', (viewport) => {
  const [width, height] = viewport.split('x').map(Number) as [number, number];
  const tplOf = (id: string) => content.store.graph.templates[id] as ItemTemplate;
  const shot = async (id: string, state: string) => {
    if (SHOTS.includes(id))
      await page.screenshot({ path: `__fit__/${id}-${state}-${viewport}.png` });
  };
  const settle = async (sel: string) => {
    for (let k = 0; k < 120 && !document.querySelector(sel); k += 1) await frame();
  };
  /** Every form card's marks inside its picture and 3 px clear; full 3 px strokes on the big-card sort. */
  const markIssues = (): string[] => {
    const out: string[] = [];
    for (const svg of document.querySelectorAll<SVGSVGElement>('svg.ni-shape[data-form]')) {
      const box = svg.getBoundingClientRect();
      const ctm = svg.getScreenCTM();
      const scale = Math.hypot(ctm?.a ?? 1, ctm?.b ?? 0);
      for (const m of svg.querySelectorAll<SVGGraphicsElement>('.ni-shape__tick, .ni-shape__box')) {
        const r = m.getBoundingClientRect();
        if (
          r.left < box.left - 0.5 ||
          r.right > box.right + 0.5 ||
          r.top < box.top - 0.5 ||
          r.bottom > box.bottom + 0.5
        )
          out.push(`a ${svg.dataset.form} mark leaves its picture`);
        const stroke = Number.parseFloat(m.style.strokeWidth) * scale;
        if (svg.closest('.ni-ssort[data-big-cards]') && Math.abs(stroke - 3) > 0.2)
          out.push(
            `a ${svg.dataset.form} mark is ${stroke.toFixed(1)} px on a ${box.width} px card`,
          );
      }
      if (box.width >= 72) out.push(...clearance(svg));
    }
    // Every bin name whole: none cut short (an ellipsis) in any state.
    for (const l of document.querySelectorAll<HTMLElement>('.ni-ssort__label'))
      if (l.scrollWidth > l.clientWidth + 0.5)
        out.push(
          `bin name "${l.textContent}" is cut short (${l.scrollWidth} > ${l.clientWidth}; bin ${l.closest('.ni-ssort__bin')?.getBoundingClientRect().width})`,
        );
    // The big-card sort: one face of 96+ px for every card, in every state (PR #161 evidence).
    if (document.querySelector('.ni-ssort[data-big-cards="true"]')) {
      const faces = [...document.querySelectorAll('.ni-ssort__card svg.ni-shape')].map(
        (x) => x.getBoundingClientRect().width,
      );
      if (Math.min(...faces) < 96 - 0.5) out.push(`a sort card face is ${Math.min(...faces)} px`);
      if (Math.max(...faces) - Math.min(...faces) > 0.5) out.push('sort cards differ in size');
    }
    return out;
  };
  type P = [number, number];
  /** Screen points of an element's own coordinates. */
  const toScreen = (el: SVGGraphicsElement, pts: P[]): P[] => {
    const m = el.getScreenCTM();
    if (!m) return [];
    return pts.map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
  };
  const segDist = (p: P, a: P, b: P) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = Math.max(
      0,
      Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)),
    );
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  };
  const polyDist = (u: P[], v: P[]) => {
    let d = Number.POSITIVE_INFINITY;
    for (let i = 0; i + 1 < u.length; i += 1)
      for (let j = 0; j + 1 < v.length; j += 1) {
        const [a, b] = [u[i] as P, u[i + 1] as P];
        const [c, e] = [v[j] as P, v[j + 1] as P];
        d = Math.min(d, segDist(a, c, e), segDist(b, c, e), segDist(c, a, b), segDist(e, a, b));
      }
    return d;
  };
  /**
   * From the drawn marks (screen coordinates): every two marks, and every mark and a corner of the
   * shape, 3+ px clear (stroke edges: centre lines 6 px apart, 4.5 px from a corner); every mark
   * 3+ px inside its card.
   */
  const clearance = (svg: SVGSVGElement): string[] => {
    const out: string[] = [];
    const form = svg.dataset.form;
    const marks: P[][] = [];
    for (const t of svg.querySelectorAll<SVGLineElement>('.ni-shape__tick'))
      marks.push(
        toScreen(t, [
          [t.x1.baseVal.value, t.y1.baseVal.value],
          [t.x2.baseVal.value, t.y2.baseVal.value],
        ]),
      );
    for (const b of svg.querySelectorAll<SVGPathElement>('.ni-shape__box')) {
      const nums = (b.getAttribute('d') ?? '').match(/-?[\d.]+(e-?\d+)?/g)?.map(Number) ?? [];
      const pts: P[] = [];
      for (let i = 0; i + 1 < nums.length; i += 2)
        pts.push([nums[i] as number, nums[i + 1] as number]);
      marks.push(toScreen(b, pts));
    }
    const poly = svg.querySelector<SVGPolygonElement>('.ni-shape__fill');
    const corners = poly
      ? toScreen(
          poly,
          [...poly.points].map((q) => [q.x, q.y] as P),
        )
      : [];
    for (let i = 0; i < marks.length; i += 1) {
      for (let j = i + 1; j < marks.length; j += 1)
        if (polyDist(marks[i] as P[], marks[j] as P[]) < 6 - 0.3)
          out.push(`${form}: two marks closer than 3 px`);
      for (const c of corners)
        if (polyDist(marks[i] as P[], [c, c]) < 4.5 - 0.3) out.push(`${form}: a mark on a corner`);
    }
    const card = svg.closest('.ni-ssort__card, .ni-pick') ?? svg;
    const r = card.getBoundingClientRect();
    for (const m of marks)
      for (const [x, y] of m)
        if (
          x - 1.5 < r.left + 3 ||
          x + 1.5 > r.right - 3 ||
          y - 1.5 < r.top + 3 ||
          y + 1.5 > r.bottom - 3
        )
          out.push(`${form}: a mark within 3 px of its card's edge`);
    return [...new Set(out)];
  };
  /**
   * The big-card sort: every bin keeps a 64 × 64 px region a tap reaches it through (its pad or
   * its name, not a card), found by pointer hit-testing on an 8 px grid (PR #161 review R3).
   */
  const binTapIssues = (): string[] => {
    if (!document.querySelector('.ni-ssort[data-big-cards="true"]')) return [];
    const out: string[] = [];
    for (const bin of document.querySelectorAll<HTMLElement>('.ni-ssort__bin')) {
      const r = bin.getBoundingClientRect();
      const step = 8;
      const cols = Math.floor(r.width / step);
      const rows = Math.floor(r.height / step);
      const ok: boolean[][] = [];
      for (let i = 0; i < cols; i += 1) {
        const col: boolean[] = [];
        for (let j = 0; j < rows; j += 1) {
          const hit = document.elementFromPoint(r.left + i * step + 4, r.top + j * step + 4);
          // The tap must land on this bin's own target: its pad, or its tappable name.
          const target = hit?.closest('.ni-ssort__pad, [data-drop-head]');
          col.push(!!target && target.closest('.ni-ssort__bin') === bin);
        }
        ok.push(col);
      }
      const n = 64 / step;
      let found = false;
      for (let i = 0; i + n <= cols && !found; i += 1)
        for (let j = 0; j + n <= rows && !found; j += 1) {
          let all = true;
          for (let a = 0; a < n && all; a += 1)
            for (let b = 0; b < n && all; b += 1) all = ok[i + a]?.[j + b] === true;
          found = all;
        }
      if (!found) out.push(`bin ${bin.dataset.bin} has no 64 px tap region`);
    }
    return out;
  };
  /** Keyboard only (no pointer waits): Space picks a find-all card or a choice. */
  const press = async (sel: string, key = ' ') => {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) throw new Error(`no ${sel}`);
    el.focus();
    await userEvent.keyboard(key);
    await frame();
  };
  /** A sort move by keyboard: Enter picks the card up, Enter on the bin's pad drops it. */
  const move = async (card: string, bin: string) => {
    await press(`.ni-ssort__card[data-id="${card}"]`, '{Enter}');
    await press(`.ni-ssort__bin[data-bin="${bin}"] > .ni-ssort__pad`, '{Enter}');
  };
  const formOf = (item: GeneratedItem, id: string): string | undefined => {
    const w = item.widget;
    if (w.format !== 'shape-sort') return undefined;
    const c = w.cards.find((x) => x.id === id)?.card;
    return c && !('kind' in c) ? c.form : undefined;
  };

  it.each(['GEO.13.t1', 'GEO.13.t2', 'GEO.14.t1', 'GEO.14.t2', 'GEO.14.t3', 'GEO.14.t4'])(
    '%s: seeds 1–9, and every state a child reaches by acting',
    async (id) => {
      await page.viewport(width, height);
      const failing: string[] = [];
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
        const what = `${id} s${seed}`;
        const item = engine.generateItem(tplOf(id), seed);
        const check = async (state: string) => {
          const got = [...(await measure(id)), ...markIssues(), ...binTapIssues()];
          if (got.length > 0) failing.push(`${what} ${state}: ${got.join('; ')}`);
          if (seed === 1) await shot(id, state);
        };
        show(item, 'g1-up');
        for (let k = 0; k < 4; k += 1) await frame();
        await settle('svg.ni-shape[data-form]');
        await check('question');
        const w = item.widget;
        const a = item.answer;
        if (w.format === 'numeral-pick' && a.kind === 'choice') {
          const wrong = w.options.find((o) => o.id !== a.id)?.id as string;
          await press(`.ni-pick[data-id="${wrong}"]`);
          // The line the checker gives this answer (PR #161 review R1).
          const say = engine.checkResponse(item, { kind: 'choice', id: wrong }).feedback;
          show(item, 'g1-up', { line: { say } }, undefined, true);
          await frame();
          await check('wrong');
          continue;
        }
        if (w.format !== 'shape-sort' || a.kind !== 'state') continue;
        if (w.mode === 'find-all') {
          const hits = a.target.ids as string[];
          const squares = hits.filter((h) => formOf(item, h) === 'square');
          for (const h of hits)
            if (!squares.includes(h)) await press(`.ni-ssort__card[data-id="${h}"]`);
          if (squares.length > 0 && squares.length < hits.length) {
            const ids = hits.filter((h) => !squares.includes(h));
            const say = engine.checkResponse(item, { kind: 'state', value: { ids } }).feedback;
            if (
              item.params.withSquare === true &&
              !/^fb\.mc\.(square-not-|turned-square)/.test(say)
            )
              failing.push(`${what}: the square left out says ${say}`);
            show(item, 'g1-up', { line: { say } }, undefined, true);
            await frame();
            await check('wrong');
          }
          for (const h of squares) await press(`.ni-ssort__card[data-id="${h}"]`);
          await check('solved');
          continue;
        }
        const bins = (w.bins ?? []).map((b) => b.id);
        // Every card into the last bin; the last one by a tap on the bin's name (PR #161 R3).
        const lastBin = bins[bins.length - 1] as string;
        for (const c of w.cards.slice(0, -1)) await move(c.id, lastBin);
        const final = w.cards[w.cards.length - 1]?.id as string;
        await press(`.ni-ssort__card[data-id="${final}"]`, '{Enter}');
        const head = document.querySelector<HTMLElement>(`[data-drop-head="${lastBin}"]`);
        if (w.bigCards && !head) failing.push(`${what}: bin ${lastBin} has no tappable name`);
        if (head) {
          head.click();
          await frame();
        } else await press(`.ni-ssort__bin[data-bin="${lastBin}"] > .ni-ssort__pad`, '{Enter}');
        const inBin = (b: string) =>
          document.querySelectorAll(`.ni-ssort__bin[data-bin="${b}"] .ni-ssort__card`).length;
        if (inBin(bins[bins.length - 1] as string) !== w.cards.length)
          failing.push(`${what}: not every card reached the crowded bin`);
        await check('crowded');
        const placement = engine.itemExampleCorrect(item, tplOf(id));
        if (placement.kind !== 'state') throw new Error(what);
        const right = (placement.value as { bins: Record<string, string[]> }).bins;
        for (const [bin, cards] of Object.entries(right)) {
          for (const c of cards) await move(c, bin);
        }
        for (const [bin, cards] of Object.entries(right))
          if (inBin(bin) !== cards.length) failing.push(`${what}: bin ${bin} not sorted`);
        await check('sorted');
        const sq = (right.both ?? [])[0];
        if (sq) {
          await move(sq, 'rect');
          const bins2 = Object.fromEntries(
            Object.entries(right).map(([b, ids]) => [
              b,
              b === 'rect' ? [...ids, sq] : ids.filter((x) => x !== sq),
            ]),
          );
          const say = engine.checkResponse(item, {
            kind: 'state',
            value: { bins: bins2 },
          }).feedback;
          if (say !== 'fb.mc.square-not-rhombus')
            failing.push(`${what}: a square in "only a rectangle" says ${say}`);
          show(item, 'g1-up', { line: { say } }, undefined, true);
          await frame();
          await check('wrong');
        }
      }
      expect(failing).toEqual([]);
    },
  );
});

// K02 slice 6g (#17): the grade 3 puzzles on the suite's seeds, played by pointer as a child would. Every
// state a child reaches (the start, a half-built grid or garden, a wrong fill marked after Check,
// the right fill) fits the area and keeps the legibility bars, and every control the child needs
// next is a 64 px target that takes the pointer at its centre (hit-test, not only keyboard).
describe.each(FIT_VIEWPORTS)('grade 3 puzzles fit at %s, by pointer (#17 slice 6g)', (viewport) => {
  const [width, height] = viewport.split('x').map(Number) as [number, number];
  // The suite's seeds (CI plays seed 1; `VITE_FIT_SEEDS=1,2,3,4,5,6,7,8,9` plays all nine, as run for
  // PR #163): nine seeds at both viewports took the CI stories shard past its 15-minute limit.
  const SEEDS9 = SEEDS;
  /** Every garden of `area` squares, the shorter side first (as puzzle.grid lists them). */
  const gardens = (area: number): [number, number][] =>
    Array.from({ length: area }, (_, i) => i + 1)
      .filter((r) => r * r <= area && area % r === 0)
      .map((r) => [r, area / r]);
  const digitsOf = (n: number, width: number) => [...String(n).padStart(width, '0')].map(Number);
  const click = async (el: Element | null | undefined, what: string) => {
    if (!el) throw new Error(`nothing to tap: ${what}`);
    await userEvent.click(el);
  };
  const checkButton = () =>
    [...document.querySelectorAll<HTMLButtonElement>('[data-testid="pier-stage"] button')].find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim() === 'Check',
    );
  /** Each control: at least 64 px across, and the pointer at its centre lands on it. */
  const hitTest = (selector: string, what: string): string[] => {
    const out: string[] = [];
    const els = [...document.querySelectorAll<HTMLElement>(selector)];
    if (els.length === 0) out.push(`no ${what}`);
    for (const el of els) {
      const r = el.getBoundingClientRect();
      const side = Math.min(r.width, r.height);
      if (side < 64 - 0.5) out.push(`${what} ${side.toFixed(1)} px`);
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!at || !el.contains(at)) out.push(`${what} does not take the pointer at its centre`);
    }
    return out;
  };
  const run = async (
    id: string,
    play: (item: GeneratedItem, note: (state: string) => Promise<void>) => Promise<void>,
  ) => {
    await page.viewport(width, height);
    const failing: string[] = [];
    const template = content.store.graph.templates[id] as ItemTemplate;
    for (const seed of SEEDS9) {
      const item = engine.generateItem(template, seed);
      show(item, ageModeOf(template));
      const note = async (state: string) => {
        const settled = await measure(id);
        // The stage once the layout has settled (PR #163 review R2), never skipped.
        const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
        if (!stage) throw new Error(`${id} seed ${seed} ${state}: no stage`);
        const misfit = [
          ...settled,
          ...legibilityMisses(stage, item).map((m) => `${m.bar} ${m.px} px (${m.what})`),
        ];
        if (misfit.length > 0) failing.push(`${id} seed ${seed} ${state}: ${misfit.join('; ')}`);
        if (SHOTS.includes(id))
          await page.screenshot({ path: `__fit__/${id}-s${seed}-${state}-${viewport}.png` });
      };
      await note('start');
      await play(item, async (state) => {
        await note(state);
        const extra = [
          ...hitTest('.ni-pz__cell[data-kind="empty"], .ni-pz__cell[data-kind="filled"]', 'box'),
          ...hitTest('.ni-pz__card', 'card'),
        ];
        if (document.querySelector('.ni-pz') && extra.length > 0)
          failing.push(`${id} seed ${seed} ${state}: ${extra.join('; ')}`);
      });
    }
    expect(failing).toEqual([]);
  };

  /** Fills a puzzle box by pointer: the box, then the card. */
  const fillBox = async (r: number, c: number, v: number) => {
    await click(document.querySelector(`[data-cue="cell-${r}-${c}"]`), `box ${r},${c}`);
    await click(document.querySelector(`[data-cue="card-${v}"]`), `card ${v}`);
  };

  it('PUZ.08.t2: every garden, a turned one marked, then all found', async () => {
    await run('PUZ.08.t2', async (item, note) => {
      const w = item.widget;
      if (w.format !== 'puzzle-grid') throw new Error('PUZ.08.t2 is a puzzle grid');
      const k = w.constraints[0];
      const ways = gardens(k?.kind === 'line-product' ? k.product : 0);
      // All but the last garden, then the first one turned in the last row.
      for (const [r, [a, b]] of ways.slice(0, -1).entries()) {
        await fillBox(r, 0, a);
        await fillBox(r, 1, b);
        if (r === 0) await note('half-built');
      }
      const [a0, b0] = ways[0] as [number, number];
      await fillBox(ways.length - 1, 0, b0);
      await fillBox(ways.length - 1, 1, a0);
      await click(checkButton(), 'Check');
      await note('turned-marked');
      // The retry as the pier plays it (evidence E1): the same item again under its hint line,
      // the widget keeping the child's gardens; only the repeat is to change.
      show(item, 'g1-up', { line: longestLine(item) }, undefined, true);
      await note('retry');
      const kept = document.querySelectorAll('.ni-pz__cell[data-kind="filled"]').length;
      if (kept !== 2 * ways.length)
        throw new Error(`the retry kept ${kept} of ${2 * ways.length} boxes`);
      const [a, b] = ways[ways.length - 1] as [number, number];
      await fillBox(ways.length - 1, 0, a);
      await fillBox(ways.length - 1, 1, b);
      await note('all-found');
    });
  }, 300_000);

  for (const id of ['PUZ.10.t1', 'PUZ.10.t2']) {
    it(`${id}: a wrong digit marked, then the right digits`, async () => {
      await run(id, async (item, note) => {
        const w = item.widget;
        if (w.format !== 'puzzle-grid' || item.answer.kind !== 'state') throw new Error(id);
        const p = item.params as { top: number; bottom: number; op: string };
        const result = p.op === '-' ? p.top - p.bottom : p.top + p.bottom;
        const rows = [p.top, p.bottom, result].map((n) => digitsOf(n, w.cols));
        const blanks = w.cells.filter((x) => x.blank);
        for (const [k, x] of blanks.entries()) {
          const v = rows[x.r]?.[x.c] as number;
          // The first missing digit one off: a wrong fill to mark.
          await fillBox(x.r, x.c, k === 0 ? (v + 1) % 10 : v);
        }
        await click(checkButton(), 'Check');
        await note('wrong-marked');
        const first = blanks[0] as { r: number; c: number };
        await fillBox(first.r, first.c, rows[first.r]?.[first.c] as number);
        await note('right');
      });
    }, 300_000);
  }

  it('PUZ.10.t3: the boxed digit typed by pointer on the pad', async () => {
    await run('PUZ.10.t3', async (item, note) => {
      if (item.answer.kind !== 'number') throw new Error('PUZ.10.t3 types a number');
      const box = document.querySelector('.ni-expr__digits [data-blank]');
      if (!box) throw new Error('no boxed digit');
      const pad = hitTest('.ni-pad__key', 'pad key');
      const v = item.answer.value;
      await click(document.querySelector(`.ni-pad__key[data-key="${(v + 1) % 10}"]`), 'key');
      await note('typed');
      if (pad.length > 0) throw new Error(pad.join('; '));
    });
  }, 300_000);

  it('PUZ.08.t1: a garden built on the board by the pad arrows', async () => {
    await run('PUZ.08.t1', async (item, note) => {
      const w = item.widget;
      if (w.format !== 'array-build' || !w.found) throw new Error('PUZ.08.t1 builds');
      const fits = gardens(w.total ?? 0).filter(([, c]) => c <= 10);
      const [rows, cols] = fits[w.found.length] as [number, number];
      const pad = hitTest('[data-cue^="pad-"]', 'pad arrow');
      if (pad.length > 0) throw new Error(pad.join('; '));
      for (let i = 0; i < cols; i += 1)
        await click(document.querySelector('[data-cue="pad-right"] button'), 'right');
      await note('half-built');
      for (let i = 1; i < rows; i += 1)
        await click(document.querySelector('[data-cue="pad-down"] button'), 'down');
      await note('built');
    });
  }, 300_000);
});

// K02 slice 6h (#17): the balance riddles (PUZ.05) on the suite's seeds (CI plays seed 1;
// `VITE_FIT_SEEDS=1,…,9` plays all nine) and at the densest draws, at both viewports. The question
// (the clue over it), a wrong count typed by pointer, the same widget again with the misconception's
// line, and the answer typed by keyboard: each fits the area and keeps the legibility bars with no
// exception, every answer control is a 64 px target that takes the pointer at its centre, the clue
// takes no focus, and the two balances stand apart.
describe.each(FIT_VIEWPORTS)(
  'balance riddles fit at %s, by pointer and keyboard (#17 slice 6h)',
  (viewport) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    const stage = () => document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
    /** Types `n` on the answer control a child sees (tray card, pad keys or stepper), by pointer. */
    const enter = async (n: number) => {
      const entry = stage()?.querySelector<HTMLElement>('.ni-entry');
      if (entry?.getAttribute('data-kind') === 'tray') {
        const card = [...entry.querySelectorAll<HTMLElement>('button')].find(
          (b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim() === String(n),
        );
        if (!card) throw new Error(`no card ${n}`);
        await userEvent.click(card);
        return;
      }
      if (entry || stage()?.querySelector('.ni-pad__key')) {
        for (const ch of String(n)) {
          const key = stage()?.querySelector(`.ni-pad__key[data-key="${ch}"]`);
          if (!key) throw new Error(`no key ${ch}`);
          await userEvent.click(key);
        }
        return;
      }
      const more = stage()?.querySelector('.ni-stepper__key[data-key="more"]');
      if (!more) throw new Error('no answer control');
      for (let i = 0; i < n; i += 1) await userEvent.click(more);
    };
    const controls = (): string[] => {
      const out: string[] = [];
      const els = [
        ...(stage()?.querySelectorAll<HTMLElement>(
          '.ni-entry button, .ni-pad__key, .ni-stepper__key',
        ) ?? []),
      ];
      if (els.length === 0) out.push('no answer control');
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (Math.min(r.width, r.height) < 64 - 0.5)
          out.push(`control ${Math.min(r.width, r.height).toFixed(1)} px`);
        const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!at || !el.contains(at)) out.push('a control does not take the pointer at its centre');
      }
      return out;
    };
    /** The clue over the question, apart, and nothing in it focusable. */
    const riddleShape = (): string[] => {
      const scales = [...(stage()?.querySelectorAll<HTMLElement>('.ni-bal__scale') ?? [])];
      if (scales.length === 0) return []; // number-pad with no bound prompt: the riddle in words
      const [clue, question] = scales as [HTMLElement, HTMLElement];
      const out: string[] = [];
      // The widget's clue, or the number pad's picture of the riddle said (#239).
      const isClue =
        clue.classList.contains('ni-bal__scale--clue') || clue.dataset.which === 'clue';
      if (!isClue) out.push('the clue is not first');
      const gap = question.getBoundingClientRect().top - clue.getBoundingClientRect().bottom;
      if (gap < 12 - 0.5) out.push(`the balances ${gap.toFixed(1)} px apart`);
      if (clue.querySelector('button, input, [tabindex]')) out.push('the clue has a control');
      return out;
    };
    const play = async (
      id: string,
      item: GeneratedItem,
      tag: string,
      failing: string[],
      how: 'pointer' | 'keyboard',
    ) => {
      const template = content.store.graph.templates[id] as ItemTemplate;
      const p = item.params as { k: number; m: number; n: number };
      const note = async (state: string) => {
        const misfit = [...(await measure(id))];
        const s = stage();
        if (!s) throw new Error(`${id} ${tag} ${state}: no stage`);
        misfit.push(...legibilityMisses(s, item).map((m) => `${m.bar} ${m.px} px (${m.what})`));
        misfit.push(...controls(), ...riddleShape());
        if (misfit.length > 0) failing.push(`${id} ${tag} ${state}: ${misfit.join('; ')}`);
        if (SHOTS.includes(id))
          await page.screenshot({ path: `__fit__/${id}-${tag}-${state}-${viewport}.png` });
      };
      /** The number in the answer box (the balance's box, or the pad's). */
      const typed = () =>
        (stage()?.querySelector('.ni-bal__boxnum, .ni-npw__blank')?.textContent ?? '').trim();
      show(item, ageModeOf(template));
      await note('question');
      if (how === 'keyboard') {
        const key = p.m * p.k + p.n;
        const entry = stage()?.querySelector<HTMLElement>('.ni-entry');
        if (entry?.getAttribute('data-kind') === 'tray') {
          // A tray's numeral cards are buttons: a keyboard reaches one and presses Enter.
          const card = [...entry.querySelectorAll<HTMLElement>('button')].find(
            (b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim() === String(key),
          );
          card?.focus();
          await userEvent.keyboard('{Enter}');
        } else {
          // The pad takes digits typed on the keyboard.
          stage()?.querySelector<HTMLElement>('.ni-entry button, .ni-pad__key')?.focus();
          await userEvent.keyboard(String(key));
        }
        if (typed() !== String(key))
          failing.push(`${id} ${tag}: typed ${key}, the box shows "${typed()}"`);
        await note('typed-keyboard');
        return;
      }
      // A wrong count typed (the things on the pan), then the same widget with its line.
      const wrong = p.m + p.n;
      await enter(wrong);
      if (typed() !== String(wrong))
        failing.push(`${id} ${tag}: tapped ${wrong}, the box shows "${typed()}"`);
      await note('typed');
      const say = engine.checkResponse(item, { kind: 'number', value: wrong }).feedback;
      if (!say?.startsWith('fb.mc.riddle-')) failing.push(`${id} ${tag}: ${wrong} says ${say}`);
      show(item, ageModeOf(template), { line: { say: say ?? 'fb.retry' } }, undefined, true);
      await note('wrong');
    };

    for (const id of ['PUZ.05.t1', 'PUZ.05.t2']) {
      for (const how of ['pointer', 'keyboard'] as const) {
        it(`${id} by ${how}: the question, typed, and a wrong count with its line`, async () => {
          await page.viewport(width, height);
          const template = content.store.graph.templates[id] as ItemTemplate;
          const failing: string[] = [];
          for (const seed of SEEDS) {
            await play(id, engine.generateItem(template, seed), `s${seed}`, failing, how);
          }
          expect(failing).toEqual([]);
        }, 300_000);
      }
    }

    it('PUZ.05.t1 at its densest: 4 shells on the clue, 3 things on the question', async () => {
      await page.viewport(width, height);
      const id = 'PUZ.05.t1';
      const template = content.store.graph.templates[id] as ItemTemplate;
      const failing: string[] = [];
      for (const [k, m, n] of [
        [4, 2, 1],
        [4, 1, 2],
      ] as const) {
        const item = engine.generateItemFromParams(template, { k, m, n });
        await play(id, item, `k${k}m${m}n${n}`, failing, 'pointer');
      }
      expect(failing).toEqual([]);
    }, 300_000);
  },
);

/** WCAG contrast of two colours given as #rrggbb or rgb(r, g, b). */
function contrastRatio(a: string, b: string): number {
  const rgb = (c: string) =>
    c.startsWith('#')
      ? [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16))
      : (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
  const lum = (c: string) => {
    const [r = 0, g = 0, bl = 0] = rgb(c).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

// #36 big counts: the largest item each of these templates makes (counting to 39 in ten-frames or on
// plates of ten), in both modes at the three tablet sizes. No control outside the room, nothing
// scrolls, targets at the mode's size, counted things at their floor. `VITE_FIT_SHOTS=big` saves them.
const BIG_COUNTS = ['CNT.19.t1', 'PV.09.t1', 'CNT.19.t2'] as const;
describe.each(K_FIT_VIEWPORTS)(
  'the biggest counts fit the pier at %s (#36), every count',
  (viewport) => {
    it.each(['g1-up', 'k'] as const)('in %s mode, every control inside the room', async (mode) => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      const failing: string[] = [];
      for (const id of BIG_COUNTS) {
        const template = content.store.graph.templates[id] as ItemTemplate;
        // One item for every count the template draws (review R1: 20 is two plates of ten).
        const byCount = new Map<unknown, GeneratedItem>();
        for (let seed = 1; seed < 2000; seed += 1) {
          const candidate = engine.generateItem(template, seed);
          if (!byCount.has(candidate.params.n)) byCount.set(candidate.params.n, candidate);
        }
        if (!byCount.has(39)) throw new Error(`${id}: no item of 39 in 2000 seeds`);
        for (const [n, item] of byCount) {
          show(item, mode);
          const misfit = await measure(id);
          const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
          const misses = stage
            ? legibilityMisses(stage, item, mode === 'k' ? K_BARS : undefined)
            : [];
          const found = [...misfit, ...misses.map((m) => `${m.bar} ${m.px} px (${m.what})`)];
          if (found.length > 0)
            failing.push(`${id} n=${n}: ${found.join('; ')} [${describeParts()}]`);
          if (SHOTS.includes('big') && n === 39)
            await page.screenshot({ path: `__fit__/big-${id}-${mode}-${viewport}.png` });
        }
      }
      expect(failing).toEqual([]);
    });
  },
);

/** The number bonds of #36: every seed the sweeps play, in both modes, portrait included. */
const BIG_BONDS = ['SUB.06.t1', 'CPS.06.t1'] as const;
describe.each(K_FIT_VIEWPORTS)('the number bonds of #36 fit the pier at %s', (viewport) => {
  it.each(['g1-up', 'k'] as const)('in %s mode, on seeds 1 to 9', async (mode) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    await page.viewport(width, height);
    const failing: string[] = [];
    for (const id of BIG_BONDS) {
      const template = content.store.graph.templates[id] as ItemTemplate;
      for (let seed = 1; seed <= 9; seed += 1) {
        const item = engine.generateItem(template, seed);
        show(item, mode);
        const misfit = await measure(id);
        const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
        const misses = stage
          ? legibilityMisses(stage, item, mode === 'k' ? K_BARS : undefined)
          : [];
        const found = [...misfit, ...misses.map((m) => `${m.bar} ${m.px} px (${m.what})`)];
        if (found.length > 0)
          failing.push(`${id} s${seed}: ${found.join('; ')} [${describeParts()}]`);
        if (SHOTS.includes('bond'))
          await page.screenshot({ path: `__fit__/bond-${id}-s${seed}-${mode}-${viewport}.png` });
      }
    }
    expect(failing).toEqual([]);
  });
});

// K02 slice 7b (#17): the evidence screens at 960 × 600: the thinnest to-scale part, the four-part
// schematic, a hint picture with one product written, the thermometer read with the Minus key, which
// is colder, a hop across zero, the tightest to-scale split, and a wrong answer with its line. Each
// fits, and its smallest text is measured. `VITE_FIT_SHOTS=s7b` saves the screens.
/** The smallest rendered text on screen: HTML by font size, SVG text by its drawn size. */
const smallestText = (scope = 'body') => {
  let min = Number.POSITIVE_INFINITY;
  let what = '';
  for (const el of document.querySelectorAll<Element>(`${scope} *`)) {
    const own = [...el.childNodes]
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent ?? '')
      .join('')
      .trim();
    if (!own) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
    // SVG text: its drawn box (about one em tall), whatever the viewBox scale. HTML: its font
    // size times any scale a picture applies (drawn height over layout height).
    const layout = el instanceof HTMLElement ? el.offsetHeight : 0;
    const px =
      el instanceof SVGGraphicsElement
        ? r.height
        : Number.parseFloat(cs.fontSize) * (layout > 0 ? r.height / layout : 1);
    if (px < min) {
      min = px;
      what = own.slice(0, 24);
    }
  }
  return { px: Math.round(min * 10) / 10, what };
};

describe('stretch rows (#17 slice 7b): the evidence screens fit, no text under 14 px', () => {
  async function screen(id: string, name: string, minPx = 14) {
    expect(await measure(id), `${id} ${name}`).toEqual([]);
    for (let i = 0; i < 6; i += 1) await frame();
    // The whole screen, then the picture and the widget alone (the new labels and numerals).
    for (const scope of ['body', '.ni-widget', '[data-testid="pier-hint-picture"]']) {
      const s = smallestText(scope);
      console.info(`s7b ${id} ${name} [${scope}]: smallest text ${s.px} px ("${s.what}")`);
      expect(s.px, `${id} ${name}: "${s.what}"`).toBeGreaterThanOrEqual(minPx);
    }
    if (SHOTS.includes('s7b')) await page.screenshot({ path: `__fit__/${id}-${name}-960x600.png` });
  }

  const tpl = (id: string) => content.store.graph.templates[id] as ItemTemplate;

  async function withPicture(id: string, item: GeneratedItem, name: string) {
    const picture = item.hints.find((h) => h.overlay && h.overlay.kind !== 'none')?.overlay;
    if (!picture) throw new Error(`${id}: no hint picture`);
    show(item, ageModeOf(tpl(id)), { picture });
    let card: HTMLElement | null = null;
    for (let i = 0; i < SETTLE_LIMIT_FRAMES && !card?.querySelector('.ni-stimulus'); i += 1) {
      await frame();
      card = document.querySelector<HTMLElement>('[data-testid="pier-hint-picture"]');
    }
    expect(card ? cardMisfits(card) : ['no card'], `${id} ${name}`).toEqual([]);
    await screen(id, name);
  }

  it('MUL.19.t1: 9 × 48, the ones part at a sixth of the whole, labelled', async () => {
    await page.viewport(960, 600);
    const id = 'MUL.19.t1';
    show(engine.generateItemFromParams(tpl(id), { a: 48, b: 9 }), ageModeOf(tpl(id)));
    await screen(id, 'thinnest-part');
  });

  it('MUL.20.t1: 9 × 9,999, four parts not to scale', async () => {
    await page.viewport(960, 600);
    const id = 'MUL.20.t1';
    show(engine.generateItemFromParams(tpl(id), { a: 9999, b: 9 }), ageModeOf(tpl(id)));
    await screen(id, 'schematic');
  });

  it('MUL.20.t2: the hint picture writes one other product in its part', async () => {
    await page.viewport(960, 600);
    const id = 'MUL.20.t2';
    const item = engine.generateItemFromParams(tpl(id), { a: 2316, b: 4, blank: 1 });
    await withPicture(id, item, 'hint-written');
    // The asked part (300) carries the "?", clear of its stitches (evidence R1).
    const asked = document.querySelector<HTMLElement>(
      '[data-testid="pier-hint-picture"] .ni-am__part[data-asked="true"]',
    );
    expect(asked?.dataset.part).toBe('1');
    expect(asked?.textContent).toBe('?');
  });

  it('MUL.20.t2: the "?" fits the narrowest part, the ones (6 of 2,316 asked)', async () => {
    await page.viewport(960, 600);
    const id = 'MUL.20.t2';
    const item = engine.generateItemFromParams(tpl(id), { a: 2316, b: 4, blank: 3 });
    await withPicture(id, item, 'hint-asked-ones');
    const part = document.querySelector<HTMLElement>(
      '[data-testid="pier-hint-picture"] .ni-am__part[data-asked="true"]',
    );
    if (!part) throw new Error('no asked part');
    const range = document.createRange();
    range.selectNodeContents(part);
    const glyph = range.getBoundingClientRect();
    const box = part.getBoundingClientRect();
    console.info(`s7b ones part ${box.width.toFixed(1)} px, "?" ${glyph.width.toFixed(1)} px`);
    expect(glyph.left - box.left).toBeGreaterThanOrEqual(6);
    expect(box.right - glyph.right).toBeGreaterThanOrEqual(6);
  });

  it('CMP.14.t2: the thermometer read, −14 typed with the Minus key', async () => {
    await page.viewport(960, 600);
    const id = 'CMP.14.t2';
    show(engine.generateItemFromParams(tpl(id), { target: -14 }), ageModeOf(tpl(id)));
    await page.getByRole('button', { name: 'Minus' }).click();
    await userEvent.keyboard('14');
    await screen(id, 'minus-typed');
  });

  it('CMP.14.t3: which is colder, −7 or −4', async () => {
    await page.viewport(960, 600);
    const id = 'CMP.14.t3';
    show(engine.generateItemFromParams(tpl(id), { target: -7, warmer: 3 }), ageModeOf(tpl(id)));
    await screen(id, 'colder');
  });

  it('CMP.14.t4: one more than −1, the hop across zero', async () => {
    await page.viewport(960, 600);
    const id = 'CMP.14.t4';
    show(engine.generateItemFromParams(tpl(id), { start: -1 }), ageModeOf(tpl(id)));
    expect(await measure(id)).toEqual([]);
    const hop = document.querySelector<HTMLButtonElement>('.ni-nlj__jump');
    if (!hop) throw new Error('no hop button');
    await userEvent.click(hop);
    await screen(id, 'hop-zero');
  });

  it('MUL.19.t1: 2 × 12, the tightest to-scale split (the ones part a sixth)', async () => {
    await page.viewport(960, 600);
    const id = 'MUL.19.t1';
    show(engine.generateItemFromParams(tpl(id), { a: 12, b: 2 }), ageModeOf(tpl(id)));
    await screen(id, 'tightest');
  });

  it('CMP.14.t2: −14 read as 14, with the negative-mirror line', async () => {
    await page.viewport(960, 600);
    const id = 'CMP.14.t2';
    const item = engine.generateItemFromParams(tpl(id), { target: -14 });
    show(item, ageModeOf(tpl(id)));
    await userEvent.keyboard('14');
    show(item, ageModeOf(tpl(id)), { line: { say: 'fb.mc.negative-mirror' } }, undefined, true);
    await screen(id, 'wrong-mirror');
  });
});

/**
 * The decimal rows (#17 slice 7c) on their evidence screens at both sizes: each fits the pier and
 * draws no text under 14 px. `VITE_FIT_SHOTS=s7c` saves each screen in `VITE_FIT_SHOT_DIR`.
 */
describe.each(FIT_VIEWPORTS)('decimal rows (#17 slice 7c) at %s: evidence screens', (viewport) => {
  const [width, height] = viewport.split('x').map(Number) as [number, number];
  const tpl = (id: string) => content.store.graph.templates[id] as ItemTemplate;
  const stage = () => document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
  const nums = () =>
    [...(stage()?.querySelectorAll('.ni-expr__num') ?? [])].map((n) => n.textContent ?? '');
  const dir = (import.meta.env.VITE_FIT_SHOT_DIR as string | undefined) ?? '__fit__';

  async function screen(id: string, name: string) {
    expect(await measure(id), `${id} ${name}`).toEqual([]);
    for (let i = 0; i < 6; i += 1) await frame();
    for (const scope of ['body', '.ni-widget']) {
      const s = smallestText(scope);
      console.info(
        `s7c ${viewport} ${id} ${name} [${scope}]: smallest text ${s.px} px ("${s.what}")`,
      );
      expect(s.px, `${id} ${name}: "${s.what}"`).toBeGreaterThanOrEqual(14);
    }
    if (SHOTS.includes('s7c'))
      await page.screenshot({ path: `${dir}/${id}-${name}-${viewport}.png` });
  }

  function play(id: string, params: Record<string, number | string | boolean>) {
    const item = engine.generateItemFromParams(tpl(id), params);
    show(item, ageModeOf(tpl(id)));
    return item;
  }

  it('DEC.01.t2: the tenths line read, "0." in the box after one tap of Dot', async () => {
    await page.viewport(width, height);
    play('DEC.01.t2', { hundredths: 30 });
    expect(await measure('DEC.01.t2')).toEqual([]);
    await page.getByRole('button', { name: 'Dot' }).click();
    expect(page.getByRole('button', { name: 'Your answer 0.' }).query()).not.toBeNull();
    await screen('DEC.01.t2', 'dot-typed');
  });

  for (const h of [47, 5]) {
    it(`DEC.02.t2: the hundredths grid at ${h}`, async () => {
      await page.viewport(width, height);
      play('DEC.02.t2', { hundredths: h });
      await screen('DEC.02.t2', `grid-${h}`);
      expect(stage()?.querySelectorAll('[data-cell]').length).toBe(h);
    });
  }

  /** Lays `n` pieces of `kind` from the tray onto the mat by tapping, as a child does. */
  async function lay(kind: 'tens' | 'ones', n: number) {
    for (let i = 0; i < n; i += 1) {
      const p = stage()?.querySelector<HTMLElement>(`[data-place-item="tray-${kind}"]`);
      const b = stage()?.querySelector<HTMLElement>('.ni-btb__board');
      if (!p || !b) throw new Error(`no ${kind} pile or board`);
      await userEvent.click(p, { timeout: 2000 });
      await userEvent.click(b, { timeout: 2000 });
    }
  }
  const heads = () =>
    [...(stage()?.querySelectorAll('.ni-btb__head') ?? [])].map((h) => h.textContent?.trim());

  it('DEC.01.t1: the flat is one whole beside the tenths; 3 rods laid', async () => {
    await page.viewport(width, height);
    play('DEC.01.t1', { hundredths: 30 });
    expect(await measure('DEC.01.t1')).toEqual([]);
    expect(heads()).toEqual(['Ones', 'Tenths']);
    await lay('tens', 3);
    await screen('DEC.01.t1', 'mat-flat-whole');
  });

  it('DEC.02.t1: rods and cubes only; 4 tenths and 7 hundredths laid', async () => {
    await page.viewport(width, height);
    play('DEC.02.t1', { hundredths: 47 });
    expect(await measure('DEC.02.t1')).toEqual([]);
    expect(heads()).toEqual(['Tenths', 'Hundredths']);
    await lay('tens', 4);
    await lay('ones', 7);
    await screen('DEC.02.t1', 'mat-built');
  });

  it('DEC.03.t2: compare 0.5 ? 0.25', async () => {
    await page.viewport(width, height);
    play('DEC.03.t2', { hundredths: 50, other: 25, pair: 'longer-smaller', swap: false });
    await screen('DEC.03.t2', 'compare-tenth-hundredths');
    expect(nums().sort()).toEqual(['0.25', '0.5']);
  });

  it('DEC.03.t2: compare 0.5 ? 0.50, the "=" key at least 64 px', async () => {
    await page.viewport(width, height);
    play('DEC.03.t2', { hundredths: 50, other: 50, pair: 'equal', swap: false });
    await screen('DEC.03.t2', 'compare-equal');
    expect(nums()).toEqual(['0.5', '0.50']);
    const eq = page.getByRole('button', { name: 'Equal to' }).element().getBoundingClientRect();
    expect(Math.min(eq.width, eq.height)).toBeGreaterThanOrEqual(64);
  });

  it('DEC.03.t1: the hundredths line read', async () => {
    await page.viewport(width, height);
    play('DEC.03.t1', { hundredths: 47 });
    await screen('DEC.03.t1', 'line-hundredths');
  });

  it('DEC.03.t2: 0.2 ? 0.19 answered as if the longer were larger, with its line', async () => {
    await page.viewport(width, height);
    const id = 'DEC.03.t2';
    const item = play(id, { hundredths: 20, other: 19, pair: 'longer-smaller', swap: false });
    expect(await measure(id)).toEqual([]);
    // The sign that makes 0.19 the greater: wrong, the longer-is-larger mistake.
    const longerLeft = nums()[0] === '0.19';
    await page.getByRole('button', { name: longerLeft ? 'Greater than' : 'Less than' }).click();
    show(
      item,
      ageModeOf(tpl(id)),
      { line: { say: 'fb.mc.decimal-longer-is-larger' } },
      undefined,
      true,
    );
    await screen(id, 'wrong-longer');
  });
});

// PV.22.t2 seed 102 (#17): 900,001–949,999 to the nearest 100,000 drew a line past 1,000,000 (the
// 500-seed property check). The line now ends at 1,000,000. Its question, then the answer placed
// with the worked solution's last line, fit at 960 × 600. `VITE_FIT_SHOTS=pv22` saves them.
describe('PV.22.t2 seed 102: the rounding line ends at 1,000,000', () => {
  const id = 'PV.22.t2';
  const tpl = () => content.store.graph.templates[id] as ItemTemplate;
  const nlp = () => document.querySelector<HTMLElement>('.ni-nlp');
  async function screen(name: string) {
    expect(await measure(id), name).toEqual([]);
    for (let i = 0; i < 6; i += 1) await frame();
    for (const scope of ['body', '.ni-widget']) {
      const s = smallestText(scope);
      console.info(`pv22 ${name} [${scope}]: smallest text ${s.px} px ("${s.what}")`);
      expect(s.px, `${name}: "${s.what}"`).toBeGreaterThanOrEqual(14);
    }
    if (SHOTS.includes('pv22'))
      await page.screenshot({ path: `__fit__/${id}-${name}-960x600.png` });
  }

  it('the question, then 900,000 placed with the solution line', async () => {
    await page.viewport(960, 600);
    const item = engine.generateItem(tpl(), 102);
    if (item.widget.format !== 'number-line-place') throw new Error(id);
    expect([item.widget.min, item.widget.max]).toEqual([880_000, 1_000_000]);
    show(item, ageModeOf(tpl()));
    await screen('seed102-question');
    const root = nlp();
    if (!root) throw new Error('no line');
    // The numerals: both benchmarks, as on every other PV.22.t2 line, the last at its end.
    const labels = [...root.querySelectorAll('text')].map((t) => t.textContent ?? '');
    expect(labels).toEqual(['900,000', '1,000,000']);
    (root.querySelector('.ni-nlp__marker') as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    for (let i = 0; i < 2; i += 1) await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard('{Enter}');
    const placed = root.querySelector('.ni-nlp__anchor[data-placed="true"]');
    expect(Number(placed?.getAttribute('data-value'))).toBe(900_000);
    const last = engine.itemSolution(item).at(-1);
    if (!last) throw new Error('no solution');
    show(item, ageModeOf(tpl()), { line: { say: last.say, vars: last.vars } }, undefined, true);
    await screen('seed102-placed');
  });

  // The end numeral "1,000,000" is wider than the frame's 24 px reach past the last tick: the frame
  // and the axis make room for it (lineEndReach), so the numeral and the end cap's tip sit inside
  // the frame with air, and the first end keeps 24 px.
  for (const [w, h] of [
    [960, 600],
    [1280, 800],
  ] as const) {
    it(`at ${w}×${h}, "1,000,000" and the arrow tip sit inside the frame`, async () => {
      await page.viewport(w, h);
      show(engine.generateItem(tpl(), 102), ageModeOf(tpl()));
      expect(await measure(id)).toEqual([]);
      const root = nlp();
      const strip = root?.querySelector('.ni-nlp__strip')?.getBoundingClientRect();
      const numerals = [...(root?.querySelectorAll('svg.ni-numberline text') ?? [])];
      const million = numerals.find((t) => t.textContent === '1,000,000')?.getBoundingClientRect();
      const cap = root?.querySelector('.ni-numberline__cap')?.getBoundingClientRect();
      const first = root?.querySelector('.ni-numberline__tick')?.getBoundingClientRect();
      if (!strip || !million || !cap || !first) throw new Error('no line parts');
      expect(strip.right - million.right).toBeGreaterThanOrEqual(8);
      expect(strip.right - cap.right).toBeGreaterThanOrEqual(8);
      // The first end has no numeral (880,000 is not labelled): today's 24 px.
      expect(first.left + first.width / 2 - strip.left).toBeCloseTo(24, 0);
      // The frame stays inside the stage: the box does not grow.
      const stage = root?.querySelector('.ni-nlp__stage')?.getBoundingClientRect();
      expect(strip.right).toBeLessThanOrEqual((stage?.right ?? 0) + 0.5);
    });
  }

  it('a tap on the last tick and the End key both read 1,000,000', async () => {
    await page.viewport(960, 600);
    show(engine.generateItem(tpl(), 102), ageModeOf(tpl()));
    expect(await measure(id)).toEqual([]);
    const root = nlp();
    const strip = root?.querySelector<HTMLElement>('.ni-nlp__strip');
    const ticks = [...(root?.querySelectorAll('.ni-numberline__tick') ?? [])];
    const lastTick = ticks.at(-1)?.getBoundingClientRect();
    if (!root || !strip || !lastTick) throw new Error('no line');
    const box = strip.getBoundingClientRect();
    await userEvent.click(strip, {
      position: { x: lastTick.left + lastTick.width / 2 - box.left, y: box.height - 20 },
    });
    const placedValue = () =>
      Number(root.querySelector('.ni-nlp__anchor[data-placed="true"]')?.getAttribute('data-value'));
    expect(placedValue()).toBe(1_000_000);
    show(engine.generateItem(tpl(), 102), ageModeOf(tpl()));
    expect(await measure(id)).toEqual([]);
    const again = nlp();
    if (!again) throw new Error('no line');
    (again.querySelector('.ni-nlp__marker') as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{End}');
    await userEvent.keyboard('{Enter}');
    expect(
      Number(
        again.querySelector('.ni-nlp__anchor[data-placed="true"]')?.getAttribute('data-value'),
      ),
    ).toBe(1_000_000);
  });

  // The frame and the axis reach further right than the last tick (lineEndReach): the tail never
  // gives a value past the line's end, as the tail left of the first tick never goes below it.
  // A tap, a drag and a keyboard step all go through the same landing (snapPlacement clamps).
  it('a tap on either tail, or arrows past either end, land on the end tick', async () => {
    await page.viewport(960, 600);
    const placed = () =>
      Number(
        nlp()?.querySelector('.ni-nlp__anchor[data-placed="true"]')?.getAttribute('data-value'),
      );
    for (const [side, want] of [
      ['right', 1_000_000],
      ['left', 880_000],
    ] as const) {
      show(engine.generateItem(tpl(), 102), ageModeOf(tpl()));
      expect(await measure(id)).toEqual([]);
      const strip = nlp()?.querySelector<HTMLElement>('.ni-nlp__strip');
      if (!strip) throw new Error('no strip');
      const box = strip.getBoundingClientRect();
      await userEvent.click(strip, {
        position: { x: side === 'right' ? box.width - 3 : 3, y: box.height - 20 },
      });
      expect(placed(), `tap on the ${side} tail`).toBe(want);
    }
    for (const [keys, want] of [
      ['{End}{ArrowRight}{ArrowRight}{ArrowRight}', 1_000_000],
      ['{Home}{ArrowLeft}{ArrowLeft}', 880_000],
    ] as const) {
      show(engine.generateItem(tpl(), 102), ageModeOf(tpl()));
      expect(await measure(id)).toEqual([]);
      const marker = nlp()?.querySelector<HTMLElement>('.ni-nlp__marker');
      if (!marker) throw new Error('no flag');
      marker.focus();
      await userEvent.keyboard('{Enter}');
      await userEvent.keyboard(keys);
      await userEvent.keyboard('{Enter}');
      expect(placed(), keys).toBe(want);
    }
  });

  // Every PV.22.t2 draw of the 500 that takes the rule (a line ending at 1,000,000): the wider
  // frame stays inside the pier's card and clear of Check, at both sizes.
  for (const [w, h] of [
    [960, 600],
    [1280, 800],
  ] as const) {
    it(`at ${w}×${h}, the wider frame fits its card and clears Check on every such draw`, async () => {
      await page.viewport(w, h);
      let seen = 0;
      for (let seed = 1; seed <= 500; seed += 1) {
        const item = engine.generateItem(tpl(), seed);
        if (item.widget.format !== 'number-line-place' || item.widget.max !== 1_000_000) continue;
        seen += 1;
        show(item, ageModeOf(tpl()));
        expect(await measure(id), `seed ${seed}`).toEqual([]);
        const strip = nlp()?.querySelector('.ni-nlp__strip')?.getBoundingClientRect();
        const card = document.querySelector('[data-testid="pier-stage"]')?.getBoundingClientRect();
        const check = page.getByRole('button', { name: 'Check' }).element().getBoundingClientRect();
        if (!strip || !card) throw new Error(`seed ${seed}: no strip or card`);
        expect(strip.left, `seed ${seed}`).toBeGreaterThanOrEqual(card.left);
        expect(strip.right, `seed ${seed}`).toBeLessThanOrEqual(card.right);
        const apart =
          strip.right <= check.left ||
          check.right <= strip.left ||
          strip.bottom <= check.top ||
          check.bottom <= strip.top;
        expect(apart, `seed ${seed}: the frame overlaps Check`).toBe(true);
      }
      expect(seen).toBeGreaterThanOrEqual(5);
    });
  }
});

// Refs #36: the place-parts card ("3 tens and 13 ones" drawn as a numeral beside one piece per
// place) at the family's tablet sizes, which sit between and beside the two supported viewports:
// with the number pad and with numeral-pick, in kindergarten mode (no words) and text mode (words
// under the pieces), at each template's widest and narrowest values.
const PLACE_PARTS_VIEWPORTS = ['1180x820', '1024x768'] as const;
const PLACE_PARTS_CASES: { id: string; params: Record<string, string | number> }[] = [
  { id: 'PV.01.t6', params: { n: 99 } },
  { id: 'PV.01.t6', params: { n: 90 } },
  { id: 'PV.09.t5', params: { n: 59 } },
  { id: 'PV.09.t5', params: { n: 21 } },
  { id: 'PV.12.t5', params: { n: 99 } },
  { id: 'PV.12.t5', params: { n: 21 } },
  { id: 'PV.04.t6', params: { n: 900 } },
  { id: 'PV.04.t6', params: { n: 100 } },
  { id: 'PV.10.t3', params: { n: 90 } },
  { id: 'PV.14.t4', params: { n: 909, zeros: 'any' } },
  { id: 'PV.14.t4', params: { n: 101, zeros: 'any' } },
  { id: 'PV.15.t5', params: { n: 999, zeros: 'any' } },
  { id: 'PV.15.t5', params: { n: 101, zeros: 'any' } },
];

describe.each(PLACE_PARTS_VIEWPORTS)(
  'the place-parts card fits the pier at %s, in both modes (Refs #36)',
  (viewport) => {
    it('with the number pad and with numeral-pick, at the widest and narrowest values', async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      const formats = new Set<string>();
      for (const c of PLACE_PARTS_CASES) {
        const template = content.store.graph.templates[c.id] as ItemTemplate;
        const item = engine.generateItemFromParams(template, c.params);
        for (const ageMode of ['k', 'g1-up'] as const) {
          const at = `${c.id} ${JSON.stringify(c.params)} ${ageMode} at ${viewport}`;
          show(item, ageMode);
          expect(await measure(c.id), `${at}: ${describeParts()}`).toEqual([]);
          const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
          const card = stage?.querySelector<HTMLElement>('.ni-place-parts');
          expect(card, at).toBeTruthy();
          if (!stage || !card) continue;
          // The whole card, every numeral and piece, inside the stage.
          const s = stage.getBoundingClientRect();
          const r = card.getBoundingClientRect();
          expect(
            r.left >= s.left - 1 &&
              r.right <= s.right + 1 &&
              r.top >= s.top - 1 &&
              r.bottom <= s.bottom + 1,
            `${at}: card ${Math.round(r.width)}x${Math.round(r.height)} outside the stage`,
          ).toBe(true);
          // Words under the pieces in text mode only.
          const words = card.querySelectorAll('.ni-place-parts__words').length;
          expect(words, at).toBe(
            ageMode === 'k' ? 0 : card.querySelectorAll('.ni-place-parts__part').length,
          );
          formats.add(item.format);
        }
      }
      expect([...formats].sort()).toEqual(['number-pad', 'numeral-pick']);
    });
  },
);

// #234: the pictures of numbers five grade 2 prompts say (the in/out table, digit cards, the
// unitless rectangle, the count's rule) on the pier at the smallest supported screen, the family's
// iPad and the tablet viewport, in kindergarten mode and text mode, at each template's widest and
// narrowest values: the item fits, the picture is whole inside the stage, its numerals are at
// least as large as the answer pad's digits as drawn, and it never shows the answer.
const SAID_VIEWPORTS = ['960x600', '1180x820', '1280x800'] as const;
const SAID_CASES: { id: string; params: Record<string, string | number>; pic: string }[] = [
  { id: 'ALG.09.t3', params: { n: 9, arrange: 4 }, pic: '.ni-io' },
  { id: 'ALG.09.t3', params: { n: 2, arrange: 7 }, pic: '.ni-io' },
  { id: 'ALG.09.t4', params: { n: 9, arrange: 4 }, pic: '.ni-io' },
  { id: 'ALG.09.t4', params: { n: 2, arrange: 7 }, pic: '.ni-io' },
  { id: 'PUZ.06.t3', params: { d1: 2, d2: 3, d3: 8 }, pic: '.ni-dcards' },
  { id: 'PUZ.06.t3', params: { d1: 9, d2: 8, d3: 7 }, pic: '.ni-dcards' },
  { id: 'GEO.04.t4', params: { rows: 2, cols: 5 }, pic: '.ni-am' },
  { id: 'GEO.04.t4', params: { rows: 5, cols: 2 }, pic: '.ni-am' },
  { id: 'GEO.04.t4', params: { rows: 5, cols: 5 }, pic: '.ni-am' },
  { id: 'GEO.04.t4', params: { rows: 4, cols: 5 }, pic: '.ni-am' },
  { id: 'GEO.04.t4', params: { rows: 2, cols: 2 }, pic: '.ni-am' },
  { id: 'CNT.12.t3', params: { start: 345, step: 10, length: 2 }, pic: '.ni-skip' },
  { id: 'CNT.12.t3', params: { start: 800, step: 100, length: 2 }, pic: '.ni-skip' },
  { id: 'CNT.12.t3', params: { start: 1, step: 10, length: 1 }, pic: '.ni-skip' },
];
/** The numerals each picture draws (as the child sees them, after any scaling). */
const SAID_NUMERALS = '.ni-io__cell, .ni-dcard, .ni-am__side, .ni-am__area, .ni-skip__rule';

/** A glyph's drawn size: its font size times the scale it is drawn at. */
const drawnFontPx = (el: HTMLElement): number =>
  Number.parseFloat(getComputedStyle(el).fontSize) *
  (el.offsetHeight > 0 ? el.getBoundingClientRect().height / el.offsetHeight : 1);

describe.each(SAID_VIEWPORTS)(
  'the #234 pictures fit the pier at %s, in both modes, numerals as large as the pad',
  (viewport) => {
    it('in/out table, digit cards, unitless rectangle and skip rule', async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      for (const c of SAID_CASES) {
        const template = content.store.graph.templates[c.id] as ItemTemplate;
        const item = engine.generateItemFromParams(template, c.params);
        const answers =
          item.answer.kind === 'number'
            ? [item.answer.value]
            : item.answer.kind === 'numbers'
              ? item.answer.values
              : [];
        for (const ageMode of ['k', 'g1-up'] as const) {
          const at = `${c.id} ${JSON.stringify(c.params)} ${ageMode} at ${viewport}`;
          show(item, ageMode);
          expect(await measure(c.id), `${at}: ${describeParts()}`).toEqual([]);
          const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
          const pic = stage?.querySelector<HTMLElement>(c.pic);
          expect(pic, at).toBeTruthy();
          if (!stage || !pic) continue;
          const s = stage.getBoundingClientRect();
          const r = pic.getBoundingClientRect();
          expect(
            r.left >= s.left - 1 &&
              r.right <= s.right + 1 &&
              r.top >= s.top - 1 &&
              r.bottom <= s.bottom + 1,
            `${at}: picture ${Math.round(r.width)}x${Math.round(r.height)} outside the stage`,
          ).toBe(true);
          // Numerals at least the answer pad's digits, as both are drawn.
          const key = stage.querySelector<HTMLElement>('.ni-pad__key[data-key="5"], .ni-pad__key');
          expect(key, at).toBeTruthy();
          const padPx = key ? drawnFontPx(key) : 0;
          const numerals = [...pic.querySelectorAll<HTMLElement>(SAID_NUMERALS)].filter(
            (el) => (el.textContent ?? '').trim() !== '',
          );
          expect(numerals.length, at).toBeGreaterThan(0);
          for (const el of numerals) {
            expect
              .soft(
                drawnFontPx(el),
                `${at}: "${el.textContent}" vs the pad ${padPx}; ${describeParts()}`,
              )
              .toBeGreaterThanOrEqual(padPx - 0.5);
          }
          // The unitless rectangle reads as a picture: on the larger tablets its short side is at
          // least 96 px as drawn and its long side at most about 300 (at 960 × 600 it takes the room).
          const rect = pic.querySelector<HTMLElement>('.ni-am__rect')?.getBoundingClientRect();
          if (rect && viewport !== '960x600') {
            const sides = `${Math.round(rect.width)}x${Math.round(rect.height)}; ${describeParts()}`;
            expect
              .soft(Math.min(rect.width, rect.height), `${at}: rectangle ${sides}`)
              .toBeGreaterThanOrEqual(95);
            expect
              .soft(Math.max(rect.width, rect.height), `${at}: rectangle ${sides}`)
              .toBeLessThanOrEqual(301);
          }
          // Never the answer.
          const shown = (pic.textContent ?? '').match(/\d+/g)?.map(Number) ?? [];
          for (const a of answers) expect(shown, `${at}: shows the answer ${a}`).not.toContain(a);
          if (SHOTS.includes('said')) {
            const name = `said-${c.id}-${Object.values(c.params).join('_')}-${ageMode}-${viewport}`;
            await page.screenshot({ path: `__fit__/${name}.png` });
          }
        }
      }
    });
  },
);

/**
 * #238: the numerals a child reads in a bar-model, area-model or number-line picture, as drawn
 * (font size × the picture's scale). At the 1280 × 800 baseline they are at least 40 px (the
 * answer pad's digits are 48); on the smaller screens never below the 32 px floor (05 §11).
 * Every shipped template that draws one, its most crowded item among the first seeds, in both
 * modes: the screen fits, and no two numerals of a picture overlap.
 */
const PICTURE_NUMERALS = [
  '.ni-bar__piece',
  '.ni-bar__whole',
  '.ni-am__side',
  '.ni-am__area',
  '.ni-am__part',
  '.ni-numberline__numeral',
  '.ni-numberline__marklabel',
].join(', ');
const PICTURE_KINDS = new Set(['bar-model', 'area-model', 'number-line']);

/** The pictures of these kinds an item draws as its question (stimulus, sides, options, cards). */
function questionPictures(x: unknown, out: StimulusSpec[] = []): StimulusSpec[] {
  if (Array.isArray(x)) for (const v of x) questionPictures(v, out);
  else if (x && typeof x === 'object') {
    const o = x as { kind?: unknown };
    if (typeof o.kind === 'string' && PICTURE_KINDS.has(o.kind)) out.push(x as StimulusSpec);
    else for (const v of Object.values(x)) questionPictures(v, out);
  }
  return out;
}

/** How crowded an item's pictures are: their numerals' digits, then their count. */
const crowding = (pics: readonly StimulusSpec[]): number =>
  JSON.stringify(pics).replace(/[^0-9?]/g, '').length * 100 + JSON.stringify(pics).length / 100;

/** Every numeral of a picture as drawn: its text, its px and its box. */
function pictureNumerals(
  stage: HTMLElement,
): { text: string; px: number; box: DOMRect; pic: Element }[] {
  return [...stage.querySelectorAll<HTMLElement | SVGElement>(PICTURE_NUMERALS)].flatMap((el) => {
    // A widget's own number line (number-line-place, -jump) is not a picture.
    const pic = el.closest('.ni-bar, .ni-am, [data-kind="number-line"], .ni-fitpic');
    if (!pic || !(el.textContent ?? '').trim()) return [];
    const font = Number.parseFloat(getComputedStyle(el).fontSize);
    let scale: number;
    if (el instanceof SVGElement) {
      const svg = el.ownerSVGElement as SVGSVGElement;
      scale = svg.getBoundingClientRect().width / svg.width.baseVal.value;
    } else {
      scale = el.getBoundingClientRect().height / (el as HTMLElement).offsetHeight;
    }
    // A numeral inside a side label ("10 ft"): its own text node's size, not the unit word's.
    return [
      {
        text: (el.textContent ?? '').trim(),
        px: font * scale,
        box: el.getBoundingClientRect(),
        pic,
      },
    ];
  });
}

/**
 * At 960 × 600 two pictures are scaled below the 32 px floor, as they were before #238 (then
 * 24.5 and 24.7 px): MUL.20's split rectangle (9,999 × 9 needs about 550 px with room for its
 * hint's products, in a 440 px box) and PV.06.t3's three order cards, each a number line. Their
 * least drawn size today, per mode; a follow-up gives them their own layout. The list only shrinks.
 */
const NUMERAL_FLOOR_960: Record<string, Partial<Record<AgeMode, number>>> = {
  'MUL.20.t1': { k: 28.5 },
  'PV.06.t3': { k: 29, 'g1-up': 27.5 },
  // The two below also overlap their mark labels in kindergarten mode, exactly as before #238
  // (the line beside the pad is drawn too short for marks one step apart; their numerals are
  // 40 px there, drawn 29.5, as before). Drawn wider, they would read at 14 px. A follow-up.
  'CNT.11.t4': { k: 29 },
  'CNT.18.t2': { k: 29 },
};
/** Pictures whose labels overlap at 960 × 600 in kindergarten mode, as before #238. */
const NUMERAL_OVERLAP_960_K = new Set(['CNT.11.t4', 'CNT.18.t2']);
const NUMERAL_VIEWPORTS = ['960x600', '1180x820', '1280x800'] as const;
describe.each(NUMERAL_VIEWPORTS)('picture numerals at %s (#238)', (viewport) => {
  const [width, height] = viewport.split('x').map(Number) as [number, number];
  it.each(['k', 'g1-up'] as const)(
    'every bar-model, area-model and number-line picture: fits, %s mode, numerals big and apart',
    async (ageMode) => {
      await page.viewport(width, height);
      const least = viewport === '960x600' ? 32 : 40;
      const templates = Object.values(content.store.graph.templates).sort((a, b) =>
        a.id.localeCompare(b.id),
      );
      const problems: string[] = [];
      let checked = 0;
      for (const template of templates) {
        let best: GeneratedItem | null = null;
        let bestSeed = 1;
        let most = -1;
        for (let seed = 1; seed <= 30; seed += 1) {
          const item = engine.generateItem(template, seed);
          const pics = questionPictures(item.widget);
          if (pics.length === 0) continue;
          const c = crowding(pics);
          if (c > most) {
            most = c;
            best = item;
            bestSeed = seed;
          }
        }
        if (!best) continue;
        checked += 1;
        show(best, ageMode);
        const misfit = await measure(template.id);
        if (
          misfit.length > 0 &&
          !(viewport !== '1180x820' && knownMisfit(template.id, bestSeed, viewport as FitViewport))
        )
          problems.push(`${template.id}: ${misfit.join('; ')}`);
        const stage = document.querySelector<HTMLElement>(
          '[data-testid="pier-stage"]',
        ) as HTMLElement;
        const nums = pictureNumerals(stage);
        if (nums.length === 0) continue;
        const smallest = nums.reduce((a, b) => (b.px < a.px ? b : a));
        const floor =
          viewport === '960x600' ? (NUMERAL_FLOOR_960[template.id]?.[ageMode] ?? least) : least;
        if (smallest.px < floor - 0.05)
          problems.push(`${template.id}: "${smallest.text}" drawn at ${smallest.px.toFixed(1)} px`);
        for (let i = 0; i < nums.length; i += 1) {
          for (let j = i + 1; j < nums.length; j += 1) {
            const a = nums[i] as (typeof nums)[number];
            const b = nums[j] as (typeof nums)[number];
            if (a.pic !== b.pic) continue;
            const overlapX = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
            const overlapY = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
            const known =
              viewport === '960x600' && ageMode === 'k' && NUMERAL_OVERLAP_960_K.has(template.id);
            if (overlapX > 1 && overlapY > 1 && !known)
              problems.push(`${template.id}: "${a.text}" overlaps "${b.text}"`);
          }
        }
        // A line's name says only the tick numerals it prints at this size: a narrow line prints
        // every 2nd, 5th… one, and a left-out number may be the answer.
        for (const pic of stage.querySelectorAll('[data-kind="number-line"]')) {
          const name = pic.querySelector('[aria-label]')?.getAttribute('aria-label') ?? '';
          const shows = /It shows ([^.]*)\./.exec(name)?.[1];
          if (!shows || / to /.test(shows)) continue;
          const norm = (s: string) => s.replace(/[\s,  ]/g, '');
          const drawn = new Set(
            [...pic.querySelectorAll('.ni-numberline__numeral')].map((n) =>
              norm(n.textContent ?? ''),
            ),
          );
          for (const said of shows.match(/[−-]?\d[\d,]*(?:\.\d+)?/g) ?? []) {
            if (!drawn.has(norm(said)))
              problems.push(`${template.id}: its name says ${said}, which it does not print`);
          }
        }
      }
      expect(checked).toBeGreaterThan(30);
      expect(problems).toEqual([]);
    },
  );
});

// #239: the pictures of the numbers 21 grade 3–4 prompts say, on the pier at the smallest
// supported screen, the family's iPad and the 1280 × 800 baseline, in kindergarten mode and text
// mode, at each template's widest and smallest values: the item fits, the picture is whole inside
// the stage, its numerals are drawn at least 40 px at 1280 × 800 (32 px, the floor, below it),
// none overlap, and it never shows the answer unless the prompt says that number too.
const GRADE34_VIEWPORTS = ['960x600', '1180x820', '1280x800'] as const;
const GRADE34_CASES: { id: string; params: Record<string, string | number>; pic: string }[] = [
  { id: 'DAT.07.t4', params: { a: 10, b: 9, scale: 5 }, pic: '.ni-chart' },
  { id: 'DAT.07.t4', params: { a: 3, b: 2, scale: 2 }, pic: '.ni-chart' },
  { id: 'MDA.20.t4', params: { a: 6, b: 10, c: 40 }, pic: '.ni-bar' },
  { id: 'MDA.20.t4', params: { a: 2, b: 7, c: 3 }, pic: '.ni-bar' },
  // The answer 2 is a step number the bar must not draw (#239 review).
  { id: 'MDA.20.t4', params: { a: 4, b: 5, c: 18 }, pic: '.ni-bar' },
  { id: 'MEA.05.t4', params: { w: 6, h: 4 }, pic: '.ni-rects' },
  { id: 'MEA.05.t4', params: { w: 2, h: 4 }, pic: '.ni-rects' },
  { id: 'MEA.06.t3', params: { w: 12, h: 12 }, pic: '.ni-rects' },
  { id: 'MEA.06.t3', params: { w: 2, h: 12 }, pic: '.ni-rects' },
  { id: 'MEA.11.t2', params: { w: 10, h: 10 }, pic: '.ni-rects' },
  { id: 'MEA.11.t2', params: { w: 2, h: 2 }, pic: '.ni-rects' },
  { id: 'MEA.12.t3', params: { w: 10, h: 10 }, pic: '.ni-rects' },
  { id: 'MEA.12.t3', params: { w: 2, h: 10 }, pic: '.ni-rects' },
  // Two rectangles side by side: the widest and the smallest L.
  { id: 'MEA.13.t3', params: { w: 10, h: 10, nw: 6, nh: 6 }, pic: '.ni-rects' },
  { id: 'MEA.13.t3', params: { w: 10, h: 10, nw: 1, nh: 1 }, pic: '.ni-rects' },
  { id: 'MEA.13.t3', params: { w: 3, h: 3, nw: 1, nh: 1 }, pic: '.ni-rects' },
  { id: 'MEA.14.t3', params: { w: 6, h: 6, w2: 12 }, pic: '.ni-rects' },
  { id: 'MEA.14.t3', params: { w: 6, h: 6, w2: 2 }, pic: '.ni-rects' },
  { id: 'MEA.14.t4', params: { w: 6, h: 6, w2: 10 }, pic: '.ni-rects' },
  { id: 'MEA.14.t4', params: { w: 6, h: 6, w2: 1 }, pic: '.ni-rects' },
  { id: 'MEA.19.t3', params: { a: 99, b: 69 }, pic: '.ni-bar' },
  { id: 'MEA.19.t3', params: { a: 31, b: 11 }, pic: '.ni-bar' },
  { id: 'MEA.20.t2', params: { w: 10, h: 10 }, pic: '.ni-rects' },
  { id: 'MEA.20.t2', params: { w: 3, h: 10 }, pic: '.ni-rects' },
  { id: 'MUL.10.t4', params: { a: 10, b: 10 }, pic: '.ni-bar' },
  { id: 'MUL.10.t4', params: { a: 2, b: 2 }, pic: '.ni-bar' },
  // Ten "?" parts: the most a quotient draws.
  { id: 'MUL.10.t5', params: { a: 10, b: 10 }, pic: '.ni-bar' },
  { id: 'MUL.10.t5', params: { a: 2, b: 2 }, pic: '.ni-bar' },
  { id: 'PUZ.05.t2', params: { k: 4, m: 2, n: 1 }, pic: '.ni-balpic' },
  { id: 'PUZ.05.t2', params: { k: 2, m: 1, n: 1 }, pic: '.ni-balpic' },
  { id: 'TIM.06.t3', params: { h: 12, m: 50, minutes: 5 }, pic: '.ni-expr' },
  { id: 'TIM.07.t4', params: { h: 10, m: 50, minutes: 60 }, pic: '.ni-expr' },
  { id: 'DEC.02.t4', params: { hundredths: 99 }, pic: '.ni-baseten' },
  { id: 'DEC.02.t4', params: { hundredths: 11 }, pic: '.ni-baseten' },
  { id: 'DEC.03.t3', params: { pair: 'longer-smaller' }, pic: '.ni-expr' },
  { id: 'MUL.20.t3', params: { a: 8189, b: 6 }, pic: '.ni-expr' },
  { id: 'PV.20.t4', params: { n: 914086, place: 5 }, pic: '.ni-expr' },
  { id: 'PV.23.t3', params: { n: 9876, place: 3 }, pic: '.ni-expr' },
];
/** The numerals each picture draws (as the child sees them, after any scaling). */
const GRADE34_NUMERALS = [
  '.ni-bar__badge',
  '.ni-chart__keytext',
  '.ni-bar__piece',
  '.ni-bar__whole',
  '.ni-am__side',
  '.ni-am__area',
  '.ni-rects__side',
  '.ni-rects__tagnum',
  '.ni-rects__area',
  '.ni-expr__num',
  '.ni-baseten__wholetext',
].join(', ');

describe.each(GRADE34_VIEWPORTS)(
  'the #239 pictures fit the pier at %s, in both modes, numerals big and apart',
  (viewport) => {
    it('picture graph, bars, rectangles, balance, times, numbers and tenths', async () => {
      const [width, height] = viewport.split('x').map(Number) as [number, number];
      await page.viewport(width, height);
      const floor = viewport === '1280x800' ? 40 : 32;
      const kinds = new Set<string>();
      for (const c of GRADE34_CASES) {
        const template = content.store.graph.templates[c.id] as ItemTemplate;
        const item = engine.generateItemFromParams(template, c.params);
        const answers =
          item.answer.kind === 'number'
            ? [item.answer.value]
            : item.answer.kind === 'numbers'
              ? item.answer.values
              : [];
        const said = new Set(
          Object.values(item.params).filter((v): v is number => typeof v === 'number'),
        );
        for (const ageMode of ['k', 'g1-up'] as const) {
          const at = `${c.id} ${JSON.stringify(c.params)} ${ageMode} at ${viewport}`;
          show(item, ageMode);
          expect(await measure(c.id), `${at}: ${describeParts()}`).toEqual([]);
          const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
          const pic = stage?.querySelector<HTMLElement>(c.pic);
          expect(pic, `${at}: no ${c.pic}`).toBeTruthy();
          if (!stage || !pic) continue;
          kinds.add(c.pic);
          const s = stage.getBoundingClientRect();
          const r = pic.getBoundingClientRect();
          expect(
            r.left >= s.left - 1 &&
              r.right <= s.right + 1 &&
              r.top >= s.top - 1 &&
              r.bottom <= s.bottom + 1,
            `${at}: picture ${Math.round(r.width)}x${Math.round(r.height)} outside the stage`,
          ).toBe(true);
          const numerals = [...pic.querySelectorAll<HTMLElement>(GRADE34_NUMERALS)].filter(
            (el) => (el.textContent ?? '').trim() !== '',
          );
          // The balance draws its numbers as things on its pans, no numeral.
          if (c.pic !== '.ni-balpic') expect(numerals.length, at).toBeGreaterThan(0);
          const boxes = numerals.map((el) => el.getBoundingClientRect());
          const sizes = `picture ${pic.offsetWidth}x${pic.offsetHeight} drawn ${Math.round(r.width)}x${Math.round(r.height)}`;
          // The picture's own scale (offsetHeight rounds a short element's height to whole px).
          const picScale = pic.offsetWidth > 0 ? r.width / pic.offsetWidth : 1;
          const drawnPx = (el: HTMLElement) =>
            Number.parseFloat(getComputedStyle(el).fontSize) * picScale;
          // A rectangle's numerals (#239): 34 px at 960 × 600, 40 px on the larger screens.
          const least = c.pic === '.ni-rects' ? (viewport === '960x600' ? 34 : 40) : floor;
          for (const [i, el] of numerals.entries()) {
            expect
              .soft(drawnPx(el), `${at}: "${el.textContent}"; ${sizes}; ${describeParts()}`)
              .toBeGreaterThanOrEqual(least - 0.05);
            const a = boxes[i] as DOMRect;
            for (const [j, b] of boxes.entries()) {
              if (j <= i || el.contains(numerals[j] as Node)) continue;
              if ((numerals[j] as HTMLElement).contains(el)) continue;
              const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
              expect
                .soft(
                  overlapX > 1 && overlapY > 1,
                  `${at}: "${el.textContent}" overlaps "${numerals[j]?.textContent}"`,
                )
                .toBe(false);
            }
          }
          // Never the answer, unless the prompt says that number too.
          const shown = (pic.textContent ?? '').replace(/,/g, '').match(/\d+/g)?.map(Number) ?? [];
          for (const a of answers) {
            if (said.has(a)) continue;
            expect(shown, `${at}: shows the answer ${a}`).not.toContain(a);
          }
          if (SHOTS.includes('grade34')) {
            const name = `g34-${c.id}-${Object.values(c.params).join('_')}-${ageMode}-${viewport}`;
            await page.screenshot({ path: `__fit__/${name}.png` });
          }
        }
      }
      expect([...kinds].sort()).toEqual([...new Set(GRADE34_CASES.map((c) => c.pic))].sort());
    });
  },
);

// K27 (#240): the spoken-number card in the play screen's top bar. The widest cards the content
// makes (hardest target, real seeds), in kindergarten mode: the card is on one line 12 px right of
// the speaker bubble, 8 px clear of the bar's edges and of every other control, numerals at K26's
// floors, the bar 96 px tall and the item still fits; in text mode there is no card.
const SPOKEN_CARD_CASES = [
  { id: 'PV.22.t2', seed: 1, name: '587,236 100,000' },
  { id: 'TIM.06.t2', seed: 11, name: '10:10 10:55' },
  { id: 'CPS.09.t2', seed: 1, name: '10 + ? = 100' },
  { id: 'CPS.08.t1', seed: 1, name: '18 = 10 + 8' },
  { id: 'MDA.05.t3', seed: 1, name: '218 + 183' },
  { id: 'MDA.02.t3', seed: 1, name: '−60' },
  { id: 'TIM.07.t2', seed: 1, name: 'Back 75 minutes' },
  { id: 'MON.06.t1', seed: 1, name: '$1.95' },
  { id: 'PUZ.03.t2', seed: 1, name: '4 rectangles, 2 squares' },
  // #240's second part: the widest new cards (a group with "of" and an "=", rows beside columns,
  // the tallest picture; two parts).
  { id: 'MUL.15.t1', seed: 2, name: '5 groups of 9 = 45' },
  { id: 'GEO.04.t1', seed: 1, name: '4 rows, 5 columns' },
  { id: 'FRA.09.t1', seed: 8, name: '8 equal parts, fill 8 parts' },
] as const;

describe.each(['960x600', '1180x820', '1280x800', '800x1280'] as const)(
  'the spoken-number card in the top bar at %s (K27, #240)',
  (viewport) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    const floor = width === 960 ? 34 : 40;
    const caseItem = (c: (typeof SPOKEN_CARD_CASES)[number]) =>
      engine.generateItem(content.store.graph.templates[c.id] as ItemTemplate, c.seed, {
        difficulty: 2,
      });

    it('kindergarten mode: one line beside the speaker, clear of everything, the item still fits', async () => {
      await page.viewport(width, height);
      for (const c of SPOKEN_CARD_CASES) {
        // The same item without its card first: the card must not change the widget's room, its
        // box or what the fit check finds (some of these grade 3 items have their own K-mode
        // misfits on main, listed in the K allowlist; the card adds none).
        const item = caseItem(c);
        const room = () => {
          const stage = document.querySelector<HTMLElement>('[data-testid="pier-stage"]');
          const root = stage?.querySelector<HTMLElement>('.ni-widget')?.firstElementChild;
          const r = root?.getBoundingClientRect();
          return [stage?.clientWidth, stage?.clientHeight, r?.width, r?.height, r?.top].join();
        };
        const { said: _said, ...plain } = item.widget;
        show({ ...item, widget: plain as typeof item.widget }, 'k');
        const without = await measure(c.id);
        const roomWithout = room();
        show(item, 'k');
        expect(await measure(c.id), `${c.id} at ${viewport}`).toEqual(without);
        expect(room(), `${c.id} at ${viewport}: the widget's room`).toBe(roomWithout);
        let card: HTMLElement | null = null;
        for (let i = 0; i < 120 && !card; i += 1) {
          await frame();
          card = document.querySelector<HTMLElement>(
            '[data-testid="pier"] header [data-spoken-card]',
          );
        }
        if (!card) throw new Error(`${c.id}: no card at ${viewport}`);
        const at = `${c.id} at ${viewport}`;
        expect(card.getAttribute('aria-label'), at).toBe(c.name);
        const header = card.closest('header') as HTMLElement;
        const bar = header.getBoundingClientRect();
        const box = card.getBoundingClientRect();
        expect(Math.round(bar.height), at).toBe(96);
        expect(box.height, at).toBeLessThanOrEqual(80);
        expect(box.top - bar.top, at).toBeGreaterThanOrEqual(8);
        expect(bar.bottom - box.bottom, at).toBeGreaterThanOrEqual(8);
        const bubble = header.querySelector('.ni-bubble')?.getBoundingClientRect();
        expect(bubble && Math.round(box.left - bubble.right), at).toBe(12);
        for (const el of header.querySelectorAll<HTMLElement>('button, a, input')) {
          if (el.classList.contains('ni-bubble') || card.contains(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.width === 0) continue;
          const dx = Math.max(0, r.left - box.right, box.left - r.right);
          const dy = Math.max(0, r.top - box.bottom, box.top - r.bottom);
          expect(
            Math.hypot(dx, dy),
            `${at}: the card beside ${el.getAttribute('aria-label')}`,
          ).toBeGreaterThanOrEqual(8);
        }
        // A count's card centres every token on one line (spokenCardCentres); the others stand
        // their groups on one baseline.
        const lines = [...card.querySelectorAll<HTMLElement>('.ni-spoken__line')];
        if (!card.querySelector('.ni-spoken__pic')) {
          expect(
            new Set(lines.map((l) => Math.round(l.getBoundingClientRect().bottom))).size,
            at,
          ).toBe(1);
        }
        for (const n of card.querySelectorAll<HTMLElement>('.ni-spoken__num')) {
          expect(Number.parseFloat(getComputedStyle(n).fontSize), at).toBeGreaterThanOrEqual(floor);
        }
        expect(box.right, at).toBeLessThanOrEqual(bar.right);
      }
    });

    it('text mode: the prompt shows its words, no card, the bar as before', async () => {
      await page.viewport(width, height);
      for (const c of SPOKEN_CARD_CASES) {
        show(caseItem(c), 'g1-up');
        expect(await measure(c.id), `${c.id} at ${viewport}`).toEqual([]);
        expect(
          document.querySelector('[data-testid="pier"] header .ni-bubble__text'),
        ).not.toBeNull();
        expect(document.querySelector('[data-spoken-card]'), c.id).toBeNull();
      }
    });
  },
);

// #240's second part: every count card, at the widest seed of each of its 19 templates. Every
// numeral, sign and picture is centred on the card's one centre line (within 1 px), and every
// picture stands 4 px clear of the stitch and 6 px of the border (evidence review: "4 [row]" sat
// 6.5 px below "5 [column]", and the column touched the stitch).
const COUNT_CARD_CASES = [
  { id: 'FRA.03.t1', seed: 1 },
  { id: 'FRA.03.t2', seed: 1 },
  { id: 'FRA.07.t3', seed: 1 },
  { id: 'FRA.09.t1', seed: 8 },
  { id: 'GEO.03.t2', seed: 1 },
  { id: 'GEO.08.t5', seed: 3 },
  { id: 'GEO.09.t3', seed: 111 },
  { id: 'GEO.16.t3', seed: 1 },
  { id: 'GEO.12.t1', seed: 2 },
  { id: 'GEO.12.t2', seed: 1 },
  { id: 'GEO.13.t1', seed: 1 },
  { id: 'GEO.13.t1', seed: 5 },
  { id: 'GEO.15.t1', seed: 1 },
  { id: 'GEO.04.t1', seed: 1 },
  { id: 'MUL.03.t1', seed: 1 },
  { id: 'MUL.08.t2', seed: 39 },
  { id: 'MUL.18.t1', seed: 13 },
  { id: 'PUZ.08.t1', seed: 1 },
  { id: 'MUL.15.t1', seed: 2 },
  { id: 'MUL.16.t1', seed: 3 },
] as const;

/** Each token's centre offset from the card's centre line, and each picture's clearances. */
function spokenCardCentres(card: HTMLElement) {
  const box = card.getBoundingClientRect();
  const mid = box.top + box.height / 2;
  const offsets = [
    ...card.querySelectorAll(
      '.ni-spoken__num, .ni-spoken__sign, .ni-spoken__pic, .ni-spoken__piece',
    ),
  ].map((el) => {
    const r = el.getBoundingClientRect();
    return r.top + r.height / 2 - mid;
  });
  const cs = getComputedStyle(card);
  const stitch = getComputedStyle(card, '::before');
  const bt = Number.parseFloat(cs.borderTopWidth);
  const bb = Number.parseFloat(cs.borderBottomWidth);
  const inset = Number.parseFloat(stitch.top) + Number.parseFloat(stitch.borderTopWidth);
  const pictures = [...card.querySelectorAll('.ni-spoken__pic, .ni-spoken__piece')].map((el) => {
    const r = el.getBoundingClientRect();
    return {
      pic: (el as SVGElement).dataset.pic ?? 'piece',
      stitch: Math.min(r.top - (box.top + bt + inset), box.bottom - bb - inset - r.bottom),
      border: Math.min(r.top - (box.top + bt), box.bottom - bb - r.bottom),
    };
  });
  return { offsets, pictures };
}

describe.each(['960x600', '1180x820'] as const)(
  'every count card at %s: one centre line, pictures clear of the stitch (#240)',
  (viewport) => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    it('all 19 templates at their widest seed', async () => {
      await page.viewport(width, height);
      for (const c of COUNT_CARD_CASES) {
        const at = `${c.id} seed ${c.seed} at ${viewport}`;
        const item = engine.generateItem(
          content.store.graph.templates[c.id] as ItemTemplate,
          c.seed,
          {
            difficulty: 2,
          },
        );
        show(item, 'k');
        let card: HTMLElement | null = null;
        for (let i = 0; i < 120 && !card; i += 1) {
          await frame();
          card = document.querySelector<HTMLElement>(
            '[data-testid="pier"] header [data-spoken-card]',
          );
        }
        if (!card) throw new Error(`${at}: no card`);
        expect(card.getBoundingClientRect().height, at).toBeLessThanOrEqual(80);
        const { offsets, pictures } = spokenCardCentres(card);
        expect(offsets.length, at).toBeGreaterThan(1);
        for (const o of offsets)
          expect(Math.abs(o), `${at}: off the centre line`).toBeLessThanOrEqual(1);
        for (const p of pictures) {
          expect(p.stitch, `${at}: ${p.pic} to the stitch`).toBeGreaterThanOrEqual(4);
          expect(p.border, `${at}: ${p.pic} to the border`).toBeGreaterThanOrEqual(6);
        }
      }
    });
  },
);

// K27 (#240): a lesson's steps show no card in kindergarten mode, worked or faded: the steps' own
// lines have the bubble, and a card would say the example's total ahead of the guide (SUB.03's
// "Five and 2 more make 7!") or give the child's step away.
describe('the spoken-number card during a lesson (K27, #240)', () => {
  it('no card on any step of a lesson whose practice items carry one', async () => {
    await page.viewport(960, 600);
    const { graph } = content.store;
    let checked = 0;
    let turns = 0;
    for (const skillId of ['SUB.03', 'ADD.01', 'CPS.08']) {
      const skill = graph.skills[skillId];
      const lesson = skill ? buildLesson(engine, graph, skill, pierPlayable) : null;
      if (!skill || !lesson) continue;
      for (const example of lesson.examples) {
        if (!example.item.widget.said) continue;
        showLesson(example, 'k', { say: lesson.intro }, createDemoController({ strict: true }));
        for (let i = 0; i < 10; i += 1) await frame();
        const at = `${skillId} ${example.phase} ${example.example + 1}`;
        expect(document.querySelector('[data-testid="pier-stage"] .ni-widget'), at).not.toBeNull();
        expect(document.querySelector('[data-spoken-card]'), at).toBeNull();
        checked += 1;
        if (example.phase === 'worked') continue;
        // A faded example's end: the child's turn, the widget theirs, the last step's line in the
        // bubble. Still no card: it would say the example's numbers the guide is leading to.
        const last = example.steps.at(-1);
        const line = last ? { say: last.say, vars: last.vars } : { say: lesson.intro };
        showLesson(example, 'k', line, createDemoController({ strict: true }), 'turn');
        for (let i = 0; i < 10; i += 1) await frame();
        expect(document.querySelector('[data-testid="pier-stage"] .ni-widget'), at).not.toBeNull();
        expect(document.querySelector('[data-spoken-card]'), `${at}, the child's turn`).toBeNull();
        turns += 1;
      }
    }
    expect(checked).toBeGreaterThan(2);
    expect(turns).toBeGreaterThan(0);
  });
});

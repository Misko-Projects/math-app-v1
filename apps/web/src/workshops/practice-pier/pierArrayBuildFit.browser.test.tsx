// array-build in the Practice Pier's play screen (#266). At 800 × 1280 the widget is one column:
// the board across the room's width at the top, the arrow pad (row and column controls) under it,
// and Check (or Next before a split's answer) on its own row centred under the pad; the ask step
// draws the array over the answer and the actions on a row under it, Check centred. The counters'
// pitch is planned once from the board (every cell the rectangle may use), so adding or taking
// away a row or a column, a hint and acceptance never rescale the counters or move the board.
// Landscape (960 × 600, 1280 × 800) keeps the side-by-side layout; at 960 × 600 in kindergarten a
// picture to read takes the kit's short pad, so the array is drawn above its floor there too. In
// landscape only kindergarten's acceptance plans again, as on main: its top bar grows for Next.
//
// Every seed the job plays: the layout's rules (targets, gaps, the column, Check centred), the
// longest hint after a wrong Check, and a turn of the tablet with a partial answer. Then the states
// the issue names: the fullest array (the largest the controls build, 10 × 10, and the fullest the
// generators ask for, MUL.18.t1's 5 × 9), one row taken away, columns changed both ways, a wrong
// Check with the longest hint, the rebuild and acceptance; in each the counters drawn, their floor,
// scrolling, the controls inside the room, the keyboard order and focus are asserted separately.
// One table crosses a turn of the tablet with every step and phase of an item and focus on each
// control group. The sweep (`pierPortraitFit.browser.test.tsx`) plays every template on every seed;
// these cases measure the layout's own rules.
//
// CI: the portrait describes run in the portrait jobs (their names match FIT_PORTRAIT; the seedless
// ones only in the job with seed 1), the landscape one in `stories (fit K)` (its name matches
// FIT_K's "layout fit at").
import { arrayAnswerMax, checkResponse, generateItem } from '@number-island/engine';
import type { GeneratedItem, ResponseValue, WidgetConfigOf } from '@number-island/shared';
import { type AgeMode, planLine, UiProvider } from '@number-island/ui';
import { plansFor } from '@number-island/ui/array-build-layout';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { PlayItemScreen } from '../play/PlayScreen';
import {
  checkAfterMiss,
  checkRotation,
  content,
  type FitCase,
  type FitMeasurement,
  findings,
  fitState,
  itemOf,
  longestLine,
  measureScreen,
  PORTRAIT_VIEWPORT,
  renderCase,
  root,
  SEEDS,
  settle,
  setupFitHarness,
  setViewport,
  show,
  stageEl,
  widgetState,
} from './pierFitHarness';

setupFitHarness();

type Config = WidgetConfigOf<'array-build'>;

const MODES: readonly AgeMode[] = ['g1-up', 'k'];
const MIN_TARGET: Record<AgeMode, number> = { k: 80, 'g1-up': 64 };
/** Independent actions keep this far apart (06 §4), px; within half a pixel of rounding. */
const GAP = 12;
/** Centring tolerance (the rubric's R7), px. */
const CENTRE = 8;
/**
 * The counters' floor (array-build layout.ts): a cell is never under MIN_PITCH (31 px), and the
 * sprite's box in it, 86 % of the cell, never under the kit's smallest countable item (26 px).
 */
const MIN_PITCH = 31;
const SPRITE_FLOOR = 26;
/** The board a build step draws: the largest the controls build (ARRAY_SIDE_MAX a side). */
const BOARD_SIDE = 10;

/** Every array-build template, in id order. */
const TEMPLATES = [
  'GEO.04.t3',
  'MUL.03.t1',
  'MUL.03.t2',
  'MUL.04.t2',
  'MUL.07.t2',
  'MUL.08.t2',
  'MUL.14.t1',
  'MUL.18.t1',
  'PUZ.08.t1',
] as const;
/** The templates the child builds on a 10 × 10 board (the audit's cases). */
const TEN_BOARDS = ['MUL.08.t2', 'MUL.18.t1', 'PUZ.08.t1'] as const;

const configOf = (item: GeneratedItem) => item.widget as Config;
const builds = (c: Config) =>
  c.mode === 'build-dims' || c.mode === 'build-total' || c.mode === 'new-way';

const rectOf = (el: Element) => el.getBoundingClientRect();
const centreX = (r: { left: number; right: number }) => (r.left + r.right) / 2;
/** How far apart two boxes are: the larger of the two axes' gaps (negative when they overlap). */
const gapOf = (a: DOMRect, b: DOMRect) =>
  Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
const widget = () => stageEl()?.querySelector<HTMLElement>('.ni-abw') ?? null;
const q = <T extends Element = HTMLElement>(sel: string) => {
  const el = widget()?.querySelector<T>(sel);
  if (!el) throw new Error(`no ${sel} in the widget`);
  return el;
};
const all = <T extends HTMLElement = HTMLElement>(sel: string) => [
  ...(widget()?.querySelectorAll<T>(sel) ?? []),
];
/** A pad arrow's button (`up`, `down`, `left`, `right`). */
const padButton = (dir: string) => q<HTMLButtonElement>(`[data-cue="pad-${dir}"] button`);
/** The step's action button (`check`, `next`, `back`). */
const action = (cue: string) => q<HTMLButtonElement>(`.ni-steps [data-cue="${cue}"] button`);
/** The screen's top bar (the prompt, and the hint after a miss). */
const topBar = () => {
  const el = document.querySelector('[data-testid="pier"] header');
  if (!el) throw new Error('no top bar');
  return el.getBoundingClientRect();
};
/** Templates whose longest hint, in grade 1+ portrait, takes the bar more lines than its prompt. */
const HINT_GROWS: readonly string[] = ['MUL.07.t2', 'MUL.08.t2', 'MUL.18.t1', 'PUZ.08.t1'];
/** The widget's area: the stage's content box (inside its padding), as the widget measures it. */
const roomOf = () => {
  const stage = stageEl() as HTMLElement;
  const r = rectOf(stage);
  const cs = getComputedStyle(stage);
  const px = (v: string) => Number.parseFloat(v) || 0;
  return {
    left: r.left + stage.clientLeft + px(cs.paddingLeft),
    top: r.top + stage.clientTop + px(cs.paddingTop),
    right: r.left + stage.clientLeft + stage.clientWidth - px(cs.paddingRight),
    bottom: r.top + stage.clientTop + stage.clientHeight - px(cs.paddingBottom),
  };
};

/**
 * The room the widget plans for, measured as it measures it (kit `useWidgetRoom`): its root's
 * width, and the height its host gives it (inside the host's padding).
 */
const widgetRoom = () => {
  const el = widget();
  const host = el?.parentElement;
  if (!el || !host) throw new Error('no widget host');
  const cs = getComputedStyle(host);
  const px = (v: string) => Number.parseFloat(v) || 0;
  return {
    w: rectOf(el).width,
    h: host.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom),
  };
};
/** The action button as the plan takes it (kit `useActionSize`: whole px, its 6 px ledge under it). */
const planButton = () => {
  const r = rectOf(q('.ni-steps .ni-btn'));
  return { w: Math.ceil(r.width), h: Math.ceil(r.height) + 6 };
};
/** The landscape build step's plan for the room and the button measured now (layout `plansFor`). */
const landscapePlan = (item: GeneratedItem, mode: AgeMode) => {
  const c = configOf(item);
  const shape = {
    mode: c.mode,
    maxRows: c.maxRows,
    maxCols: c.maxCols,
    rows: c.rows,
    cols: c.cols,
  };
  return plansFor(shape, arrayAnswerMax(c), widgetRoom(), planButton(), mode, false).plan;
};

// ---------- what the board draws ----------

interface Drawn {
  /** The sprites drawn, and the rows and columns their cells cover. */
  count: number;
  rows: number;
  cols: number;
  /** Each sprite in its own cell, every cell of rows × cols drawn once. */
  whole: boolean;
  /** The grid of cells: its corner and size (the board's cells, built or not). */
  cells: { left: number; top: number; width: number; height: number };
  /** The pitch (one cell), from the cells' box and the cells the board draws. */
  pitch: number;
  /** The smallest sprite box drawn (Infinity with none). */
  sprite: number;
}

/** What the board (or the ask step's picture) draws now. */
function drawn(boardRows: number): Drawn {
  const sprites = all('.ni-abw__sprite');
  const cells = new Set<string>();
  let rows = 0;
  let cols = 0;
  let sprite = Number.POSITIVE_INFINITY;
  for (const el of sprites) {
    const [r, c] = (el.dataset.abSprite ?? '').split('-').map(Number) as [number, number];
    cells.add(`${r}-${c}`);
    rows = Math.max(rows, r + 1);
    cols = Math.max(cols, c + 1);
    sprite = Math.min(sprite, rectOf(el).width, rectOf(el).height);
  }
  const box = rectOf(q('.ni-abw__cells'));
  return {
    count: sprites.length,
    rows,
    cols,
    whole: cells.size === sprites.length && sprites.length === rows * cols,
    cells: { left: box.left, top: box.top, width: box.width, height: box.height },
    pitch: box.height / boardRows,
    sprite,
  };
}

/** The four layout conditions, each with its own message (the measurement's values). */
function expectFits(m: FitMeasurement, at: string) {
  expect(m.fallback, `${at}: the widget rendered`).toBe(false);
  expect(m.scrollWidth, `${at}: no sideways scrolling`).toBe(0);
  expect(m.scrollHeight, `${at}: no scrolling down`).toBe(0);
  expect(m.nested, `${at}: no scrolling part inside`).toBeNull();
  expect(m.outside.px, `${at}: every control inside the room (${m.outside.controls})`).toBe(0);
}

/** The floor, on its own: the widget's plan and the counters as drawn (not the scroll). */
function expectFloor(m: FitMeasurement, d: Drawn, at: string) {
  expect(widget()?.dataset.fits, `${at}: the widget drew its plan (data-fits)`).toBeUndefined();
  expect(m.floor, `${at}: no counted piece under its floor`).toEqual([]);
  expect(d.pitch, `${at}: the pitch at or above ${MIN_PITCH} px`).toBeGreaterThanOrEqual(
    MIN_PITCH - 0.5,
  );
  if (d.count > 0) {
    expect(d.sprite, `${at}: every counter at or above ${SPRITE_FLOOR} px`).toBeGreaterThanOrEqual(
      SPRITE_FLOOR - 0.5,
    );
  }
}

/** The counters drawn are exactly rows × cols, each once. */
function expectCount(d: Drawn, rows: number, cols: number, at: string) {
  expect(d.count, `${at}: ${rows} × ${cols} counters drawn`).toBe(rows * cols);
  expect([d.rows, d.cols], `${at}: the counters' rows and columns`).toEqual(
    rows * cols === 0 ? [0, 0] : [rows, cols],
  );
  expect(d.whole, `${at}: one counter in each cell, none twice`).toBe(true);
}

/** Check the actual cells and the line between the same two columns in both steps. */
function expectArray(item: GeneratedItem, mode: AgeMode, split: number | null, at: string) {
  const { rows = 0, cols = 0 } = configOf(item);
  const d = drawn(rows);
  const m = measureScreen(stageEl(), item, mode);
  expectCount(d, rows, cols, at);
  expectFits(m, at);
  expectFloor(m, d, at);
  expectTargetsAndGaps(mode, at);
  expect(findings(m), at).toEqual([]);
  if (split !== null) {
    const line = q('.ni-abw__line');
    expect(line.dataset.split, at).toBe(String(split));
    const left = rectOf(q(`[data-ab-sprite="0-${split - 1}"]`));
    const right = rectOf(q(`[data-ab-sprite="0-${split}"]`));
    expect(centreX(rectOf(line)), at).toBeCloseTo((left.right + right.left) / 2, 1);
  }
}

/** The grid where it was, at the size it was (the counters' size and the board's corner). */
function expectSteady(d: Drawn, was: Drawn, at: string) {
  expect(Math.abs(d.cells.left - was.cells.left), `${at}: the board's left edge`).toBeLessThan(0.5);
  expect(Math.abs(d.cells.top - was.cells.top), `${at}: the board's top edge`).toBeLessThan(0.5);
  expect(Math.abs(d.pitch - was.pitch), `${at}: the counters' pitch`).toBeLessThan(0.01);
  expect(Math.abs(d.cells.width - was.cells.width), `${at}: the board's width`).toBeLessThan(0.5);
  if (d.count > 0 && was.count > 0) {
    expect(Math.abs(d.sprite - was.sprite), `${at}: each counter's size`).toBeLessThan(0.5);
  }
}

/** Every control a child touches: the pad's arrows, the answer's keys or cards, the actions. */
const controls = () =>
  all<HTMLButtonElement>('button').filter((b) => {
    const r = rectOf(b);
    return r.width > 1 && r.height > 1;
  });
const nameOf = (el: HTMLElement) => el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '';

/** Targets at their bar and every pair of independent controls 12 px apart (06 §4). */
function expectTargetsAndGaps(mode: AgeMode, at: string) {
  const list = controls();
  expect(list.length, `${at}: controls`).toBeGreaterThan(0);
  for (const el of list) {
    const r = rectOf(el);
    expect(Math.min(r.width, r.height), `${at}: ${nameOf(el)} size`).toBeGreaterThanOrEqual(
      MIN_TARGET[mode] - 0.5,
    );
  }
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i] as HTMLElement;
      const b = list[j] as HTMLElement;
      expect(
        gapOf(rectOf(a), rectOf(b)),
        `${at}: ${nameOf(a)} to ${nameOf(b)}`,
      ).toBeGreaterThanOrEqual(GAP - 0.5);
    }
  }
}

/**
 * Portrait: one column. Build: the board over the pad, the pad over the action, the action centred
 * under the pad and the group centred in the room. Ask: the picture over the answer, the actions
 * under it, Check centred under the answer.
 */
function expectPortraitColumn(at: string) {
  expect(widget()?.dataset.portrait, `${at}: the portrait layout`).toBe('true');
  const room = roomOf();
  const mid = (room.left + room.right) / 2;
  const step = widget()?.dataset.step;
  const check = widget()?.querySelector('.ni-steps [data-cue="check"] button');
  const lead = rectOf(check ?? action('next'));
  if (step === 'build') {
    const board = rectOf(q('.ni-abw__board'));
    const pad = rectOf(q('.ni-work__pad'));
    expect(pad.top - board.bottom, `${at}: the pad under the board`).toBeGreaterThanOrEqual(
      GAP - 0.5,
    );
    expect(lead.top - pad.bottom, `${at}: the action under the pad`).toBeGreaterThanOrEqual(
      GAP - 0.5,
    );
    expect(Math.abs(centreX(lead) - centreX(pad)), `${at}: the action under the pad`).toBeLessThan(
      CENTRE,
    );
    expect(Math.abs(centreX(board) - mid), `${at}: the board centred`).toBeLessThan(CENTRE);
    expect(Math.abs(centreX(pad) - mid), `${at}: the pad centred`).toBeLessThan(CENTRE);
  } else {
    const picture = rectOf(q('.ni-ask__picture'));
    const entry = rectOf(q('.ni-abw__entry'));
    expect(entry.top - picture.bottom, `${at}: the answer under the array`).toBeGreaterThanOrEqual(
      GAP - 0.5,
    );
    expect(lead.top - entry.bottom, `${at}: Check under the answer`).toBeGreaterThanOrEqual(
      GAP - 0.5,
    );
    expect(Math.abs(centreX(lead) - centreX(entry)), `${at}: Check under the answer`).toBeLessThan(
      CENTRE,
    );
    expect(Math.abs(centreX(picture) - mid), `${at}: the array centred`).toBeLessThan(CENTRE);
  }
}

/**
 * The keyboard order of the widget's controls (Tab from the first): it must be their visual order,
 * top to bottom and left to right within a row (the pad's up arrow, its row of three, then the
 * answer, then the actions). Returns the names in the order Tab reached them.
 */
async function tabOrder(): Promise<string[]> {
  const first = controls().find((b) => !b.disabled);
  if (!first) return [];
  first.focus();
  const seen: HTMLElement[] = [first];
  for (let i = 0; i < 40; i += 1) {
    await userEvent.keyboard('{Tab}');
    const el = document.activeElement;
    if (!(el instanceof HTMLElement) || !widget()?.contains(el) || seen.includes(el)) break;
    seen.push(el);
  }
  return seen.map(nameOf);
}

/** The controls in reading order: by row (centres within half a target), then left to right. */
function visualOrder(mode: AgeMode): string[] {
  const list = controls()
    .filter((b) => !b.disabled)
    .map((el) => ({ el, r: rectOf(el) }));
  const row = MIN_TARGET[mode] / 2;
  list.sort((a, b) => {
    const dy = a.r.top + a.r.height / 2 - (b.r.top + b.r.height / 2);
    return Math.abs(dy) > row ? dy : a.r.left - b.r.left;
  });
  return list.map((x) => nameOf(x.el));
}

// ---------- the child's moves ----------

/** The rows and columns built now (0 × 0 for an empty board). */
const builtNow = () => {
  const d = all('.ni-abw__sprite').map((el) => (el.dataset.abSprite ?? '').split('-').map(Number));
  return {
    rows: d.length ? Math.max(...d.map(([r]) => (r as number) + 1)) : 0,
    cols: d.length ? Math.max(...d.map(([, c]) => (c as number) + 1)) : 0,
  };
};

/** Presses a control as a child does (a real click: it takes focus), and waits for the layout. */
async function press(template: string, el: HTMLElement) {
  await userEvent.click(el);
  await settle(template);
}

/** Builds rows × cols with the pad's arrows from what is built now; focus ends on the last arrow. */
async function buildTo(template: string, rows: number, cols: number) {
  for (let i = 0; i < 4 * BOARD_SIDE; i += 1) {
    const now = builtNow();
    if (now.rows === rows && now.cols === cols) return;
    const dir =
      now.rows < rows ? 'down' : now.cols < cols ? 'right' : now.rows > rows ? 'up' : 'left';
    await press(template, padButton(dir));
  }
  throw new Error(`${template}: could not build ${rows} × ${cols}`);
}

/** Types a number on the answer control as planned: the pad's keys, a numeral card or the stepper. */
async function enterNumber(template: string, n: number) {
  if (all('.ni-pad__key[data-key="0"]').length > 0) {
    for (const d of String(n)) await press(template, q(`.ni-pad__key[data-key="${d}"]`));
    return;
  }
  const card = widget()?.querySelector<HTMLElement>(`[data-id="opt-${n}"]`);
  if (card) {
    await press(template, card);
    return;
  }
  for (let i = 0; i < n; i += 1) await press(template, q('.ni-stepper__key[data-key="more"]'));
}

/** A split's line moved to `col` by the arrows (from none: the right arrow brings it in at 1). */
async function splitTo(template: string, col: number) {
  for (let i = 0; i < col; i += 1) await press(template, q('[data-cue="pad-right"] button'));
}

/** What the engine judges right: a rectangle to build, or a split and its total. */
function rightAnswer(item: GeneratedItem): ResponseValue {
  const c = configOf(item);
  if (c.mode === 'read') return { kind: 'number', value: (c.rows ?? 0) * (c.cols ?? 0) };
  if (c.mode === 'split') {
    const rows = c.rows ?? 0;
    const cols = c.cols ?? 0;
    for (let split = 1; split < cols; split += 1) {
      const r: ResponseValue = {
        kind: 'state',
        value: { rows, cols, split, value: rows * cols },
      };
      if (checkResponse(item, r).correct) return r;
    }
    throw new Error('no right split');
  }
  for (let rows = 1; rows <= c.maxRows; rows += 1) {
    for (let cols = 1; cols <= c.maxCols; cols += 1) {
      const r: ResponseValue = { kind: 'state', value: { rows, cols } };
      if (checkResponse(item, r).correct) return r;
    }
  }
  throw new Error('no right rectangle');
}

/**
 * A wrong try as a child makes it, leaving it on the widget for Check: a 1 × 1 rectangle (no
 * build item asks for one), a split's line at 1 with a total one short, or a total one short.
 */
async function wrongTry(template: string, item: GeneratedItem) {
  const c = configOf(item);
  const total = (c.rows ?? 0) * (c.cols ?? 0);
  if (builds(c)) {
    await buildTo(template, 1, 1);
  } else if (c.mode === 'split') {
    await splitTo(template, 1);
    await press(template, action('next'));
    await enterNumber(template, total - 1);
  } else {
    await enterNumber(template, total - 1);
  }
}

/** The right answer entered as a child enters it, from what the widget shows now. */
async function rightTry(template: string, item: GeneratedItem) {
  const r = (rightAnswer(item) as unknown as { value: unknown }).value as {
    rows: number;
    cols: number;
    split?: number;
  };
  const c = configOf(item);
  if (builds(c)) {
    await buildTo(template, r.rows, r.cols);
  } else if (c.mode === 'split') {
    if (widget()?.dataset.step === 'ask') await press(template, action('back'));
    // The line from where it stands: take it out first (left past the array's start), then in.
    for (let i = 0; i < (c.cols ?? 0); i += 1) {
      if (!widget()?.querySelector('.ni-abw__line')) break;
      await press(template, q('[data-cue="pad-left"] button'));
    }
    await splitTo(template, r.split ?? 1);
    await press(template, action('next'));
    await enterNumber(template, (c.rows ?? 0) * (c.cols ?? 0));
  } else {
    // From a fresh answer (the callers enter the right one on a new screen).
    await enterNumber(template, (c.rows ?? 0) * (c.cols ?? 0));
  }
}

/** The response Check sends now (a real press of Check). */
async function pressCheck(template: string): Promise<ResponseValue | undefined> {
  fitState.responses.length = 0;
  await press(template, action('check'));
  return fitState.responses.at(-1);
}

/** The screen after a right answer: the feedback phase, the star cue and Next; the widget locked. */
async function showAccepted(item: GeneratedItem, mode: AgeMode) {
  const { answer: _answer, ...presented } = item;
  root.render(
    <UiProvider
      ageMode={mode}
      reducedMotion
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      <PlayItemScreen
        item={presented}
        tier={item.tier}
        itemKey={fitState.shown}
        phase="feedback"
        cue={{ kind: 'right', say: 'fb.correct.1' }}
        line={{ say: 'fb.correct.1' }}
        picture={null}
        progress={{ done: 1, total: 5 }}
        onLeave={() => {}}
        onNext={() => {}}
        onHint={() => {}}
        onReplayPrompt={() => {}}
        onClosePicture={() => {}}
        onResponse={(r) => {
          fitState.responses.push(r);
        }}
        onInteract={() => {}}
      />
    </UiProvider>,
  );
  await settle(item.templateId);
}

/** The screen's Next (the feedback phase's way on, in the top bar). */
const screenNext = () => {
  const name = planLine(content.narration, 'ui.btn.next', undefined)?.text ?? '';
  const el = [
    ...document.querySelectorAll<HTMLButtonElement>('[data-testid="pier"] header button'),
  ].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().includes(name));
  if (!el) throw new Error(`no Next ("${name}") in the top bar`);
  return el;
};

/**
 * Waits until every motion that ends has ended (the look-again cue's 450 ms wiggle of the stage,
 * which the browser plays unless it prefers reduced motion), then for a settled layout: the
 * layout is measured at rest, not mid-wiggle. Endless loops (an invitation's pulse) are left.
 */
async function still(template: string) {
  // The cue starts on the render after `show`, so settle first, then wait out every finite
  // animation, and repeat until none is left running.
  for (let round = 0; round < 5; round += 1) {
    await settle(template);
    const ending = document
      .getAnimations()
      .filter(
        (a) =>
          a.playState === 'running' &&
          Number.isFinite(Number(a.effect?.getComputedTiming().endTime)),
      );
    if (ending.length === 0) return;
    await Promise.all(ending.map((a) => a.finished.catch(() => undefined)));
  }
  throw new Error(`${template}: animations still running after five rounds`);
}

/** The seed of `template` whose item asks for `rows` × `cols` (the generator's fullest). */
function seedAsking(template: string, rows: number, cols: number): number {
  for (let seed = 1; seed <= 2000; seed += 1) {
    const c = configOf(itemOf({ template, seed }));
    if (c.rows === rows && c.cols === cols) return seed;
  }
  throw new Error(`${template}: no seed asks for ${rows} × ${cols}`);
}

// ---------- the issue's sequence: fullest, a row away, columns, a miss, the rebuild, accepted ----------

/**
 * MUL.18.t1 asks for a rows (2–5) × b (2–9) on a 10 × 10 board: its fullest item is 5 × 9 (45
 * counters, the most any array-build generator asks a child to build; MUL.08.t2 asks at most 5 × 8
 * and PUZ.08.t1 a garden of at most 24). The controls build up to the board's 10 × 10.
 */
const FULLEST = { template: 'MUL.18.t1', rows: 5, cols: 9 } as const;

/**
 * Plays the issue's sequence at `viewport` in `mode` and asserts every state separately: the
 * counters drawn, their floor, the four layout conditions, the targets and gaps, the keyboard
 * order (portrait) and focus on the control just pressed, and the grid steady (pitch and corner
 * as at the start).
 */
async function playSequence(viewport: string, mode: AgeMode) {
  const template = FULLEST.template;
  const seed = seedAsking(template, FULLEST.rows, FULLEST.cols);
  const c: FitCase = { template, seed, mode, viewport };
  const { item } = await renderCase(c);
  const portrait = viewport === PORTRAIT_VIEWPORT;
  const stage = () => stageEl();
  const start = drawn(BOARD_SIDE);
  const barStart = topBar().height;
  if (!portrait) {
    // The measured room fed to the widget's plan gives the board drawn (the measure the accepted
    // state is checked with below).
    expect(start.pitch, `${mode} at ${viewport}: the start's pitch is the plan's`).toBeCloseTo(
      landscapePlan(item, mode).cell,
      2,
    );
  }
  const state = (
    what: string,
    rows: number,
    cols: number,
    pressed?: HTMLElement,
    steady = true,
  ) => {
    const at = `${template} seed ${seed} ${mode} at ${viewport}, ${what}`;
    const m = measureScreen(stage(), item, mode);
    const d = drawn(BOARD_SIDE);
    expectCount(d, rows, cols, at);
    expectFloor(m, d, at);
    expectFits(m, at);
    expectTargetsAndGaps(mode, at);
    if (steady) expectSteady(d, start, at);
    if (portrait) expectPortraitColumn(at);
    if (pressed) {
      expect(document.activeElement, `${at}: focus kept on ${nameOf(pressed)}`).toBe(pressed);
    }
    return { at, d };
  };
  state('the empty board', 0, 0);
  const down = padButton('down');
  await press(template, down);
  state('the first counter', 1, 1, down);
  // Keyboard order once Check can send (it waits for a counter): the pad's arrows, then Check.
  const order = await tabOrder();
  if (portrait) expect(order, `${mode}: Tab follows the column`).toEqual(visualOrder(mode));
  expect(order, `${mode}: the pad's arrows, then Check`).toEqual(
    ['up', 'left', 'down', 'right']
      .map((d) => nameOf(padButton(d)))
      .concat(nameOf(action('check'))),
  );
  down.focus();
  await press(template, down);
  state('a row added', 2, 1, down);
  const right = padButton('right');
  await press(template, right);
  state('a column added', 2, 2, right);
  // The fullest array the controls build: every cell of the board.
  await buildTo(template, BOARD_SIDE, BOARD_SIDE);
  state('the fullest array (10 × 10)', BOARD_SIDE, BOARD_SIDE);
  // One more row asked for: the limit's note under the pad, nothing moves.
  await press(template, down);
  state('10 × 10 and one more row asked for (the note)', BOARD_SIDE, BOARD_SIDE, down);
  expect(q('.ni-work__note').textContent?.trim(), 'the limit note').not.toBe('');
  const up = padButton('up');
  await press(template, up);
  state('one row taken away', BOARD_SIDE - 1, BOARD_SIDE, up);
  // The note clears with the next step on its own: the board and the controls stay put.
  expect(
    widget()?.querySelector('.ni-work__note')?.textContent?.trim() ?? '',
    'the limit note cleared',
  ).toBe('');
  const left = padButton('left');
  await press(template, left);
  state('a column taken away', BOARD_SIDE - 1, BOARD_SIDE - 1, left);
  await press(template, right);
  state('a column added again', BOARD_SIDE - 1, BOARD_SIDE, right);
  // The generator's fullest item, one column short: a wrong try.
  await buildTo(template, FULLEST.rows, FULLEST.cols - 1);
  state(`${FULLEST.rows} × ${FULLEST.cols - 1}, wrong`, FULLEST.rows, FULLEST.cols - 1);
  const sent = await pressCheck(template);
  expect(sent && checkResponse(item, sent).correct, 'Check sent a wrong try').toBe(false);
  state('the wrong try checked', FULLEST.rows, FULLEST.cols - 1, action('check'));
  // The longest hint line in the bubble, the widget keeping the try (the feedback flow).
  show(item, mode, { line: longestLine(item) }, undefined, true);
  await still(template);
  state('the longest hint', FULLEST.rows, FULLEST.cols - 1);
  expect(document.querySelector('[data-look-again="true"]'), 'the look-again cue').not.toBeNull();
  // The rebuild: one more in each row, the right array, Check.
  await press(template, right);
  state('rebuilt to the asked array', FULLEST.rows, FULLEST.cols, right);
  const right2 = await pressCheck(template);
  expect(right2 && checkResponse(item, right2).correct, 'Check sent the right array').toBe(true);
  await showAccepted(item, mode);
  await still(template);
  // Kindergarten's top bar grows when acceptance puts Next in it (6 px at these sizes). Portrait
  // keeps that growth in hand, so its board stays exactly where it was. Landscape keeps nothing in
  // hand (a reserve would make every picture smaller than main's for the whole problem): the room
  // loses the bar's growth and the widget plans afresh for what is left and is centred there, as on
  // main. The board is then the plan for that room: where the 6 px crosses a rounding step of a
  // height-limited board its pitch is 1 px less (960 × 605: 36 to 35 px), never more, never larger.
  const grew = topBar().height - barStart;
  const replans = !portrait && mode === 'k';
  if (replans) expect(grew, `${mode} at ${viewport}: the bar grew for Next`).toBeGreaterThan(0.5);
  const accepted = state('accepted', FULLEST.rows, FULLEST.cols, undefined, !replans);
  if (replans) {
    const { at, d } = accepted;
    const plan = landscapePlan(item, mode);
    expect(plan.fits, `${at}: the plan for the room left fits`).toBe(true);
    expect(d.pitch, `${at}: the pitch is the plan's for the room left`).toBeCloseTo(plan.cell, 2);
    expect(d.cells.width, `${at}: the board's width is the plan's`).toBeCloseTo(
      BOARD_SIDE * plan.cell,
      1,
    );
    const lost = start.pitch - d.pitch;
    expect(
      Math.abs(lost) < 0.01 || Math.abs(lost - 1) < 0.01,
      `${at}: the pitch as it was or exactly 1 px less (${start.pitch} to ${d.pitch})`,
    ).toBe(true);
    // The widget centred in the room left (the host's content box), as on main.
    const host = widget()?.parentElement as HTMLElement;
    const top =
      rectOf(host).top +
      host.clientTop +
      (Number.parseFloat(getComputedStyle(host).paddingTop) || 0);
    const bottom = top + widgetRoom().h;
    const wr = rectOf(widget() as HTMLElement);
    expect(
      Math.abs(wr.top - top - (bottom - wr.bottom)),
      `${at}: the widget centred top to bottom in the room left`,
    ).toBeLessThan(1);
  }
  expect(
    controls().every((b) => b.disabled),
    'accepted: the widget is locked',
  ).toBe(true);
  expect(screenNext(), 'accepted: Next in the top bar').toBeTruthy();
}

// ---------- portrait (the portrait jobs) ----------

describe(`portrait fit at ${PORTRAIT_VIEWPORT}, array-build on every seed (#266)`, () => {
  it.for(MODES)(
    'every array-build template in %s mode: one column, Check centred, targets and 12 px gaps, the counters at their floor',
    async (mode) => {
      for (const seed of SEEDS) {
        for (const template of TEMPLATES) {
          const at = `${template} seed ${seed} ${mode}`;
          const { item, m } = await renderCase({
            template,
            seed,
            mode,
            viewport: PORTRAIT_VIEWPORT,
          });
          const c = configOf(item);
          expect(findings(m), at).toEqual([]);
          expectFits(m, at);
          expectFloor(m, drawn(builds(c) ? c.maxRows : (c.rows ?? 1)), at);
          expectTargetsAndGaps(mode, at);
          expectPortraitColumn(at);
          if (c.mode === 'split') {
            // The answer step too: the array over the answer, Back and Check under it.
            await splitTo(template, 1);
            await press(template, action('next'));
            const m2 = measureScreen(stageEl(), item, mode);
            expectFits(m2, `${at}, the answer step`);
            expectFloor(m2, drawn(c.rows ?? 1), `${at}, the answer step`);
            expectTargetsAndGaps(mode, `${at}, the answer step`);
            expectPortraitColumn(`${at}, the answer step`);
          }
        }
      }
    },
  );

  it.for(MODES)(
    'the longest hint after a wrong Check, every template in %s mode: the try kept, the cue shown, the line whole, nothing scrolls',
    async (mode) => {
      for (const seed of SEEDS) {
        for (const template of TEMPLATES) {
          const at = `${template} seed ${seed} ${mode}`;
          const c: FitCase = { template, seed, mode, viewport: PORTRAIT_VIEWPORT };
          let tried = '';
          let before: Drawn | null = null;
          let barBefore = 0;
          const { item, bubble, m, response } = await checkAfterMiss(c, async () => {
            const it0 = itemOf(c);
            await wrongTry(template, it0);
            tried = widgetState();
            const cfg = configOf(it0);
            before = drawn(builds(cfg) ? cfg.maxRows : (cfg.rows ?? 1));
            barBefore = topBar().height;
          });
          const cfg = configOf(item);
          expect(response && checkResponse(item, response).correct, `${at}: a wrong try`).toBe(
            false,
          );
          expectFits(m, at);
          // At rest (after the cue's wiggle): the grid where the try left it, at its size.
          await still(template);
          const d = drawn(builds(cfg) ? cfg.maxRows : (cfg.rows ?? 1));
          expectFloor(m, d, at);
          expectSteady(d, before as unknown as Drawn, `${at}: after the hint`);
          expect(widgetState(), `${at}: the try kept`).toBe(tried);
          expect(
            document.querySelector('[data-look-again="true"]'),
            `${at}: the cue`,
          ).not.toBeNull();
          expect(bubble?.clippedPx ?? 0, `${at}: the bubble whole`).toBe(0);
          expect(bubble?.wordsClippedPx ?? 0, `${at}: the line whole`).toBe(0);
          if (mode === 'g1-up') {
            // Grade 1 and up shows the hint's words: they must be there, and be the line planned.
            expect(bubble, `${at}: the hint's bubble`).not.toBeNull();
            expect(bubble?.text ?? '', `${at}: the hint's words shown`).not.toBe('');
            expect(bubble?.text, `${at}: the words planned`).toBe(bubble?.expected);
            // And seen: not hidden, faded out or transparent while their box keeps its place.
            expect(bubble?.hidden ?? null, `${at}: the words visible`).toBeNull();
            // Where the longest hint wraps to more lines than the prompt (the case the bar's
            // reserve is for), the bar did grow: the board above was really pushed by a hint.
            if (HINT_GROWS.includes(template)) {
              expect(
                topBar().height - barBefore,
                `${at}: the bar grew with the hint`,
              ).toBeGreaterThan(0.5);
            }
          } else if (bubble && bubble.text !== '') {
            expect(bubble.text, at).toBe(bubble.expected);
          }
          expectPortraitColumn(at);
        }
      }
    },
  );

  it.for(MODES)(
    'a turn of the tablet with a partial answer, every template in %s mode: the array, its rows and columns, what is typed and focus kept; the counters keep their size in each orientation',
    async (mode) => {
      for (const seed of SEEDS) {
        for (const template of TEMPLATES) {
          const at = `${template} seed ${seed} ${mode}`;
          const item = itemOf({ template, seed });
          const cfg = configOf(item);
          const boardRows = builds(cfg) ? cfg.maxRows : (cfg.rows ?? 1);
          const seen: { viewport: string; d: Drawn; built: string }[] = [];
          const { lost, m } = await checkRotation(
            { template, seed, mode },
            async () => {
              if (builds(cfg)) await buildTo(template, 2, 3);
              else if (cfg.mode === 'split') await splitTo(template, 1);
              else await enterNumber(template, 1);
            },
            {
              // Reads only: the grid and the rectangle built, in each orientation.
              each: (viewport) => {
                seen.push({ viewport, d: drawn(boardRows), built: JSON.stringify(builtNow()) });
              },
            },
          );
          expect(lost, at).toEqual([]);
          for (const { viewport, m: each } of m) {
            expect(findings(each), `${at} at ${viewport}`).toEqual([]);
          }
          const [from, to, back] = seen as [(typeof seen)[0], (typeof seen)[0], (typeof seen)[0]];
          expect(to.built, `${at}: the rectangle in portrait`).toBe(from.built);
          expect(back.built, `${at}: the rectangle back in landscape`).toBe(from.built);
          expectSteady(back.d, from.d, `${at}: back in landscape`);
          expectFloor(m[1]?.m as FitMeasurement, to.d, `${at} in portrait`);
        }
      }
    },
  );
});

/** The phases of an item, each with the controls focus may be on when the tablet turns. */
type Phase = 'building' | 'build step' | 'answer step' | 'after a miss' | 'accepted';
interface TurnCase {
  template: string;
  phase: Phase;
  /** The control focused when the tablet turns (a cue, a key, or the screen's Next). */
  focus: string;
}
const TURN_CASES: readonly TurnCase[] = [
  // A rectangle to build (the audit's case): the pad's row and column arrows, and Check.
  { template: 'MUL.08.t2', phase: 'building', focus: 'pad-up' },
  { template: 'MUL.08.t2', phase: 'building', focus: 'pad-right' },
  { template: 'MUL.08.t2', phase: 'building', focus: 'check' },
  { template: 'MUL.08.t2', phase: 'after a miss', focus: 'pad-left' },
  { template: 'MUL.08.t2', phase: 'after a miss', focus: 'check' },
  { template: 'MUL.08.t2', phase: 'accepted', focus: 'screen-next' },
  // A garden to find (new-way, the found card over the pad).
  { template: 'PUZ.08.t1', phase: 'building', focus: 'pad-down' },
  { template: 'PUZ.08.t1', phase: 'after a miss', focus: 'check' },
  { template: 'PUZ.08.t1', phase: 'accepted', focus: 'screen-next' },
  // A split: its build step (the line's arrows, Next), its answer step (a key, Back, Check).
  { template: 'MUL.07.t2', phase: 'build step', focus: 'pad-right' },
  { template: 'MUL.07.t2', phase: 'build step', focus: 'next' },
  { template: 'MUL.07.t2', phase: 'answer step', focus: 'key' },
  { template: 'MUL.07.t2', phase: 'answer step', focus: 'back' },
  { template: 'MUL.07.t2', phase: 'answer step', focus: 'check' },
  { template: 'MUL.07.t2', phase: 'after a miss', focus: 'check' },
  { template: 'MUL.07.t2', phase: 'accepted', focus: 'screen-next' },
  // A picture to read: the answer's key, Check.
  { template: 'MUL.04.t2', phase: 'answer step', focus: 'key' },
  { template: 'MUL.04.t2', phase: 'answer step', focus: 'check' },
  { template: 'MUL.04.t2', phase: 'after a miss', focus: 'check' },
  { template: 'MUL.04.t2', phase: 'accepted', focus: 'screen-next' },
];

/** The focused control's element for a case (`key`: the last answer key or card pressed). */
function focusTarget(focus: string, lastKey: HTMLElement | null): HTMLElement {
  if (focus === 'screen-next') return screenNext();
  if (focus === 'key') {
    if (!lastKey) throw new Error('no key pressed');
    return lastKey;
  }
  if (focus.startsWith('pad-')) return q(`[data-cue="${focus}"] button`);
  return action(focus);
}

describe.runIf(SEEDS.includes(1))(
  `portrait fit at ${PORTRAIT_VIEWPORT}, array-build turned in every phase with focus on each control group (#266)`,
  () => {
    it.for(MODES)(
      'a turn to portrait and back in %s mode, in every step and phase: the array, what is typed and focus kept, both orientations fit, the counters steady',
      async (mode) => {
        const out: string[] = [];
        for (const tc of TURN_CASES) {
          const seed = 1;
          const item = itemOf({ template: tc.template, seed });
          const cfg = configOf(item);
          const boardRows = builds(cfg) ? cfg.maxRows : (cfg.rows ?? 1);
          const at = `${tc.template} ${mode}, ${tc.phase}, focus on ${tc.focus}`;
          const seen: { viewport: string; d: Drawn; step: string | undefined }[] = [];
          const { lost, m } = await checkRotation(
            { template: tc.template, seed, mode },
            async () => {
              let lastKey: HTMLElement | null = null;
              const keyOf = () => document.activeElement as HTMLElement | null;
              if (tc.phase === 'building') {
                await buildTo(tc.template, 2, 3);
              } else if (tc.phase === 'build step') {
                await splitTo(tc.template, 2);
              } else if (tc.phase === 'answer step') {
                if (cfg.mode === 'split') {
                  await splitTo(tc.template, 2);
                  await press(tc.template, action('next'));
                }
                await enterNumber(tc.template, 1);
                lastKey = keyOf();
              } else if (tc.phase === 'after a miss') {
                await wrongTry(tc.template, item);
                await pressCheck(tc.template);
                show(item, mode, { line: longestLine(item) }, undefined, true);
                await still(tc.template);
              } else {
                await rightTry(tc.template, item);
                const sent = await pressCheck(tc.template);
                if (!sent || !checkResponse(item, sent).correct) out.push(`${at}: not right`);
                await showAccepted(item, mode);
              }
              focusTarget(tc.focus, lastKey).focus();
            },
            {
              // Reads only: the grid and the step, in each orientation.
              each: (viewport) => {
                seen.push({ viewport, d: drawn(boardRows), step: widget()?.dataset.step });
              },
            },
          );
          for (const l of lost) out.push(`${at}: ${l}`);
          for (const { viewport, m: each } of m) {
            for (const f of findings(each)) out.push(`${at} at ${viewport}: ${f}`);
          }
          const [from, to, back] = seen as [(typeof seen)[0], (typeof seen)[0], (typeof seen)[0]];
          if (to.step !== from.step || back.step !== from.step) {
            out.push(`${at}: the step ${from.step} became ${to.step}, then ${back.step}`);
          }
          // Back in landscape the grid is where it was, at the size it was.
          const moved =
            Math.abs(back.d.cells.left - from.d.cells.left) +
            Math.abs(back.d.cells.top - from.d.cells.top) +
            Math.abs(back.d.pitch - from.d.pitch);
          if (moved > 0.5) out.push(`${at}: the grid moved or rescaled after the turn back`);
          if (to.d.pitch < MIN_PITCH - 0.5) out.push(`${at}: portrait pitch ${to.d.pitch}`);
        }
        expect(out).toEqual([]);
      },
    );
  },
);

describe.runIf(SEEDS.includes(1))(
  `portrait fit at ${PORTRAIT_VIEWPORT}, array-build: the fullest array, a row away, columns, a miss and the rebuild (#266)`,
  () => {
    it.for(MODES)(
      'MUL.18.t1 in %s mode, every state measured on its own: the counters drawn, their floor, scrolling, the controls inside, the keyboard order and focus, the grid steady',
      async (mode) => {
        await playSequence(PORTRAIT_VIEWPORT, mode);
      },
    );

    it.for(MODES)(
      'the 10 × 10 board of each audit case built full in %s mode: 100 counters at one pitch, inside the room, larger than at 1280 × 800',
      async (mode) => {
        for (const template of TEN_BOARDS) {
          const at = `${template} ${mode}`;
          await renderCase({ template, seed: 1, mode, viewport: '1280x800' });
          await buildTo(template, BOARD_SIDE, BOARD_SIDE);
          const tablet = drawn(BOARD_SIDE);
          const { item } = await renderCase({
            template,
            seed: 1,
            mode,
            viewport: PORTRAIT_VIEWPORT,
          });
          const empty = drawn(BOARD_SIDE);
          await buildTo(template, BOARD_SIDE, BOARD_SIDE);
          const m = measureScreen(stageEl(), item, mode);
          const d = drawn(BOARD_SIDE);
          expectCount(d, BOARD_SIDE, BOARD_SIDE, at);
          expectFloor(m, d, at);
          expectFits(m, at);
          expectTargetsAndGaps(mode, at);
          expectPortraitColumn(at);
          expectSteady(d, empty, `${at}: built full`);
          // The spare height goes to the counters: legibility at least the 1280 × 800 tablet's.
          expect(d.pitch, `${at}: the pitch against 1280 × 800`).toBeGreaterThanOrEqual(
            tablet.pitch,
          );
          // The board spends the room's width: at least three quarters of it. Where the height
          // binds (PUZ.08.t1's two-line prompt, with the bar's reserve kept for a hint) it takes
          // 79.9 %; elsewhere more.
          const room = roomOf();
          expect(
            rectOf(q('.ni-abw__board')).width / (room.right - room.left),
            `${at}: the board's share of the width`,
          ).toBeGreaterThanOrEqual(0.75);
        }
      },
    );

    it('tap-only play: a tap on the board builds to the tapped cell; the board keeps its pitch', async () => {
      // The board is the drag surface; under tap-only a tap still reaches the cell (PR 316).
      const template = 'MUL.08.t2';
      const { item } = await renderCase({
        template,
        seed: 1,
        mode: 'k',
        viewport: PORTRAIT_VIEWPORT,
      });
      const before = drawn(BOARD_SIDE);
      const cells = q('.ni-abw__cells');
      const r = rectOf(cells);
      // The centre of the cell in row 3, column 4 (0-based 2, 3).
      await userEvent.click(cells.parentElement as HTMLElement, {
        position: {
          x: r.left - rectOf(cells.parentElement as HTMLElement).left + 3.5 * before.pitch,
          y: r.top - rectOf(cells.parentElement as HTMLElement).top + 2.5 * before.pitch,
        },
      });
      await settle(template);
      expect(builtNow(), 'a 3 × 4 rectangle').toEqual({ rows: 3, cols: 4 });
      expectSteady(drawn(BOARD_SIDE), before, 'after the tap');
      expect(findings(measureScreen(stageEl(), item, 'k'))).toEqual([]);
    });
  },
);

// ---------- landscape (`stories (fit K)`) ----------

describe.runIf(SEEDS.includes(1))(
  'array-build layout fit at 960x600 and 1280x800, the side-by-side layout and the issue sequence (#266)',
  () => {
    it.for([
      ['960x600', 'g1-up'],
      ['960x600', 'k'],
      ['960x605', 'k'],
      ['1280x800', 'g1-up'],
      ['1280x800', 'k'],
    ] as const)(
      'MUL.18.t1 at %s in %s mode: the fullest array, a row away, columns, a miss and the rebuild, every state fits with the grid steady; kindergarten acceptance is the plan for the room left',
      async ([viewport, mode]) => {
        await playSequence(viewport, mode);
      },
    );

    it.for(['960x600', '1280x800'] as const)(
      'at %s every template keeps the landscape layout: the pad beside the board, its action beside it',
      async (viewport) => {
        for (const mode of MODES) {
          for (const template of TEMPLATES) {
            const at = `${template} ${mode} at ${viewport}`;
            const { item, m } = await renderCase({ template, seed: 1, mode, viewport });
            expect(findings(m), at).toEqual([]);
            expect(widget()?.dataset.portrait, at).toBeUndefined();
            if (widget()?.dataset.step === 'build' && builds(configOf(item))) {
              const pad = rectOf(q('.ni-work'));
              const board = rectOf(q('.ni-abw__board'));
              const check = rectOf(action('check'));
              expect(board.left, `${at}: the board right of the pad`).toBeGreaterThan(pad.right);
              expect(check.left, `${at}: Check right of the board`).toBeGreaterThan(board.right);
            }
          }
        }
      },
    );

    it('at 960 x 600 in kindergarten, a picture to read (MUL.03.t2, MUL.04.t2) is drawn above its floor beside the short pad on seeds 1 to 9', async () => {
      await setViewport('960x600');
      for (const template of ['MUL.03.t2', 'MUL.04.t2']) {
        for (let seed = 1; seed <= 9; seed += 1) {
          const at = `${template} seed ${seed}`;
          const { item, m } = await renderCase({ template, seed, mode: 'k', viewport: '960x600' });
          const c = configOf(item);
          const d = drawn(c.rows ?? 1);
          expectCount(d, c.rows ?? 0, c.cols ?? 0, at);
          expectFloor(m, d, at);
          expectFits(m, at);
          expectTargetsAndGaps('k', at);
          // Every key of the pad at kindergarten's 80 px.
          for (const key of all('.ni-pad__key')) {
            expect(Math.min(rectOf(key).width, rectOf(key).height), at).toBeGreaterThanOrEqual(80);
          }
        }
      }
    });

    // Review round 1: at 960 × 600 in kindergarten the picture's Check sits beside the short pad's
    // keys (inside the entry); in portrait it is a row of its own under them. The button is another
    // node after the turn (another parent), so focus must follow it: the same action, focused, and
    // the digit typed, after each turn. A key does not change parents: it keeps its node.
    it.for(['check', 'key'] as const)(
      'rotation from 960x600 in kindergarten keeps focus on the %s of a picture to read (MUL.03.t2 5 × 5)',
      async (focus) => {
        const template = 'MUL.03.t2';
        const seed = seedAsking(template, 5, 5);
        const seen: string[] = [];
        const r = await checkRotation(
          { template, seed, mode: 'k' },
          async () => {
            await enterNumber(template, 2);
            if (focus === 'check') action('check').focus();
          },
          {
            from: '960x600',
            each: (viewport) => {
              const active = document.activeElement as HTMLElement | null;
              const at = active?.matches('.ni-pad__key')
                ? `key ${active.dataset.key}`
                : (active?.closest<HTMLElement>('[data-cue]')?.dataset.cue ?? 'none');
              seen.push(`${viewport}: ${at} ${q('.ni-entry__display').textContent}`);
            },
          },
        );
        // Check may change node with its parent; the state, the digit and the focused control may not.
        const lost = focus === 'check' ? r.lost.filter((l) => !l.includes('focus moved')) : r.lost;
        expect(lost).toEqual([]);
        for (const { viewport, m } of r.m) expect(findings(m), viewport).toEqual([]);
        const on = focus === 'check' ? 'check' : 'key 2';
        expect(seen).toEqual([
          `960x600: ${on} 2`,
          `${PORTRAIT_VIEWPORT}: ${on} 2`,
          `960x600: ${on} 2`,
        ]);
      },
    );

    // Review round 1: the bar's reserve for kindergarten's Next must never cost a layout the room
    // holds. At 960 × 610 the split's answer step for 9 × 9 fits the measured room but not the room
    // less the reserve: the picture is drawn, every counter of it.
    it('at 960 x 610 in kindergarten the answer step of the largest split (MUL.07.t2 9 × 9) draws its picture', async () => {
      const template = 'MUL.07.t2';
      const seed = seedAsking(template, 9, 9);
      const at = `${template} seed ${seed} k at 960x610`;
      const { item } = await renderCase({ template, seed, mode: 'k', viewport: '960x610' });
      await splitTo(template, 1);
      await press(template, action('next'));
      const m = measureScreen(stageEl(), item, 'k');
      expect(widget()?.dataset.step, at).toBe('ask');
      const d = drawn(9);
      expectCount(d, 9, 9, at);
      expectFloor(m, d, at);
      expectFits(m, at);
      expect(findings(m), at).toEqual([]);
      expectTargetsAndGaps('k', at);
    });

    // Check both sides of the old seven-column cutoff, including both Next transitions.
    it.for(['960x600', '1280x800', PORTRAIT_VIEWPORT])(
      'all split widths at %s, both modes, seeds 1 to 9',
      async (viewport) => {
        for (const mode of MODES) {
          let small = 0;
          let wide = 0;
          for (const template of ['MUL.07.t2', 'MUL.14.t1']) {
            for (let seed = 1; seed <= 9; seed += 1) {
              const { item } = await renderCase({ template, seed, mode, viewport });
              const c = configOf(item);
              const at = `${template} seed ${seed} ${mode} at ${viewport}`;
              if ((c.cols ?? 0) <= 7) small++;
              else wide++;
              const right = rightAnswer(item);
              if (right.kind !== 'state') throw new Error(at);
              const split = Number(right.value.split);
              await splitTo(template, split);
              expectArray(item, mode, split, at);
              await press(template, action('next'));
              expectArray(item, mode, split, at);
              await enterNumber(template, (c.rows ?? 0) * (c.cols ?? 0));
              expectArray(item, mode, split, at);
              expect(await pressCheck(template), at).toEqual(right);
              await showAccepted(item, mode);
              expect(screenNext().disabled, at).toBe(false);
              expectArray(item, mode, split, at);
            }
          }
          expect([small, wide]).toEqual([9, 9]);
        }
      },
    );

    it.for(['split', 'read'] as const)(
      'the largest %s keeps its picture through retry, rotation and Next at 371–378 px',
      async (kind) => {
        const template = kind === 'split' ? 'MUL.07.t2' : 'MUL.03.t2';
        const base = content.store.graph.templates[template];
        if (!base) throw new Error(template);
        // The read generator supports ten on each side, beyond the template's usual range.
        const ten = { kind: 'const', value: 10 } as const;
        const item =
          kind === 'split'
            ? itemOf({ template, seed: seedAsking(template, 9, 9) })
            : generateItem({ ...base, params: { ...base.params, groups: ten, perGroup: ten } }, 1);
        const right = rightAnswer(item);
        const split = right.kind === 'state' ? Number(right.value.split) : null;
        const total = kind === 'split' ? 81 : 100;
        for (let height = 371; height <= 378; height++) {
          const viewport = `960x${height + 234}`;
          const at = `${kind} at ${viewport}`;
          await setViewport(viewport);
          show(item, 'k');
          await settle(template);
          if (split !== null) {
            await splitTo(template, split);
            expectArray(item, 'k', split, at);
            await press(template, action('next'));
          }
          expect(widgetRoom().h, at).toBe(height);
          expectArray(item, 'k', split, at);
          await enterNumber(template, 1);
          const sent = await pressCheck(template);
          expect(sent && checkResponse(item, sent).correct, at).toBe(false);
          show(item, 'k', { line: longestLine(item) }, undefined, true);
          await still(template);
          expectArray(item, 'k', split, at);
          await press(template, q('.ni-pad__key[data-key="back"]'));
          await enterNumber(template, total);
          for (const size of [PORTRAIT_VIEWPORT, viewport]) {
            await setViewport(size);
            await settle(template);
            expect(q('.ni-entry__display').textContent, size).toBe(String(total));
            expectArray(item, 'k', split, size);
          }
          const before = drawn(kind === 'split' ? 9 : 10);
          expect(await pressCheck(template), at).toEqual(right);
          // Check locks the widget before ResizeObserver reports the taller header. Even a
          // temporary switch to the standard slate would trade the picture and keypad's sides.
          const root = widget();
          if (!root) throw new Error(at);
          const changes: MutationRecord[] = [];
          const observer = new MutationObserver((records) => changes.push(...records));
          observer.observe(root, { attributeFilter: ['data-narrow-slate'] });
          try {
            await showAccepted(item, 'k');
          } finally {
            observer.disconnect();
          }
          expect(changes.length, at).toBe(0);
          expect(screenNext().disabled, at).toBe(false);
          expect(widgetRoom().h, at).toBe(height - 6);
          expectArray(item, 'k', split, at);
          expect(q('.ni-entry__display').textContent, at).toBe(String(total));
          expect(drawn(before.rows).cells.left, at).toBeCloseTo(before.cells.left, 1);
        }
      },
    );

    // The guide stands in the stage's bottom-left corner after a Check. Where the short pad is
    // beside the picture (a row), the picture's top lines up with the row's top, clear of the guide;
    // where the pad is stacked under the picture (a landscape room tall enough, 800 × 894), the
    // picture stays centred across the widget, as the kit lays it out.
    it.for([
      { viewport: '960x600', rows: 9, cols: 7, arrangement: 'row' },
      { viewport: '800x894', rows: 9, cols: 9, arrangement: 'stack' },
    ] as const)(
      "the short pad's answer step at $viewport in kindergarten ($arrangement): the picture at the top of a row, centred over a stack",
      async ({ viewport, rows, cols, arrangement }) => {
        const template = 'MUL.07.t2';
        const seed = seedAsking(template, rows, cols);
        const at = `${template} seed ${seed} ${rows} x ${cols} k at ${viewport}`;
        await renderCase({ template, seed, mode: 'k', viewport });
        await splitTo(template, 1);
        await press(template, action('next'));
        expect(widget()?.dataset.step, at).toBe('ask');
        expect(widget()?.dataset.portrait, `${at}: a landscape room`).toBeUndefined();
        const ask = q('.ni-ask');
        expect(ask.dataset.arrangement, at).toBe(arrangement);
        expect(q('.ni-pad'), `${at}: the short pad`).not.toBeNull();
        const picture = rectOf(q('.ni-ask__picture'));
        const row = rectOf(ask);
        if (arrangement === 'row') {
          expect(widget()?.dataset.pictureTop, at).toBe('true');
          expect(
            Math.abs(picture.top - row.top),
            `${at}: the picture at the row's top`,
          ).toBeLessThan(0.5);
        } else {
          expect(widget()?.dataset.pictureTop, at).toBeUndefined();
          const w = rectOf(widget() as HTMLElement);
          expect(
            Math.abs((picture.left + picture.right) / 2 - (w.left + w.right) / 2),
            `${at}: the picture centred across the widget`,
          ).toBeLessThan(1);
        }
      },
    );

    // Every counter's drawing is centred in its cell and leaves ART_CLEAR (array-build layout.ts) of
    // the cell clear on each side, so neighbours never touch and the outer rows and columns stay
    // off the rectangle's edge and the picture's border. Main drew the crab 7.5 of its 64 units low:
    // under the bottom row its legs met the border. Each counter kind the arrays use, at the
    // largest pitches (a 6 × 6 picture to read), the 10 × 10 board built full (its drawings in the
    // kit's edged tier at 960 × 600) and the floor (kindergarten's 9 × 7 answer step at 960 × 600,
    // 31 px), in portrait and in landscape. Where the widget scales a drawing down to keep its
    // clearance, it is never painted narrower than the kit's smallest countable item.
    it('every counter kind is drawn centred in its cell, clear of its neighbours, the rectangle and the border', async () => {
      const ART_CLEAR = 0.04;
      const SHAPES = 'path, circle, ellipse, rect, polygon, polyline, line, image, use';
      /**
       * What a counter's drawing paints (its shapes and their strokes), in the page. A stroke is as
       * wide as its own shape's units: a shape inside a scaled group (the crab's body and limbs are
       * drawn at 0.61) has its stroke scaled with it.
       */
      const painted = (span: HTMLElement) => {
        const svg = span.querySelector('svg') as SVGSVGElement;
        const unit = svg.getBoundingClientRect().width / 64;
        const rootCtm = svg.getScreenCTM();
        const scaleOf = (m: DOMMatrix | null) => (m ? Math.hypot(m.a, m.b) : 1);
        const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
        for (const el of span.querySelectorAll<SVGGraphicsElement>(SHAPES)) {
          if (el.closest('defs, pattern, clipPath, mask, symbol')) continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue;
          const r = el.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) continue;
          const stroked = cs.stroke !== 'none' && parseFloat(cs.strokeWidth) > 0;
          if (cs.fill === 'none' && !stroked) continue;
          const own = scaleOf(el.getScreenCTM()) / scaleOf(rootCtm);
          const half = stroked ? (parseFloat(cs.strokeWidth) * unit * own) / 2 : 0;
          box.left = Math.min(box.left, r.left - half);
          box.top = Math.min(box.top, r.top - half);
          box.right = Math.max(box.right, r.right + half);
          box.bottom = Math.max(box.bottom, r.bottom + half);
        }
        return box;
      };
      // The kit's smallest countable item (kit fives.ts MIN_ITEM_PX): a drawing the widget scales
      // down to keep its clearance is never painted narrower than this.
      const MIN_ITEM_PX = 26;
      const cases = [
        { template: 'MUL.04.t2', seed: 3, viewport: '1280x800', step: 'read' },
        { template: 'MUL.04.t2', seed: 3, viewport: PORTRAIT_VIEWPORT, step: 'read' },
        { template: 'MUL.18.t1', seed: 13, viewport: '960x600', step: 'build' },
        { template: 'MUL.18.t1', seed: 13, viewport: PORTRAIT_VIEWPORT, step: 'build' },
        // The split's answer step for 9 × 7 at 960 × 600: in kindergarten its picture is at the
        // 31 px floor (MIN_PITCH), the smallest cell any array draws.
        {
          template: 'MUL.07.t2',
          seed: seedAsking('MUL.07.t2', 9, 7),
          viewport: '960x600',
          step: 'ask',
        },
      ] as const;
      for (const mode of MODES) {
        for (const tc of cases) {
          for (const sprite of ['crab', 'shell', 'fish', 'pebble', 'leaf']) {
            await setViewport(tc.viewport);
            const base = itemOf(tc);
            show({ ...base, widget: { ...base.widget, sprite } } as GeneratedItem, mode);
            await settle(tc.template);
            if (tc.step === 'build') await buildTo(tc.template, BOARD_SIDE, BOARD_SIDE);
            if (tc.step === 'ask') {
              await splitTo(tc.template, 1);
              await press(tc.template, action('next'));
              expect(widget()?.dataset.step, `${tc.template} ${mode}`).toBe('ask');
            }
            const spans = all('.ni-abw__sprite');
            const rects = spans.map(rectOf);
            const first = rects[0];
            if (!first || rects.length < 2)
              throw new Error(`${tc.template}: fewer than two counters`);
            // The step to the nearest neighbour (a split's gap lies between two parts, not two cells).
            const pitch = Math.min(
              ...rects
                .flatMap((r) => [Math.abs(r.left - first.left), Math.abs(r.top - first.top)])
                .filter((d) => d > 0.5),
            );
            const at = `${sprite} in ${tc.template} ${mode} at ${tc.viewport}, pitch ${pitch} px`;
            if (tc.step === 'ask' && mode === 'k') expect(pitch, at).toBeCloseTo(31, 0);
            const clear = ART_CLEAR * pitch;
            // The rectangle the child built, or the picture's border (inside the board's frame).
            const board = q('.ni-abw__board');
            const b = rectOf(board);
            const edge =
              tc.step === 'build'
                ? rectOf(q('.ni-abw__rect'))
                : {
                    left: b.left + board.clientLeft,
                    top: b.top + board.clientTop,
                    right: b.left + board.clientLeft + board.clientWidth,
                    bottom: b.top + board.clientTop + board.clientHeight,
                  };
            for (const span of spans) {
              const s = rectOf(span);
              const cx = (s.left + s.right) / 2;
              const cy = (s.top + s.bottom) / 2;
              const p = painted(span);
              const sides = {
                top: p.top - (cy - pitch / 2),
                right: cx + pitch / 2 - p.right,
                bottom: cy + pitch / 2 - p.bottom,
                left: p.left - (cx - pitch / 2),
              };
              const who = `${at}, counter ${span.dataset.abSprite}`;
              const scale = getComputedStyle(span.querySelector('svg') as SVGSVGElement).scale;
              if (scale !== 'none' && Number(scale) < 1) {
                expect(
                  p.right - p.left,
                  `${who}: painted width (scaled ${scale})`,
                ).toBeGreaterThanOrEqual(MIN_ITEM_PX);
              }
              if (tc.step === 'ask' && mode === 'k') {
                // At the floor (31 px) every kind is painted at least MIN_ITEM_PX wide, or, where
                // main already painted it narrower, no narrower than main's by more than its
                // stated scale. Main's drawing: the same one without the widget's centring and
                // scale (CSS `translate` and `scale` on the sprite).
                const svg = span.querySelector('svg') as SVGSVGElement;
                const k = scale === 'none' ? 1 : Number(scale);
                const now = p.right - p.left;
                svg.style.translate = 'none';
                svg.style.scale = 'none';
                const m = painted(span);
                svg.style.translate = '';
                svg.style.scale = '';
                const main = m.right - m.left;
                if (now < MIN_ITEM_PX) {
                  expect(
                    main,
                    `${who}: under ${MIN_ITEM_PX} px wide (${now.toFixed(2)}) only where main is`,
                  ).toBeLessThan(MIN_ITEM_PX);
                }
                expect(
                  now,
                  `${who}: painted ${now.toFixed(2)} px wide, main ${main.toFixed(2)} px, scale ${k}`,
                ).toBeGreaterThanOrEqual(main * k - 0.25);
              }
              for (const [side, px] of Object.entries(sides)) {
                expect(px, `${who}: ${side} clear of its cell`).toBeGreaterThanOrEqual(clear - 0.5);
              }
              expect(
                Math.abs(sides.top - sides.bottom),
                `${who}: centred top to bottom`,
              ).toBeLessThanOrEqual(1);
              expect(
                Math.abs(sides.left - sides.right),
                `${who}: centred side to side`,
              ).toBeLessThanOrEqual(1);
              expect(p.top - edge.top, `${who}: off the top edge`).toBeGreaterThanOrEqual(
                clear - 0.5,
              );
              expect(edge.bottom - p.bottom, `${who}: off the bottom edge`).toBeGreaterThanOrEqual(
                clear - 0.5,
              );
              expect(p.left - edge.left, `${who}: off the left edge`).toBeGreaterThanOrEqual(
                clear - 0.5,
              );
              expect(edge.right - p.right, `${who}: off the right edge`).toBeGreaterThanOrEqual(
                clear - 0.5,
              );
            }
          }
        }
      }
    });
  },
);

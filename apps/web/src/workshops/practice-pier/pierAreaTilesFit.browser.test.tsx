// area-tiles in the Practice Pier's play screen (#267): the unit squares stay at or above their
// floor with the grid, its pad and Check all visible. In portrait (800 × 1280) the widget stacks one
// column: the region across the room's width, the pad under it and Next (a partition's Check) on a
// row of its own; on the ask step the picture over the answer and Check on its own row, centred
// under it, Back to its left. Landscape keeps main's side-by-side plans (pinned below), with the
// kit's short pad as a last resort so 960 × 600 in kindergarten draws the region where it fits.
//
// The floor is measured on its own, separately from scrolling and from controls outside the room:
// every unit square of the region is one size and at least 40 px on the step a child works on it
// (layout.ts MIN_WORK_CELL), 26 px on a picture to read (MIN_CELL). The sweep
// (`pierPortraitFit.browser.test.tsx`) plays every seed; these cases measure the layout's own rules
// on the issue's seeds and states. Seedless: each describe runs once (SEEDS includes 1).
import * as engine from '@number-island/engine';
import type { GeneratedItem, ItemTemplate } from '@number-island/shared';
import type { AgeMode } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  CONTROLS,
  checkAfterMiss,
  checkRotation,
  content,
  type FitCase,
  findings,
  fitState,
  itemOf,
  measureScreen,
  PORTRAIT_VIEWPORT,
  pressPadKey,
  renderCase,
  SEEDS,
  settle,
  setupFitHarness,
  setViewport,
  show,
  stageEl,
} from './pierFitHarness';

setupFitHarness();

const MODES: readonly AgeMode[] = ['k', 'g1-up'];
const LANDSCAPE = ['960x600', '1280x800'] as const;
const MIN_TARGET: Record<AgeMode, number> = { k: 80, 'g1-up': 64 };
/** layout.ts MIN_WORK_CELL (a square to work on) and MIN_CELL (one to read). */
const WORK_FLOOR = 40;
const READ_FLOOR = 26;
/** Independent actions keep this far apart (06 §4), px; within half a pixel of rounding. */
const GAP = 12;
/** Centring tolerance (the rubric's R7), px. */
const CENTRE = 8;
/** The issue's seeds of MEA.13.t1 (decompose an L), checked explicitly. */
const ISSUE_SEEDS = [2, 3, 5, 8] as const;

const rectOf = (el: Element) => el.getBoundingClientRect();
const centreX = (r: DOMRect) => (r.left + r.right) / 2;
const gapOf = (a: DOMRect, b: DOMRect) =>
  Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);
const opt = <T extends Element = HTMLElement>(sel: string) =>
  stageEl()?.querySelector<T>(sel) ?? null;
const q = <T extends Element = HTMLElement>(sel: string) => {
  const el = opt<T>(sel);
  if (!el) throw new Error(`no ${sel} on the stage`);
  return el;
};
const widget = () => q('.ni-atw');
const tiles = () => stageEl()?.querySelectorAll('.ni-atw__tile').length ?? 0;

/** The room the widget is laid out in: the stage's content box. */
function room(): DOMRect {
  const stage = stageEl() as HTMLElement;
  const r = rectOf(stage);
  const cs = getComputedStyle(stage);
  const px = (v: string) => Number.parseFloat(v) || 0;
  return new DOMRect(
    r.left + stage.clientLeft + px(cs.paddingLeft),
    r.top + stage.clientTop + px(cs.paddingTop),
    stage.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight),
    stage.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom),
  );
}

/**
 * The floor, on its own: the widget says it fits (no `data-fits="false"`), the region is drawn,
 * and every unit square is one size, at least `floor` px each way. Returns the square's size.
 */
function expectFloor(at: string, floor: number): number {
  expect(widget().dataset.fits, `${at}: the widget's own fit`).toBeUndefined();
  const cells = [...(stageEl()?.querySelectorAll('.ni-atw [data-cell]') ?? [])].map(rectOf);
  expect(cells.length, `${at}: the region's squares are drawn`).toBeGreaterThan(0);
  const sizes = cells.flatMap((r) => [r.width, r.height]);
  const least = Math.min(...sizes);
  expect(least, `${at}: unit square size`).toBeGreaterThanOrEqual(floor - 0.5);
  expect(Math.max(...sizes) - least, `${at}: every square one size`).toBeLessThanOrEqual(0.5);
  return least;
}

/** Scrolling, nested scrolling and controls outside the room, each on its own (no floor here). */
function expectNoScrollOrOverrun(at: string, m: ReturnType<typeof measureScreen>) {
  expect(m.scrollWidth, `${at}: horizontal scroll`).toBe(0);
  expect(m.scrollHeight, `${at}: vertical scroll`).toBe(0);
  expect(m.page, `${at}: the page scrolls`).toEqual({ width: 0, height: 0 });
  expect(m.nested, `${at}: a scrolling part inside`).toBeNull();
  expect(m.outside, `${at}: controls outside the room`).toEqual({ px: 0, controls: [] });
}

/** Why an element cannot be seen though laid out: hidden, or faded under half (itself and its ancestors). */
function seenAs(el: Element): string | null {
  const cs = getComputedStyle(el);
  if (cs.visibility !== 'visible') return `visibility ${cs.visibility}`;
  let opacity = 1;
  for (let a: Element | null = el; a; a = a.parentElement) {
    opacity *= Number(getComputedStyle(a).opacity);
  }
  return opacity < 0.5 ? `opacity ${opacity.toFixed(2)}` : null;
}

/**
 * The hint after a wrong try: the bubble drawn, all of it painted. Grade 1+ reads its words: the
 * line, none cut off or hidden. Kindergarten's bubble shows no words (the line is spoken).
 */
function expectHint(
  at: string,
  mode: AgeMode,
  bubble: Awaited<ReturnType<typeof checkAfterMiss>>['bubble'],
) {
  expect(bubble, `${at}: the hint's bubble`).not.toBeNull();
  expect(bubble?.expected, `${at}: the line has words`).not.toBe('');
  expect(bubble?.clippedPx, `${at}: px of the bubble clipped`).toBe(0);
  if (mode === 'k') {
    expect(bubble?.text, `${at}: kindergarten's bubble shows no words`).toBe('');
    // In their place the speaker glyph (or the line's pictures), and the bubble round it, are seen:
    // the speaker's own drawing measured, not the span that sizes it.
    const el = document.querySelector(
      '.ni-bubble[data-tone="sun"] :is(.ni-bubble__glyph > svg, .ni-bubble__pictures)',
    );
    expect(el, `${at}: the bubble's speaker glyph or pictures`).not.toBeNull();
    const r = (el as Element).getBoundingClientRect();
    expect(r.width > 1 && r.height > 1, `${at}: the glyph has a box`).toBe(true);
    expect(
      r.left >= -0.5 &&
        r.top >= -0.5 &&
        r.right <= innerWidth + 0.5 &&
        r.bottom <= innerHeight + 0.5,
      `${at}: the glyph inside the window`,
    ).toBe(true);
    expect(seenAs(el as Element), `${at}: what hides the glyph`).toBeNull();
    return;
  }
  expect(bubble?.text, `${at}: the bubble's words`).toBe(bubble?.expected);
  expect(bubble?.wordsClippedPx, `${at}: px of the bubble's words cut off`).toBe(0);
  expect(bubble?.hidden, `${at}: what hides the bubble's words`).toBeNull();
}

/** Each named control is drawn wholly inside the room (1 px of rounding). */
function expectInRoom(at: string, selectors: readonly string[]) {
  const box = room();
  for (const sel of selectors) {
    const r = rectOf(q(sel));
    expect(r.width > 1 && r.height > 1, `${at}: ${sel} drawn`).toBe(true);
    const beyond = Math.max(
      box.left - r.left,
      box.top - r.top,
      r.right - box.right,
      r.bottom - box.bottom,
    );
    expect(
      beyond,
      `${at}: ${sel} inside the room (${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)} in ${Math.round(box.left)},${Math.round(box.top)},${Math.round(box.right)},${Math.round(box.bottom)})`,
    ).toBeLessThanOrEqual(1);
  }
}

/** The controls the step shows, by their cue: the pad's and the step's actions. */
function stepControls(): string[] {
  const step = widget().dataset.step;
  const mode = widget().dataset.mode;
  if (step === 'build') {
    const pad = mode === 'tile' ? ['pad-tile', 'pad-row'] : ['pad-cut'];
    const action = mode === 'partition' ? 'check' : 'next';
    return [...pad, 'pad-up', 'pad-left', 'pad-down', 'pad-right', action].map(
      (cue) => `[data-cue="${cue}"]`,
    );
  }
  const back = mode === 'tile' || mode === 'decompose' ? ['[data-cue="back"]'] : [];
  return ['.ni-ask__answer', ...back, '[data-cue="check"]'];
}

/**
 * Targets and gaps (06 §4): every control of the widget at least the age mode's target in both
 * axes and 12 px from every other one (a control inside another is skipped).
 */
function expectTargetsAndGaps(mode: AgeMode, at: string) {
  const list = [
    ...widget().querySelectorAll<HTMLElement>(`${CONTROLS}, .ni-entry__display`),
  ].filter((el) => {
    const r = rectOf(el);
    return r.width > 1 && r.height > 1;
  });
  expect(list.length, `${at}: controls found`).toBeGreaterThan(1);
  const name = (el: HTMLElement) =>
    el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.className;
  for (const el of list) {
    const r = rectOf(el);
    expect(Math.min(r.width, r.height), `${at}: ${name(el)} size`).toBeGreaterThanOrEqual(
      MIN_TARGET[mode] - 0.5,
    );
  }
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i] as HTMLElement;
      const b = list[j] as HTMLElement;
      if (a.contains(b) || b.contains(a)) continue;
      expect(gapOf(rectOf(a), rectOf(b)), `${at}: ${name(a)} to ${name(b)}`).toBeGreaterThanOrEqual(
        GAP - 0.5,
      );
    }
  }
}

/** The drawn content is centred in the room within 8 px. */
function expectCentred(at: string) {
  const parts = [
    ...widget().querySelectorAll<HTMLElement>(
      '.ni-atw__board, .ni-work, .ni-steps, .ni-ask__picture, .ni-ask__answer',
    ),
  ].map(rectOf);
  const left = Math.min(...parts.map((r) => r.left));
  const right = Math.max(...parts.map((r) => r.right));
  expect(
    Math.abs((left + right) / 2 - centreX(room())),
    `${at}: content centred`,
  ).toBeLessThanOrEqual(CENTRE);
}

/**
 * Portrait's column. Build: the region over the pad, the step's action on its own row under the
 * pad, centred under it. Ask: the picture over the answer, Check on its own row under the answer,
 * centred under it, Back on Check's row to its left.
 */
function expectPortraitColumn(at: string) {
  expect(widget().dataset.portrait, `${at}: the portrait layout`).toBe('true');
  if (widget().dataset.step === 'build') {
    const board = rectOf(q('.ni-atw__board'));
    const pad = rectOf(q('.ni-work__pad'));
    const action = rectOf(q('.ni-atw__build .ni-steps'));
    expect(
      rectOf(q('.ni-work')).top - board.bottom,
      `${at}: the pad under the region`,
    ).toBeGreaterThanOrEqual(GAP - 0.5);
    expect(
      action.top - rectOf(q('.ni-work')).bottom,
      `${at}: the action under the pad`,
    ).toBeGreaterThanOrEqual(GAP - 0.5);
    expect(
      Math.abs(centreX(action) - centreX(pad)),
      `${at}: the action centred under the pad`,
    ).toBeLessThanOrEqual(CENTRE);
    return;
  }
  const answer = opt('.ni-entry') ?? opt('.ni-stepper');
  if (!answer) throw new Error(`${at}: no answer control`);
  const entry = rectOf(answer);
  const check = rectOf(q('[data-cue="check"]'));
  const picture = opt('.ni-ask__picture');
  if (picture) {
    expect(
      entry.top - rectOf(picture).bottom,
      `${at}: the answer under the picture`,
    ).toBeGreaterThanOrEqual(0);
  }
  expect(check.top - entry.bottom, `${at}: Check under the answer`).toBeGreaterThanOrEqual(
    GAP - 0.5,
  );
  expect(
    Math.abs(centreX(check) - centreX(entry)),
    `${at}: Check centred under the answer`,
  ).toBeLessThanOrEqual(CENTRE);
  const back = opt('[data-cue="back"]');
  if (back) {
    const b = rectOf(back);
    expect(b.top < check.bottom && b.bottom > check.top, `${at}: Back on Check's row`).toBe(true);
    expect(check.left - b.right, `${at}: Back left of Check`).toBeGreaterThanOrEqual(GAP - 0.5);
  }
}

/**
 * Portrait spends its room on the squares (06 §1): one more pixel a square would not fit, across
 * (the region's width with its 8 px frame and any 60 px side-length column) or down (the column's
 * height, one pixel more for each row), unless the squares are at their 144 px cap.
 */
function expectRoomSpent(at: string, item: GeneratedItem, cell: number) {
  const { w, h } = regionOf(item);
  const box = room();
  const extraW = 8 + (opt('.ni-atw__side') ? 60 : 0);
  const across = (cell + 1) * w + extraW <= box.width;
  const down = rectOf(widget()).height + h <= box.height;
  expect(cell >= 144 || !(across && down), `${at}: ${cell} px squares could be larger`).toBe(true);
}

/** Everything the issue asks of one screen, each condition on its own. */
function expectScreen(c: FitCase, item: GeneratedItem, at: string) {
  const m = measureScreen(stageEl(), item, c.mode);
  expectNoScrollOrOverrun(at, m);
  const reading = widget().dataset.step === 'ask';
  const cell = expectFloor(at, reading ? READ_FLOOR : WORK_FLOOR);
  expectDiagram(item, cell, at);
  expect(findings(m), `${at}: every condition`).toEqual([]);
  expectInRoom(at, stepControls());
  expectTargetsAndGaps(c.mode, at);
  expectCentred(at);
  if (c.viewport === PORTRAIT_VIEWPORT) expectPortraitColumn(at);
  else expect(widget().dataset.portrait, `${at}: landscape`).toBeUndefined();
  return cell;
}

/** The actual region, including the notch of an L or the shaded part of a decimal whole. */
function expectDiagram(item: GeneratedItem, cell: number, at: string) {
  if (item.widget.format !== 'area-tiles') throw new Error(at);
  const {
    region: { w, h, mask },
    sideLabels,
    decimalGrid,
    gridShown,
  } = item.widget;
  const board = q('.ni-atw__svg');
  expect(seenAs(board), at).toBeNull();
  expectInRoom(at, ['.ni-atw__board']);
  expect(rectOf(board).width, at).toBeCloseTo(w * cell);
  expect(rectOf(board).height, at).toBeCloseTo(h * cell);
  const cells = [...board.querySelectorAll('[data-cell]')];
  expect(
    cells.map((el) => el.getAttribute('data-cell')),
    at,
  ).toEqual([...mask].flatMap((bit, i) => (bit === '1' ? [`${Math.floor(i / w)}-${i % w}`] : [])));
  if (sideLabels) {
    for (const [side, value] of [
      ['top', w],
      ['left', h],
    ] as const) {
      const label = q(`[data-side="${side}"] .ni-atw__len`);
      expect(label.textContent, at).toBe(String(value));
      expect(seenAs(label), at).toBeNull();
      expect(Number.parseFloat(getComputedStyle(label).fontSize), at).toBeGreaterThanOrEqual(32);
    }
  }
  const boundary = q(decimalGrid ? '.ni-atw__wholeline' : '.ni-atw__outline');
  if (decimalGrid) expect(board.querySelectorAll('.ni-atw__gridline'), at).toHaveLength(18);
  if (decimalGrid || (gridShown && cells.length > 1)) {
    const grid = getComputedStyle(q('.ni-atw__gridline'));
    expect(Number.parseFloat(getComputedStyle(boundary).strokeWidth), at).toBeGreaterThan(
      Number.parseFloat(grid.strokeWidth),
    );
  }
}

async function press(template: string, cue: string, times = 1) {
  for (let i = 0; i < times; i += 1) {
    await userEvent.click(q(`[data-cue="${cue}"] button`));
    await settle(template);
  }
}

/** Types `value`'s digits on the pad, or picks it on the numeral tray. */
async function enter(template: string, value: number) {
  if (opt('.ni-pad__key')) {
    for (const d of String(value)) await pressPadKey(d);
  } else {
    await userEvent.click(q(`[data-id="opt-${value}"]`));
  }
  await settle(template);
}

const areaOf = (item: GeneratedItem) => {
  const a = item.answer as { kind: string; value?: number; target?: { value: number } };
  return (a.kind === 'number' ? a.value : a.target?.value) as number;
};
/** A wrong answer: one less than the area, or one more for an area of 1. */
const wrongOf = (item: GeneratedItem) => (areaOf(item) > 1 ? areaOf(item) - 1 : 2);

/**
 * A tap on the region's square (r, c), at its middle: on the surface (the board takes the finger;
 * the squares are its picture and take no pointer themselves).
 */
async function tapSquare(template: string, r: number, c: number) {
  const board = q('.ni-atw__board');
  const b = rectOf(board);
  const s = rectOf(q(`.ni-atw [data-cell="${r}-${c}"]`));
  await userEvent.click(board, {
    position: { x: s.left + s.width / 2 - b.left, y: s.top + s.height / 2 - b.top },
  });
  await settle(template);
}

type Region = { w: number; h: number; mask: string };
const regionOf = (item: GeneratedItem) => (item.widget as unknown as { region: Region }).region;

/** The first seed whose item `pick` accepts. */
function seedWhere(templateId: string, pick: (item: GeneratedItem) => boolean): number {
  const template = content.store.graph.templates[templateId] as ItemTemplate;
  for (let seed = 1; seed < 5000; seed += 1) {
    if (pick(engine.generateItem(template, seed))) return seed;
  }
  throw new Error(`${templateId}: no such item in 5000 seeds`);
}

/**
 * The largest grids the generators produce, from their bounds (content/templates/MEA.yaml, engine
 * AREA_WORK_W_MAX × AREA_WORK_H_MAX = 10 × 6 for a region to work on, AREA_SIDE_MAX = 10 for one to
 * read): MEA.05.t1 tiles up to 6 × 4 (w 2–6, h 2–4); MEA.13.t1 splits an L of up to 10 × 6
 * (w 3–10, h 3–6; seed 5 is 10 × 6, one square cut); MEA.12.t2 reads a rectangle of up to 10 × 10
 * with its side lengths (w, h 2–10).
 */
const largestTile = () =>
  seedWhere('MEA.05.t1', (it) => regionOf(it).w === 6 && regionOf(it).h === 4);
const largestRead = () =>
  seedWhere('MEA.12.t2', (it) => regionOf(it).w === 10 && regionOf(it).h === 10);

/**
 * Sparse and full grids, tap placement and undo on the largest tile grid (6 × 4) at a viewport:
 * one tile laid by a tap (sparse), taken back by a tap (undo), then every row filled (full), and
 * the full grid's ask step with a partial answer.
 */
async function sparseFullUndo(viewport: string, mode: AgeMode) {
  const c: FitCase = { template: 'MEA.05.t1', seed: largestTile(), mode, viewport };
  const at = `${c.template} seed ${c.seed} ${mode} at ${viewport}`;
  const { item } = await renderCase(c);
  const region = regionOf(item);
  const empty = expectScreen(c, item, `${at}, empty`);
  await tapSquare(c.template, 1, 2);
  expect(tiles(), `${at}: a tap lays one tile`).toBe(1);
  expect(q('[data-cursor]').dataset.cursor, `${at}: the cursor follows the tap`).toBe('1-2');
  expect(expectScreen(c, item, `${at}, sparse`), `${at}: no re-plan`).toBe(empty);
  await tapSquare(c.template, 1, 2);
  expect(tiles(), `${at}: a tap on the tile takes it back`).toBe(0);
  expect(expectScreen(c, item, `${at}, after undo`)).toBe(empty);
  // Full: the cursor to the first row, then "Fill this row" on every row.
  await tapSquare(c.template, 0, 0);
  await tapSquare(c.template, 0, 0);
  for (let r = 0; r < region.h; r += 1) {
    await press(c.template, 'pad-row');
    if (r < region.h - 1) await press(c.template, 'pad-down');
  }
  expect(tiles(), `${at}: every square tiled`).toBe(region.w * region.h);
  expect(expectScreen(c, item, `${at}, full`)).toBe(empty);
  await press(c.template, 'next');
  await enter(c.template, Math.floor(areaOf(item) / 10) || 1);
  expectScreen(c, item, `${at}, full, partial answer`);
}

describe.runIf(SEEDS.includes(1))(`portrait fit at ${PORTRAIT_VIEWPORT}, area-tiles (#267)`, () => {
  it.each(ISSUE_SEEDS.flatMap((s) => MODES.map((m) => [s, m] as const)))(
    'MEA.13.t1 seed %i in %s: floor, scrolling and every control checked apart, entering an answer and after a wrong try',
    async (seed, mode) => {
      const c: FitCase = { template: 'MEA.13.t1', seed, mode, viewport: PORTRAIT_VIEWPORT };
      const at = `MEA.13.t1 seed ${seed} ${mode}`;
      const { item } = await renderCase(c);
      // The issue's report: the floor broken with nothing scrolling (seed 2), or both (5, 8).
      const cell = expectScreen(c, item, `${at}, first screen`);
      expectRoomSpent(at, item, cell);
      // Entry: a line drawn, then Next and the first digit of an answer.
      await press(c.template, 'pad-cut');
      expect(
        stageEl()?.querySelectorAll('.ni-atw__split').length,
        `${at}: a line drawn`,
      ).toBeGreaterThan(0);
      await press(c.template, 'next');
      await enter(c.template, Math.floor(areaOf(item) / 10) || 1);
      expectScreen(c, item, `${at}, entering an answer`);
      // Retry: a wrong total checked, the longest hint on screen, the work kept.
      const miss = await checkAfterMiss(c, async () => {
        await press(c.template, 'pad-cut');
        await press(c.template, 'next');
        await enter(c.template, wrongOf(item));
      });
      expect(miss.response, `${at}: the wrong try was sent`).toMatchObject({ kind: 'state' });
      expect(miss.line, `${at}: a hint line`).toBeDefined();
      expectHint(`${at}, after a wrong try`, mode, miss.bubble);
      expectNoScrollOrOverrun(`${at}, after a wrong try`, miss.m);
      expect(findings(miss.m), `${at}, after a wrong try`).toEqual([]);
      expectFloor(`${at}, after a wrong try`, READ_FLOOR);
      expectInRoom(`${at}, after a wrong try`, stepControls());
      expectPortraitColumn(`${at}, after a wrong try`);
    },
  );

  it.each(MODES)(
    'the largest grids in %s: a 10 × 6 L to split, a 6 × 4 to tile and a 10 × 10 to read, squares sized to the room',
    async (mode) => {
      for (const [template, seed] of [
        ['MEA.13.t1', 5],
        ['MEA.05.t1', largestTile()],
        ['MEA.12.t2', largestRead()],
      ] as const) {
        const c: FitCase = { template, seed, mode, viewport: PORTRAIT_VIEWPORT };
        const { item } = await renderCase(c);
        const { w, h } = regionOf(item);
        const at = `${template} seed ${seed} (${w} × ${h}) ${mode}`;
        const cell = expectScreen(c, item, at);
        expectRoomSpent(at, item, cell);
      }
    },
  );

  it.each(MODES)('sparse, full, a tap and undo on the 6 × 4 tile grid in %s', async (mode) => {
    await sparseFullUndo(PORTRAIT_VIEWPORT, mode);
  });

  it.each(MODES)(
    'a partition (GEO.04.t1) in %s: Check on its own row under the pad, a line drawn and checked',
    async (mode) => {
      const c: FitCase = { template: 'GEO.04.t1', seed: 1, mode, viewport: PORTRAIT_VIEWPORT };
      const { item } = await renderCase(c);
      expectScreen(c, item, `GEO.04.t1 ${mode}`);
      await press(c.template, 'pad-cut');
      fitState.responses.length = 0;
      await userEvent.click(q('[data-cue="check"] button'));
      await settle(c.template);
      expect(fitState.responses.at(-1)).toMatchObject({ kind: 'state' });
    },
  );

  it.each(LANDSCAPE.flatMap((v) => MODES.map((m) => [v, m] as const)))(
    'rotation from %s with a line drawn and an answer half typed keeps the line, the digit and focus (MEA.13.t1 seed 5, %s)',
    async (from, mode) => {
      const seen: string[] = [];
      const c = { template: 'MEA.13.t1', seed: 5, mode };
      const item = itemOf(c);
      const r = await checkRotation(
        c,
        async () => {
          await press('MEA.13.t1', 'pad-cut');
          await press('MEA.13.t1', 'next');
          await pressPadKey('5');
        },
        {
          from,
          each: (viewport) => {
            expectScreen({ ...c, viewport }, item, viewport);
            expect(q('.ni-atw__split').dataset.line).toBe('v-5');
            // Read only: the drawn line and the typed digit, in each orientation.
            const lines = stageEl()?.querySelectorAll('.ni-atw__split').length ?? 0;
            seen.push(
              `${viewport}: ${lines > 0 ? 'line' : 'no line'} ${q('.ni-entry__display').textContent}`,
            );
          },
        },
      );
      expect(r.lost).toEqual([]);
      for (const { viewport, m } of r.m) expect(findings(m), viewport).toEqual([]);
      expect(seen).toEqual([`${from}: line 5`, `${PORTRAIT_VIEWPORT}: line 5`, `${from}: line 5`]);
    },
  );

  // At 960 × 600 in kindergarten the answer step's actions sit beside the short pad's keys
  // (`aside`); in portrait they are a row of their own. The button the child had focused is
  // another node after the turn (it moved to another parent), so focus must follow it: the same
  // action, focused, after each turn.
  it.each(['back', 'check'] as const)(
    'rotation from 960x600 in kindergarten keeps focus on %s when the actions move (MEA.05.t1)',
    async (cue) => {
      const seed = largestTile();
      const seen: string[] = [];
      const r = await checkRotation(
        { template: 'MEA.05.t1', seed, mode: 'k' },
        async () => {
          for (let row = 0; row < 4; row += 1) {
            await press('MEA.05.t1', 'pad-row');
            if (row < 3) await press('MEA.05.t1', 'pad-down');
          }
          await press('MEA.05.t1', 'next');
          await pressPadKey('2');
          q(`[data-cue="${cue}"] button`).focus();
        },
        {
          from: '960x600',
          each: (viewport) => {
            const active = document.activeElement as HTMLElement | null;
            const at = active?.closest<HTMLElement>('[data-cue]')?.dataset.cue ?? 'none';
            seen.push(`${viewport}: ${at} ${q('.ni-entry__display').textContent}`);
          },
        },
      );
      // The node may change with its parent; the state, the digit and the focused action may not.
      expect(r.lost.filter((l) => !l.includes('focus moved'))).toEqual([]);
      for (const { viewport, m } of r.m) expect(findings(m), viewport).toEqual([]);
      expect(seen).toEqual([
        `960x600: ${cue} 2`,
        `${PORTRAIT_VIEWPORT}: ${cue} 2`,
        `960x600: ${cue} 2`,
      ]);
    },
  );

  // Review round 2: focus the child took off an action before the turn stays off it (a tap on the
  // picture leaves focus on the page; Enter must not then press a Back that came back on its own).
  it('rotation from 960x600 in kindergarten leaves focus on the page after the child left Back (MEA.05.t1)', async () => {
    const seed = largestTile();
    const seen: string[] = [];
    const r = await checkRotation(
      { template: 'MEA.05.t1', seed, mode: 'k' },
      async () => {
        for (let row = 0; row < 4; row += 1) {
          await press('MEA.05.t1', 'pad-row');
          if (row < 3) await press('MEA.05.t1', 'pad-down');
        }
        await press('MEA.05.t1', 'next');
        await pressPadKey('2');
        q('[data-cue="back"] button').focus();
        await userEvent.click(q('.ni-atw__picture'));
        expect(document.activeElement, 'focus after a tap on the picture').toBe(document.body);
      },
      {
        from: '960x600',
        each: (viewport) => {
          const active = document.activeElement;
          const at =
            active === document.body
              ? 'page'
              : ((active as HTMLElement | null)?.closest<HTMLElement>('[data-cue]')?.dataset.cue ??
                'other');
          seen.push(`${viewport}: ${at} ${q('.ni-entry__display').textContent}`);
        },
      },
    );
    expect(r.lost.filter((l) => !l.includes('focus') && !l.includes('nothing focused'))).toEqual(
      [],
    );
    expect(seen).toEqual(['960x600: page 2', `${PORTRAIT_VIEWPORT}: page 2`, '960x600: page 2']);
  });

  it.each(MODES)(
    'rotation mid-tiling keeps the tiles, the cursor and focus on the pad (MEA.05.t1, %s)',
    async (mode) => {
      const seed = largestTile();
      const seen: string[] = [];
      const r = await checkRotation(
        { template: 'MEA.05.t1', seed, mode },
        async () => {
          await press('MEA.05.t1', 'pad-row');
          await press('MEA.05.t1', 'pad-down');
          await press('MEA.05.t1', 'pad-tile');
        },
        {
          each: (viewport) => {
            seen.push(`${viewport}: ${tiles()} tiles at ${q('[data-cursor]').dataset.cursor}`);
          },
        },
      );
      expect(r.lost).toEqual([]);
      for (const { viewport, m } of r.m) expect(findings(m), viewport).toEqual([]);
      expect(seen).toEqual([
        '1280x800: 7 tiles at 1-0',
        `${PORTRAIT_VIEWPORT}: 7 tiles at 1-0`,
        '1280x800: 7 tiles at 1-0',
      ]);
    },
  );
});

describe.runIf(SEEDS.includes(1))(
  'area answer layout fit at all three viewports (Refs #327)',
  () => {
    it.each([...LANDSCAPE, PORTRAIT_VIEWPORT].flatMap((v) => MODES.map((m) => [v, m] as const)))(
      'keeps every square at %s in %s, including after Next and while typing',
      async (viewport, mode) => {
        for (const template of [
          'MEA.12.t1',
          'MEA.12.t2',
          'MEA.20.t1',
          'MEA.13.t1',
          'MEA.13.t2',
          'DEC.02.t2',
        ]) {
          for (let seed = 1; seed <= 9; seed++) {
            const c = { template, seed, mode, viewport };
            const at = `${template} seed ${seed} ${mode} at ${viewport}`;
            const { item } = await renderCase(c);
            if (template === 'MEA.13.t1') {
              await press(template, 'pad-cut');
              const line = q('.ni-atw__split').dataset.line;
              await press(template, 'next');
              expect(q('.ni-atw__split').dataset.line, at).toBe(line);
            }
            expectScreen(c, item, at);
            if (seed === 1 && opt('.ni-pad__key[data-key="1"]')) {
              await enter(template, areaOf(item));
              expectScreen(c, item, `${at}, typed`);
            }
          }
        }
        const template = 'MEA.13.t2';
        const item = engine.generateItemFromParams(
          content.store.graph.templates[template] as ItemTemplate,
          { mode: 'count', shape: 'L', w: 10, h: 10, nw: 1, nh: 1 },
        );
        await setViewport(viewport);
        show(item, mode);
        await settle(template);
        await enter(template, 99);
        expectScreen(
          { template, seed: 1, mode, viewport },
          item,
          `10 × 10 L at ${viewport} in ${mode}`,
        );
      },
    );
  },
);

/**
 * Main's landscape plans, as measured on the base commit (5011c322): the square's size on each
 * step. Only 960 × 600 in kindergarten changes, where the short pad now lets a region be drawn.
 */
const LANDSCAPE_PINS: readonly [string, number, AgeMode, string, 'build' | 'ask', number][] = [
  ['MEA.13.t1', 5, 'k', '1280x800', 'build', 72],
  ['MEA.13.t1', 5, 'k', '1280x800', 'ask', 74],
  ['MEA.13.t1', 5, 'k', '960x600', 'build', 41],
  ['MEA.13.t1', 5, 'g1-up', '960x600', 'build', 48],
  ['MEA.05.t2', 4, 'g1-up', '960x600', 'ask', 62],
  ['MEA.20.t1', 1, 'k', '1280x800', 'ask', 72],
];

describe.runIf(SEEDS.includes(1))(
  'area-tiles layout fit at 960x600 and 1280x800, both age modes (#267)',
  () => {
    it.each(LANDSCAPE.flatMap((v) => MODES.map((m) => [v, m] as const)))(
      'sparse, full, a tap and undo on the 6 × 4 tile grid at %s in %s',
      async (viewport, mode) => {
        await sparseFullUndo(viewport, mode);
      },
    );

    // Evidence review: the outline's cord (4 px outside the squares since #267) came within 1 or 2 px
    // of a spilling two-digit left label ("10" is wider than its 60 px column). The labels' own
    // text boxes, which hold their ink, now clear the cord's outer edge: the left by 4 px, the top
    // without touching it (main's top clearance).
    it('side-length labels clear the outline on the largest region to read, at every size', async () => {
      const seed = largestRead();
      const cases = [
        ['1440x900', 'g1-up'],
        ['960x600', 'g1-up'],
        ['1280x800', 'k'],
        [PORTRAIT_VIEWPORT, 'k'],
        [PORTRAIT_VIEWPORT, 'g1-up'],
      ] as const;
      for (const [viewport, mode] of cases) {
        const at = `MEA.12.t2 seed ${seed} (10 × 10) ${mode} at ${viewport}`;
        const { m: screen } = await renderCase({ template: 'MEA.12.t2', seed, mode, viewport });
        // The numeral's own box: `line-height: 1`, so its em box, which holds the digits' ink (a
        // text range's box adds the font's whole ascent and descent).
        const textBox = (side: 'left' | 'top') =>
          rectOf(q(`.ni-atw__side[data-side="${side}"] .ni-atw__len`));
        let outerLeft = Number.POSITIVE_INFINITY;
        let outerTop = Number.POSITIVE_INFINITY;
        for (const s of stageEl()?.querySelectorAll<SVGLineElement>('.ni-atw__outline') ?? []) {
          const m = s.getScreenCTM() as DOMMatrix;
          const half = (Number.parseFloat(getComputedStyle(s).strokeWidth) * m.a) / 2;
          const [x1, x2] = [s.x1.baseVal.value, s.x2.baseVal.value].map((x) => m.a * x + m.e);
          const [y1, y2] = [s.y1.baseVal.value, s.y2.baseVal.value].map((y) => m.d * y + m.f);
          if (Math.abs((x1 as number) - (x2 as number)) < 0.5)
            outerLeft = Math.min(outerLeft, (x1 as number) - half);
          if (Math.abs((y1 as number) - (y2 as number)) < 0.5)
            outerTop = Math.min(outerTop, (y1 as number) - half);
        }
        // The cord is drawn on both labelled sides: no segment found is a failure, not a clearance.
        expect(Number.isFinite(outerLeft), `${at}: the cord's left side drawn`).toBe(true);
        expect(Number.isFinite(outerTop), `${at}: the cord's top side drawn`).toBe(true);
        expect(
          outerLeft - textBox('left').right,
          `${at}: left label to the cord, px`,
        ).toBeGreaterThanOrEqual(4 - 0.5);
        expect(
          outerTop - textBox('top').bottom,
          `${at}: top label to the cord, px`,
        ).toBeGreaterThanOrEqual(-0.5);
        expect(findings(screen), at).toEqual([]);
      }
    });

    it.each(LANDSCAPE.flatMap((v) => MODES.map((m) => [v, m] as const)))(
      'MEA.13.t1 seeds 2, 3, 5 and 8 at %s in %s: the first screen and a wrong try',
      async (viewport, mode) => {
        for (const seed of ISSUE_SEEDS) {
          const c: FitCase = { template: 'MEA.13.t1', seed, mode, viewport };
          const at = `MEA.13.t1 seed ${seed} ${mode} at ${viewport}`;
          const { item } = await renderCase(c);
          expectScreen(c, item, at);
          const miss = await checkAfterMiss(c, async () => {
            await press(c.template, 'pad-cut');
            await press(c.template, 'next');
            await enter(c.template, wrongOf(item));
          });
          expectHint(`${at}, after a wrong try`, mode, miss.bubble);
          expectNoScrollOrOverrun(`${at}, after a wrong try`, miss.m);
          expectScreen(c, item, `${at}, after a wrong try`);
          if (seed === 5) expect(q('.ni-atw__split').dataset.line, at).toBe('v-5');
        }
      },
    );

    it('960 × 600 in kindergarten: a region to read is drawn at its floor where the full pad left none', async () => {
      // One retired allowance of each template family (pierKFitAllowlist.ts, #267).
      for (const [template, seed] of [
        ['MEA.05.t2', 4],
        ['MEA.05.t3', 3],
        ['MEA.12.t1', 2],
        ['MEA.12.t2', 1],
        ['MEA.13.t2', 1],
      ] as const) {
        const c: FitCase = { template, seed, mode: 'k', viewport: '960x600' };
        const { item } = await renderCase(c);
        expectScreen(c, item, `${template} seed ${seed}`);
        expect(opt('.ni-pad__key'), `${template}: the short pad's keys`).not.toBeNull();
      }
    });

    it("main's landscape plans are kept: the squares' sizes on each step", async () => {
      for (const [template, seed, mode, viewport, step, cell] of LANDSCAPE_PINS) {
        const c: FitCase = { template, seed, mode, viewport };
        await renderCase(c);
        if (step === 'ask' && widget().dataset.step === 'build') await press(template, 'next');
        const at = `${template} seed ${seed} ${mode} at ${viewport}, ${step}`;
        expect(widget().dataset.portrait, at).toBeUndefined();
        expect(Math.round(rectOf(q('.ni-atw [data-cell]')).width), at).toBe(cell);
      }
    });

    it("the region's edge is a cord outside its squares, apart from the grid lines", async () => {
      const c: FitCase = { template: 'MEA.13.t1', seed: 2, mode: 'k', viewport: '1280x800' };
      await renderCase(c);
      const svg = q('.ni-atw__svg');
      const outline = [...svg.querySelectorAll<SVGLineElement>('.ni-atw__outline')];
      const grid = [...svg.querySelectorAll<SVGLineElement>('.ni-atw__gridline')];
      const firstCell = q('.ni-atw [data-cell]');
      expect(outline.length).toBeGreaterThan(0);
      expect(grid.length).toBeGreaterThan(0);
      // Drawn before (under) every square: only its outer half shows.
      for (const line of outline) {
        expect(
          line.compareDocumentPosition(firstCell) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      }
      const o = getComputedStyle(outline[0] as SVGLineElement);
      const g = getComputedStyle(grid[0] as SVGLineElement);
      // Shown weight 4 px outside the squares (8 drawn, half covered) against 2 px grid lines.
      expect(Number.parseFloat(o.strokeWidth)).toBe(8);
      expect(Number.parseFloat(g.strokeWidth)).toBe(2);
      expect(o.stroke).not.toBe(g.stroke);
      // The squares at the edge are the size of those inside: nothing drawn over them.
      expectFloor('MEA.13.t1 seed 2 k at 1280x800', WORK_FLOOR);
      // The cord runs on the region's edge (x = 0 on the left), so its outer 4 px lie outside the
      // first square and its inner 4 px under it; the square is drawn whole on top.
      const left = outline.filter((l) => l.x1.baseVal.value === 0 && l.x2.baseVal.value === 0);
      expect(left.length, 'a cord along the left edge').toBeGreaterThan(0);
      expect(Number(firstCell.getAttribute('x'))).toBe(0);
      expect(getComputedStyle(firstCell).fillOpacity).toBe('1');
    });
  },
);

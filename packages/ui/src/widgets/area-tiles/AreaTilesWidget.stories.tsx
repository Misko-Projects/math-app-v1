import type { WidgetConfig } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor } from 'storybook/test';
import { areaBox, contentBox, expectHit, expectInside } from '../../test-support/chartArea';
import { expectControls, recordEvidence, settledLayout } from '../../test-support/evidence';
import { clearSpies, type SpyAudio, spyAudio } from '../../test-support/storyHelpers';
import {
  type AreaFit,
  clickAt,
  enterNumber,
  expectAreaFit,
  expectNote,
  expectReadable,
  expectRing,
  goNext,
  inArea,
  namedStory,
  secondFingerTap,
  stepButton,
  touchDragBetween,
} from '../../test-support/twoStepStory';
import {
  expectPointerOn,
  expectTraceOrdered,
  findWidget,
  traceOf,
} from '../../test-support/widgetStory';
import { createDemoController, UnsupportedWidgetOpError, type WidgetDemo } from '../demo';
import type { ConfigFor } from '../types';
import { WidgetHost, type WidgetHostProps } from '../WidgetHost';

/**
 * `area-tiles` (03 §5.5): a region of unit squares. `tile` and `decompose` are two steps (work
 * on the region, then type), `partition` one step with Check, `count` and `multiply` the ask
 * step alone. Every story runs in a workshop's widget area: `landscapeMin` (906 × 373, the
 * smallest) unless its name says tablet (1226 × 493).
 */

type Config = ConfigFor<'area-tiles'>;

const base = {
  format: 'area-tiles',
  gridShown: true,
  sideLabels: false,
  unit: 'sq-units',
  decimalGrid: false,
} as const;
const rect = (w: number, h: number) => ({ w, h, mask: '1'.repeat(w * h) });
/** An L of 10 squares: a 4 × 3 box without the last two squares of its top row. */
const L = { w: 4, h: 3, mask: '110011111111' };

/** Tile a 4 × 3 rectangle. */
const tile: Config = { ...base, mode: 'tile', region: rect(4, 3) };
/** Tile the L. */
const tileL: Config = { ...base, mode: 'tile', region: L };
/** Count the L's squares. */
const count: Config = { ...base, mode: 'count', region: L };
/** Multiply the sides: 6 cm by 4 cm, no grid. */
const multiply: Config = {
  ...base,
  mode: 'multiply',
  region: rect(6, 4),
  gridShown: false,
  sideLabels: true,
  unit: 'sq-cm',
};
/** Split the L into rectangles. */
const decompose: Config = { ...base, mode: 'decompose', region: L };
/** Split a plain 4 × 3 rectangle into rows and columns of squares. */
const partition: Config = { ...base, mode: 'partition', region: rect(4, 3), gridShown: false };
/** The bound of a region to work on: 10 wide and 6 tall (AREA_WORK_W_MAX × AREA_WORK_H_MAX). */
const boundTile: Config = { ...base, mode: 'tile', region: rect(10, 6) };
/** The bound of a region to read: 10 × 10 (AREA_SIDE_MAX), with its side lengths. */
const boundRead: Config = { ...multiply, region: rect(10, 10), gridShown: true };
/** 47 hundredths of one whole. */
const decimal: Config = {
  ...base,
  mode: 'count',
  decimalGrid: true,
  region: { w: 10, h: 10, mask: '1'.repeat(47) + '0'.repeat(53) },
};

const meta = {
  title: 'Widgets/Area tiles',
  args: {
    config: tile as WidgetConfig,
    tier: 'concrete',
    disabled: false,
    onResponse: fn(),
    onInteract: fn(),
  },
  parameters: { ui: { audio: spyAudio() } },
  decorators: [namedStory],
  render: inArea('landscapeMin'),
} satisfies Meta<WidgetHostProps>;

export default meta;
type Story = StoryObj<typeof meta>;

const ROOT = '.ni-atw';

// ---------- helpers ----------

const q = (root: HTMLElement, sel: string) => root.querySelector(sel) as HTMLElement;
const all = (root: HTMLElement, sel: string) => [...root.querySelectorAll<HTMLElement>(sel)];
const surface = (root: HTMLElement) => q(root, '.ni-atw__board');
const pad = (root: HTMLElement, id: string) => q(root, `[data-cue="pad-${id}"] button`);
const padButtons = (root: HTMLElement) => all(root, '.ni-work__btn button');
const audioOf = (parameters: { ui?: { audio?: unknown } }) => parameters.ui?.audio as SpyAudio;
const said = (audio: SpyAudio) => (audio.say.mock.calls as unknown[][]).map((c) => c[0]);
const state = (value: Record<string, unknown>) => ({ kind: 'state', value });
const steps = (args: { onInteract?: unknown }) =>
  traceOf(args.onInteract).map((e) => `${e.t}:${e.target}`);
const blur = () => (document.activeElement as HTMLElement | null)?.blur();

/** The squares that hold a tile, as `r-c`, in reading order. */
const tiles = (root: HTMLElement) =>
  all(root, '.ni-atw__tile').map((el) => el.getAttribute('data-cell') as string);
const bare = (root: HTMLElement) => all(root, '.ni-atw__cell').length;
/** The split lines drawn, as `v-2`, `h-1`. */
const drawn = (root: HTMLElement) => [
  ...new Set(all(root, '.ni-atw__split').map((el) => el.getAttribute('data-line') as string)),
];
const cursorLine = (root: HTMLElement) =>
  root.querySelector('.ni-atw__cursorline')?.getAttribute('data-line') ?? null;
const cursorCell = (root: HTMLElement) =>
  root.querySelector('.ni-atw__cursor')?.getAttribute('data-cursor') ?? null;

const squareOf = (root: HTMLElement, r: number, c: number) =>
  q(root, `[data-cell="${r}-${c}"]`).getBoundingClientRect();
/** The centre of square (r, c) on the page. */
function cellPoint(root: HTMLElement, r: number, c: number) {
  const b = squareOf(root, r, c);
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
}

/**
 * Every unit square is one size (at least `min` px), squares meet edge to edge on one grid, and
 * every tile covers exactly its square: no gap, no overlap.
 */
async function expectTrueToUnit(root: HTMLElement, min: number) {
  const rects = all(root, '[data-cell]').map((el) => ({
    id: el.getAttribute('data-cell') as string,
    b: el.getBoundingClientRect(),
  }));
  await expect(rects.length).toBeGreaterThan(0);
  const u = (rects[0] as (typeof rects)[number]).b.width;
  await expect(u).toBeGreaterThanOrEqual(min);
  const svg = q(root, '.ni-atw__svg').getBoundingClientRect();
  const seen = new Set<string>();
  for (const { id, b } of rects) {
    const [r, c] = id.split('-').map(Number) as [number, number];
    await expect(Math.abs(b.width - u), `square ${id} width`).toBeLessThan(0.5);
    await expect(Math.abs(b.height - u), `square ${id} height`).toBeLessThan(0.5);
    await expect(Math.abs(b.left - (svg.left + c * u)), `square ${id} left`).toBeLessThan(0.5);
    await expect(Math.abs(b.top - (svg.top + r * u)), `square ${id} top`).toBeLessThan(0.5);
    await expect(seen.has(id), `square ${id} drawn once`).toBe(false);
    seen.add(id);
  }
}

/** The build step's controls and parts, for `expectAreaFit`. */
const buildFit = (root: HTMLElement, ageMode: 'k' | 'g1-up', story: string) => {
  blur();
  const action = stepButton(root, 'check') ?? stepButton(root, 'next');
  return {
    ageMode,
    story,
    controls: { pad: padButtons(root), surface: [surface(root)], action: [action] },
    parts: all(root, '.ni-work'),
  };
};
/** The ask step's controls and parts, for `expectAreaFit`. */
const askFit = (root: HTMLElement, ageMode: 'k' | 'g1-up', story: string) => {
  blur();
  const back = stepButton(root, 'back');
  return {
    ageMode,
    story,
    controls: {
      answer: all(root, '.ni-entry button, .ni-stepper button'),
      ...(back ? { back: [back] } : {}),
      check: [stepButton(root, 'check')],
    },
    parts: all(root, '.ni-atw__picture, .ni-entry, .ni-stepper'),
  };
};

async function press(root: HTMLElement, id: string, times = 1) {
  for (let i = 0; i < times; i += 1) await userEvent.click(pad(root, id));
}
/** Fills every row from the top with the pad: "Fill this row", then down. */
async function fillAll(root: HTMLElement, rows: number) {
  for (let r = 0; r < rows; r += 1) {
    await press(root, 'row');
    if (r < rows - 1) await press(root, 'down');
  }
}

// ---------- tile: the region in the two areas ----------

/** Tablet (1226 × 493): the pad, the 4 × 3 region and Next, all in view. */
export const TabletTile: Story = {
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await press(root, 'row');
    await expect(tiles(root)).toHaveLength(4);
    await expectAreaFit(canvasElement, buildFit(root, 'g1-up', 'area-tiles tablet tile'));
    await expectTrueToUnit(root, 40);
  },
};

/** The smallest area (906 × 373): the same parts, every control at full size, nothing scrolls. */
export const LandscapeMinTile: Story = {
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await press(root, 'row');
    await press(root, 'down');
    await press(root, 'tile');
    await expect(tiles(root)).toEqual(['0-0', '0-1', '0-2', '0-3', '1-0']);
    // A partly tiled shape shows which squares are still bare.
    await expect(bare(root)).toBe(7);
    await expectAreaFit(canvasElement, buildFit(root, 'g1-up', 'area-tiles 906x373 tile'));
    await expectTrueToUnit(root, 40);
  },
};

/** The bound in the smallest area: 10 × 6, tiled in full; every square at least 40 px. */
export const BoundTileLandscapeMin: Story = {
  args: { config: boundTile },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await fillAll(root, 6);
    await expect(tiles(root)).toHaveLength(60);
    await expect(bare(root)).toBe(0);
    await expectAreaFit(canvasElement, buildFit(root, 'g1-up', 'area-tiles 906x373 tile 10x6'));
    await expectTrueToUnit(root, 40);
  },
};

/** The bound's ask step: the 60 tiles as a picture beside the pad; 60 can be typed. */
export const BoundTileAskLandscapeMin: Story = {
  args: { config: boundTile },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await fillAll(root, 6);
    await goNext(root);
    await enterNumber(root, 60);
    await expectAreaFit(canvasElement, {
      ...askFit(root, 'g1-up', 'area-tiles 906x373 ask 10x6'),
      minFill: 0.5,
    });
    await expectTrueToUnit(root, 26);
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith(state({ tiles: '1'.repeat(60), value: 60 }));
  },
};

// ---------- tile: the three ways to lay tiles ----------

/** The pad: the cursor's square gets a tile; the arrows move the cursor; the same button undoes. */
export const PadTiles: Story = {
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(cursorCell(root)).toBe('0-0');
    // The cursor and what is under it are put in words for assistive tech, as they change.
    const words = () => q(root, '[data-cursor-words]').textContent;
    await expect(words()).toBe('You are at row 1, square 1. No tile here');
    await press(root, 'tile');
    await expect(words()).toBe('You are at row 1, square 1. A tile is here');
    await expect(surface(root)).toHaveAccessibleName(
      'Fill the shape with tiles. Row 1 has 4. Row 2 has 4. Row 3 has 4. row 1, square 1',
    );
    await press(root, 'right');
    await press(root, 'down');
    await expect(cursorCell(root)).toBe('1-1');
    await press(root, 'tile');
    await expect(tiles(root)).toEqual(['0-0', '1-1']);
    // The same button takes the tile back from where it lies.
    await press(root, 'tile');
    await expect(tiles(root)).toEqual(['0-0']);
    // At the region's edge the cursor stays.
    await press(root, 'down', 4);
    await expect(cursorCell(root)).toBe('2-1');
    await expect(steps(args).slice(0, 3)).toEqual([
      'tap:pad-tile',
      'tap:pad-right',
      'tap:pad-down',
    ]);
    await expectTraceOrdered(traceOf(args.onInteract));
  },
};

/**
 * "Fill this row" lays the cursor's whole row. On a full row the note says so; a full row may
 * be right, so nothing is ringed.
 */
export const FillRowAndLimit: Story = {
  args: { config: tileL },
  play: async ({ canvasElement, parameters }) => {
    const audio = audioOf(parameters);
    const root = await findWidget(canvasElement, ROOT);
    await press(root, 'row');
    // The L's top row has two squares: the notch gets no tile.
    await expect(tiles(root)).toEqual(['0-0', '0-1']);
    // The board names each tile's place but never a total of tiles: covered, that total is the
    // area the child types (PR #155 review).
    const board = root.querySelector('[role="img"][aria-label]') as HTMLElement;
    await expect(board.getAttribute('aria-label') ?? '').not.toMatch(/\d+ tiles?\b/);
    await expectNote(root, null);
    clearSpies(audio);
    await press(root, 'row');
    await expectNote(root, 'This row is full.');
    await expect(said(audio)).toContain('ui.widget.at.note.row');
    await expectRing(root, null);
    await expectAreaFit(canvasElement, buildFit(root, 'g1-up', 'area-tiles 906x373 limit row'));
  },
};

/** The child's next step clears the note. */
export const LimitClearsOnNextStep: Story = {
  args: { config: tileL },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await press(root, 'row', 2);
    await expectNote(root, 'This row is full.');
    await press(root, 'down');
    await expectNote(root, null);
  },
};

/** Touch drag: a finger lays a tile on every square it crosses. */
export const TouchPaint: Story = {
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await touchDragBetween(surface(root), cellPoint(root, 1, 0), cellPoint(root, 1, 3), 16);
    await expect(tiles(root)).toEqual(['1-0', '1-1', '1-2', '1-3']);
    await expect(steps(args)).toEqual(['drag:surface', 'drop:cell-1-3']);
    await expect(cursorCell(root)).toBe('1-3');
  },
};

/** A fast stroke (one move across the row) still tiles every square it crossed. */
export const TouchPaintFast: Story = {
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await touchDragBetween(surface(root), cellPoint(root, 1, 0), cellPoint(root, 1, 3), 1);
    await expect(tiles(root)).toEqual(['1-0', '1-1', '1-2', '1-3']);
    // A fast stroke over the L's notch lays nothing outside the shape (see PaintExtremes).
  },
};

/** Tap: a bare square gets a tile ("Tile" is spoken); a tap on the tile takes it back. */
export const TapTile: Story = {
  parameters: { ui: { speakOnTap: true } },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = audioOf(parameters);
    const root = await findWidget(canvasElement, ROOT);
    clearSpies(audio);
    const p = cellPoint(root, 2, 1);
    await clickAt(p.x, p.y);
    await expect(tiles(root)).toEqual(['2-1']);
    await expect(said(audio)).toEqual(['ui.widget.at.tile']);
    await clickAt(p.x, p.y);
    await expect(tiles(root)).toEqual([]);
    await expect(steps(args)).toEqual(['tap:cell-2-1', 'tap:tile-2-1']);
  },
};

/**
 * A drag at the extremes: across the L's notch (no tile lands outside the shape), ending far
 * outside the region, with a second finger tapping on the way.
 */
export const PaintExtremes: Story = {
  args: { config: tileL },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const from = cellPoint(root, 0, 0);
    const r = surface(root).getBoundingClientRect();
    await touchDragBetween(surface(root), from, { x: r.right + 300, y: from.y }, 24, () =>
      secondFingerTap(surface(root)),
    );
    await expect(tiles(root)).toEqual(['0-0', '0-1']);
    await expect(steps(args)).toEqual(['drag:surface', 'drop:surface']);
    // A tap in the notch does nothing.
    const first = squareOf(root, 0, 0);
    await clickAt(first.left + 2.5 * first.width, first.top + first.height / 2);
    await expect(tiles(root)).toEqual(['0-0', '0-1']);
  },
};

/** Keyboard: Tab to the pad, Enter presses; then Next, the number, and Enter on Check. */
export const KeyboardTile: Story = {
  args: { config: { ...tile, region: rect(2, 1) } },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    pad(root, 'row').focus();
    await userEvent.keyboard('{Enter}');
    await expect(tiles(root)).toEqual(['0-0', '0-1']);
    stepButton(root, 'next').focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(root).toHaveAttribute('data-step', 'ask'));
    await enterNumber(root, 2);
    stepButton(root, 'check').focus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onInteract).toHaveBeenCalled();
    await expect(args.onResponse).toHaveBeenCalledWith(state({ tiles: '11', value: 2 }));
  },
};

/** The ask step: the tiled region as a picture beside the answer; the response carries both. */
export const TileAsk: Story = {
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await fillAll(root, 3);
    await goNext(root);
    await expect(tiles(root)).toHaveLength(12);
    await expect(root.querySelector('.ni-atw__cursor')).toBeNull();
    await expect(q(root, '.ni-atw__picture')).toHaveAccessibleName(
      expect.stringMatching(
        /^Look at the picture\. Row 1 has 4\. Row 2 has 4\. Row 3 has 4\. row 1, square 1\. /,
      ),
    );
    await enterNumber(root, 12);
    await expectAreaFit(canvasElement, {
      ...askFit(root, 'g1-up', 'area-tiles 906x373 tile ask'),
      minFill: 0.5,
    });
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith(state({ tiles: '1'.repeat(12), value: 12 }));
    // The taps that built the answer are in the trace.
    await expect(steps(args).filter((s) => s.startsWith('tap:')).length).toBeGreaterThan(0);
  },
};

/** A shape left partly bare is sent as it is (the checker, not the widget, judges it). */
export const PartlyTiledIsSentAsIs: Story = {
  args: { config: tileL },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await press(root, 'row');
    await goNext(root);
    await expect(bare(root)).toBe(8);
    await enterNumber(root, 10);
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith(state({ tiles: '110000000000', value: 10 }));
  },
};

/**
 * Kindergarten sizes (the format has no kindergarten content: this is Grade 2 content at the
 * larger targets): the pad's buttons are 80 px and more, and the region still fits.
 */
export const KindergartenSizes: Story = {
  globals: { ageMode: 'k' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await press(root, 'row');
    await expectAreaFit(canvasElement, buildFit(root, 'k', 'area-tiles K sizes 906x373'));
    await expectTrueToUnit(root, 40);
  },
};

// ---------- count and multiply ----------

/** `count` in the smallest area: the L as a picture, the answer control and Check. */
export const CountLandscapeMin: Story = {
  args: { config: count, tier: 'pictorial' },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = audioOf(parameters);
    const root = await findWidget(canvasElement, ROOT);
    await expect(q(root, '.ni-atw__picture')).toHaveAccessibleName(
      'Look at the picture. Row 1 has 2. Row 2 has 4. Row 3 has 4',
    );
    await expectAreaFit(canvasElement, {
      ...askFit(root, 'g1-up', 'area-tiles 906x373 count'),
      minFill: 0.5,
    });
    await expectTrueToUnit(root, 26);
    clearSpies(audio);
    await userEvent.click(q(root, '.ni-atw__picture'));
    await expect(said(audio)).toEqual(['ui.widget.at.square']);
    await enterNumber(root, 10);
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 10 });
  },
};

/** `multiply`: a plain rectangle with its side lengths in 32 px numerals, and the unit. */
export const MultiplySideLengths: Story = {
  args: { config: multiply, tier: 'pictorial' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(q(root, '[data-side="top"]').textContent).toBe('6cm');
    await expect(q(root, '[data-side="left"]').textContent).toBe('4cm');
    for (const el of all(root, '.ni-atw__len')) {
      await expect(Number.parseFloat(getComputedStyle(el).fontSize)).toBeGreaterThanOrEqual(32);
    }
    await expect(root.querySelector('.ni-atw__gridline')).toBeNull();
    // Each label sits along its own side, clear of the shape.
    const svg = q(root, '.ni-atw__svg').getBoundingClientRect();
    const top = q(root, '[data-side="top"] .ni-atw__len').getBoundingClientRect();
    const left = q(root, '[data-side="left"]').getBoundingClientRect();
    await expect(top.bottom).toBeLessThanOrEqual(svg.top);
    await expect(left.right).toBeLessThanOrEqual(svg.left + 0.5);
    await enterNumber(root, 24);
    await expectAreaFit(canvasElement, {
      ...askFit(root, 'g1-up', 'area-tiles 906x373 multiply'),
      minFill: 0.5,
    });
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 24 });
  },
};

/** The largest picture: 10 × 10 with its side lengths; 100 can be typed. */
export const ReadBoundLandscapeMin: Story = {
  args: { config: boundRead, tier: 'pictorial' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await enterNumber(root, 100);
    await expectAreaFit(canvasElement, {
      ...askFit(root, 'g1-up', 'area-tiles 906x373 read 10x10'),
      minFill: 0.5,
    });
    await expectTrueToUnit(root, 26);
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 100 });
  },
};

/** The decimal grid: one whole of 100 squares, 47 of them filled. */
export const DecimalGrid: Story = {
  args: { config: decimal, tier: 'pictorial' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(all(root, '[data-cell]')).toHaveLength(47);
    await expect(root.querySelector('.ni-atw__wholeline')).not.toBeNull();
    await expectTrueToUnit(root, 26);
    await enterNumber(root, 47);
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 47 });
  },
};

const decimalOf = (h: number): Config => ({
  ...decimal,
  region: { w: 10, h: 10, mask: '1'.repeat(h) + '0'.repeat(100 - h) },
});
/** The grid's name: no count of a row or of the whole, only row indexes (#17 slice 7c). */
const gridName = (root: HTMLElement) =>
  root.querySelector('.ni-atw__board[role="img"]')?.getAttribute('aria-label') ?? '';

/** DEC.02.t2 at 30 hundredths: three whole rows, named "is full", never "has 10" or 30. */
export const DecimalGridRows: Story = {
  args: { config: decimalOf(30), tier: 'pictorial' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(all(root, '[data-cell]')).toHaveLength(30);
    const name = gridName(root);
    await expect(name).toContain('One whole');
    await expect(name).toContain('Row 3 is full');
    await expect(name.match(/\d+/g)?.map(Number)).toEqual([1, 2, 3]);
    // The shaded part stands out from the whole (evidence check: sand on paper was about 1.1:1).
    const lum = (el: Element | null, prop: 'fill' | 'stroke' = 'fill') => {
      // "rgb(164, 190, 213)", or "color(srgb 0.46 0.34 0.23)" for a color-mix().
      const css = getComputedStyle(el as Element)[prop];
      const srgb = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/.exec(css);
      const unit = srgb
        ? srgb.slice(1, 4).map(Number)
        : (css.match(/\d+/g) ?? []).slice(0, 3).map((v) => Number(v) / 255);
      const [r, g, b] = unit.map((c) =>
        c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
      ) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const cell = lum(root.querySelector('[data-cell]'));
    const whole = lum(root.querySelector('.ni-atw__whole'));
    await expect(ratio(whole, cell)).toBeGreaterThanOrEqual(1.6);
    // Its grid lines can still be counted on the shaded part and on the paper (review R2).
    const line = lum(root.querySelector('.ni-atw__gridline'), 'stroke');
    await expect(ratio(line, cell)).toBeGreaterThanOrEqual(3);
    await expect(ratio(line, whole)).toBeGreaterThanOrEqual(3);
  },
};

/** DEC.02.t2 at 5 hundredths: no full row; the squares are named one by one, never "5". */
export const DecimalGridPart: Story = {
  args: { config: decimalOf(5), tier: 'pictorial' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(all(root, '[data-cell]')).toHaveLength(5);
    const name = gridName(root);
    await expect(name).toContain('Row 1, one by one');
    await expect(name.match(/\d+/g)?.map(Number)).toEqual([1]);
    await expect(name.split('. ').filter((w) => w === 'Square')).toHaveLength(5);
  },
};

/** `multiply` on the tablet. */
export const TabletMultiply: Story = {
  render: inArea('tablet'),
  args: { config: multiply, tier: 'pictorial' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectAreaFit(canvasElement, {
      ...askFit(root, 'g1-up', 'area-tiles tablet multiply'),
      minFill: 0.5,
    });
  },
};

// ---------- decompose and partition ----------

/** `decompose`: the cursor line, "Line here" draws it and erases it; then the total is typed. */
export const DecomposePad: Story = {
  args: { config: decompose },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(cursorLine(root)).toBe('cursor-v-2');
    const words = () => q(root, '[data-cursor-words]').textContent;
    await expect(words()).toBe('You are at the line down after 2. It is not drawn');
    // The cursor's line is dashed until it is drawn, and solid once it is.
    await expect(root.querySelector('.ni-atw__cursordash')).not.toBeNull();
    await press(root, 'cut');
    await expect(drawn(root)).toEqual(['v-2']);
    await expect(root.querySelector('.ni-atw__cursordash')).toBeNull();
    await expect(words()).toBe('You are at the line down after 2. It is drawn');
    await expect(surface(root)).toHaveAccessibleName(
      'Cut the shape into parts. Row 1 has 2. Row 2 has 4. Row 3 has 4. 1 line. the line down after 2',
    );
    // The same button erases the line where it is.
    await press(root, 'cut');
    await expect(drawn(root)).toEqual([]);
    await press(root, 'down');
    await expect(cursorLine(root)).toBe('cursor-h-1');
    await press(root, 'cut');
    await expect(drawn(root)).toEqual(['h-1']);
    await expectAreaFit(canvasElement, buildFit(root, 'g1-up', 'area-tiles 906x373 decompose'));
    await goNext(root);
    await expect(drawn(root)).toEqual(['h-1']);
    await enterNumber(root, 10);
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith(
      state({ splits: [{ dir: 'h', at: 1 }], value: 10 }),
    );
  },
};

/** A finger's stroke draws the nearest line of its direction, and erases it again; a tap moves the cursor. */
export const DecomposeStroke: Story = {
  args: { config: decompose },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const a = squareOf(root, 1, 2);
    const b = squareOf(root, 2, 2);
    // Down the left edge of column 2: the up-and-down line after column 2.
    await touchDragBetween(
      surface(root),
      { x: a.left + 6, y: a.top + 4 },
      { x: b.left + 9, y: b.bottom - 4 },
    );
    await expect(drawn(root)).toEqual(['v-2']);
    await expect(steps(args)).toEqual(['drag:surface', 'drop:line-v-2']);
    // Across, under row 0, ending outside the region.
    const r = surface(root).getBoundingClientRect();
    await touchDragBetween(
      surface(root),
      { x: a.left - 60, y: a.top + 3 },
      { x: r.right + 200, y: a.top + 10 },
    );
    await expect(drawn(root)).toEqual(['v-2', 'h-1']);
    // The same stroke again erases the line.
    await touchDragBetween(
      surface(root),
      { x: a.left + 6, y: a.top + 4 },
      { x: b.left + 9, y: b.bottom - 4 },
    );
    await expect(drawn(root)).toEqual(['h-1']);
    // A tap only moves the cursor.
    await clickAt(a.right - 3, a.top + a.height / 2);
    await expect(cursorLine(root)).toBe('cursor-v-3');
    await expect(drawn(root)).toEqual(['h-1']);
  },
};

/** `partition`: Check waits for a line; rows and columns of squares are sent as drawn. */
export const PartitionCheck: Story = {
  args: { config: partition },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(stepButton(root, 'check')).toBeDisabled();
    await press(root, 'left');
    for (let i = 0; i < 3; i += 1) {
      await press(root, 'cut');
      await press(root, 'right');
    }
    await press(root, 'up');
    await press(root, 'cut');
    await press(root, 'down');
    await press(root, 'cut');
    await expect(drawn(root)).toEqual(['v-1', 'v-2', 'v-3', 'h-1', 'h-2']);
    await expectAreaFit(canvasElement, buildFit(root, 'g1-up', 'area-tiles 906x373 partition'));
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith(state({ rows: 3, cols: 4 }));
  },
};

// ---------- disabled, demo ----------

/** Disabled: nothing moves and nothing is traced. */
export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(pad(root, 'tile')).toBeDisabled();
    await touchDragBetween(surface(root), cellPoint(root, 0, 0), cellPoint(root, 0, 3));
    await expect(tiles(root)).toEqual([]);
    await expect(args.onInteract).not.toHaveBeenCalled();
  },
};

const demoPlay: WidgetDemo = createDemoController({ strict: true });
/** Demo play: the guide lays a tile, fills the rows and types the area. */
export const DemoPlay: Story = {
  globals: { motion: 'reduced' },
  args: { config: { ...tile, region: rect(3, 2) }, demo: demoPlay },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await demoPlay.play({ op: 'place-tile', args: { r: 0, c: 0 } });
    await expect(tiles(root)).toEqual(['0-0']);
    await demoPlay.play({ op: 'place-tile', args: { r: 0, c: 0, remove: true } });
    await expect(tiles(root)).toEqual([]);
    await demoPlay.play({ op: 'fill-row', args: { r: 0 } });
    await demoPlay.play({ op: 'fill-row', args: { r: 1 } });
    await expect(tiles(root)).toHaveLength(6);
    await demoPlay.play({ op: 'answer', args: { value: 6 } });
    await expect(root).toHaveAttribute('data-step', 'ask');
    await expect(args.onInteract).not.toHaveBeenCalled();
    await waitFor(() => expect(stepButton(root, 'check')).toBeEnabled());
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith(state({ tiles: '111111', value: 6 }));
  },
};

const demoLines: WidgetDemo = createDemoController({ strict: true });
/** Demo play: a split line is drawn on the L. */
export const DemoDrawSplit: Story = {
  globals: { motion: 'reduced' },
  args: { config: decompose, demo: demoLines },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await demoLines.play({ op: 'draw-split', args: { at: 1, dir: 'h' } });
    await expect(drawn(root)).toEqual(['h-1']);
    await expect(cursorLine(root)).toBe('cursor-h-1');
  },
};

const demoSide: WidgetDemo = createDemoController({ strict: true });
/** Demo play: a side length lights up and its number is spoken. */
export const DemoLabelSide: Story = {
  globals: { motion: 'reduced' },
  args: { config: multiply, tier: 'pictorial', demo: demoSide },
  play: async ({ canvasElement, parameters }) => {
    const audio = audioOf(parameters);
    const root = await findWidget(canvasElement, ROOT);
    clearSpies(audio);
    await demoSide.play({ op: 'label-side', args: { side: 'top' } });
    await expect(q(root, '[data-side="top"]')).toHaveAttribute('data-lit', 'true');
    await expect(q(root, '[data-side="left"]')).not.toHaveAttribute('data-lit');
    await expect(audio.sayPhrases).toHaveBeenCalledWith([{ number: 6 }]);
  },
};

const demoInvite: WidgetDemo = createDemoController({ strict: true });
/**
 * Demo invite in the smallest area: one ring, on "Tile here", with the demonstration hand on
 * it; the whole task stays in view.
 */
export const DemoInviteLandscapeMin: Story = {
  args: { demo: demoInvite },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const hand = () => root.querySelector('.ni-hand') as HTMLElement;
    demoInvite.invite({ op: 'place-tile', args: { r: 0, c: 0 } });
    await expectRing(root, pad(root, 'tile'));
    await waitFor(() => expect(hand()).not.toBeNull());
    await expectPointerOn(hand(), pad(root, 'tile'), root);
    await expectAreaFit(canvasElement, buildFit(root, 'g1-up', 'area-tiles invite'));
  },
};

const demoInvites: WidgetDemo = createDemoController({ strict: true });
/** Each invite rings exactly one control: the arrow toward the square, the action, Next, the answer. */
export const DemoInviteEachControl: Story = {
  args: { demo: demoInvites },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    demoInvites.invite({ op: 'place-tile', args: { r: 1, c: 0 } });
    await expectRing(root, pad(root, 'down'));
    await press(root, 'down');
    await expectRing(root, null);
    demoInvites.invite({ op: 'fill-row', args: { r: 1 } });
    await expectRing(root, pad(root, 'row'));
    demoInvites.invite({ op: 'answer', args: { value: 12 } });
    await expectRing(root, stepButton(root, 'next'));
    await goNext(root);
    demoInvites.invite({ op: 'answer', args: { value: 12 } });
    await waitFor(() => expect(root.querySelectorAll('.ni-invite')).toHaveLength(1));
    await expect(root.querySelector('.ni-entry .ni-invite')).not.toBeNull();
    await enterNumber(root, 12);
    await expectRing(root, null);
  },
};

const demoRoute: WidgetDemo = createDemoController({ strict: true });
/**
 * An invite never rings an arrow that does nothing: from the L's last square of row 2, the way
 * to its first square of row 1 goes round the notch, and each ringed arrow moves the cursor.
 */
export const DemoInviteRoundNotch: Story = {
  args: { config: tileL, demo: demoRoute },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await press(root, 'down');
    await press(root, 'right', 3);
    await expect(cursorCell(root)).toBe('1-3');
    const want = { op: 'place-tile', args: { r: 0, c: 0 } };
    for (let guard = 0; guard < 6 && cursorCell(root) !== '0-0'; guard += 1) {
      demoRoute.invite(want);
      await waitFor(() => expect(root.querySelectorAll('.ni-invite')).toHaveLength(1));
      const before = cursorCell(root);
      await userEvent.click(q(root, '.ni-work .ni-invite'));
      await expect(cursorCell(root)).not.toBe(before);
    }
    await expect(cursorCell(root)).toBe('0-0');
    demoRoute.invite(want);
    await expectRing(root, pad(root, 'tile'));
  },
};

const demoLineInvite: WidgetDemo = createDemoController({ strict: true });
/** Line invites: the arrow toward the line, then "Line here". */
export const DemoInviteLine: Story = {
  args: { config: decompose, demo: demoLineInvite },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const want = { op: 'draw-split', args: { at: 1, dir: 'h' } };
    demoLineInvite.invite(want);
    await expectRing(root, pad(root, 'down'));
    await press(root, 'down');
    demoLineInvite.invite(want);
    await expectRing(root, pad(root, 'cut'));
  },
};

// ---------- portrait: one column (#267) ----------

/** MEA.13.t1's largest L to split: 10 × 6 (AREA_WORK_W_MAX × AREA_WORK_H_MAX), one square cut. */
const boundDecompose: Config = {
  ...base,
  mode: 'decompose',
  region: { w: 10, h: 6, mask: `${'1'.repeat(59)}0` },
};

/**
 * The Practice Pier's room at 800 × 1280 (06 §1), as the pier measures it: 698 × 1038 in grade 1+
 * (1046 in kindergarten; the smaller serves both), inside the frame `inArea` draws round an area
 * (24 px padding and a 3 px border a side). The shared portrait area is 60 % of that screen; the
 * pier gives a widget the whole stage.
 */
const PORTRAIT_ROOM = { width: 698 + 54, height: 1038 + 54 };

/** Renders the widget in the pier's portrait room (the story's `render`), framed as `inArea` frames. */
function inPortrait(args: WidgetHostProps) {
  return inPier(args, PORTRAIT_ROOM, 'portrait');
}

function inPier(args: WidgetHostProps, size: { width: number; height: number }, name: string) {
  return (
    <div
      className="story-widget-area"
      data-area-size={name}
      style={{
        ...size,
        maxWidth: 'none',
        justifySelf: 'center',
        boxSizing: 'border-box',
        display: 'grid',
        overflow: 'auto',
        padding: 24,
        border: '3px solid var(--color-sand-deep)',
        borderRadius: 'var(--radius-card)',
        background: 'var(--color-sand)',
        boxShadow: 'var(--shadow-soft)',
      }}
    >
      <WidgetHost {...args} />
    </div>
  );
}

/** The 960 × 600 pier leaves a 858 × 366 room inside the frame. */
export const ShortLandscapeDecomposeK: Story = {
  globals: { ageMode: 'k' },
  args: { config: boundDecompose },
  render: (args) => inPier(args, { width: 858 + 54, height: 366 + 54 }, 'landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await press(root, 'right', 4);
    await press(root, 'cut');
    await expect(drawn(root)).toEqual(['v-9']);
    await goNext(root);
    await expectTrueToUnit(root, 26);
    await enterNumber(root, 59);
    await expectAreaFit(canvasElement, askFit(root, 'k', 'area-tiles short landscape K split'));
    await expect(bare(root)).toBe(59);
    await expectTrueToUnit(root, 26);
    await expect(drawn(root)).toEqual(['v-9']);
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith(
      state({ splits: [{ dir: 'v', at: 9 }], value: 59 }),
    );
  },
};

/**
 * `expectAreaFit` for the portrait room, which is taller than the story's window: the same checks
 * (nothing scrolls; every part inside the area; each control takes a real touch at its centre, at
 * the age mode's target and 12 px from the next; the content covers 60 % of the area, centred
 * within 8 px; readable), but each control is brought into the window before its touch, since the
 * browser's hit test sees only the window.
 */
async function expectPortraitFit(canvasElement: HTMLElement, fit: AreaFit) {
  const box = areaBox(canvasElement);
  await settledLayout();
  box.scrollTop = 0;
  box.scrollLeft = 0;
  await expect(box.scrollHeight, 'the area does not scroll down').toBeLessThanOrEqual(
    box.clientHeight + 1,
  );
  await expect(box.scrollWidth, 'the area does not scroll across').toBeLessThanOrEqual(
    box.clientWidth + 1,
  );
  const controls = Object.values(fit.controls).flat();
  const all = [...controls, ...(fit.parts ?? [])];
  const edges = () => {
    const inner = contentBox(box);
    const rects = all.map((el) => el.getBoundingClientRect());
    return {
      inner,
      left: Math.min(...rects.map((r) => r.left)),
      right: Math.max(...rects.map((r) => r.right)),
      top: Math.min(...rects.map((r) => r.top)),
      bottom: Math.max(...rects.map((r) => r.bottom)),
    };
  };
  const { inner, left, right, top, bottom } = edges();
  for (const el of all) {
    const name = el.getAttribute('aria-label') ?? el.getAttribute('class') ?? el.tagName;
    await expectInside(el.getBoundingClientRect(), inner, `${name} in the area`);
  }
  await expectControls(fit.story, fit.ageMode, fit.controls);
  const fill =
    ((right - left) * (bottom - top)) / ((inner.right - inner.left) * (inner.bottom - inner.top));
  await expect(
    fill,
    `content covers ${(fill * 100).toFixed(1)} % of the area`,
  ).toBeGreaterThanOrEqual(fit.minFill ?? 0.6);
  await expect(
    Math.abs(left - inner.left - (inner.right - right)),
    'centred left to right',
  ).toBeLessThanOrEqual(8);
  await expect(
    Math.abs(top - inner.top - (inner.bottom - bottom)),
    'centred top to bottom',
  ).toBeLessThanOrEqual(8);
  const root = box.querySelector('.ni-widget > *');
  if (root) await expectReadable(root, fit.ageMode);
  for (const el of controls) {
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    await expectHit(el);
  }
  box.scrollIntoView({ block: 'start', inline: 'nearest' });
  recordEvidence(box, { story: fit.story, fill_inner_pct: Math.round(fill * 100) });
}

const midX = (r: DOMRect) => (r.left + r.right) / 2;
const rectOf = (root: HTMLElement, sel: string) => q(root, sel).getBoundingClientRect();

/**
 * The portrait column: on the build step the region over the pad and the step's action on its own
 * row under the pad, centred under it; on the ask step the picture over the answer and Check on its
 * own row under it, centred, Back on Check's row to its left. Each part 12 px or more below the one
 * before; centring within 8 px.
 */
async function expectPortraitColumn(root: HTMLElement) {
  await expect(root).toHaveAttribute('data-portrait', 'true');
  if (root.dataset.step === 'build') {
    const board = rectOf(root, '.ni-atw__board');
    const panel = rectOf(root, '.ni-work');
    const action = rectOf(root, '.ni-atw__build .ni-steps');
    await expect(panel.top - board.bottom, 'the pad under the region').toBeGreaterThanOrEqual(12);
    await expect(action.top - panel.bottom, 'the action under the pad').toBeGreaterThanOrEqual(12);
    const off = Math.abs(midX(action) - midX(rectOf(root, '.ni-work__pad')));
    await expect(off, 'the action centred under the pad').toBeLessThanOrEqual(8);
    return;
  }
  const entry = rectOf(root, '.ni-entry, .ni-stepper');
  const check = stepButton(root, 'check').getBoundingClientRect();
  await expect(entry.top - rectOf(root, '.ni-ask__picture').bottom).toBeGreaterThanOrEqual(0);
  await expect(check.top - entry.bottom, 'Check under the answer').toBeGreaterThanOrEqual(12);
  await expect(Math.abs(midX(check) - midX(entry)), 'Check centred').toBeLessThanOrEqual(8);
  const back = stepButton(root, 'back')?.getBoundingClientRect();
  if (back) {
    await expect(back.top < check.bottom && back.bottom > check.top, "Back on Check's row").toBe(
      true,
    );
    await expect(check.left - back.right, 'Back left of Check').toBeGreaterThanOrEqual(12);
  }
}

/**
 * Portrait, K, the largest L to split (10 × 6, #267): stacked, every square 69 px (the room's
 * width, where the side-by-side layout left them under 40 px), every control at 80 px and 12 px
 * apart. By taps only (tap-only mode): a tap on the region moves the line cursor, "Line here" draws
 * it; Next; the ask step's picture over the pad and Check centred under it; 59 entered and sent.
 */
export const PortraitBoundDecomposeK: Story = {
  globals: { ageMode: 'k' },
  args: { config: boundDecompose },
  parameters: { ui: { tapOnly: true } },
  render: inPortrait,
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPortraitColumn(root);
    await expectTrueToUnit(root, 69);
    await expectPortraitFit(
      canvasElement,
      buildFit(root, 'k', 'area-tiles portrait decompose 10x6'),
    );
    // A tap near the line across after row 3 moves the cursor there; "Line here" draws it.
    const a = squareOf(root, 2, 4);
    await clickAt(a.left + a.width / 2, a.bottom - 3);
    await expect(cursorLine(root)).toBe('cursor-h-3');
    await press(root, 'cut');
    await expect(drawn(root)).toEqual(['h-3']);
    await goNext(root);
    await expectPortraitColumn(root);
    await expectTrueToUnit(root, 40);
    await expect(drawn(root)).toEqual(['h-3']);
    await enterNumber(root, 59);
    await expectPortraitFit(
      canvasElement,
      askFit(root, 'k', 'area-tiles portrait decompose ask 10x6'),
    );
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith(
      state({ splits: [{ dir: 'h', at: 3 }], value: 59 }),
    );
    await expect(steps(args)).not.toContain('drag:surface');
  },
};

/**
 * Portrait, grade 1+, the largest region to tile (10 × 6) in tap-only mode (#267): a finger that
 * moves across three squares lays one tile, where it lifts (no painting); a tap on that tile takes
 * it back; then every row filled from the pad; stacked and fitting at each stage, the squares one
 * size and never re-planned.
 */
export const PortraitBoundTileTapOnly: Story = {
  args: { config: boundTile },
  parameters: { ui: { tapOnly: true } },
  render: inPortrait,
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPortraitColumn(root);
    await expectTrueToUnit(root, 69);
    const size = squareOf(root, 0, 0).width;
    await touchDragBetween(surface(root), cellPoint(root, 1, 1), cellPoint(root, 1, 3));
    await expect(tiles(root)).toEqual(['1-3']);
    const p = cellPoint(root, 1, 3);
    await clickAt(p.x, p.y);
    await expect(tiles(root)).toEqual([]);
    // The tap left the square cursor where it landed (row 1); one up takes it to the top row.
    await expect(root.querySelector('[data-cursor]')?.getAttribute('data-cursor')).toBe('1-3');
    await press(root, 'up');
    await fillAll(root, 6);
    await expect(tiles(root)).toHaveLength(60);
    await expect(squareOf(root, 0, 0).width, 'no re-plan').toBe(size);
    await expectPortraitFit(
      canvasElement,
      buildFit(root, 'g1-up', 'area-tiles portrait tile 10x6'),
    );
    await goNext(root);
    await expectPortraitColumn(root);
    await enterNumber(root, 60);
    await expectPortraitFit(
      canvasElement,
      askFit(root, 'g1-up', 'area-tiles portrait tile ask 10x6'),
    );
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith(state({ tiles: '1'.repeat(60), value: 60 }));
    await expect(steps(args)).not.toContain('drag:surface');
  },
};

/**
 * Portrait, K, the largest region to read (10 × 10 with its side lengths, #267): the picture over
 * the pad, Check alone on its row, centred under the pad; squares at their floor or more.
 */
export const PortraitBoundReadK: Story = {
  globals: { ageMode: 'k' },
  args: { config: boundRead },
  render: inPortrait,
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPortraitColumn(root);
    await expectTrueToUnit(root, 26);
    await enterNumber(root, 100);
    await expectPortraitFit(canvasElement, askFit(root, 'k', 'area-tiles portrait read 10x10'));
    await userEvent.click(stepButton(root, 'check'));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 100 });
  },
};

const demoUnsupported: WidgetDemo = createDemoController({ strict: true });
/** An op area-tiles doesn't define throws UnsupportedWidgetOpError in development. */
export const DemoUnsupportedOp: Story = {
  args: { demo: demoUnsupported },
  play: async ({ canvasElement }) => {
    await findWidget(canvasElement, ROOT);
    await expect(demoUnsupported.play({ op: 'fill-group' })).rejects.toBeInstanceOf(
      UnsupportedWidgetOpError,
    );
  },
};

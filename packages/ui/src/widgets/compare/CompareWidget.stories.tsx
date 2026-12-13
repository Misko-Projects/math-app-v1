import {
  CHART_AXIS_STEPS_MAX,
  FRACTION_PARTS_MAX,
  type StimulusSpec,
  type WidgetConfig,
} from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import {
  expectBarCharts,
  expectFractionPictures,
  expectOneScale,
} from '../../test-support/pictureStory';
import {
  center,
  clearSpies,
  expectAreaCentred,
  expectTargetGaps,
  expectTargetSize,
  pointerDrag,
  spyAudio,
  waitForSettled,
} from '../../test-support/storyHelpers';
import {
  areaBox,
  contentBox,
  expectFill,
  expectFitsArea,
  expectHandClearOfOthers,
  expectNoScroll,
  expectPointerOn,
  expectRingClear,
  expectTraceOrdered,
  findWidget,
  inArea,
  noteMeasure,
  renderWidget,
  traceOf,
} from '../../test-support/widgetStory';
import { createDemoController, UnsupportedWidgetOpError, type WidgetDemo } from '../demo';
import type { ConfigFor } from '../types';
import type { WidgetHostProps } from '../WidgetHost';

/**
 * `compare` (03 §5.5): two framed sides and one question. Pick a side or "the same" (more,
 * fewer, longer, heavier), "the same" / "not the same", a symbol between the sides (`<` `=` `>`),
 * or yes / no for a statement. On the concrete tier with `allowMatchLines` the sets show as rows
 * and the child may pair objects with lines first (help, never the answer). Fixtures follow 03
 * §5.5 and the shared schema samples (`packages/shared/src/items.test.ts`).
 */

type Config = ConfigFor<'compare'>;

const fish = (count: number, layoutSeed: number): StimulusSpec => ({
  kind: 'objects',
  set: { count, sprite: 'fish', layout: 'line', layoutSeed },
});
const numeral = (v: number): StimulusSpec => ({
  kind: 'expression',
  expr: { tokens: [{ t: 'num', v }] },
});

/** CMP.01 (concrete): 5 fish or 7 fish, which has more? Match lines allowed. */
const matchMore: Config = {
  format: 'compare',
  left: fish(5, 1),
  right: fish(7, 2),
  ask: 'more',
  allowMatchLines: true,
};

/** CMP.01 (pictorial): a ten-frame and dice dots, which has fewer? */
const fewerPictures: Config = {
  format: 'compare',
  left: { kind: 'ten-frame', frames: 1, filled: [6] },
  right: { kind: 'dots', arrangement: 'dice', groups: [4] },
  ask: 'fewer',
  allowMatchLines: false,
};

/** CMP.05: spread out versus bunched, the same or not? */
const sameOrNot: Config = {
  format: 'compare',
  // ALG.05.t2 (compare.sets `ask: same`, K, concrete): two lines of the same sprite, match lines.
  left: { kind: 'objects', set: { count: 6, sprite: 'shell', layout: 'line', layoutSeed: 7 } },
  right: { kind: 'objects', set: { count: 6, sprite: 'shell', layout: 'line', layoutSeed: 3 } },
  ask: 'same-or-not',
  allowMatchLines: true,
};

/** CMP.08 / PV.02: place <, = or > between two numbers. */
const symbol: Config = {
  format: 'compare',
  left: numeral(17),
  right: numeral(21),
  ask: 'symbol',
  allowMatchLines: false,
};

/** ADD.10: is 3 + 4 = 7 true? */
const trueFalse: Config = {
  format: 'compare',
  left: {
    kind: 'expression',
    expr: {
      tokens: [
        { t: 'num', v: 3 },
        { t: 'op', v: '+' },
        { t: 'num', v: 4 },
      ],
    },
  },
  right: numeral(7),
  ask: 'true-false',
  allowMatchLines: false,
};

/** CMP.07: two marks on number lines, which is more? */
const numberLines: Config = {
  format: 'compare',
  left: {
    kind: 'number-line',
    min: 10,
    max: 20,
    ticksEvery: 1,
    labelsEvery: 5,
    marks: [{ at: 14, arrow: true }],
  },
  right: {
    kind: 'number-line',
    min: 10,
    max: 20,
    ticksEvery: 1,
    labelsEvery: 5,
    marks: [{ at: 17, arrow: true }],
  },
  ask: 'more',
  allowMatchLines: false,
};

// Real content shapes (what the K01 generators build: compare.sets, compare.numbers, mea.length,
// mea.massvolume, geo.identify, equality).

/** CMP.01.t1 (K, concrete): 10 fish or 9 fish, which has more? Match lines allowed. */
const matchTen: Config = {
  format: 'compare',
  left: fish(10, 4),
  right: fish(9, 5),
  ask: 'more',
  allowMatchLines: true,
};

/** CMP.05.t1 (K, concrete): spread out and drawn big versus bunched; match lines allowed. */
const matchConflict: Config = {
  format: 'compare',
  left: {
    kind: 'objects',
    set: { count: 6, sprite: 'shell', layout: 'line', sizeVaries: true, layoutSeed: 9 },
  },
  right: {
    kind: 'objects',
    set: { count: 8, sprite: 'shell', layout: 'array', rows: 2, layoutSeed: 2 },
  },
  ask: 'more',
  allowMatchLines: true,
};

/** CMP.07.t1 (K, concrete): two double ten-frames, no match lines. */
const tenFrames: Config = {
  format: 'compare',
  left: { kind: 'ten-frame', frames: 2, filled: [10, 7] },
  right: { kind: 'ten-frame', frames: 2, filled: [10, 9] },
  ask: 'more',
  allowMatchLines: false,
};

/** CMP.05.t3 (K, pictorial): ten dots drawn big and spread out versus nine bunched. */
const dotsConflict: Config = {
  format: 'compare',
  left: {
    kind: 'objects',
    set: { count: 9, sprite: 'dot', layout: 'line', sizeVaries: true, layoutSeed: 3 },
  },
  right: {
    kind: 'objects',
    set: { count: 10, sprite: 'dot', layout: 'array', rows: 2, layoutSeed: 4 },
  },
  ask: 'fewer',
  allowMatchLines: false,
};

/** MEA.16.t2 (K): one object a side, which is heavier? */
const heavier: Config = {
  format: 'compare',
  left: { kind: 'objects', set: { count: 1, sprite: 'feather', layout: 'line', layoutSeed: 1 } },
  right: { kind: 'objects', set: { count: 1, sprite: 'pumpkin', layout: 'line', layoutSeed: 1 } },
  ask: 'heavier',
  allowMatchLines: false,
};

/** MEA.01.t3 (K): two ruler strips on one scale, which is longer? */
const strip = (at: number): StimulusSpec => ({
  kind: 'number-line',
  min: 0,
  max: 11,
  ticksEvery: 1,
  labelsEvery: null,
  marks: [{ at, arrow: true }],
});
const longer: Config = {
  format: 'compare',
  left: strip(7),
  right: strip(10),
  ask: 'longer',
  allowMatchLines: false,
};

/** PV.02.t3 (G1): marks on 0–100 lines, which is less? */
const hundredLine = (at: number): StimulusSpec => ({
  kind: 'number-line',
  min: 0,
  max: 100,
  ticksEvery: 10,
  labelsEvery: 50,
  marks: [{ at, label: String(at), arrow: true }],
});
const hundredLines: Config = {
  format: 'compare',
  left: hundredLine(58),
  right: hundredLine(85),
  ask: 'fewer',
  allowMatchLines: false,
};

/** PV.02.t1 (G1): base-ten blocks, which is more? */
const blocks = (tens: number, ones: number): StimulusSpec => ({
  kind: 'base-ten',
  hundreds: 0,
  tens,
  ones,
});
const baseTen: Config = {
  format: 'compare',
  left: blocks(7, 6),
  right: blocks(9, 8),
  ask: 'more',
  allowMatchLines: false,
};

/** GEO.08.t3 (K): which shape has more corners? (Shapes are the kit's ShapeSetView, U05.) */
const shape = (kind: 'triangle' | 'square', sides: number): StimulusSpec => ({
  kind: 'shape',
  shapes: [
    {
      id: kind === 'triangle' ? 'left' : 'right',
      shape: kind,
      props: {
        sides,
        corners: sides,
        rightAngles: kind === 'square' ? 4 : 0,
        equalSides: true,
        parallelPairs: kind === 'square' ? 2 : 0,
        curved: false,
        closed: true,
        solid: false,
      },
      rotationDeg: 0,
      scale: 1,
      color: 'blue',
    },
  ],
});
const shapes: Config = {
  format: 'compare',
  left: shape('triangle', 3),
  right: shape('square', 4),
  ask: 'more',
  allowMatchLines: false,
};

/** Three-digit numbers, place a symbol. */
const symbolHundreds: Config = { ...symbol, left: numeral(105), right: numeral(150) };

/** CMP.08.t2 (G1): place a symbol between two marks on 0–20 lines. */
const markLine = (at: number): StimulusSpec => ({
  kind: 'number-line',
  min: 0,
  max: 20,
  ticksEvery: 1,
  labelsEvery: 5,
  marks: [{ at, label: String(at), arrow: true }],
});
const symbolLines: Config = {
  format: 'compare',
  left: markLine(13),
  right: markLine(9),
  ask: 'symbol',
  allowMatchLines: false,
};

const expr = (...tokens: (number | '+' | '-' | '=')[]): StimulusSpec => ({
  kind: 'expression',
  expr: {
    tokens: tokens.map((v) =>
      typeof v === 'number'
        ? ({ t: 'num', v } as const)
        : v === '='
          ? ({ t: 'rel', v: '=' } as const)
          : ({ t: 'op', v } as const),
    ),
  },
});

/** ADD.10.t4 (G1): a whole statement on the left, nothing on the right: true or not? */
const statement: Config = {
  format: 'compare',
  left: expr(6, '+', 7, '=', 3, '+', 10),
  right: { kind: 'none' },
  ask: 'true-false',
  allowMatchLines: false,
};

/** Expression against expression: which is more? */
const sums: Config = {
  format: 'compare',
  left: expr(8, '+', 5),
  right: expr(6, '+', 9),
  ask: 'more',
  allowMatchLines: false,
};

const meta = {
  title: 'Widgets/Compare',
  args: {
    config: fewerPictures as WidgetConfig,
    tier: 'pictorial',
    disabled: false,
    onResponse: fn(),
    onInteract: fn(),
  },
  parameters: { ui: { stage: 'centered' } },
  render: renderWidget,
  // Every story in a workshop area: the widget uses the room (its content covers ≥ 60 % of it).
  afterEach: async ({ canvasElement }) => {
    // The area card is centred in the stage on both axes (story harness, #92).
    await expectAreaCentred(canvasElement);
    const box = canvasElement.querySelector<HTMLElement>('.story-widget-area');
    const root = canvasElement.querySelector<HTMLElement>('.ni-cmp');
    if (!box || !root) return;
    await expectFill(box, [
      ...root.querySelectorAll('.ni-cmp__stage, .ni-cmp__rows, .ni-cmp__answer'),
    ]);
  },
} satisfies Meta<WidgetHostProps>;

export default meta;
type Story = StoryObj<typeof meta>;

const ROOT = '.ni-cmp';
const objects = (root: HTMLElement, side: 'left' | 'right') => [
  ...root.querySelectorAll<HTMLElement>(`.ni-cmp__row[data-side="${side}"] .ni-cmp__obj`),
];

/**
 * Concrete tier, K: pair fish across the rows (each tap speaks "fish"), lines join them; then pick
 * the bottom row ("this one") and check. Objects are K-sized and ≥ 12 px apart.
 */
export const MatchLinesK: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  globals: { ageMode: 'k' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  args: { config: matchMore, tier: 'concrete' },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    const left = objects(root, 'left');
    const right = objects(root, 'right');
    await expect(left).toHaveLength(5);
    await expect(right).toHaveLength(7);
    for (const o of [...left, ...right]) await expectTargetSize(o, 'k');
    await expectTargetGaps(left);
    await expectTargetGaps(right);
    await userEvent.click(left[0] as HTMLElement);
    await expect(audio.say).toHaveBeenCalledWith('ui.sprite.fish', undefined);
    await expect(left[0]).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(right[0] as HTMLElement);
    // Bottom row first also works.
    await userEvent.click(right[1] as HTMLElement);
    await userEvent.click(left[1] as HTMLElement);
    await waitFor(() => expect(root.querySelectorAll('.ni-cmp__line')).toHaveLength(2));
    const check = canvas.getByRole('button', { name: 'Check' });
    await expect(check).toBeDisabled();
    const picks = canvas.getAllByRole('button', { name: /^This one/ });
    // Measured exactly (no rounding): a K target, ≥ 80 px both ways.
    for (const p of picks) {
      const r = p.getBoundingClientRect();
      await expect(r.width).toBeGreaterThanOrEqual(80);
      await expect(r.height).toBeGreaterThanOrEqual(80);
    }
    await expect(picks).toHaveLength(2);
    for (const p of picks) await expectTargetSize(p, 'k');
    await userEvent.click(picks[1] as HTMLElement);
    await userEvent.click(check);
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'right' });
    const trace = traceOf(args.onInteract);
    await expect(trace.map((e) => `${e.t}:${e.target}`)).toEqual([
      'tap:left-obj-0',
      'tap:right-obj-0',
      'move:match-0-0',
      'tap:right-obj-1',
      'tap:left-obj-1',
      'move:match-1-1',
      'tap:right',
    ]);
    await expectTraceOrdered(trace);
  },
};

/** Pictorial, G1: tap the side with fewer (an ink ring and a check badge), then check. */
export const FewerPictorial: Story = {
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    const left = canvas.getByRole('button', { name: /^Left side/ });
    const right = canvas.getByRole('button', { name: /^Right side/ });
    const same = canvas.getByRole('button', { name: 'The same' });
    for (const b of [left, right, same]) await expectTargetSize(b, 'g1-up');
    await expectTargetGaps([left, right, same]);
    await userEvent.click(left);
    await userEvent.click(right);
    await expect(right).toHaveAttribute('aria-pressed', 'true');
    await expect(left).toHaveAttribute('aria-pressed', 'false');
    await expect(right.querySelector('.ni-pick__badge')).not.toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'right' });
    await expect(traceOf(args.onInteract).map((e) => e.target)).toEqual(['left', 'right']);
  },
};

/** "The same" answers `same` for a side question. */
export const SameAnswer: Story = {
  args: { config: { ...fewerPictures, right: { kind: 'dots', arrangement: 'dice', groups: [6] } } },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    await userEvent.click(canvas.getByRole('button', { name: 'The same' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'same' });
  },
};

/** K: the same, or not the same? Icon cards only (= and ≠), spoken labels. */
export const SameOrNotK: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  globals: { ageMode: 'k' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  args: { config: sameOrNot, tier: 'concrete' },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    // The sets are rows to match (the real ALG.05.t2 item): tidy lines, one cell, no side picks.
    await expect(root).toHaveAttribute('data-mode', 'match');
    await expect(canvas.queryByRole('button', { name: /^Left side/ })).toBeNull();
    const same = canvas.getByRole('button', { name: 'The same' });
    const notSame = canvas.getByRole('button', { name: 'Not the same' });
    await expect(root.querySelector('.ni-cmp__caption')).toBeNull();
    for (const b of [same, notSame]) await expectTargetSize(b, 'k');
    await expectTargetGaps([same, notSame]);
    await userEvent.click(notSame);
    await expect(audio.say).toHaveBeenCalledWith('ui.compare.not-same', undefined);
    await userEvent.click(same);
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'same' });
  },
};

/** Abstract, G1: tap a symbol and it goes into the gap between the numbers. */
export const SymbolTap: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  args: { config: symbol, tier: 'abstract' },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    const tiles = ['Less than', 'Equal to', 'Greater than'].map((n) =>
      canvas.getByRole('button', { name: n }),
    );
    for (const tile of tiles) await expectTargetSize(tile, 'g1-up');
    await expectTargetGaps(tiles);
    await userEvent.click(tiles[2] as HTMLElement);
    await userEvent.click(tiles[0] as HTMLElement);
    await expect(audio.say).toHaveBeenCalledWith('ui.compare.less', undefined);
    await waitFor(() =>
      expect(root.querySelector('.ni-cmp__gap')).toHaveAttribute('data-filled', 'true'),
    );
    await expect(root.querySelector('.ni-cmp__placed [data-glyph="lt"]')).not.toBeNull();
    await expect(canvas.getByRole('button', { name: 'Less than' })).toHaveAttribute(
      'data-chosen',
      'true',
    );
    // The committed symbol is announced (pressed); the others are not.
    await expect(canvas.getByRole('button', { name: 'Less than' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    for (const name of ['Equal to', 'Greater than']) {
      await expect(canvas.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false');
    }
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: '<' });
    await expect(traceOf(args.onInteract).map((e) => `${e.t}:${e.target}`)).toEqual([
      'tap:>',
      'tap:<',
    ]);
  },
};

/** Drag a symbol into the gap with the mouse, then another with a finger (touch). */
export const SymbolDrag: Story = {
  args: { config: symbol, tier: 'abstract' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    const pad = root.querySelector('.ni-cmp__pad') as HTMLElement;
    await pointerDrag(canvas.getByRole('button', { name: 'Greater than' }), center(pad), 'mouse');
    await waitFor(() =>
      expect(root.querySelector('.ni-cmp__placed [data-glyph="gt"]')).not.toBeNull(),
    );
    await pointerDrag(canvas.getByRole('button', { name: 'Less than' }), center(pad), 'touch');
    await waitFor(() =>
      expect(root.querySelector('.ni-cmp__placed [data-glyph="lt"]')).not.toBeNull(),
    );
    // A drop away from the gap changes nothing.
    await pointerDrag(canvas.getByRole('button', { name: 'Equal to' }), { x: 10, y: 10 }, 'mouse');
    await expect(root.querySelector('.ni-cmp__placed [data-glyph="lt"]')).not.toBeNull();
    await expect(canvas.getByRole('button', { name: 'Less than' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(canvas.getByRole('button', { name: 'Equal to' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: '<' });
    await expect(traceOf(args.onInteract).map((e) => `${e.t}:${e.target}`)).toEqual([
      'drag:>',
      'drop:gap',
      'drag:<',
      'drop:gap',
      'drag:=',
      'drop:none',
    ]);
  },
};

/** Keyboard (06 §7): Enter on a symbol places it; Enter on check answers. */
export const SymbolKeyboard: Story = {
  args: { config: symbol, tier: 'abstract' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    // Check before any symbol sends nothing and does not start the 400 ms window.
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }), {
      pointerEventsCheck: 0,
    });
    await expect(args.onResponse).not.toHaveBeenCalled();
    canvas.getByRole('button', { name: 'Less than' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('button', { name: 'Equal to' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(root.querySelector('.ni-cmp__placed [data-glyph="eq"]')).not.toBeNull(),
    );
    await expect(canvas.getByRole('button', { name: 'Equal to' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const check = canvas.getByRole('button', { name: 'Check' });
    check.focus();
    // A double Enter and a Check tap inside 400 ms answer once (06 §4).
    await userEvent.keyboard('{Enter}{Enter}');
    await userEvent.click(check);
    await expect(args.onInteract).toHaveBeenCalled();
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: '=' });
  },
};

/** Keyboard on a side question: Tab to a side, Space picks it, Tab on to check. */
export const SidesKeyboard: Story = {
  args: { config: numberLines, tier: 'pictorial' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    canvas.getByRole('button', { name: /^Left side/ }).focus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: /^Right side/ })).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(canvas.getByRole('button', { name: /^Right side/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.tab();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Check' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'right' });
  },
};

/**
 * Tapping operands speaks them (06 §5) and never answers: the numbers of a symbol question (each
 * side a button that only speaks), and a side pick names its objects.
 */
export const OperandSpeechK: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { audio: spyAudio() } },
  args: { config: symbolHundreds, tier: 'abstract' },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    const left = canvas.getByRole('button', { name: 'Left side: 105' });
    const right = canvas.getByRole('button', { name: 'Right side: 150' });
    for (const b of [left, right]) await expectTargetSize(b, 'k');
    await userEvent.click(left);
    await expect(audio.sayPhrases).toHaveBeenCalledWith([{ number: 105 }]);
    await userEvent.click(right);
    await expect(audio.sayPhrases).toHaveBeenCalledWith([{ number: 150 }]);
    // Speaking is all: nothing is chosen, Check stays off, the trace has the taps.
    await expect(root.querySelector('.ni-cmp__placed')).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Check' })).toBeDisabled();
    await expect(traceOf(args.onInteract).map((e) => `${e.t}:${e.target}`)).toEqual([
      'tap:side-left',
      'tap:side-right',
    ]);
    // The symbol tiles still answer.
    await userEvent.click(canvas.getByRole('button', { name: 'Less than' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: '<' });
  },
};

/** Same or not (K): an objects side is a button that names its objects; it never answers. */
export const OperandObjectsK: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { audio: spyAudio() } },
  // At the 960 × 600 minimum the rows don't fit: the sides are pictures that only speak.
  args: { config: sameOrNot, tier: 'concrete' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    await expect(root).toHaveAttribute('data-mode', 'sides');
    await expectCompareFits(canvasElement, root, 'k');
    await userEvent.click(canvas.getByRole('button', { name: 'Left side: Shell' }));
    await expect(audio.say).toHaveBeenCalledWith('ui.sprite.shell', undefined);
    await expect(canvas.getByRole('button', { name: 'Check' })).toBeDisabled();
    await expect(traceOf(args.onInteract).map((e) => e.target)).toEqual(['side-left']);
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

/**
 * A number-line side speaks only a labelled mark: an unlabelled mark's value is what the child is
 * asked to read, so tapping that side picks it and says nothing; a labelled mark speaks its number.
 */
export const LineSidesSpeechK: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { audio: spyAudio() } },
  args: { config: numberLines, tier: 'pictorial' },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const left = within(root).getByRole('button', { name: /^Left side/ });
    await userEvent.click(left);
    await expect(left).toHaveAttribute('aria-pressed', 'true');
    await expect(audio.say).not.toHaveBeenCalled();
    await expect(audio.sayPhrases).not.toHaveBeenCalled();
    await expect(audio.sayText).not.toHaveBeenCalled();
  },
};

/** A labelled mark (0–100 lines) speaks its number when its side is tapped. */
export const LabelledLineSpeechK: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  args: { config: hundredLines, tier: 'pictorial' },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await userEvent.click(within(root).getByRole('button', { name: 'Left side: 58' }));
    await expect(audio.sayPhrases).toHaveBeenCalledWith([{ number: 58 }]);
  },
};

/** Tapping a side that is a number speaks it (06 §5). */
export const NumeralSidesK: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  args: { config: { ...symbol, ask: 'more' }, tier: 'abstract' },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    await userEvent.click(canvas.getByRole('button', { name: 'Right side: 21' }));
    await expect(audio.sayPhrases).toHaveBeenCalledWith([{ number: 21 }]);
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'right' });
  },
};

/** A decimal side as the DEC.03.t2 item writes it (`places` keeps a trailing zero: 0.50). */
const decimal = (v: number, places: 1 | 2): StimulusSpec => ({
  kind: 'expression',
  expr: { tokens: [{ t: 'num', v, places }] },
});
const decimalPair: Config = { ...symbol, left: decimal(0.5, 1), right: decimal(0.25, 2) };
const decimalEqual: Config = { ...symbol, left: decimal(0.5, 1), right: decimal(0.5, 2) };

/**
 * DEC.03.t2 (#17 slice 7c): 0.5 ? 0.25. Each side is named as written and read as a fraction
 * ("five tenths", "twenty-five hundredths"), never "zero point five"; the symbol keys keep their size.
 */
export const DecimalSides: Story = {
  render: inArea('tablet'),
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  args: { config: decimalPair, tier: 'abstract' },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    const nums = [...root.querySelectorAll('.ni-expr__num')].map((n) => n.textContent);
    await expect(nums).toEqual(['0.5', '0.25']);
    await userEvent.click(canvas.getByRole('button', { name: 'Left side: 0.5' }));
    await expect(audio.say).toHaveBeenCalledWith('ui.widget.dec.1', { v: 50 });
    await userEvent.click(canvas.getByRole('button', { name: 'Right side: 0.25' }));
    await expect(audio.say).toHaveBeenCalledWith('ui.widget.dec.2', { v: 25 });
    await expect(audio.sayPhrases).not.toHaveBeenCalled();
    const tiles = ['Less than', 'Equal to', 'Greater than'].map((n) =>
      canvas.getByRole('button', { name: n }),
    );
    for (const tile of tiles) await expectTargetSize(tile, 'g1-up');
    await userEvent.click(tiles[2] as HTMLElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: '>' });
  },
};

/**
 * DEC.03.t2, the equal pair: 0.5 ? 0.50. The trailing zero is drawn; the two sides are named and
 * spoken differently ("five tenths", "fifty hundredths"), so the speech never gives "=" away; the
 * "=" key is at least 64 px each way.
 */
export const DecimalEqual: Story = {
  render: inArea('tablet'),
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  args: { config: decimalEqual, tier: 'abstract' },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    const nums = [...root.querySelectorAll('.ni-expr__num')].map((n) => n.textContent);
    await expect(nums).toEqual(['0.5', '0.50']);
    await userEvent.click(canvas.getByRole('button', { name: 'Left side: 0.5' }));
    await expect(audio.say).toHaveBeenLastCalledWith('ui.widget.dec.1', { v: 50 });
    await userEvent.click(canvas.getByRole('button', { name: 'Right side: 0.50' }));
    await expect(audio.say).toHaveBeenLastCalledWith('ui.widget.dec.2', { v: 50 });
    const eq = canvas.getByRole('button', { name: 'Equal to' });
    const r = eq.getBoundingClientRect();
    await expect(r.width).toBeGreaterThanOrEqual(64);
    await expect(r.height).toBeGreaterThanOrEqual(64);
    await userEvent.click(eq);
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: '=' });
  },
};

/**
 * True or not? 3 + 4 = 7: yes (thumb up) or no (thumb down), with text labels from G1. The
 * thumbs never repeat the Check button's tick.
 */
export const TrueFalse: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  args: { config: trueFalse, tier: 'abstract' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    await expect(root.querySelector('.ni-cmp__relation [data-glyph="eq"]')).not.toBeNull();
    const yes = canvas.getByRole('button', { name: 'Yes' });
    const no = canvas.getByRole('button', { name: 'No' });
    await expect(yes).toHaveTextContent('Yes');
    await expect(yes.querySelector('[data-glyph="thumb-up"]')).not.toBeNull();
    await expect(no.querySelector('[data-glyph="thumb-down"]')).not.toBeNull();
    await expectTargetGaps([yes, no]);
    await userEvent.click(no);
    await userEvent.click(yes);
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'true' });
  },
};

/** `disabled`: nothing responds. */
export const Disabled: Story = {
  args: { disabled: true, config: symbol, tier: 'abstract' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    await userEvent.click(canvas.getByRole('button', { name: 'Less than' }), {
      pointerEventsCheck: 0,
    });
    await expect(root.querySelector('.ni-cmp__placed')).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Check' })).toBeDisabled();
    await expect(args.onInteract).not.toHaveBeenCalled();
  },
};

const demoController: WidgetDemo = createDemoController({ strict: true });

/**
 * Demo mode (03 §6.3): the guide points at each row, draws a match line, picks the answer. While the
 * host keeps input off, an invite shows nothing (the child can't act yet).
 */
export const DemoMode: Story = {
  globals: { ageMode: 'k' },
  args: { disabled: true, config: matchMore, tier: 'concrete', demo: demoController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await demoController.play({ op: 'highlight', args: { side: 'left' } });
    await demoController.play({ op: 'match', args: { left: 0, right: 0 } });
    await waitFor(() => expect(root.querySelectorAll('.ni-cmp__line')).toHaveLength(1));
    await demoController.play({ op: 'answer', args: { id: 'right' } });
    await expect(
      within(root).getAllByRole('button', { name: /^This one/ })[1] as HTMLElement,
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(demoController.play({ op: 'drag' })).rejects.toBeInstanceOf(
      UnsupportedWidgetOpError,
    );
    demoController.invite({ op: 'match', args: { left: 1, right: 1 } });
    await new Promise((r) => setTimeout(r, 100));
    await expect(root.querySelector('.ni-invite')).toBeNull();
    await expect(root.querySelector('.ni-hand')).toBeNull();
  },
};

const symbolController: WidgetDemo = createDemoController({ strict: true });

/** Demo: the guide slides `<` from its tile into the gap. */
export const DemoPlaceSymbol: Story = {
  args: { disabled: true, config: symbol, tier: 'abstract', demo: symbolController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await symbolController.play({ op: 'place-symbol', args: { symbol: '<' } });
    await expect(root.querySelector('.ni-cmp__placed [data-glyph="lt"]')).not.toBeNull();
    await expect(root.querySelector('.ni-cmp__flight')).toBeNull();
  },
};

/** Every target a child can use: picks, choices, symbols, objects, the gap, check. */
const targets = (root: HTMLElement) => [
  ...root.querySelectorAll<HTMLElement>(
    '.ni-pick, .ni-cmp__obj, .ni-cmp__operand, .ni-cmp__pad, .ni-cmp__check .ni-btn',
  ),
];

/** ONE ring, on `el`; the guide's fingertip on it at rest; the ring ≥ 12 px clear of every other target. */
async function expectInviteOn(root: HTMLElement, el: HTMLElement) {
  await waitFor(() => expect(el).toHaveClass('ni-invite'));
  await expect(root.querySelectorAll('.ni-invite')).toHaveLength(1);
  await waitFor(() => expect(root.querySelectorAll('.ni-hand')).toHaveLength(1));
  await waitForSettled(el);
  await new Promise((r) => requestAnimationFrame(r));
  await expectPointerOn(root.querySelector('.ni-hand') as HTMLElement, el, root);
  await expectRingClear(
    el,
    targets(root).filter((t) => t !== el),
  );
  // The guide's hand covers no other control: ≥ 12 px from each, off every glyph.
  await expectHandClearOfOthers(root, el);
}

const noInvite = async (root: HTMLElement) => {
  await waitFor(() => expect(root.querySelector('.ni-invite')).toBeNull());
  await expect(root.querySelector('.ni-hand')).toBeNull();
};

const obj = (root: HTMLElement, id: string) =>
  [...root.querySelectorAll<HTMLElement>('[data-obj]')].find(
    (el) => el.dataset.obj === id,
  ) as HTMLElement;

const matchInvite: WidgetDemo = createDemoController({ strict: true });

/**
 * The child's turn (03 §6.3), `match {left, right}` in match mode: the ring and the guide's hand on the
 * left object; once the child taps it, on the right one; once they are joined (a straight line:
 * object 1 above object 1), nothing. The demo matches left to right from pair 1 (then pair 2), as
 * one-to-one matching goes. `answer {id: same}` rings "the same"; the faded example then
 * moves on to `highlight {side}`: the ring and the hand on the bottom row's "this one" card, where
 * the story ends (nothing picked yet, one ring).
 */
export const InviteMatchK: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  globals: { ageMode: 'k' },
  args: { config: matchMore, tier: 'concrete', demo: matchInvite },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(root).toHaveAttribute('data-mode', 'match');
    await waitForSettled(root);
    // The layout before any invite: every invite below leaves it exactly as it is.
    const before = layoutOf(root);
    // One-to-one matching, left to right: the demo starts at pair 1 (object 1 above object 1),
    // then pair 2, as a child would.
    for (const [k, pair] of [0, 1].entries()) {
      matchInvite.invite({ op: 'match', args: { left: pair, right: pair } });
      await expectInviteOn(root, obj(root, `left-obj-${pair}`));
      await userEvent.click(obj(root, `left-obj-${pair}`));
      await expectInviteOn(root, obj(root, `right-obj-${pair}`));
      await userEvent.click(obj(root, `right-obj-${pair}`));
      await waitFor(() => expect(root.querySelectorAll('.ni-cmp__line')).toHaveLength(k + 1));
      await noInvite(root);
    }
    // The lines run in pair order from pair 1: line i joins object i to object i, straight down,
    // each right of the one before.
    const lines = [...root.querySelectorAll<SVGLineElement>('.ni-cmp__line line')];
    await expect(lines.map((l) => l.closest('.ni-cmp__line')?.getAttribute('data-pair'))).toEqual([
      '0-0',
      '1-1',
    ]);
    for (const [i, l] of lines.entries()) {
      const at = (id: string) => {
        const r = obj(root, id).getBoundingClientRect();
        const rows = (root.querySelector('.ni-cmp__rows') as HTMLElement).getBoundingClientRect();
        return r.left + r.width / 2 - rows.left;
      };
      await expect(Number(l.getAttribute('x1'))).toBeCloseTo(at(`left-obj-${i}`), 0);
      await expect(Number(l.getAttribute('x2'))).toBeCloseTo(at(`right-obj-${i}`), 0);
    }
    matchInvite.invite({ op: 'answer', args: { id: 'same' } });
    await expectInviteOn(root, within(root).getByRole('button', { name: 'The same' }));
    matchInvite.invite({ op: 'highlight', args: { side: 'right' } });
    const picks = within(root).getAllByRole('button', { name: /^This one/ });
    await expectInviteOn(root, picks[1] as HTMLElement);
    await expect(root.querySelector('[aria-pressed="true"]')).toBeNull();
    // The invite on the bottom row's "this one" moved nothing (the guide's hand uses room the layout
    // already has), and the hand stays ≥ 12 px inside the panel.
    await expectSameLayout(before, layoutOf(root));
    await expectHandInsideArea(canvasElement, root);
    // End on what the child sees: the one invite (no leftover focus ring from the taps).
    (document.activeElement as HTMLElement | null)?.blur();
    await expect(args.onResponse).not.toHaveBeenCalled();
  },
};

const sideInvite: WidgetDemo = createDemoController({ strict: true });

/**
 * Side questions on pictures: `highlight {side}` and `answer {id}` ring the side card; a question
 * where the sides are not targets (same or not) gets no side cue.
 */
export const InviteSides: Story = {
  args: { config: numberLines, tier: 'pictorial', demo: sideInvite },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    sideInvite.invite({ op: 'highlight', args: { side: 'left' } });
    await expectInviteOn(root, within(root).getByRole('button', { name: /^Left side/ }));
    sideInvite.invite({ op: 'answer', args: { id: 'right' } });
    await expectInviteOn(root, within(root).getByRole('button', { name: /^Right side/ }));
    // A match invite has no object targets here (pictures): no cue.
    sideInvite.invite({ op: 'match', args: { left: 0, right: 0 } });
    await noInvite(root);
    // Following an invite ends it: the side picked, no ring left.
    sideInvite.invite({ op: 'answer', args: { id: 'right' } });
    await expectInviteOn(root, within(root).getByRole('button', { name: /^Right side/ }));
    await userEvent.click(within(root).getByRole('button', { name: /^Right side/ }));
    await noInvite(root);
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

const sameInvite: WidgetDemo = createDemoController({ strict: true });

/** Same or not: a side is never a target, so `highlight {side}` shows nothing. */
export const InviteSameOrNotK: Story = {
  globals: { ageMode: 'k' },
  args: { config: sameOrNot, demo: sameInvite },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    sameInvite.invite({ op: 'answer', args: { id: 'not-same' } });
    await expectInviteOn(root, within(root).getByRole('button', { name: 'Not the same' }));
    sameInvite.invite({ op: 'highlight', args: { side: 'left' } });
    await noInvite(root);
  },
};

const symbolInvite: WidgetDemo = createDemoController({ strict: true });

/** `place-symbol {symbol}` and `answer {id}` ring that symbol tile. */
export const InviteSymbol: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  args: { config: symbol, tier: 'abstract', demo: symbolInvite },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await waitForSettled(root);
    const before = layoutOf(root);
    symbolInvite.invite({ op: 'place-symbol', args: { symbol: '=' } });
    await expectInviteOn(root, within(root).getByRole('button', { name: 'Equal to' }));
    symbolInvite.invite({ op: 'answer', args: { id: '<' } });
    await expectInviteOn(root, within(root).getByRole('button', { name: 'Less than' }));
    // The guide's hand under the bottom row uses room the layout holds for it: nothing moved, and the
    // hand stays ≥ 12 px inside the panel's border.
    await expectSameLayout(before, layoutOf(root));
    await expectHandInsideArea(canvasElement, root);
    // The invite is the child's turn: one ring and the guide's hand, nothing chosen, the gap empty.
    for (const name of ['Less than', 'Equal to', 'Greater than']) {
      await expect(within(root).getByRole('button', { name })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    }
    await expect(root.querySelector('.ni-pick__badge')).toBeNull();
    await expect(root.querySelector('.ni-cmp__placed')).toBeNull();
    await expect(root.querySelector('.ni-cmp__gap')).not.toHaveAttribute('data-filled');
  },
};

const reducedController: WidgetDemo = createDemoController({ strict: true });

/** Reduced motion: ops are instant state changes. */
export const DemoReducedMotion: Story = {
  globals: { motion: 'reduced' },
  args: { disabled: true, config: symbol, tier: 'abstract', demo: reducedController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const started = performance.now();
    await reducedController.play({ op: 'place-symbol', args: { symbol: '>' } });
    await reducedController.play({ op: 'answer', args: { id: '=' } });
    await expect(performance.now() - started).toBeLessThan(500);
    await expect(root.querySelector('.ni-cmp__placed [data-glyph="eq"]')).not.toBeNull();
  },
};

// ---------- real content shapes ----------

/** Every side picture sits inside its side's frame. */
async function expectPicturesInside(root: HTMLElement) {
  for (const side of root.querySelectorAll<HTMLElement>('.ni-cmp__side')) {
    const frame = (side.querySelector('.ni-cmp__tray') as HTMLElement).getBoundingClientRect();
    const pic = (
      side.querySelector('.ni-fitpic, .ni-cmp__strip') as HTMLElement
    ).getBoundingClientRect();
    await expect(pic.left).toBeGreaterThanOrEqual(frame.left);
    await expect(pic.right).toBeLessThanOrEqual(frame.right + 0.5);
    await expect(pic.top).toBeGreaterThanOrEqual(frame.top);
    await expect(pic.bottom).toBeLessThanOrEqual(frame.bottom + 0.5);
  }
}

/** CMP.05.t1 (K, concrete): match rows keep the picture's look (big and spread versus bunched). */
export const MatchConflictK: Story = {
  globals: { ageMode: 'k' },
  args: { config: matchConflict, tier: 'concrete' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(root).toHaveAttribute('data-mode', 'match');
    const all = [...root.querySelectorAll<HTMLElement>('.ni-cmp__obj')];
    await expect(all).toHaveLength(14);
    for (const o of all) await expectTargetSize(o, 'k');
    await expectTargetGaps(all);
  },
};

/** CMP.07.t1 (K, concrete): two double ten-frames, sides to pick. */
export const TenFramesK: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  globals: { ageMode: 'k' },
  args: { config: tenFrames, tier: 'concrete' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(root).toHaveAttribute('data-mode', 'sides');
    await expectPicturesInside(root);
    // Both sides share one cell: the frames are the same size.
    const frames = [...root.querySelectorAll<HTMLElement>('.ni-objects__frame')];
    await expect(frames).toHaveLength(4);
    const w = frames.map((f) => Math.round(f.getBoundingClientRect().width));
    await expect(new Set(w).size).toBe(1);
    await userEvent.click(within(root).getByRole('button', { name: /^Right side/ }));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'right' });
  },
};

/** CMP.05.t3 (K): the bigger-looking side has fewer; both drawn on one cell. */
export const DotsConflictK: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  globals: { ageMode: 'k' },
  args: { config: dotsConflict, tier: 'pictorial' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPicturesInside(root);
    const cells = [...root.querySelectorAll<HTMLElement>('.ni-objects')].map((o) =>
      getComputedStyle(o).getPropertyValue('--cell'),
    );
    await expect(new Set(cells).size).toBe(1);
    // The conflict cue is deliberate: every dot of the big-looking side (9, left) is larger than
    // every dot of the bunched side (10, right), and the big side's dots are spread wider.
    const dots = (side: 'left' | 'right') =>
      [...root.querySelectorAll(`.ni-cmp__side[data-side="${side}"] .ni-objects__item`)].map((d) =>
        d.getBoundingClientRect(),
      );
    const big = dots('left');
    const small = dots('right');
    await expect(big).toHaveLength(9);
    await expect(small).toHaveLength(10);
    await expect(Math.min(...big.map((d) => d.width))).toBeGreaterThan(
      Math.max(...small.map((d) => d.width)),
    );
    const gap = (ds: DOMRect[]) => (ds[1]?.left ?? 0) - (ds[0]?.right ?? 0);
    await expect(gap(big)).toBeGreaterThan(gap(small));
  },
};

/** MEA.16.t2 (K): heavier, one object a side. */
export const HeavierK: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  globals: { ageMode: 'k' },
  args: { config: heavier, tier: 'pictorial' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPicturesInside(root);
    await userEvent.click(within(root).getByRole('button', { name: /^Right side/ }));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'right' });
  },
};

/** MEA.01.t3 (K): two ruler strips, which is longer? */
export const LongerK: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  globals: { ageMode: 'k' },
  args: { config: longer, tier: 'pictorial' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPicturesInside(root);
    // Two strips one above the other, from one start, on one scale: lengths in proportion.
    await expect(root.getAttribute('data-arrange')).toMatch(/^stack/);
    const ribbon = (side: 'left' | 'right') =>
      (
        root.querySelector(`.ni-cmp__side[data-side="${side}"] .ni-cmp__ribbon rect`) as Element
      ).getBoundingClientRect();
    const a = ribbon('left');
    const b = ribbon('right');
    await expect(Math.abs(a.left - b.left)).toBeLessThan(1);
    await expect(a.width / b.width).toBeCloseTo(7 / 10, 2);
    // ONE ruler under both strips (0–11: all 12 ticks), its 0 exactly under the ribbons' start.
    await expect(root.querySelectorAll('.ni-cmp__ruler')).toHaveLength(1);
    await expect(root.querySelectorAll('.ni-cmp__side .ni-numberline__tick')).toHaveLength(0);
    const ticks = [...root.querySelectorAll('.ni-cmp__ruler .ni-numberline__tick')];
    await expect(ticks).toHaveLength(12);
    const zero = ticks[0]?.getBoundingClientRect() as DOMRect;
    await expect(Math.abs(zero.left + zero.width / 2 - a.left)).toBeLessThan(1.5);
    const ruler = (root.querySelector('.ni-cmp__ruler') as HTMLElement).getBoundingClientRect();
    await expect(ruler.top).toBeGreaterThan(Math.max(a.bottom, b.bottom));
    // The roomy tablet area is used: broad ribbons, and the drawn content (strip cards down to
    // the ruler's ticks) covers ≥ 60 % of the area's height and is centred in it within 8 px,
    // with the hand's room still under it.
    await expect(a.height).toBeGreaterThanOrEqual(40);
    const inner = contentBox(areaBox(canvasElement));
    const cards = [...root.querySelectorAll('.ni-cmp__side')].map((c) => c.getBoundingClientRect());
    const top = Math.min(...cards.map((r) => r.top));
    const bottom = Math.max(...ticks.map((t) => t.getBoundingClientRect().bottom));
    await expect((bottom - top) / (inner.bottom - inner.top)).toBeGreaterThanOrEqual(0.6);
    await expect(Math.abs(top - inner.top - (inner.bottom - bottom)) / 2).toBeLessThanOrEqual(8);
    await expect(inner.bottom - bottom).toBeGreaterThanOrEqual(51);
  },
};

/** A ribbon's drawn box, and the centre of the shared ruler's tick for `value`. */
const ribbonBox = (root: HTMLElement, side: 'left' | 'right') =>
  (
    root.querySelector(`.ni-cmp__side[data-side="${side}"] .ni-cmp__ribbon rect`) as Element
  ).getBoundingClientRect();
const rulerTick = (root: HTMLElement, value: number) => {
  const tick = [
    ...root.querySelectorAll<SVGLineElement>('.ni-cmp__ruler .ni-numberline__tick'),
  ].find((t) => Number(t.dataset.at) === value) as SVGLineElement;
  const r = tick.getBoundingClientRect();
  return r.left + r.width / 2;
};

const longerInvite: WidgetDemo = createDemoController({ strict: true });

/**
 * MEA.01.t3 (K) at the 960 × 600 minimum (852 × 319): two ribbons stacked over their one ruler,
 * the answers beside them. The rows keep the plain gap (the hand's room is kept once, below the
 * stage; the guide points at a ribbon from its right), so both strip cards keep the K target, the whole
 * ruler shows and nothing scrolls. Then the invite on each strip and on "the same": one ring, the
 * hand ≥ 12 px from every other control and off the ribbons and the ruler.
 */
export const LongerKMin: Story = {
  globals: { ageMode: 'k' },
  args: { config: longer, tier: 'pictorial', demo: longerInvite },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(root).toHaveAttribute('data-arrange', 'stack-beside');
    await expect(root).toHaveAttribute('data-answers', 'column');
    await expectCompareFits(canvasElement, root, 'k');
    for (const side of ['Left side', 'Right side']) {
      const r = within(root).getByRole('button', { name: side }).getBoundingClientRect();
      await expect(r.width).toBeGreaterThanOrEqual(80);
      await expect(r.height).toBeGreaterThanOrEqual(80);
    }
    // The whole ruler and the answers inside the area's content box.
    const inner = contentBox(areaBox(canvasElement));
    for (const el of [
      root.querySelector('.ni-cmp__ruler svg') as Element,
      root.querySelector('.ni-cmp__answer') as Element,
    ]) {
      const r = el.getBoundingClientRect();
      await expect(r.top).toBeGreaterThanOrEqual(inner.top - 0.5);
      await expect(r.bottom).toBeLessThanOrEqual(inner.bottom + 0.5);
      await expect(r.left).toBeGreaterThanOrEqual(inner.left - 0.5);
      await expect(r.right).toBeLessThanOrEqual(inner.right + 0.5);
    }
    // Ribbon ends on their ruler ticks (7 and 10).
    await expect(Math.abs(ribbonBox(root, 'left').right - rulerTick(root, 7))).toBeLessThan(1);
    await expect(Math.abs(ribbonBox(root, 'right').right - rulerTick(root, 10))).toBeLessThan(1);
    longerInvite.invite({ op: 'highlight', args: { side: 'left' } });
    await expectInviteOn(root, within(root).getByRole('button', { name: /^Left side/ }));
    longerInvite.invite({ op: 'highlight', args: { side: 'right' } });
    await expectInviteOn(root, within(root).getByRole('button', { name: /^Right side/ }));
    longerInvite.invite({ op: 'answer', args: { id: 'same' } });
    await expectInviteOn(root, within(root).getByRole('button', { name: 'The same' }));
    await expectNoScroll(areaBox(canvasElement));
  },
};

/**
 * Two rulers of different ranges (8 on 0–10, 10 on 0–20): ONE ruler spans both (0–20) and both
 * ribbons are drawn on its scale, so the right ribbon is the longer one and each ribbon ends on
 * the ruler's tick for its own value.
 */
export const LongerDifferentRanges: Story = {
  globals: { ageMode: 'k' },
  args: {
    config: {
      ...longer,
      left: { ...(strip(8) as Extract<StimulusSpec, { kind: 'number-line' }>), max: 10 },
      right: { ...(strip(10) as Extract<StimulusSpec, { kind: 'number-line' }>), max: 20 },
    },
    tier: 'pictorial',
  },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectCompareFits(canvasElement, root, 'k');
    await expect(root.querySelectorAll('.ni-cmp__ruler')).toHaveLength(1);
    const ticks = [...root.querySelectorAll<SVGLineElement>('.ni-cmp__ruler .ni-numberline__tick')];
    await expect(ticks.map((t) => Number(t.dataset.at))).toEqual(
      Array.from({ length: 21 }, (_, i) => i),
    );
    const a = ribbonBox(root, 'left');
    const b = ribbonBox(root, 'right');
    await expect(b.width).toBeGreaterThan(a.width);
    await expect(Math.abs(a.left - b.left)).toBeLessThan(1);
    await expect(Math.abs(a.left - rulerTick(root, 0))).toBeLessThan(1);
    await expect(Math.abs(a.right - rulerTick(root, 8))).toBeLessThan(1);
    await expect(Math.abs(b.right - rulerTick(root, 10))).toBeLessThan(1);
  },
};

/**
 * GEO.08.t3 (K): which shape has more corners? Each side shows its shape drawn exactly (the kit's
 * ShapeSetView, U05), never the neutral card; the sides are the pick targets.
 */
export const ShapesK: Story = {
  globals: { ageMode: 'k' },
  args: { config: shapes, tier: 'pictorial' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPicturesInside(root);
    await expect(root.querySelectorAll('[data-kind="shape"] .ni-shape')).toHaveLength(2);
    await expect(root.querySelector('[data-unsupported="true"]')).toBeNull();
    await expect(within(root).getByRole('button', { name: /^Left side/ })).toBeVisible();
  },
};

/** Expressions on both sides: which is more? */
export const SumsMore: Story = {
  args: { config: sums, tier: 'abstract' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPicturesInside(root);
    await userEvent.click(within(root).getByRole('button', { name: /^Right side/ }));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'right' });
  },
};

/** CMP.08.t2 (G1): a symbol between marks on two lines. */
export const SymbolLines: Story = {
  args: { config: symbolLines, tier: 'pictorial' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPicturesInside(root);
    await userEvent.click(within(root).getByRole('button', { name: 'Greater than' }));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: '>' });
  },
};

// ---------- the workshop's widget area (06 §1, §2) ----------

/**
 * Stacked sides keep their objects in column, as match rows do: the same left edge and one cell,
 * so object i sits above object i and the longer row's extra object stands out at its end.
 */
async function expectRowsInColumn(root: HTMLElement) {
  const rows = [...root.querySelectorAll<HTMLElement>('.ni-cmp__side')].map((side) =>
    [...side.querySelectorAll('.ni-objects__item')].map((o) => o.getBoundingClientRect()),
  );
  await expect(rows).toHaveLength(2);
  const [a, b] = rows as [DOMRect[], DOMRect[]];
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    await expect(Math.abs((a[i] as DOMRect).left - (b[i] as DOMRect).left)).toBeLessThan(1);
  }
}

/**
 * Every drawn fish (its outline, not its cell) is at least `min` px wide, all one size; returns
 * the measured width.
 */
async function expectFish(root: HTMLElement, min: number): Promise<number> {
  const drawn = [...root.querySelectorAll('.ni-objects__item svg')].map((svg) => {
    const parts = [...svg.querySelectorAll('path')].map((p) => p.getBoundingClientRect());
    return Math.max(...parts.map((r) => r.right)) - Math.min(...parts.map((r) => r.left));
  });
  await expect(drawn.length).toBeGreaterThan(0);
  await expect(Math.max(...drawn) - Math.min(...drawn)).toBeLessThan(0.5);
  await expect(Math.min(...drawn), 'drawn fish width').toBeGreaterThanOrEqual(min);
  return Math.min(...drawn);
}

/**
 * Every base-ten side's DRAWN blocks (rods and cubes, not the picture's box) sit centred in its
 * card: left and right margins within 2 px of each other; returns them ("L/R" per side).
 */
async function expectBlocksCentred(root: HTMLElement): Promise<string> {
  const out: string[] = [];
  for (const side of root.querySelectorAll<HTMLElement>('.ni-cmp__side')) {
    const card = (side.querySelector('.ni-cmp__tray') as HTMLElement).getBoundingClientRect();
    const drawn = [...side.querySelectorAll('.ni-baseten__block, .ni-baseten__unit')].map((b) =>
      b.getBoundingClientRect(),
    );
    await expect(drawn.length).toBeGreaterThan(0);
    const left = Math.min(...drawn.map((b) => b.left)) - card.left;
    const right = card.right - Math.max(...drawn.map((b) => b.right));
    await expect(Math.abs(left - right), 'blocks centred in their card').toBeLessThanOrEqual(2);
    out.push(`${Math.round(left)}/${Math.round(right)}`);
  }
  return out.join(', ');
}

/** The boxes of everything a child sees and uses, to prove an invite moves none of them. */
const layoutOf = (root: HTMLElement) =>
  [
    ...root.querySelectorAll<HTMLElement>(
      '.ni-cmp__stage, .ni-cmp__rows, .ni-cmp__row, .ni-cmp__side, .ni-cmp__answer, .ni-pick, .ni-cmp__obj, .ni-cmp__pad, .ni-cmp__check',
    ),
  ].map((el) => {
    // Layout boxes, not drawn ones (an invite ring's pulse scales its control a little).
    let x = 0;
    let y = 0;
    for (
      let e: HTMLElement | null = el;
      e && e !== root;
      e = e.offsetParent as HTMLElement | null
    ) {
      x += e.offsetLeft;
      y += e.offsetTop;
    }
    return [x, y, el.offsetWidth, el.offsetHeight];
  });

/** Nothing moved or resized: every box within 1 px of where it was. */
async function expectSameLayout(before: number[][], after: number[][]) {
  await expect(after).toHaveLength(before.length);
  for (let i = 0; i < before.length; i++) {
    for (let k = 0; k < 4; k++) {
      await expect(
        Math.abs((after[i]?.[k] ?? 0) - (before[i]?.[k] ?? 0)),
        `box ${i} unchanged by the invite`,
      ).toBeLessThanOrEqual(1);
    }
  }
}

/**
 * The guide's hand at rest, its bob included, stays ≥ 12 px inside the area card's border (the panel
 * the widget sits in); returns the clearance.
 */
async function expectHandInsideArea(canvasElement: HTMLElement, root: HTMLElement) {
  const loops = root
    .getAnimations({ subtree: true })
    .filter((a) => a.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY);
  for (const a of loops) {
    a.pause();
    a.currentTime = 0;
  }
  try {
    const h = (root.querySelector('.ni-hand svg') as SVGElement).getBoundingClientRect();
    const box = areaBox(canvasElement);
    const b = box.getBoundingClientRect();
    const bw = Number.parseFloat(getComputedStyle(box).borderTopWidth);
    const clear = Math.min(
      h.left - 6 - (b.left + bw),
      b.right - bw - h.right,
      h.top - (b.top + bw),
      b.bottom - bw - (h.bottom + 8),
    );
    await expect(clear, 'the hand ≥ 12 px inside the panel border').toBeGreaterThanOrEqual(12);
    return clear;
  } finally {
    for (const a of loops) a.play();
  }
}

/** Every numeral a number line draws (tick and mark labels) is ≥ 32 CSS px as rendered (scaled). */
async function expectLineNumerals(root: HTMLElement) {
  const texts = [
    ...root.querySelectorAll<SVGTextElement>('.ni-numberline__numeral, .ni-numberline__marklabel'),
  ];
  await expect(texts.length).toBeGreaterThan(0);
  for (const text of texts) {
    const svg = text.ownerSVGElement as SVGSVGElement;
    const scale = svg.getBoundingClientRect().width / svg.width.baseVal.value;
    const px = Number.parseFloat(text.getAttribute('font-size') ?? '0') * scale;
    await expect(px, `numeral ${text.textContent} size`).toBeGreaterThanOrEqual(32);
  }
}

/** The widget fits the area: no scroll, every part inside, every target full size and spaced. */
async function expectCompareFits(
  canvasElement: HTMLElement,
  root: HTMLElement,
  age: 'k' | 'g1-up',
) {
  await waitForSettled(root);
  await new Promise((r) => requestAnimationFrame(r));
  const parts = [
    root.querySelector('.ni-cmp__stage, .ni-cmp__rows'),
    root.querySelector('.ni-cmp__answer'),
  ].filter((p): p is HTMLElement => p !== null);
  await expectFitsArea(areaBox(canvasElement), parts, targets(root), age);
  const pictures = [...root.querySelectorAll('.ni-fitpic')];
  for (const p of pictures) {
    await expect(p.getBoundingClientRect().height).toBeGreaterThan(20);
  }
}

/**
 * K at the 960 × 600 minimum (852 × 319): 10 fish against 9 don't fit as two rows of full-size
 * targets with the answers, so the sides are pictures and are the pick targets (no object
 * targets: matching is optional help). The sides stack, each the full width beside the answers,
 * so the fish draw as big as the room allows (59 px cells, the drawn fish ≈ 47 px) and at one size
 * on both sides. Picking a side answers; nothing
 * scrolls.
 */
export const MatchTenFallbackKMin: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  args: { config: matchTen, tier: 'concrete' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await expect(root).toHaveAttribute('data-mode', 'sides');
    await expect(root).toHaveAttribute('data-arrange', 'stack-beside');
    await expect(root.querySelector('.ni-cmp__obj')).toBeNull();
    await expectCompareFits(canvasElement, root, 'k');
    const cells = [...root.querySelectorAll('.ni-objects__item')].map((f) =>
      Math.round(f.getBoundingClientRect().width),
    );
    await expect(cells).toHaveLength(19);
    await expect(new Set(cells).size).toBe(1);
    // The drawn fish (its outline, not its cell), the real maximum here: two lines of ten
    // 1.12-cell steps across the side give a 59 px cell, and the fish art spans 51 of the cell's
    // 64 units, so each fish measures 47 px wide. The label quotes this measurement.
    const fish = await expectFish(root, 45);
    noteMeasure(canvasElement, 'fish', `fish ${fish.toFixed(0)} px wide, 10 + 9 in two lines`);
    await expectRowsInColumn(root);
    // Picking a side names its objects (06 §5).
    await userEvent.click(within(root).getByRole('button', { name: /^Left side/ }));
    await expect(audio.say).toHaveBeenCalledWith('ui.sprite.fish', undefined);
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'left' });
  },
};

const fallbackInvite: WidgetDemo = createDemoController({ strict: true });

/** The fallback layout has no object targets: a match invite shows nothing; a side invite does. */
export const MatchTenFallbackKMinInvite: Story = {
  globals: { ageMode: 'k' },
  args: { config: matchTen, tier: 'concrete', demo: fallbackInvite },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    fallbackInvite.invite({ op: 'match', args: { left: 0, right: 0 } });
    await noInvite(root);
    // The upper card: the guide's hand hangs in the room kept between the stacked cards, ≥ 12 px from
    // the lower card (and every other control); then the lower card, the hand in the room kept
    // under the content.
    fallbackInvite.invite({ op: 'highlight', args: { side: 'left' } });
    await expectInviteOn(root, within(root).getByRole('button', { name: /^Left side/ }));
    fallbackInvite.invite({ op: 'highlight', args: { side: 'right' } });
    await expectInviteOn(root, within(root).getByRole('button', { name: /^Right side/ }));
  },
};

/** Tablet landscape (1226 × 493): 10 against 9 fish still fit as match rows, K-sized. */
export const MatchTenKTablet: Story = {
  globals: { ageMode: 'k' },
  args: { config: matchTen, tier: 'concrete' },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(root).toHaveAttribute('data-mode', 'match');
    await expect(root.querySelectorAll('.ni-cmp__obj')).toHaveLength(19);
    await expectCompareFits(canvasElement, root, 'k');
  },
};

/**
 * Portrait (746 × 812): 10 fish don't fit a row at K size, so the sides are pictures, stacked.
 * Each line wraps into rows of five (10 = 5 + 5 above 9 = 5 + 4, still in column), so the fish
 * use the tall side cards: ≥ 72 px each (the room kept between the cards for the guide's hand costs a
 * little height), the fish block ≥ 70 % of its card's height.
 */
export const MatchTenKPortrait: Story = {
  globals: { ageMode: 'k' },
  args: { config: matchTen, tier: 'concrete' },
  render: inArea('portrait'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectCompareFits(canvasElement, root, 'k');
    await expectRowsInColumn(root);
    const fish = await expectFish(root, 72);
    const shares: number[] = [];
    for (const side of root.querySelectorAll<HTMLElement>('.ni-cmp__side')) {
      const rows = new Set(
        [...side.querySelectorAll('.ni-objects__item')].map((o) =>
          Math.round(o.getBoundingClientRect().top),
        ),
      );
      await expect(rows.size).toBe(2);
      const card = (side.querySelector('.ni-cmp__tray') as HTMLElement).getBoundingClientRect();
      const pic = (side.querySelector('.ni-fitpic') as HTMLElement).getBoundingClientRect();
      shares.push(pic.height / card.height);
    }
    await expect(Math.min(...shares)).toBeGreaterThanOrEqual(0.7);
    noteMeasure(
      canvasElement,
      'fish',
      `fish ${fish.toFixed(0)} px wide in rows of 5, ${Math.round(Math.min(...shares) * 100)} % of the card height`,
    );
  },
};

/** K at the minimum: three-digit numbers and the symbol gap. */
export const SymbolHundredsKMin: Story = {
  globals: { ageMode: 'k' },
  args: { config: symbolHundreds, tier: 'abstract' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectCompareFits(canvasElement, root, 'k');
    for (const n of root.querySelectorAll<HTMLElement>('.ni-expr')) {
      await expect(
        (Number.parseFloat(getComputedStyle(n).fontSize) *
          (n.closest('.ni-scaled__inner') as HTMLElement).getBoundingClientRect().width) /
          (n.closest('.ni-scaled__inner') as HTMLElement).offsetWidth,
      ).toBeGreaterThanOrEqual(32);
    }
    await userEvent.click(within(root).getByRole('button', { name: 'Less than' }));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: '<' });
  },
};

/** Portrait: the symbol question. */
export const SymbolHundredsKPortrait: Story = {
  globals: { ageMode: 'k' },
  args: { config: symbolHundreds, tier: 'abstract' },
  render: inArea('portrait'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectCompareFits(canvasElement, root, 'k');
  },
};

/** K at the minimum: a whole statement on the left alone, yes or no. */
export const StatementKMin: Story = {
  globals: { ageMode: 'k' },
  args: { config: statement, tier: 'abstract' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(root.querySelectorAll('.ni-cmp__side')).toHaveLength(1);
    await expectCompareFits(canvasElement, root, 'k');
    await userEvent.click(within(root).getByRole('button', { name: 'Yes' }));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'true' });
  },
};

/**
 * K at the minimum: base-ten blocks on both sides, drawn at one scale (a ten is as tall on both
 * sides, so 76 never looks bigger than 98).
 */
export const BaseTenKMin: Story = {
  globals: { ageMode: 'k' },
  args: { config: baseTen, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectCompareFits(canvasElement, root, 'k');
    await expectPicturesInside(root);
    const rods = [...root.querySelectorAll('.ni-baseten__block--rod')].map((r) =>
      Math.round(r.getBoundingClientRect().height),
    );
    await expect(rods).toHaveLength(16);
    await expect(new Set(rods).size).toBe(1);
    await expectBlocksCentred(root);
  },
};

/** Tablet: base-ten blocks, each side's drawn blocks centred in its card. */
export const BaseTenKTablet: Story = {
  globals: { ageMode: 'k' },
  args: { config: baseTen, tier: 'pictorial' },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectCompareFits(canvasElement, root, 'k');
    await expectPicturesInside(root);
    noteMeasure(canvasElement, 'margins', await expectBlocksCentred(root));
  },
};

/** One ten and one one (11) against two tens (20): a lone one or no ones still centre. */
export const BaseTenLoneOne: Story = {
  args: { config: { ...baseTen, left: blocks(1, 1), right: blocks(2, 0) }, tier: 'pictorial' },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectCompareFits(canvasElement, root, 'g1-up');
    await expectBlocksCentred(root);
  },
};

/** K at the minimum: 0–100 number lines with labelled marks. */
export const NumberLinesKMin: Story = {
  globals: { ageMode: 'k' },
  args: { config: hundredLines, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectCompareFits(canvasElement, root, 'k');
    await expectPicturesInside(root);
    await expectLineNumerals(root);
  },
};

/** Portrait: number lines. */
export const NumberLinesKPortrait: Story = {
  globals: { ageMode: 'k' },
  args: { config: hundredLines, tier: 'pictorial' },
  render: inArea('portrait'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectCompareFits(canvasElement, root, 'k');
    await expectPicturesInside(root);
  },
};

/** The numerals a number line draws, in screen px (the picture may be scaled to fit). */
const lineNumeralPx = (root: HTMLElement) =>
  [...root.querySelectorAll<SVGTextElement>('.ni-numberline text')].map((t) => {
    const svg = t.ownerSVGElement as SVGSVGElement;
    const scale = svg.getBoundingClientRect().width / svg.width.baseVal.value;
    return Number.parseFloat(getComputedStyle(t).fontSize) * scale;
  });

/**
 * CMP.08.t2 at the 960 × 600 minimum in K mode: two labelled number lines and the symbol gap,
 * the three symbols and Check below. The hand's room never costs the lines their numerals: every
 * tick label and mark label stays ≥ 32 px (05 §11), and the whole widget fits.
 */
export const SymbolLinesKMin: Story = {
  globals: { ageMode: 'k' },
  args: { config: symbolLines, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectCompareFits(canvasElement, root, 'k');
    const px = lineNumeralPx(root);
    await expect(px.length).toBeGreaterThan(0);
    await expect(Math.min(...px)).toBeGreaterThanOrEqual(32);
  },
};

/** The same at Grade 1+ targets. */
export const SymbolLinesMin: Story = {
  args: { config: symbolLines, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectCompareFits(canvasElement, root, 'g1-up');
    await expect(Math.min(...lineNumeralPx(root))).toBeGreaterThanOrEqual(32);
  },
};

const statementDemo: WidgetDemo = createDemoController({ strict: true });

/**
 * A lesson's highlight shows on a statement (ADD.10.t4's worked solution points at the left side
 * first): the side that is no answer still draws the ring while the step plays, then drops it.
 */
export const StatementDemoHighlight: Story = {
  args: { disabled: true, config: statement, tier: 'abstract', demo: statementDemo },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const side = root.querySelector('.ni-cmp__side[data-side="left"] .ni-cmp__tray') as HTMLElement;
    await expect(side).not.toHaveClass('ni-invite');
    const playing = statementDemo.play({ op: 'highlight', args: { side: 'left' } });
    await waitFor(() => expect(side).toHaveClass('ni-invite'));
    await expect(getComputedStyle(side).outlineStyle).toBe('solid');
    await playing;
    await waitFor(() => expect(side).not.toHaveClass('ni-invite'));
  },
};

/**
 * A symbol question keeps its sides and the gap even when match lines are allowed (concrete
 * objects on both sides): the symbol drops into the gap, shows there and answers.
 */
export const SymbolObjectsMatchAllowed: Story = {
  args: {
    config: {
      format: 'compare',
      left: fish(2, 1),
      right: fish(3, 2),
      ask: 'symbol',
      allowMatchLines: true,
    },
    tier: 'concrete',
  },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    await expect(root).not.toHaveAttribute('data-arrange', 'match');
    const pad = root.querySelector('.ni-cmp__pad') as HTMLElement;
    await expect(pad).not.toBeNull();
    await pointerDrag(canvas.getByRole('button', { name: 'Less than' }), center(pad), 'mouse');
    await waitFor(() =>
      expect(root.querySelector('.ni-cmp__placed [data-glyph="lt"]')).not.toBeNull(),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: '<' });
    await expect(traceOf(args.onInteract).map((e) => `${e.t}:${e.target}`)).toEqual([
      'drag:<',
      'drop:gap',
    ]);
  },
};

/** Tablet: number lines. */
export const NumberLinesKTablet: Story = {
  globals: { ageMode: 'k' },
  args: { config: hundredLines, tier: 'pictorial' },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectCompareFits(canvasElement, root, 'k');
    await expectPicturesInside(root);
  },
};

// ---------- fraction and chart pictures (U05, #14: StimulusView draws both kinds) ----------

const fractionSide = (
  shape: 'bar' | 'circle' | 'rect' | 'loaf',
  parts: number,
  shaded = 1,
): StimulusSpec => ({ kind: 'fraction', shape, parts, shaded, equalParts: true });

/** FRA.08.t1 (grade 1): one piece of each strip; which piece is bigger? */
const fractionStrips: Config = {
  format: 'compare',
  left: fractionSide('bar', 2),
  right: fractionSide('bar', 4),
  ask: 'more',
  allowMatchLines: false,
};
/** FRA.08.t2: the same with circles. */
const fractionCircles: Config = {
  ...fractionStrips,
  left: fractionSide('circle', 3),
  right: fractionSide('circle', 8),
};
/** The most parts a picture has (`FRACTION_PARTS_MAX`): twelfths, five and seven of them filled. */
const fractionTwelfths: Config = {
  ...fractionStrips,
  left: fractionSide('circle', FRACTION_PARTS_MAX, 5),
  right: fractionSide('circle', FRACTION_PARTS_MAX, 7),
};

const oneBar = (id: string, value: number, axisMax: number): StimulusSpec => ({
  kind: 'chart',
  chart: {
    kind: 'bar',
    orientation: 'vertical',
    categories: [{ id, label: `noun.${id}.many`, value }],
    scale: 1,
    axisMax,
  },
});
/** DAT.02.t4 (grade 1): two one-bar graphs on one scale; which has more? */
const barCharts: Config = {
  format: 'compare',
  left: oneBar('fish', 7, 10),
  right: oneBar('crab', 4, 10),
  ask: 'more',
  allowMatchLines: false,
};
/** The longest axis a chart has (`CHART_AXIS_STEPS_MAX` steps), one bar at its top. */
const barChartsTall: Config = {
  ...barCharts,
  left: oneBar('shell', CHART_AXIS_STEPS_MAX, CHART_AXIS_STEPS_MAX),
  right: oneBar('apple', 13, CHART_AXIS_STEPS_MAX),
};

/**
 * The widest chart a stimulus may be (`CHART_STIMULUS_CATEGORIES_MAX` columns, a three-digit
 * axis of `CHART_AXIS_STEPS_MAX` tens) on both sides.
 */
const twoBars = (a: number, b: number): StimulusSpec => ({
  kind: 'chart',
  chart: {
    kind: 'bar',
    orientation: 'vertical',
    categories: [
      { id: 'fish', label: 'noun.fish.many', value: a },
      { id: 'crab', label: 'noun.crab.many', value: b },
    ],
    scale: 10,
    axisMax: 10 * CHART_AXIS_STEPS_MAX,
  },
});
const barChartsWidest: Config = { ...barCharts, left: twoBars(200, 90), right: twoBars(60, 150) };

/** Both sides are real pictures, named, inside their cards; picking one answers. */
async function expectPictureSides(
  canvasElement: HTMLElement,
  root: HTMLElement,
  kind: 'fraction' | 'chart',
  age: 'k' | 'g1-up' = 'g1-up',
) {
  await expectCompareFits(canvasElement, root, age);
  await expectPicturesInside(root);
  const pictures = [...root.querySelectorAll<HTMLElement>('.ni-fitpic')];
  await expect(pictures.map((p) => p.dataset.kind)).toEqual([kind, kind]);
  await expect(root.querySelector('[data-unsupported]')).toBeNull();
  const canvas = within(root);
  // Each side is a named button (its spoken label); the picture's own name never says a number.
  await expect(canvas.getByRole('button', { name: /^Left side/ })).toBeVisible();
  await expect(canvas.getByRole('button', { name: /^Right side/ })).toBeVisible();
}

async function pickAndCheck(root: HTMLElement, name: string | RegExp) {
  const canvas = within(root);
  await userEvent.click(canvas.getByRole('button', { name }));
  await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
}

/**
 * FRA.08.t1 on the tablet: two strips of one size, one cut in halves and one in fourths, one piece
 * of each filled. The parts of each strip are equal to a hundredth of a unit, and the bigger
 * piece is the left one.
 */
export const FractionStripsTablet: Story = {
  args: { config: fractionStrips, tier: 'concrete' },
  render: inArea('tablet'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureSides(canvasElement, root, 'fraction');
    const m = await expectFractionPictures(root);
    await expect(m.map((p) => [p.shape, p.parts, p.shaded])).toEqual([
      ['bar', 2, 1],
      ['bar', 4, 1],
    ]);
    await expectOneScale(
      m.map((p) => p.width),
      'wholes are one width',
    );
    await expectOneScale(
      m.map((p) => p.height),
      'wholes are one height',
    );
    noteMeasure(canvasElement, 'whole', `${m[0]?.width}x${m[0]?.height}`);
    await pickAndCheck(root, /^Left side/);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'left' });
  },
};

/** FRA.08.t1 at the 960 × 600 minimum (852 × 319): the same two strips, still one size. */
export const FractionStripsMin: Story = {
  args: { config: fractionStrips, tier: 'concrete' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureSides(canvasElement, root, 'fraction');
    const m = await expectFractionPictures(root);
    await expectOneScale(
      m.map((p) => p.width),
      'wholes are one width',
    );
    noteMeasure(canvasElement, 'whole', `${m[0]?.width}x${m[0]?.height}`);
  },
};

/** FRA.08.t2 on the tablet: circles in thirds and eighths, one piece of each filled. */
export const FractionCirclesTablet: Story = {
  args: { config: fractionCircles, tier: 'pictorial' },
  render: inArea('tablet'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureSides(canvasElement, root, 'fraction');
    const m = await expectFractionPictures(root);
    await expect(m.map((p) => [p.shape, p.parts, p.shaded])).toEqual([
      ['circle', 3, 1],
      ['circle', 8, 1],
    ]);
    await expectOneScale(
      m.map((p) => p.width),
      'wholes are one size',
    );
    noteMeasure(canvasElement, 'whole', `${m[0]?.width}x${m[0]?.height}`);
    await pickAndCheck(root, /^Left side/);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'left' });
  },
};

/** FRA.08.t2 at the minimum area. */
export const FractionCirclesMin: Story = {
  args: { config: fractionCircles, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureSides(canvasElement, root, 'fraction');
    const m = await expectFractionPictures(root);
    await expectOneScale(
      m.map((p) => p.width),
      'wholes are one size',
    );
    noteMeasure(canvasElement, 'whole', `${m[0]?.width}x${m[0]?.height}`);
  },
};

/** Stress: twelfths (the most parts), 5 and 7 filled, at the minimum area. */
export const FractionTwelfthsMin: Story = {
  args: { config: fractionTwelfths, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureSides(canvasElement, root, 'fraction');
    const m = await expectFractionPictures(root);
    await expect(m.map((p) => [p.parts, p.shaded])).toEqual([
      [12, 5],
      [12, 7],
    ]);
    noteMeasure(canvasElement, 'whole', `${m[0]?.width}x${m[0]?.height}`);
  },
};

/**
 * DAT.02.t4 on the tablet: a bar of 7 and a bar of 4 on one 0–10 axis each. A bar's drawn height
 * is its value times the px one count takes, the same px on both sides, and the axis numerals
 * are at least 32 px. The taller bar is the left one.
 */
export const BarChartsTablet: Story = {
  args: { config: barCharts, tier: 'pictorial' },
  render: inArea('tablet'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureSides(canvasElement, root, 'chart');
    const m = await expectBarCharts(root);
    await expect(m.map((c) => c.bars.map((b) => [b.id, b.value]))).toEqual([
      [['fish', 7]],
      [['crab', 4]],
    ]);
    await expectOneScale(
      m.map((c) => c.unit),
      'px per count',
    );
    await expect(within(root).getByText('fish')).toBeVisible();
    await expect(within(root).getByText('crabs')).toBeVisible();
    noteMeasure(canvasElement, 'unit', m[0]?.unit ?? 0);
    noteMeasure(canvasElement, 'numeral', Math.min(...m.map((c) => c.numeral)));
    await pickAndCheck(root, /^Left side/);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'left' });
  },
};

/** DAT.02.t4 at the minimum area: the same charts, one scale, numerals still 32 px. */
export const BarChartsMin: Story = {
  args: { config: barCharts, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureSides(canvasElement, root, 'chart');
    const m = await expectBarCharts(root);
    await expectOneScale(
      m.map((c) => c.unit),
      'px per count',
    );
    noteMeasure(canvasElement, 'unit', m[0]?.unit ?? 0);
    noteMeasure(canvasElement, 'numeral', Math.min(...m.map((c) => c.numeral)));
  },
};

/** Stress: the longest axis (20 steps) at the minimum area, a bar of 20 and a bar of 13. */
export const BarChartsTallMin: Story = {
  args: { config: barChartsTall, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureSides(canvasElement, root, 'chart');
    const m = await expectBarCharts(root);
    await expect(m.map((c) => c.bars.map((b) => b.value))).toEqual([[20], [13]]);
    await expectOneScale(
      m.map((c) => c.unit),
      'px per count',
    );
    noteMeasure(canvasElement, 'unit', m[0]?.unit ?? 0);
    noteMeasure(canvasElement, 'numeral', Math.min(...m.map((c) => c.numeral)));
  },
};

/**
 * Stress: the widest chart a stimulus may be, in K mode (the biggest targets, so the smallest
 * sides) at the minimum area: two columns and a 0–200 axis on each side. The charts are laid out
 * in their boxes, not scaled down, so the numerals are still 32 px and one count is the same px
 * on both sides.
 */
export const BarChartsWidestKMin: Story = {
  globals: { ageMode: 'k' },
  args: { config: barChartsWidest, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureSides(canvasElement, root, 'chart', 'k');
    const m = await expectBarCharts(root);
    await expect(m.map((c) => c.bars.map((b) => b.value))).toEqual([
      [200, 90],
      [60, 150],
    ]);
    await expectOneScale(
      m.map((c) => c.unit),
      'px per count',
    );
    noteMeasure(canvasElement, 'unit', m[0]?.unit ?? 0);
    noteMeasure(canvasElement, 'numeral', Math.min(...m.map((c) => c.numeral)));
  },
};

/** The same widest charts with the other chart ask (`fewer`): the layout and the sizes hold. */
export const BarChartsWidestFewerKMin: Story = {
  globals: { ageMode: 'k' },
  args: { config: { ...barChartsWidest, ask: 'fewer' }, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureSides(canvasElement, root, 'chart', 'k');
    const m = await expectBarCharts(root);
    await expectOneScale(
      m.map((c) => c.unit),
      'px per count',
    );
  },
};

/** The widest charts in the portrait area (K): the sides stack or sit side by side, numerals 32 px. */
export const BarChartsWidestKPortrait: Story = {
  globals: { ageMode: 'k' },
  args: { config: barChartsWidest, tier: 'pictorial' },
  render: inArea('portrait'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureSides(canvasElement, root, 'chart', 'k');
    const m = await expectBarCharts(root);
    await expectOneScale(
      m.map((c) => c.unit),
      'px per count',
    );
  },
};

// ---------- K02 slice 5a: grade 3 fractions ----------

type CompareConfig = Extract<WidgetConfig, { format: 'compare' }>;
const fracSide = (a: number, b: number): StimulusSpec => ({
  kind: 'expression',
  expr: { tokens: [{ t: 'frac', a, b }] },
});
const stripSide = (a: number, b: number): StimulusSpec => ({
  kind: 'fraction',
  shape: 'bar',
  parts: b,
  shaded: a,
  equalParts: true,
});
/** FRA.06.t3: 3/8 ? 5/8 with <, > or =. */
const fractionSigns: CompareConfig = {
  format: 'compare',
  left: fracSide(3, 8),
  right: fracSide(5, 8),
  ask: 'symbol',
  allowMatchLines: false,
};
/** FRA.13.t1's closest pair: two of three parts and two of eight, strips of one whole. */
const g3Strips: CompareConfig = {
  format: 'compare',
  left: stripSide(2, 3),
  right: stripSide(2, 8),
  ask: 'more',
  allowMatchLines: false,
};

/**
 * Two stacked fractions at 960 × 600: each side is named and said as words ("three eighths",
 * never "3/8"), digits ≥ 28 px; the sign answers.
 */
export const FractionSymbols: Story = {
  render: inArea('landscapeMin'),
  args: { config: fractionSigns as WidgetConfig, tier: 'abstract' },
  parameters: { ui: { audio: spyAudio() } },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const names = [...root.querySelectorAll<HTMLElement>('[data-operand]')].map(
      (b) => b.getAttribute('aria-label') ?? '',
    );
    await expect(names).toHaveLength(2);
    await expect(names[0]).toContain('three eighths');
    await expect(names[1]).toContain('five eighths');
    for (const n of names) await expect(n).not.toMatch(/\d/);
    for (const d of root.querySelectorAll<HTMLElement>('.ni-expr__frac > span')) {
      await expect(d.getBoundingClientRect().height).toBeGreaterThanOrEqual(28);
    }
    await userEvent.click(root.querySelector('[data-operand="left"]') as HTMLElement);
    await expect(audio.say).toHaveBeenCalledWith('ui.frac.value', { f: '3/8' });
  },
};

/**
 * Two strips of one whole at 960 × 600: one length and height, every part ≥ 22 px; each side is
 * named by what is seen (its equal parts and how many are shaded), never the fraction.
 */
export const FractionStripsSameWhole: Story = {
  render: inArea('landscapeMin'),
  args: { config: g3Strips as WidgetConfig, tier: 'pictorial' },
  parameters: { ui: { audio: spyAudio() } },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await expectFractionPictures(root);
    const svgs = [...root.querySelectorAll<SVGElement>('.ni-fraction svg')].map((s) =>
      s.getBoundingClientRect(),
    );
    await expect(svgs).toHaveLength(2);
    await expect(Math.abs((svgs[0]?.width ?? 0) - (svgs[1]?.width ?? 1))).toBeLessThan(1);
    await expect(Math.abs((svgs[0]?.height ?? 0) - (svgs[1]?.height ?? 1))).toBeLessThan(1);
    await expect((svgs[1]?.width ?? 0) / 8).toBeGreaterThanOrEqual(22);
    const labels = [
      ...root.querySelectorAll<HTMLElement>('[data-id="left"], [data-id="right"]'),
    ].map((c) => c.getAttribute('aria-label') ?? '');
    await expect(labels[0]).toContain('A strip in 3 equal parts, 2 of them shaded');
    await expect(labels[1]).toContain('A strip in 8 equal parts, 2 of them shaded');
    for (const l of labels) await expect(l).not.toMatch(/third|eighth/);
    // A tap picks the side and stays silent, as FRA.08's taps were (PR #139 review).
    await userEvent.click(root.querySelector('[data-id="left"]') as HTMLElement);
    await expect(audio.say).not.toHaveBeenCalled();
  },
};

/**
 * speakOnTap off (the default since the owner's decision of 2026-12-04, 02 §5.8): in side-pick mode a side is an answer, so tapping it picks it quietly. (Operand mode, where a
 * side only asks to hear and speaks with the setting off, is `OperandSpeechK`.)
 */
export const SpeakOnTapOffSidePickK: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { audio: spyAudio() } },
  args: { config: { ...symbol, ask: 'more' }, tier: 'abstract' },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    await userEvent.click(canvas.getByRole('button', { name: 'Right side: 21' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'right' });
    await expect(audio.sayPhrases).not.toHaveBeenCalled();
    await expect(audio.say).not.toHaveBeenCalled();
  },
};

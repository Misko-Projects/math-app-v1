import type { WidgetConfig } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { expectPictureNumerals, setAreaRoom } from '../../test-support/pictureNumerals';
import {
  clearSpies,
  expectTargetGaps,
  expectTargetSize,
  spyAudio,
} from '../../test-support/storyHelpers';
import { expectAreaFit, inArea } from '../../test-support/twoStepStory';
import {
  expectPointAfterZero,
  expectPointerOn,
  expectTraceOrdered,
  findWidget,
  renderWidget,
  traceOf,
} from '../../test-support/widgetStory';
import { createDemoController, UnsupportedWidgetOpError, type WidgetDemo } from '../demo';
import type { ConfigFor } from '../types';
import type { WidgetHostProps } from '../WidgetHost';

/**
 * `number-pad` (03 §5.5, 06 §4): a picture or an expression with blanks, and the 3 × 4 pad.
 * One blank answers `number`; several answer `numbers` in reading order.
 */

const addition: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: { kind: 'none' },
  expression: {
    tokens: [
      { t: 'num', v: 1 },
      { t: 'op', v: '+' },
      { t: 'num', v: 5 },
      { t: 'rel', v: '=' },
      { t: 'blank', id: 'x' },
    ],
  },
  blanks: [{ id: 'x', maxDigits: 2 }],
  unit: null,
};

const countPicture: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: {
    kind: 'objects',
    set: { count: 7, sprite: 'shell', layout: 'line', layoutSeed: 1509539769 },
  },
  blanks: [{ id: 'n', maxDigits: 2 }],
  unit: null,
};

const twoBlanks: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: {
    kind: 'number-line',
    min: 84,
    max: 89,
    ticksEvery: 1,
    labelsEvery: null,
    marks: [
      { at: 85, label: '85' },
      { at: 86, label: '?' },
      { at: 87, label: '?' },
      { at: 88, label: '88' },
    ],
  },
  expression: {
    tokens: [
      { t: 'num', v: 85 },
      { t: 'blank', id: 't1' },
      { t: 'blank', id: 't2' },
      { t: 'num', v: 88 },
    ],
  },
  blanks: [
    { id: 't1', maxDigits: 2 },
    { id: 't2', maxDigits: 2 },
  ],
  unit: null,
};

const decimal: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: { kind: 'none' },
  blanks: [{ id: 'len', maxDigits: 3, allowDecimal: true }],
  unit: 'cm',
};

const spokenOnly: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: { kind: 'none' },
  blanks: [{ id: 'n', maxDigits: 2 }],
  unit: null,
};

const meta = {
  title: 'Widgets/Number pad',
  args: {
    config: addition as WidgetConfig,
    tier: 'abstract',
    disabled: false,
    onResponse: fn(),
    onInteract: fn(),
  },
  parameters: { ui: { stage: 'centered' } },
  render: renderWidget,
} satisfies Meta<WidgetHostProps>;

export default meta;
type Story = StoryObj<typeof meta>;

const ROOT = '.ni-npw';
const key = (root: HTMLElement, k: string) =>
  root.querySelector(`.ni-pad__key[data-key="${k}"]`) as HTMLElement;

/** Abstract: 1 + 5 = □. Tap 6, then check: one `number` response and a tap trace. */
export const Expression: Story = {
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    const check = canvas.getByRole('button', { name: 'Check' });
    // Never submits on partial input (06 §4): check stays off until the blank has a number.
    await expect(check).toBeDisabled();
    await userEvent.click(key(root, '6'));
    await expect(canvas.getByRole('button', { name: 'Your answer: 6' })).toBeVisible();
    await userEvent.click(check);
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 6 });
    const trace = traceOf(args.onInteract);
    await expect(trace.map((e) => `${e.t}:${e.target}`)).toEqual(['tap:key-6']);
    // 06 §4 sizes: every key ≥ 64 px (G1+), ≥ 12 px apart.
    const keys = [...root.querySelectorAll<HTMLElement>('.ni-pad__key')];
    await expect(keys).toHaveLength(11);
    for (const k of keys) await expectTargetSize(k, 'g1-up');
    await expectTargetGaps(keys);
  },
};

/** ALG.08.t3 (#17 slice 6f): the sentence holds the letter; the answer box stands under it. */
const letterTimes = (first: boolean): ConfigFor<'number-pad'> => ({
  format: 'number-pad',
  stimulus: { kind: 'none' },
  expression: {
    tokens: first
      ? [
          { t: 'var', name: 'n' },
          { t: 'op', v: '×' },
          { t: 'num', v: 4 },
          { t: 'rel', v: '=' },
          { t: 'num', v: 28 },
        ]
      : [
          { t: 'num', v: 4 },
          { t: 'op', v: '×' },
          { t: 'var', name: 'n' },
          { t: 'rel', v: '=' },
          { t: 'num', v: 28 },
        ],
  },
  blanks: [{ id: 'x', maxDigits: 1 }],
  unit: null,
});

/** Every token of the sentence stands apart: "n × 4" never reads as one word. */
async function expectSpacedSentence(root: HTMLElement) {
  const toks = [...root.querySelectorAll<HTMLElement>('.ni-npw__expr .ni-expr > *')];
  await expect(toks.length).toBeGreaterThanOrEqual(5);
  const rs = toks.map((t) => t.getBoundingClientRect());
  for (let i = 1; i < rs.length; i++) {
    await expect((rs[i]?.left ?? 0) - (rs[i - 1]?.right ?? 0)).toBeGreaterThanOrEqual(8);
  }
  const letter = root.querySelector<HTMLElement>('.ni-expr__var') as HTMLElement;
  const num = root.querySelector<HTMLElement>('.ni-expr__num') as HTMLElement;
  await expect(Number.parseFloat(getComputedStyle(letter).fontSize)).toBe(
    Number.parseFloat(getComputedStyle(num).fontSize),
  );
}

/** n × 4 = 28: the letter first. Tap 7, check: one `number` response. */
export const LetterSentence: Story = {
  render: inArea('landscapeMin'),
  args: { config: letterTimes(true) as WidgetConfig },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectAreaFit(canvasElement, {
      ageMode: 'g1-up',
      story: 'number-pad letter sentence 906x373',
      controls: {
        keys: [...root.querySelectorAll<HTMLElement>('.ni-pad__key')],
        check: [within(root).getByRole('button', { name: 'Check' })],
      },
      parts: [...root.querySelectorAll<HTMLElement>('.ni-npw__ask, .ni-pad')],
      minFill: 0.3,
    });
    await expectSpacedSentence(root);
    await userEvent.click(key(root, '7'));
    await expect(within(root).getByRole('button', { name: 'Your answer: 7' })).toBeVisible();
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 7 });
  },
};

/** 4 × n = 28 by keyboard: digit and Enter. */
export const LetterSentenceKeyboard: Story = {
  args: { config: letterTimes(false) as WidgetConfig },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectSpacedSentence(root);
    await userEvent.keyboard('7');
    await userEvent.keyboard('{Enter}');
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 7 });
  },
};

/** PUZ.10.t3 (#17 slice 6g): 4[ ] + 26 = 73, one digit boxed inside a number. */
const boxedDigit: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: { kind: 'none' },
  expression: {
    tokens: [
      { t: 'digits', d: [4, 'blank'], id: 'x' },
      { t: 'op', v: '+' },
      { t: 'num', v: 26 },
      { t: 'rel', v: '=' },
      { t: 'num', v: 73 },
    ],
  },
  blanks: [{ id: 'x', maxDigits: 1 }],
  unit: null,
};

/**
 * The boxed digit sits inside its number at the digits' size; a screen reader hears "4 tens and
 * a missing ones digit", never the digit; the box takes one digit only. Tap 7, Check.
 */
export const BoxedDigit: Story = {
  render: inArea('landscapeMin'),
  args: { config: boxedDigit as WidgetConfig },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectAreaFit(canvasElement, {
      ageMode: 'g1-up',
      story: 'number-pad boxed digit 906x373',
      controls: {
        keys: [...root.querySelectorAll<HTMLElement>('.ni-pad__key')],
        check: [within(root).getByRole('button', { name: 'Check' })],
      },
      parts: [...root.querySelectorAll<HTMLElement>('.ni-npw__ask, .ni-pad')],
      minFill: 0.3,
    });
    const digits = root.querySelector<HTMLElement>('.ni-expr__digits') as HTMLElement;
    const box = digits.querySelector<HTMLElement>('[data-blank="x"]') as HTMLElement;
    await expect(box).toBeTruthy();
    // The box stands in the number's row, no taller than twice its digits.
    const four = [
      ...digits.querySelectorAll<HTMLElement>('[aria-hidden="true"]'),
    ][0] as HTMLElement;
    const db = four.getBoundingClientRect();
    const bb = box.getBoundingClientRect();
    await expect(bb.left - db.right).toBeLessThan(12);
    await expect(bb.height).toBeLessThanOrEqual(2 * db.height);
    await expect(digits.textContent).toContain('4 tens and');
    await expect(box.getAttribute('aria-label')).toBe('a missing ones digit:');
    await userEvent.click(key(root, '7'));
    await userEvent.click(key(root, '3'));
    // One digit only: the second key does not add to it.
    await expect(box.textContent).toBe('7');
    await expect(box.getAttribute('aria-label')).toBe('a missing ones digit: 7');
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 7 });
  },
};

/** The boxed digit on the tablet. */
export const BoxedDigitTablet: Story = {
  tags: ['!visual'],
  render: inArea('tablet'),
  args: { config: boxedDigit as WidgetConfig },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectAreaFit(canvasElement, {
      ageMode: 'g1-up',
      story: 'number-pad boxed digit tablet',
      controls: {
        keys: [...root.querySelectorAll<HTMLElement>('.ni-pad__key')],
        check: [within(root).getByRole('button', { name: 'Check' })],
      },
      parts: [...root.querySelectorAll<HTMLElement>('.ni-npw__ask, .ni-pad')],
      minFill: 0.3,
    });
  },
};

/** Pictorial, K mode: count the shells and type the number. Keys are K-sized (≥ 80 px) and speak. */
export const PictureCountK: Story = {
  globals: { ageMode: 'k' },
  args: { config: countPicture, tier: 'pictorial' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await expect(within(root).getByRole('img', { name: 'Look at the picture' })).toBeVisible();
    await expect(root.querySelectorAll('[data-sprite="shell"]')).toHaveLength(7);
    const keys = [...root.querySelectorAll<HTMLElement>('.ni-pad__key')];
    for (const k of keys) await expectTargetSize(k, 'k');
    await expectTargetGaps(keys);
    // No decimal key: the bottom row is a wide 0 under 7–8 and backspace under 9, no empty cell.
    await expect(keys.map((k) => k.dataset.key)).toEqual([
      ...['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'back'],
    ]);
    const k7 = key(root, '7').getBoundingClientRect();
    const k9 = key(root, '9').getBoundingClientRect();
    const k0 = key(root, '0').getBoundingClientRect();
    const kBack = key(root, 'back').getBoundingClientRect();
    await expect(Math.abs(k0.left - k7.left)).toBeLessThan(1);
    await expect(Math.abs(kBack.right - k9.right)).toBeLessThan(1);
    await expect(kBack.left - k0.right).toBeGreaterThanOrEqual(11.5);
    await userEvent.click(key(root, '7'));
    // Tapping a number speaks its name (06 §5).
    await expect(audio.sayPhrases).toHaveBeenCalledWith([{ number: 7 }]);
    // K: the check button is an icon with a spoken label.
    const check = within(root).getByRole('button', { name: 'Check' });
    await expectTargetSize(check, 'k');
    await userEvent.click(check);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 7 });
  },
};

/**
 * Two blanks (85, □, □, 88): typing fills the first blank, then moves to the next; tapping a
 * blank chooses it. Answers `numbers` in reading order.
 */
export const TwoBlanks: Story = {
  args: { config: twoBlanks, tier: 'pictorial' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    await userEvent.click(key(root, '8'));
    await userEvent.click(key(root, '6'));
    await expect(canvas.getByRole('button', { name: 'Box 1: 86' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Box 2:' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await userEvent.click(key(root, '8'));
    await userEvent.click(key(root, '8'));
    // Oops: go back to box 2 and fix it.
    await userEvent.click(key(root, 'back'));
    await userEvent.click(key(root, '7'));
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [86, 87] });
    // Tap box 1 to make it the active blank again.
    await userEvent.click(canvas.getByRole('button', { name: 'Box 1: 86' }));
    await expect(canvas.getByRole('button', { name: 'Box 1: 86' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    const trace = traceOf(args.onInteract);
    await expect(trace.at(-1)).toMatchObject({ t: 'tap', target: 'blank-t1' });
    await expectTraceOrdered(trace);
  },
};

/** Desktop keyboard (06 §1): digits, Backspace and Enter work without touching the pad. */
export const Keyboard: Story = {
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    // Enter on an empty answer does nothing and must not start the debounce window: the real
    // answer right after it still goes through.
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('9');
    await userEvent.keyboard('{Enter}');
    await expect(args.onInteract).toHaveBeenCalled();
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    await expect(args.onResponse).toHaveBeenLastCalledWith({ kind: 'number', value: 9 });
    await userEvent.keyboard('{Enter}');
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    (args.onResponse as ReturnType<typeof fn>).mockClear();
    await userEvent.keyboard('{Backspace}');
    await new Promise((r) => setTimeout(r, 450));
    await userEvent.keyboard('1');
    await userEvent.keyboard('2');
    await userEvent.keyboard('{Backspace}');
    await userEvent.keyboard('7');
    await expect(within(root).getByRole('button', { name: 'Your answer: 17' })).toBeVisible();
    // A double Enter (or a held key) and Enter-then-Check inside 400 ms submit once (06 §4).
    await userEvent.keyboard('{Enter}{Enter}');
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 17 });
    // After the debounce window, Enter submits again.
    await new Promise((r) => setTimeout(r, 450));
    await userEvent.keyboard('{Enter}');
    await expect(args.onResponse).toHaveBeenCalledTimes(2);
    // The pad keys are reachable by Tab and work with Enter/Space too.
    await userEvent.keyboard('{Backspace}{Backspace}');
    key(root, '4').focus();
    await userEvent.keyboard(' ');
    await waitFor(() =>
      expect(within(root).getByRole('button', { name: 'Your answer: 4' })).toBeVisible(),
    );
  },
};

/** A decimal key appears only when the blank allows it; units show beside the blank. */
export const DecimalWithUnit: Story = {
  args: { config: decimal, tier: 'abstract' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(key(root, '.')).not.toBeNull();
    await userEvent.click(key(root, '2'));
    await userEvent.click(key(root, '.'));
    await userEvent.click(key(root, '5'));
    await expect(within(root).getByText('cm')).toBeVisible();
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 2.5 });
  },
};

/** The question is only heard (no picture): a big answer slot and the pad. No decimal key. */
export const SpokenOnly: Story = {
  args: { config: spokenOnly, tier: 'abstract' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(key(root, '.')).toBeNull();
    await expect(within(root).getByRole('button', { name: 'Your answer:' })).toBeVisible();
  },
};

/** `disabled`: no input at all (feedback showing, or the runner waiting). */
export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(key(root, '3')).toBeDisabled();
    await userEvent.keyboard('3');
    await expect(within(root).getByRole('button', { name: 'Your answer:' })).toBeDisabled();
    await expect(args.onInteract).not.toHaveBeenCalled();
  },
};

const demoController: WidgetDemo = createDemoController({ strict: true });

/** Demo mode (03 §6.3): the guide types the answer key by key, then invites the child's step. */
export const DemoMode: Story = {
  args: { config: twoBlanks, tier: 'pictorial', disabled: true, demo: demoController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await demoController.play({ op: 'type', args: { blank: 't1', value: 86 } });
    await expect(within(root).getByRole('button', { name: 'Box 1: 86' })).toBeVisible();
    await demoController.play({ op: 'highlight', args: { token: 't2' } });
    await demoController.play({ op: 'show-stimulus' });
    await expect(demoController.play({ op: 'flash' })).rejects.toBeInstanceOf(
      UnsupportedWidgetOpError,
    );
    demoController.invite({ op: 'type', args: { blank: 't2', value: 87 } });
    await waitFor(() => expect(root.querySelector('.ni-npw__blank.ni-invite')).not.toBeNull());
    await expectPointerOn(
      root.querySelector('.ni-hand') as HTMLElement,
      root.querySelector('.ni-npw__blank.ni-invite') as HTMLElement,
      root,
    );
  },
};

/** Blank IDs are any string (the shared schema): one is empty, one holds quotes and a backslash. */
const quotedBlanks: ConfigFor<'number-pad'> = {
  ...twoBlanks,
  expression: {
    tokens: [
      { t: 'num', v: 85 },
      { t: 'blank', id: '' },
      { t: 'blank', id: 'b"]\\2' },
      { t: 'num', v: 88 },
    ],
  },
  blanks: [
    { id: '', maxDigits: 2 },
    { id: 'b"]\\2', maxDigits: 2 },
  ],
};

const quotedController: WidgetDemo = createDemoController({ strict: true });

/**
 * Blanks whose IDs hold a quote or are empty (any string is a valid ID): inviting each rings that
 * blank and the guide's hand points at it; the widget stays mounted.
 */
export const DemoInviteQuotedId: Story = {
  args: { config: quotedBlanks, tier: 'pictorial', demo: quotedController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    quotedController.invite({ op: 'type', args: { blank: 'b"]\\2', value: 87 } });
    await waitFor(() => expect(root.querySelector('.ni-npw__blank.ni-invite')).not.toBeNull());
    const invited = root.querySelector('.ni-npw__blank.ni-invite') as HTMLElement;
    await expect(invited.dataset.blank).toBe('b"]\\2');
    await expect(root.isConnected).toBe(true);
    await expectPointerOn(root.querySelector('.ni-hand') as HTMLElement, invited, root);
    // The empty ID: ring and hand on the first blank.
    quotedController.invite({ op: 'type', args: { blank: '', value: 86 } });
    await waitFor(() =>
      expect(root.querySelector('.ni-npw__blank.ni-invite')).toHaveAttribute('data-blank', ''),
    );
    const first = root.querySelector('.ni-npw__blank.ni-invite') as HTMLElement;
    await expect(root.querySelectorAll('.ni-invite')).toHaveLength(1);
    await waitFor(() => expect(root.querySelector('.ni-hand')).not.toBeNull());
    await expectPointerOn(root.querySelector('.ni-hand') as HTMLElement, first, root);
  },
};

const reducedController: WidgetDemo = createDemoController({ strict: true });

/** Reduced motion: the generic `answer` op fills every blank at once. */
export const DemoReducedMotion: Story = {
  globals: { motion: 'reduced' },
  args: { config: twoBlanks, tier: 'pictorial', disabled: true, demo: reducedController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const started = performance.now();
    await reducedController.play({ op: 'answer', args: { values: [86, 87] } });
    await expect(performance.now() - started).toBeLessThan(500);
    await expect(within(root).getByRole('button', { name: 'Box 2: 87' })).toBeVisible();
    // `answer` replaces every entry, like the engine model: a shorter answer clears box 2.
    await reducedController.play({ op: 'answer', args: { value: 85 } });
    await expect(within(root).getByRole('button', { name: 'Box 1: 85' })).toBeVisible();
    await expect(within(root).getByRole('button', { name: 'Box 2:' })).toBeVisible();
  },
};

// ---------- in the workshop's widget area (#12: nothing scrolls, Check always in view) ----------

/** The controls and parts of a number-pad widget, for `expectAreaFit`. */
const areaFit = (root: HTMLElement, ageMode: 'k' | 'g1-up', story: string) => ({
  ageMode,
  story,
  controls: {
    keys: [...root.querySelectorAll('.ni-pad__key')],
    blanks: [...root.querySelectorAll('.ni-npw__blank')],
    check: [within(root).getByRole('button', { name: 'Check' })],
  },
  parts: [...root.querySelectorAll('.ni-npw__stimulus, .ni-npw__expr')],
});

/** A picture over an expression, as ADD.02 plays it in K: seven shells and `4 + 3 = □`. */
const pictureSum: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: { kind: 'ten-frame', frames: 1, filled: [7] },
  expression: {
    tokens: [
      { t: 'num', v: 4 },
      { t: 'op', v: '+' },
      { t: 'num', v: 3 },
      { t: 'rel', v: '=' },
      { t: 'blank', id: 'x' },
    ],
  },
  blanks: [{ id: 'x', maxDigits: 2 }],
  unit: null,
};

/**
 * The smallest area (906 × 373) in K: a 3 × 4 pad of 80 px keys is 372 px tall, so the pad turns
 * 4 × 3 with Check beside it, and the picture takes the height the expression leaves.
 */
export const LandscapeMinK: Story = {
  globals: { ageMode: 'k' },
  args: { config: pictureSum, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectAreaFit(canvasElement, areaFit(root, 'k', 'number-pad 906x373 K'));
    await expect(root.querySelector('.ni-pad')).toHaveAttribute('data-shape', '4x3');
    // The same task: type 7, check, one `number` response.
    await userEvent.click(key(root, '7'));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 7 });
  },
};

/** The smallest area from Grade 1: the 3 × 4 pad of 64 px keys with Check beside it. */
export const LandscapeMinG1: Story = {
  args: { config: twoBlanks, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectAreaFit(canvasElement, areaFit(root, 'g1-up', 'number-pad 906x373 G1'));
    await expect(root.querySelector('.ni-pad')).toHaveAttribute('data-shape', '3x4');
  },
};

/** A strategy sentence too wide for one row at 32 px beside the pad (MUL.14.t2's shape). */
const halveDouble: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: { kind: 'none' },
  expression: {
    tokens: [
      { t: 'num', v: 10 },
      { t: 'op', v: '×' },
      { t: 'num', v: 8 },
      { t: 'rel', v: '=' },
      { t: 'num', v: 10 },
      { t: 'op', v: '×' },
      { t: 'num', v: 4 },
      { t: 'op', v: '+' },
      { t: 'num', v: 10 },
      { t: 'op', v: '×' },
      { t: 'num', v: 4 },
      { t: 'rel', v: '=' },
      { t: 'blank', id: 'a' },
      { t: 'op', v: '+' },
      { t: 'blank', id: 'b' },
      { t: 'rel', v: '=' },
      { t: 'blank', id: 'c' },
    ],
  },
  blanks: [
    { id: 'a', maxDigits: 2 },
    { id: 'b', maxDigits: 2 },
    { id: 'c', maxDigits: 2 },
  ],
  unit: null,
};

const settledAsk = async (root: HTMLElement) =>
  waitFor(
    () => {
      expect(root.dataset.ask).not.toBe('fit');
      expect(root.dataset.judging).toBeUndefined();
    },
    { timeout: 4000 },
  );

/**
 * The legibility bars at the smallest area: the sentence never shrinks under 32 px or its boxes
 * under 64 px; it breaks before an "=" instead. A resize draws the boxes again, and the box that
 * had the focus keeps it (Tab then goes on in reading order).
 */
export const LegibleSentenceKeepsFocus: Story = {
  args: { config: halveDouble, tier: 'abstract' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await settledAsk(root);
    const boxes = () => [...root.querySelectorAll<HTMLElement>('button[data-blank]')];
    for (const box of boxes()) {
      const r = box.getBoundingClientRect();
      await expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(63.5);
    }
    for (const num of root.querySelectorAll<HTMLElement>('.ni-expr__num')) {
      const scale = num.getBoundingClientRect().width / num.offsetWidth;
      await expect(
        Number.parseFloat(getComputedStyle(num).fontSize) * scale,
      ).toBeGreaterThanOrEqual(31.5);
    }
    const second = root.querySelectorAll<HTMLElement>('.ni-expr__row')[1];
    await expect(second?.querySelector('.ni-expr__token')).toHaveAttribute('data-eq', 'true');
    boxes()[0]?.focus();
    // Another room: the layout is chosen again from the start.
    const area = canvasElement.querySelector<HTMLElement>('.story-widget-area');
    if (area) area.style.width = `${area.offsetWidth + 40}px`;
    await waitFor(() => expect(root.dataset.ask).toBe('fit'), { timeout: 2000 }).catch(() => {});
    await settledAsk(root);
    await expect(document.activeElement).toHaveAttribute('data-blank', 'a');
    await userEvent.tab();
    await expect(document.activeElement).toHaveAttribute('data-blank', 'b');
  },
};

/** Count four plates of five in the tightest landscape card, with a full three-digit try. */
export const CountAndCorrectK: Story = {
  globals: { ageMode: 'k' },
  args: {
    config: {
      format: 'number-pad',
      stimulus: { kind: 'groups', groups: 4, perGroup: 5, sprite: 'shell' },
      expression: {
        tokens: [
          { t: 'num', v: 5 },
          { t: 'num', v: 10 },
          { t: 'num', v: 15 },
          { t: 'blank', id: 'n' },
        ],
      },
      blanks: [{ id: 'n', maxDigits: 3 }],
    },
    tier: 'pictorial',
  },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await settledAsk(root);
    for (const digit of '208') await userEvent.click(key(root, digit));
    await expect(root.querySelector('.ni-npw__blank')).toHaveTextContent('208');
    await expectAreaFit(canvasElement, areaFit(root, 'k', 'number-pad count K'));
    await userEvent.click(key(root, 'back'));
    await expect(root.querySelector('.ni-npw__blank')).toHaveTextContent('20');
    await expect(root.querySelectorAll('[data-kind="plate"]')).toHaveLength(4);
    const shells = root.querySelectorAll('.ni-sprite');
    await expect(shells).toHaveLength(20);
    for (const shell of shells) {
      const { width, height } = shell.getBoundingClientRect();
      await expect(Math.min(width, height)).toBeGreaterThanOrEqual(22);
    }
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 20 });
  },
};

/** The tablet area (1226 × 493) in K: the 3 × 4 pad of big keys, Check beside it. */
export const TabletK: Story = {
  globals: { ageMode: 'k' },
  args: { config: countPicture, tier: 'pictorial' },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectAreaFit(canvasElement, areaFit(root, 'k', 'number-pad tablet K'));
    await expect(root.querySelector('.ni-pad')).toHaveAttribute('data-shape', '3x4');
  },
};

// ---------- equal shares that look different (FRA.16): a grid cut into parts ----------

/** FRA.16.t2's widest: an 8 × 2 grid in fourths, two 2 × 2 squares and two 4 × 1 bars. */
const gridEight: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: {
    kind: 'grid-parts',
    cols: 8,
    rows: 2,
    parts: [
      [0, 1, 8, 9],
      [2, 3, 10, 11],
      [4, 5, 6, 7],
      [12, 13, 14, 15],
    ],
  },
  blanks: [{ id: 'x', maxDigits: 2 }],
};
/** FRA.16.t2's tallest: a 4 × 4 grid in fourths, two bars below and two squares above. */
const gridSquare: ConfigFor<'number-pad'> = {
  ...gridEight,
  stimulus: {
    kind: 'grid-parts',
    cols: 4,
    rows: 4,
    parts: [
      [0, 1, 4, 5],
      [2, 3, 6, 7],
      [8, 9, 10, 11],
      [12, 13, 14, 15],
    ],
  },
};

/**
 * Every square ≥ 22 px, parts told apart by a thick edge, no number on a part; the name gives
 * each part's shape and the squares along its sides.
 */
async function expectGridParts(root: HTMLElement, name: string) {
  const svg = root.querySelector<SVGSVGElement>('svg.ni-grid-parts') as SVGSVGElement;
  await expect(svg).toHaveAttribute('aria-label', name);
  await expect(svg.querySelector('text')).toBeNull();
  // The drawn square (the picture may be scaled to its box): every one at least 22 px.
  const scale = svg.getBoundingClientRect().width / Number(svg.getAttribute('width'));
  await expect(Number(svg.dataset.squarePx) * scale).toBeGreaterThanOrEqual(22);
}

const eightName =
  'A grid of 2 rows of 8 squares, cut into 4 parts: a square 2 squares wide and 2 tall, a square 2 squares wide and 2 tall, a bar 4 squares long, a bar 4 squares long.';

export const GridPartsLandscapeMin: Story = {
  args: { config: gridEight, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectGridParts(root, eightName);
    await expectAreaFit(canvasElement, areaFit(root, 'g1-up', 'number-pad grid-parts 906x373'));
    await userEvent.click(key(root, '4'));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 4 });
  },
};

export const GridPartsTallLandscapeMin: Story = {
  args: { config: gridSquare, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectGridParts(
      root,
      'A grid of 4 rows of 4 squares, cut into 4 parts: a square 2 squares wide and 2 tall, a square 2 squares wide and 2 tall, a bar 4 squares long, a bar 4 squares long.',
    );
    await expectAreaFit(canvasElement, areaFit(root, 'g1-up', 'number-pad grid-parts tall'));
  },
};

export const GridPartsTablet: Story = {
  args: { config: gridEight, tier: 'pictorial' },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectGridParts(root, eightName);
    await expectAreaFit(canvasElement, areaFit(root, 'g1-up', 'number-pad grid-parts tablet'));
  },
};

// ---------- equivalent fractions (FRA.05, K02 slice 5c): two strips and a box in a fraction ----------

/** FRA.05.t1's finest: three fourths over a strip in eighths, 3/4 = [ ]/8. */
const twoStrips: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: {
    kind: 'fraction',
    shape: 'bar',
    parts: 4,
    shaded: 3,
    equalParts: true,
    below: { parts: 8, shaded: 0 },
  },
  expression: {
    tokens: [
      { t: 'frac', a: 3, b: 4 },
      { t: 'rel', v: '=' },
      { t: 'frac', a: 'blank', b: 8 },
    ],
  },
  blanks: [{ id: 'frac-2-a', maxDigits: 1 }],
  unit: null,
};

const twoStripsName =
  'Two strips of the same length, one above the other. The top strip is in 4 equal parts, 3 of them shaded. The bottom strip is in 8 equal parts, 0 of them shaded.';

/**
 * Both strips one length, height and left edge (equal shaded lengths line up), each eighth at
 * least 22 px; named by both strips, never as equal; the box is drawn once, inside the fraction.
 */
export const TwoStripsLandscapeMin: Story = {
  args: { config: twoStrips, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(root.querySelector('[data-two-strips="true"]')).toHaveAttribute(
      'aria-label',
      twoStripsName,
    );
    const [top, bottom] = [
      ...root.querySelectorAll<SVGElement>('.ni-stimulus--two-strips svg'),
    ].map((s) => s.getBoundingClientRect()) as [DOMRect, DOMRect];
    await expect(Math.abs(top.width - bottom.width)).toBeLessThan(1);
    await expect(Math.abs(top.left - bottom.left)).toBeLessThan(1);
    await expect(bottom.width / 8).toBeGreaterThanOrEqual(22);
    await expect(root.querySelectorAll('.ni-npw__blank')).toHaveLength(1);
    await expect(root.querySelector('.ni-npw__answers')).toBeNull();
    await expectAreaFit(canvasElement, areaFit(root, 'g1-up', 'number-pad two strips 906x373'));
    await expect(within(root).getByText('three fourths')).toHaveClass('ni-visually-hidden');
    await userEvent.click(key(root, '6'));
    await expect(
      within(root).getByRole('button', { name: 'Missing top number, over 8: 6' }),
    ).toBeVisible();
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 6 });
  },
};

/** DEC.01.t3 (#17 slice 7c): a bar in tenths, the decimal typed. */
const tenthsBar = (shaded: number): ConfigFor<'number-pad'> => ({
  format: 'number-pad',
  stimulus: { kind: 'fraction', shape: 'bar', parts: 10, shaded, equalParts: true },
  expression: { tokens: [{ t: 'blank', id: 'x' }] },
  blanks: [{ id: 'x', maxDigits: 3, allowDecimal: true }],
  unit: null,
});

/**
 * A screen reader hears the bar part by part ("Shaded" or "Not shaded" for each of the ten), so
 * three and seven tenths differ, and no count is said (review R1). ".7" typed submits 0.7.
 */
export const TenthsBarNamed: Story = {
  args: { config: tenthsBar(7), tier: 'pictorial' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPointAfterZero(root);
    const name =
      root.querySelector('[aria-label^="A bar in ten equal parts"]')?.getAttribute('aria-label') ??
      '';
    const parts = name.split('. ').slice(1);
    await expect(parts).toEqual([...Array(7).fill('Shaded'), ...Array(3).fill('Not shaded')]);
    await expect(name).not.toMatch(/\d/);
    for (const k of ['.', '7']) await userEvent.click(key(root, k));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 0.7 });
  },
};

/** FRA.05.t4: a missing bottom number, 2/3 = 4/[ ], no picture. */
export const FractionBottomBox: Story = {
  args: {
    config: {
      format: 'number-pad',
      stimulus: {
        kind: 'expression',
        expr: {
          tokens: [
            { t: 'frac', a: 2, b: 3 },
            { t: 'rel', v: '=' },
            { t: 'frac', a: 4, b: 'blank' },
          ],
        },
      },
      blanks: [{ id: 'frac-2-b', maxDigits: 1 }],
      unit: null,
    },
    tier: 'abstract',
  },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(root.querySelectorAll('.ni-npw__blank')).toHaveLength(1);
    await expect(root.querySelector('.ni-expr__frac [data-blank="frac-2-b"]')).not.toBeNull();
    // A screen reader hears the sentence: "two thirds", "=", and the box by its place and the
    // number above it (PR #141 review): never the answer, never "2 3".
    await expect(within(root).getByText('two thirds')).toHaveClass('ni-visually-hidden');
    await expect(
      within(root).getByRole('button', { name: 'Missing bottom number, under 4:' }),
    ).toBeVisible();
    const digits = [...root.querySelectorAll('.ni-expr__frac > span')];
    await expect(digits.filter((d) => d.getAttribute('aria-hidden') === 'true')).toHaveLength(3);
    await userEvent.click(key(root, '6'));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 6 });
  },
};

/**
 * PV.23.t3 (#17 slice 7a): read 4,006 off the place-value chart and type it. The chart's name reads
 * the places one by one, never the number whole; the box groups the typed digits as they come
 * (4,006), and the answer is the plain number.
 */
const chartRead: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: { kind: 'pv-chart', places: 4, rows: [4006] },
  blanks: [{ id: 'x', maxDigits: 7 }],
  unit: null,
  groupThousands: true,
};
export const BigChartRead: Story = {
  tags: ['!visual'],
  render: inArea('landscapeMin'),
  args: { config: chartRead as WidgetConfig, tier: 'pictorial' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const chart = root.querySelector<HTMLElement>('.ni-pvc') as HTMLElement;
    await expect(chart).toBeTruthy();
    const name = chart.closest('[aria-label]')?.getAttribute('aria-label') ?? '';
    await expect(name).toContain('thousands: 4.');
    await expect(name).toContain('ones: 6.');
    await expect(name).not.toMatch(/4,?006/);
    for (const k of ['4', '0', '0', '6']) await userEvent.click(key(root, k));
    await expect(within(root).getByRole('button', { name: 'Your answer: 4,006' })).toBeVisible();
    await expect(root.querySelector('[data-blank="x"]')?.textContent).toBe('4,006');
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 4006 });
  },
};

/**
 * MDA.23.t2 (#17 slice 7a): 482,596 + 359,748 written in six place columns with a rule and an
 * answer row, at 960 × 600 beside the pad. Every column keeps its digits at 32 px or more
 * and its place name inside it; the name gives both numbers, grouped, and never the sum.
 */
const chartAdd: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: { kind: 'pv-chart', places: 6, rows: [482596, 359748], op: '+' },
  blanks: [{ id: 'x', maxDigits: 7 }],
  unit: null,
  groupThousands: true,
};
export const BigChartColumns: Story = {
  tags: ['!visual'],
  render: inArea('landscapeMin'),
  args: { config: chartAdd as WidgetConfig, tier: 'pictorial' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectAreaFit(canvasElement, {
      ageMode: 'g1-up',
      story: 'number-pad place-value chart six places',
      controls: {
        keys: [...root.querySelectorAll<HTMLElement>('.ni-pad__key')],
        check: [within(root).getByRole('button', { name: 'Check' })],
      },
      parts: [...root.querySelectorAll<HTMLElement>('.ni-npw__ask, .ni-pad')],
      minFill: 0.3,
    });
    const chart = root.querySelector<HTMLElement>('.ni-pvc') as HTMLElement;
    const name = chart.closest('[aria-label]')?.getAttribute('aria-label') ?? '';
    await expect(name).toBe(
      '482,596 plus 359,748, written in columns on a place-value chart, with an answer row under them.',
    );
    for (const cell of chart.querySelectorAll<HTMLElement>('.ni-pvc__cell')) {
      await expect(cell.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
    }
    for (const head of chart.querySelectorAll<HTMLElement>('.ni-pvc__name')) {
      await expect(head.scrollWidth).toBeLessThanOrEqual(head.clientWidth + 1);
    }
    const answerRow = () =>
      [...chart.querySelectorAll<HTMLElement>('[data-row="answer"] .ni-pvc__cell')].map(
        (c) => c.textContent,
      );
    await expect(answerRow()).toEqual(['', '', '', '', '', '']);
    // The typed digits fill the chart's answer row right-aligned by place, as they are typed.
    for (const k of ['8', '4', '2']) await userEvent.click(key(root, k));
    await expect(answerRow()).toEqual(['', '', '', '8', '4', '2']);
    for (const k of ['3', '4', '4']) await userEvent.click(key(root, k));
    await expect(answerRow()).toEqual(['8', '4', '2', '3', '4', '4']);
    // A seventh digit (the box takes seven): the highest column holds the digits past the
    // columns, so the row still shows the whole entry, and it fits its column.
    await userEvent.click(key(root, '1'));
    await expect(answerRow()).toEqual(['84', '2', '3', '4', '4', '1']);
    await expect(root.querySelector('[data-blank="x"]')?.textContent).toBe('8,423,441');
    const over = chart.querySelector<HTMLElement>('[data-row="answer"] [data-overflow="true"]');
    await expect(over?.scrollWidth).toBeLessThanOrEqual((over?.clientWidth ?? 0) + 1);
    await userEvent.keyboard('{Backspace}');
    await expect(answerRow()).toEqual(['8', '4', '2', '3', '4', '4']);
    await expect(root.querySelector('[data-blank="x"]')?.textContent).toBe('842,344');
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 842344 });
  },
};

/** CNT.18.t2 at its most crowded: 100, three missing numbers one step apart, 104. */
const crowdedLine: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: {
    kind: 'number-line',
    min: 99,
    max: 105,
    ticksEvery: 1,
    labelsEvery: null,
    marks: ['100', '?', '?', '?', '104'].map((label, i) => ({ at: 100 + i, label })),
  },
  expression: {
    tokens: [
      { t: 'num', v: 100 },
      { t: 'blank', id: 't1' },
      { t: 'blank', id: 't2' },
      { t: 'blank', id: 't3' },
      { t: 'num', v: 104 },
    ],
  },
  blanks: ['t1', 't2', 't3'].map((id) => ({ id, maxDigits: 3 })),
  unit: null,
};

/** MUL.20.t1 at its widest: 9 × 9,999 in four parts. */
const widestRectangle: ConfigFor<'number-pad'> = {
  format: 'number-pad',
  stimulus: {
    kind: 'area-model',
    w: 9999,
    h: 9,
    unknown: 'area',
    unit: 'none',
    split: { parts: [9000, 900, 90, 9], scale: 'schematic' },
  },
  expression: {
    tokens: [
      { t: 'num', v: 9 },
      { t: 'op', v: '×' },
      { t: 'num', v: 9999 },
      { t: 'rel', v: '=' },
      { t: 'blank', id: 'x' },
    ],
  },
  blanks: [{ id: 'x', maxDigits: 5 }],
  unit: null,
  groupThousands: true,
};

/** The pier's room for a kindergarten item at 960 × 600. */
const PIER_K_960 = { w: 858, h: 366 };
const pictureOf = (root: HTMLElement) => root.querySelector('.ni-npw__stimulus') as HTMLElement;
const boxOf = (el: Element) => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return [left, top, width, height].map((v) => Math.round(v));
};

/**
 * A crowded number line in kindergarten's smallest room (#333): beside the sentence its labels read
 * at 32 px on one row, and typing moves nothing. In a narrower room the given numbers go under the
 * line, each still on its own mark, and the picture keeps its name.
 */
export const CrowdedLineK: Story = {
  globals: { ageMode: 'k' },
  args: { config: crowdedLine, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const labels = ['100', '?', '?', '?', '104'];
    const rows = () =>
      new Set(
        [...root.querySelectorAll('.ni-numberline__marklabel')].map((e) => e.getAttribute('y')),
      ).size;
    setAreaRoom(canvasElement, PIER_K_960);
    await waitFor(() => expect(root.dataset.ask).toBe('beside'), { timeout: 4000 });
    await expectAreaFit(canvasElement, areaFit(root, 'k', 'number-pad crowded line K'));
    await expectPictureNumerals(pictureOf(root), labels);
    await expect(rows()).toBe(1);
    const name = pictureOf(root).querySelector('[aria-label]')?.getAttribute('aria-label');
    await expect(name).toMatch(/100 and 104.*3 marks are missing/);
    const before = boxOf(pictureOf(root));
    for (const digit of '101102103') await userEvent.click(key(root, digit));
    await expect(boxOf(pictureOf(root))).toEqual(before);
    await expectPictureNumerals(pictureOf(root), labels);

    setAreaRoom(canvasElement, { w: 780, h: PIER_K_960.h });
    await waitFor(
      () => {
        expect(root.dataset.judging).toBeUndefined();
        expect(rows()).toBe(2);
      },
      { timeout: 4000 },
    );
    await expectAreaFit(canvasElement, areaFit(root, 'k', 'number-pad crowded line K, narrow'));
    await expectPictureNumerals(pictureOf(root), labels);
    await expect(pictureOf(root).querySelector('[aria-label]')).toHaveAttribute('aria-label', name);
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({
      kind: 'numbers',
      values: [101, 102, 103],
    });
  },
};

/** The widest split rectangle in the same room (#333): its parts read beside the sentence. */
export const WidestRectangleK: Story = {
  globals: { ageMode: 'k' },
  args: { config: widestRectangle, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const parts = ['9', '9,000', '900', '90', '9'];
    setAreaRoom(canvasElement, PIER_K_960);
    await waitFor(() => expect(root.dataset.ask).toBe('beside'), { timeout: 4000 });
    await expectAreaFit(canvasElement, areaFit(root, 'k', 'number-pad widest rectangle K'));
    await expectPictureNumerals(pictureOf(root), parts);
    const before = boxOf(pictureOf(root));
    for (const digit of '89991') await userEvent.click(key(root, digit));
    await expect(boxOf(pictureOf(root))).toEqual(before);
    await expectPictureNumerals(pictureOf(root), parts);
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 89_991 });
  },
};

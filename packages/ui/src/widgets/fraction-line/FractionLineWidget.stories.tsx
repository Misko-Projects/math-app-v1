import { stateChecker } from '@number-island/engine';
import type { ResponseValue, WidgetConfig } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import {
  areaBox,
  expectFitsArea,
  expectNumeralInk,
  expectSingleInvite,
  inArea,
} from '../../test-support/fractionStoryArea';
import {
  expectTargetGaps,
  expectTargetSize,
  pointerDrag,
  spyAudio,
} from '../../test-support/storyHelpers';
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
import { WidgetHost } from '../WidgetHost';

/**
 * `fraction-line` (03 §5.5, pictorial): mark a strip into equal parts, put a dot at a fraction,
 * or read the fraction a flag stands at. Ticks sit at exactly k/denominator; numerals are ≥ 32 px.
 */

type Line = ConfigFor<'fraction-line'>;
const base = {
  format: 'fraction-line',
  max: 1,
  ticksShown: true,
  labels: 'ends',
  skin: 'line',
  decimalLabels: false,
} as const;

// FRA.01.t4 (frac.partition partition), seed 1 and seed 2: "Mark the strip so it is cut into
// halves / fourths." A strip, no ticks, 0 and 1 at the ends.
const stripHalves: Line = {
  ...base,
  denominator: 2,
  ticksShown: false,
  mode: 'partition',
  skin: 'strip',
};
const stripFourths: Line = { ...stripHalves, denominator: 4 };
// No K01 template places, reads or names on a line yet (frac.line is K02): authored configs the
// model's schema accepts.
const placeFourths: Line = { ...base, denominator: 4, mode: 'place', target: { a: 3, b: 4 } };
const placeThirdsTwo: Line = {
  ...base,
  max: 2,
  denominator: 3,
  labels: 'all',
  mode: 'place',
  target: { a: 4, b: 3 },
};
const readRuler: Line = {
  ...base,
  denominator: 4,
  labels: 'all',
  mode: 'read',
  skin: 'ruler',
  target: { a: 3, b: 4 },
};
const equivalentTwo: Line = {
  ...base,
  max: 2,
  denominator: 4,
  labels: 'wholes',
  mode: 'equivalent',
  target: { a: 2, b: 4 },
};
const decimalTenths: Line = {
  ...base,
  denominator: 10,
  labels: 'wholes',
  mode: 'read',
  decimalLabels: true,
  target: { a: 3, b: 10 },
};

const meta = {
  title: 'Widgets/Fraction line',
  args: {
    config: stripFourths as WidgetConfig,
    tier: 'pictorial',
    disabled: false,
    onResponse: fn(),
    onInteract: fn(),
  },
  parameters: { ui: { stage: 'centered' } },
  render: renderWidget,
} satisfies Meta<WidgetHostProps>;

export default meta;
type Story = StoryObj<typeof meta>;

const ROOT = '.ni-fline';
const check = (root: HTMLElement) => within(root).getByRole('button', { name: 'Check' });
const marks = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.ni-fline__mark')];
const lastResponse = (onResponse: unknown) =>
  (onResponse as ReturnType<typeof fn>).mock.calls.at(-1)?.[0] as ResponseValue;

/** The line's 0 and its unit, in client px, from the drawn ends (the 0 and max ticks or ends). */
function scaleOf(root: HTMLElement, max: number) {
  const svg = root.querySelector('.ni-fline__svg') as SVGSVGElement;
  const r = svg.getBoundingClientRect();
  const ends = [...root.querySelectorAll<SVGLineElement>('line[data-tick]')].map((l) => ({
    k: Number(l.dataset.tick),
    x: l.x1.baseVal.value,
  }));
  const zero = ends.find((e) => e.k === 0)?.x ?? 0;
  const last = ends.reduce((a, b) => (b.k > a.k ? b : a));
  const unit = (last.x - zero) / max;
  const y =
    r.top + (root.querySelector('.ni-fline__mark, .ni-fline__strip, .ni-fline__axis') ? 0 : 0);
  return {
    at: (v: number) => ({ x: r.left + zero + v * unit, y: r.top + r.height / 2 }),
    unit,
    y,
  };
}

/** Every drawn tick sits at exactly k/denominator of the way along. */
async function expectTicksExact(root: HTMLElement, den: number, max: number) {
  const ticks = [...root.querySelectorAll<SVGLineElement>('line[data-tick]')];
  const pos = new Map(ticks.map((l) => [Number(l.dataset.tick), l.x1.baseVal.value]));
  const x0 = pos.get(0) as number;
  const xN = pos.get(den * max) as number;
  await expect(x0).toBeDefined();
  for (const [k, x] of pos) {
    await expect(Math.abs(x - (x0 + ((xN - x0) * k) / (den * max)))).toBeLessThan(1e-3);
  }
}

/** Every numeral on the line has digits drawn ≥ 32 px tall (measured from the rendered glyphs). */
async function expectBigNumerals(root: HTMLElement, at = 1) {
  const nums = [...root.querySelectorAll<SVGTextElement>('.ni-fline__num')];
  await expect(nums.length).toBeGreaterThanOrEqual(at);
  await expectNumeralInk(nums);
}

/** A tap on the stage at a value. */
async function tapAt(root: HTMLElement, v: number, max: number) {
  const p = scaleOf(root, max).at(v);
  const stage = root.querySelector('.ni-fline__stage') as HTMLElement;
  const init = (buttons: number): PointerEventInit => ({
    bubbles: true,
    pointerId: 1,
    pointerType: 'touch',
    clientX: p.x,
    clientY: p.y,
    button: 0,
    buttons,
  });
  (document.elementFromPoint(p.x, p.y) ?? stage).dispatchEvent(
    new PointerEvent('pointerdown', init(1)),
  );
  window.dispatchEvent(new PointerEvent('pointerup', init(0)));
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
}

/**
 * K at the smallest landscape area, FRA.01.t4 seed 2: tap the strip at a fourth, a half and three
 * fourths; three pins stand on the marks (K-sized, spaced); 0 and 1 label the ends. The response
 * passes fraction.partition.
 */
export const PartitionFourthsK: Story = {
  globals: { ageMode: 'k' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(root.querySelectorAll('line[data-tick]:not(.ni-fline__tick--whole)')).toHaveLength(
      0,
    );
    await expectBigNumerals(root, 2);
    await expect(check(root)).toBeDisabled();
    for (const v of [0.25, 0.5, 0.75]) await tapAt(root, v, 1);
    await expect(marks(root)).toHaveLength(3);
    await expectFitsArea(root, areaBox(canvasElement), 'k', [...marks(root), check(root)]);
    await userEvent.click(check(root));
    const r = lastResponse(args.onResponse);
    await expect(r).toEqual({ kind: 'state', value: { cuts: [0.25, 0.5, 0.75] } });
    await expect(
      stateChecker('fraction.partition')?.check(
        { denominator: 4, max: 1 },
        (r as { value: Record<string, unknown> }).value,
      ),
    ).toBe(true);
    const trace = traceOf(args.onInteract);
    await expect(trace.map((e) => `${e.t}:${e.target}`)).toEqual([
      'tap:line',
      'tap:line',
      'tap:line',
    ]);
    await expectTraceOrdered(trace);
  },
};

/** Tablet area, FRA.01.t4 seed 1: one mark in the middle; fits; the cut crosses the strip. */
export const PartitionHalvesTablet: Story = {
  args: { config: stripHalves },
  render: inArea('tablet'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await tapAt(root, 0.5, 1);
    await expectFitsArea(root, areaBox(canvasElement), 'g1-up', [...marks(root), check(root)]);
    await expect(root.querySelector('line.ni-fline__cut')).toHaveAttribute('data-cut', '0.5');
    await userEvent.click(check(root));
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'state', value: { cuts: [0.5] } });
  },
};

/** A mark put in the wrong place is dragged to the middle; tapping a pin takes it away. */
export const PartitionMoveAndRemove: Story = {
  args: { config: stripHalves },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await tapAt(root, 0.3, 1);
    await expect(marks(root)).toHaveLength(1);
    const s = scaleOf(root, 1);
    await pointerDrag(marks(root)[0] as HTMLElement, s.at(0.5), 'touch');
    await expect(root.querySelector('line.ni-fline__cut')).toHaveAttribute('data-cut', '0.5');
    await tapAt(root, 0.8, 1);
    await expect(marks(root)).toHaveLength(2);
    await userEvent.click(marks(root)[1] as HTMLElement);
    await expect(marks(root)).toHaveLength(1);
    await userEvent.click(check(root));
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'state', value: { cuts: [0.5] } });
    await expect(traceOf(args.onInteract).map((e) => `${e.t}:${e.target}`)).toEqual([
      'tap:line',
      'drag:mark-0',
      'drop:line',
      'tap:line',
      'undo:mark-1',
    ]);
  },
};

/**
 * Keyboard (06 §7): Tab to the strip, the cursor starts in the middle; Enter marks it; arrows move
 * it by twenty-fourths (6 left: a fourth; 12 right: three fourths), Enter marks each; Tab to check.
 */
export const PartitionKeyboard: Story = {
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const range = within(root).getByRole('slider', { name: 'The strip' });
    range.focus();
    await userEvent.keyboard('{Enter}');
    for (let i = 0; i < 6; i += 1) await userEvent.keyboard('{ArrowLeft}');
    await userEvent.keyboard('{Enter}');
    for (let i = 0; i < 12; i += 1) await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard(' ');
    await expect(marks(root)).toHaveLength(3);
    await userEvent.tab();
    await expect(check(root)).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(lastResponse(args.onResponse)).toEqual({
      kind: 'state',
      value: { cuts: [0.25, 0.5, 0.75] },
    });
  },
};

/**
 * Place (smallest landscape area): drag the dot with a finger to near three fourths; it snaps to
 * the 3/4 tick. Ticks sit at exactly k/4.
 */
export const PlaceDragLandscapeMin: Story = {
  args: { config: placeFourths },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const dot = within(root).getByRole('button', { name: 'Your dot' });
    await expectFitsArea(root, areaBox(canvasElement), 'g1-up', [dot, check(root)]);
    await expectTicksExact(root, 4, 1);
    // The fraction to place is written beside the dot: 3 over 4, numerals ≥ 32 px.
    const goal = root.querySelector('.ni-fline__goal') as HTMLElement;
    await expect(goal.textContent?.replace(/\s+/g, ' ').trim()).toBe('3 4');
    await expectNumeralInk(goal.querySelectorAll('span'));
    await pointerDrag(dot, scaleOf(root, 1).at(0.72), 'touch');
    // The placed dot stands above the ticks on a stem: it covers none of them.
    const dotBox = (
      root.querySelector('.ni-fline__dot--on') as HTMLElement
    ).getBoundingClientRect();
    const tickTop = Math.min(
      ...[...root.querySelectorAll('line[data-tick]')].map((t) => t.getBoundingClientRect().top),
    );
    await expect(dotBox.bottom).toBeLessThanOrEqual(tickTop);
    await userEvent.click(check(root));
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'placement', value: 0.75 });
    await expect(traceOf(args.onInteract).map((e) => `${e.t}:${e.target}`)).toEqual([
      'drag:dot',
      'drop:line',
    ]);
  },
};

/**
 * Tap-only mode (06 §7, #270): dragging the dot to three fourths moves nothing and starts no
 * drag; a tap on the line at three fourths places it, the same answer as the drag above.
 */
export const PlaceTapOnly: Story = {
  args: { config: placeFourths },
  parameters: { ui: { tapOnly: true } },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const dot = within(root).getByRole('button', { name: 'Your dot' });
    await pointerDrag(dot, scaleOf(root, 1).at(0.72), 'touch');
    await expect(root.querySelector('.ni-fline__dot--on')).toBeNull();
    await expect(traceOf(args.onInteract).filter((e) => e.t === 'drag' || e.t === 'drop')).toEqual(
      [],
    );
    await tapAt(root, 0.75, 1);
    await waitFor(() => expect(root.querySelector('.ni-fline__dot--on')).not.toBeNull());
    await userEvent.click(check(root));
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'placement', value: 0.75 });
  },
};

/**
 * A wider snap distance (06 §7, #270: 96 px, twice the default) lets a dot dropped 30 px below
 * the line still land on it; at the default 48 px the same drop sends it home.
 */
export const PlaceDropFartherWithWideSnap: Story = {
  args: { config: placeFourths },
  parameters: { ui: { snapRadiusPx: 96 } },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const dot = within(root).getByRole('button', { name: 'Your dot' });
    const stage = (root.querySelector('.ni-fline__stage') as HTMLElement).getBoundingClientRect();
    const at = scaleOf(root, 1).at(0.75);
    await pointerDrag(dot, { x: at.x, y: stage.bottom + 30 }, 'touch');
    await waitFor(() => expect(root.querySelector('.ni-fline__dot--on')).not.toBeNull());
    await userEvent.click(check(root));
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'placement', value: 0.75 });
  },
};

/** The same drop 30 px below the line at the default snap distance: the dot goes home. */
export const PlaceDropTooFarAtDefaultSnap: Story = {
  args: { config: placeFourths },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const dot = within(root).getByRole('button', { name: 'Your dot' });
    const stage = (root.querySelector('.ni-fline__stage') as HTMLElement).getBoundingClientRect();
    const at = scaleOf(root, 1).at(0.75);
    await pointerDrag(dot, { x: at.x, y: stage.bottom + 30 }, 'touch');
    await expect(root.querySelector('.ni-fline__dot--on')).toBeNull();
    await expect(traceOf(args.onInteract).map((e) => `${e.t}:${e.target}`)).toEqual([
      'drag:dot',
      'drop:none',
    ]);
  },
};

/** A point level with the line, 12% of its length past the right end (between 8% and 16%). */
function pastTheEnd(root: HTMLElement) {
  const s = scaleOf(root, 1);
  const a = s.at(0);
  const b = s.at(1);
  return { x: b.x + 0.12 * (b.x - a.x), y: b.y };
}

/**
 * Past either end the reach scales too (06 §7, #270): at 96 px a dot let go 12% of the line past
 * its end lands on the end; at the default 48 px (8%) the same drop sends it home.
 */
export const PlaceDropPastTheEndWithWideSnap: Story = {
  args: { config: placeFourths },
  parameters: { ui: { snapRadiusPx: 96 } },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const dot = within(root).getByRole('button', { name: 'Your dot' });
    await pointerDrag(dot, pastTheEnd(root), 'touch');
    await waitFor(() => expect(root.querySelector('.ni-fline__dot--on')).not.toBeNull());
    await userEvent.click(check(root));
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'placement', value: 1 });
  },
};

/** The same drop past the end at the default snap distance: the dot goes home. */
export const PlaceDropPastTheEndAtDefaultSnap: Story = {
  args: { config: placeFourths },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const dot = within(root).getByRole('button', { name: 'Your dot' });
    await pointerDrag(dot, pastTheEnd(root), 'touch');
    await expect(root.querySelector('.ni-fline__dot--on')).toBeNull();
    await expect(traceOf(args.onInteract).map((e) => `${e.t}:${e.target}`)).toEqual([
      'drag:dot',
      'drop:none',
    ]);
  },
};

/** Place by keyboard on a line to 2 in thirds (labels on every tick, stacked, ≥ 32 px). */
export const PlaceKeyboardThirds: Story = {
  args: { config: placeThirdsTwo },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectTicksExact(root, 3, 2);
    await expectBigNumerals(root, 5);
    await expectLabelsClear(root);
    const range = within(root).getByRole('slider', { name: 'The number line' });
    range.focus();
    for (let i = 0; i < 4; i += 1) await userEvent.keyboard('{ArrowRight}');
    check(root).focus();
    await userEvent.keyboard('{Enter}');
    const r = lastResponse(args.onResponse) as { kind: string; value: number };
    await expect(r.kind).toBe('placement');
    await expect(r.value).toBeCloseTo(4 / 3, 9);
  },
};

/**
 * Read on a ruler at the smallest landscape area: the flag stands at 3/4; the ruler's labels are
 * stacked fractions (each digit ≥ 32 px). Type 3 over 4.
 */
export const ReadRulerLandscapeMin: Story = {
  args: { config: readRuler },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    const top = canvas.getByRole('button', { name: 'Top number' });
    const bottom = canvas.getByRole('button', { name: 'Bottom number' });
    await expectFitsArea(root, areaBox(canvasElement), 'g1-up', [
      top,
      bottom,
      ...root.querySelectorAll<HTMLElement>('.ni-fentry__key'),
      check(root),
    ]);
    await expectTicksExact(root, 4, 1);
    await expectBigNumerals(root, 5);
    await expectLabelsClear(root);
    await expect(root.querySelector('.ni-fline__flag')).toHaveAttribute('data-at', '0.75');
    await userEvent.click(top);
    await userEvent.click(canvas.getByRole('button', { name: '3' }));
    await userEvent.click(bottom);
    await userEvent.click(canvas.getByRole('button', { name: '4' }));
    await userEvent.click(check(root));
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'numbers', values: [3, 4] });
  },
};

/** Equivalent on a line to 2 (tablet area): the flag at 2/4; typing 1 over 2 answers [1, 2]. */
export const EquivalentTablet: Story = {
  args: { config: equivalentTwo },
  render: inArea('tablet'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    await expectTicksExact(root, 4, 2);
    await userEvent.click(canvas.getByRole('button', { name: 'Top number' }));
    await userEvent.keyboard('1');
    await userEvent.click(canvas.getByRole('button', { name: 'Bottom number' }));
    await userEvent.keyboard('2');
    await expectFitsArea(root, areaBox(canvasElement), 'g1-up', [check(root)]);
    await userEvent.click(check(root));
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'numbers', values: [1, 2] });
  },
};

/** Decimal labels (DEC.01): one box and a decimal point; 0.3 answers a number. */
export const DecimalRead: Story = {
  args: { config: decimalTenths },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    await expectTicksExact(root, 10, 1);
    await userEvent.click(canvas.getByRole('button', { name: 'Dot' }));
    await userEvent.click(canvas.getByRole('button', { name: '3' }));
    await expect(canvas.getByRole('button', { name: 'Your answer 0.3' })).toBeVisible();
    await userEvent.click(check(root));
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'number', value: 0.3 });
  },
};

/**
 * DEC.01.t2 edges (#17 slice 7c): one tap of Dot draws "0."; Go back one takes the drawn zero too;
 * a comma typed on a keyboard shows a point; "0." alone is sent as 0 (a plain wrong answer).
 */
export const DecimalEntryEdges: Story = {
  args: { config: decimalTenths },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    await expectPointAfterZero(root);
    const dot = canvas.getByRole('button', { name: 'Dot' });
    await userEvent.click(dot);
    await expect(canvas.getByRole('button', { name: 'Your answer 0.' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Go back one' }));
    await expect(canvas.queryByRole('button', { name: /^Your answer 0/ })).toBeNull();
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard(',');
    await expect(canvas.getByRole('button', { name: 'Your answer 0.' })).toBeVisible();
    await userEvent.click(check(root));
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'number', value: 0 });
  },
};

/** `disabled`: no marks, no input. */
export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await tapAt(root, 0.5, 1);
    await expect(marks(root)).toHaveLength(0);
    await expect(args.onInteract).not.toHaveBeenCalled();
  },
};

const demoController: WidgetDemo = createDemoController({ strict: true });

/** Demo (03 §6.3), FRA.01.t4 seed 2's solution: the guide marks the fourths one by one. */
export const DemoPartition: Story = {
  args: { disabled: true, demo: demoController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await demoController.play({ op: 'partition', args: { b: 4 } });
    await expect(
      [...root.querySelectorAll('line.ni-fline__cut')].map((l) => l.getAttribute('data-cut')),
    ).toEqual(['0.25', '0.5', '0.75']);
    await expect(demoController.play({ op: 'cut' })).rejects.toBeInstanceOf(
      UnsupportedWidgetOpError,
    );
  },
};

const hopController: WidgetDemo = createDemoController({ strict: true });

/**
 * Demo on a place item: three hops of a fourth land the dot on 3/4; a label writes 1/4. The hops
 * are counted aloud with speakOnTap off (the default since the owner's decision of 2026-12-04, 02 §5.8): a worked solution is narration, not a tap.
 */
export const DemoHops: Story = {
  args: { config: placeFourths, disabled: true, demo: hopController },
  parameters: { ui: { audio: spyAudio() } },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    const root = await findWidget(canvasElement, ROOT);
    await hopController.play({ op: 'hop', args: { k: 3 } });
    for (const n of [1, 2, 3]) await expect(audio.sayPhrases).toHaveBeenCalledWith([{ number: n }]);
    await expect(root.querySelector('.ni-fline__hops')).toHaveAttribute('data-hops', '3');
    await expect(root.querySelectorAll('.ni-fline__hop')).toHaveLength(3);
    await hopController.play({ op: 'label', args: { a: 1, b: 4 } });
    await expect(root.querySelector('.ni-fline__frac--hint')).not.toBeNull();
    await hopController.play({ op: 'drop', args: { at: 0.5 } });
    await expect(root.querySelector('.ni-fline__dot--on')).not.toBeNull();
  },
};

const inviteController: WidgetDemo = createDemoController({ strict: true });

/** The child's turn: the guide's hand points at the middle of the strip, where the mark goes. */
export const DemoInvite: Story = {
  globals: { ageMode: 'k' },
  args: { config: stripHalves, demo: inviteController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    inviteController.invite({ op: 'drop', args: { at: 0.5 } });
    await waitFor(() => expect(root.querySelector('.ni-hand')).not.toBeNull());
    // The invited spot is ringed, centred on 1/2 and on the strip; the hand points at it.
    const spot = root.querySelector('.ni-fline__spot') as HTMLElement;
    const r = spot.getBoundingClientRect();
    await expect(Math.abs((r.left + r.right) / 2 - scaleOf(root, 1).at(0.5).x)).toBeLessThan(1);
    const strip = (root.querySelector('.ni-fline__strip') as SVGElement).getBoundingClientRect();
    await expect(r.top).toBeGreaterThanOrEqual(strip.top - 1);
    await expect(r.bottom).toBeLessThanOrEqual(strip.bottom + 1);
    await expectPointerOn(root.querySelector('.ni-hand') as HTMLElement, spot, root);
    await expectSingleInvite(root);
    // The story ends in the invited state: the ring and the guide's hand stay visible.
    await expect(spot).toBeVisible();
    await expect(root.querySelector('.ni-hand') as HTMLElement).toBeVisible();
  },
};

const reducedController: WidgetDemo = createDemoController({ strict: true });

/** Reduced motion: the marks appear at once. */
export const DemoReducedMotion: Story = {
  globals: { motion: 'reduced' },
  args: { disabled: true, demo: reducedController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await reducedController.play({ op: 'partition', args: { b: 4 } });
    // Instant is checked by the effect, never by the clock: once the op resolves, the result is
    // drawn and nothing is still moving.
    await expect(
      root.getAnimations({ subtree: true }).filter((a) => a.playState === 'running'),
    ).toHaveLength(0);
    await expect(root.querySelectorAll('line.ni-fline__cut')).toHaveLength(3);
  },
};

/**
 * Size rules for the pins when the strip is marked into eighths (tablet, K). Eighths are beyond
 * what a partition item may ask for (the model's MAX_PARTITION_PARTS is 6, the smallest area's
 * limit); this shows the tablet area has the room.
 */
export const EighthsPinsK: Story = {
  globals: { ageMode: 'k' },
  args: { config: { ...stripHalves, denominator: 8 } },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    for (let k = 1; k < 8; k += 1) await tapAt(root, k / 8, 1);
    await expect(marks(root)).toHaveLength(7);
    for (const m of marks(root)) await expectTargetSize(m, 'k');
    await expectTargetGaps(marks(root));
  },
};

// ---------- evidence audit: labels clear, stress ----------

/**
 * Labels sit outside the line, below the band or ticks they name (≥ 12 px), and never touch each
 * other (≥ 12 px apart), as drawn.
 */
async function expectLabelsClear(root: HTMLElement) {
  const labels = [
    ...root.querySelectorAll<SVGGraphicsElement>(
      '.ni-fline__labels > .ni-fline__frac, .ni-fline__labels > text',
    ),
  ].map((l) => l.getBoundingClientRect());
  await expect(labels.length).toBeGreaterThan(0);
  const bottoms = [
    ...root.querySelectorAll<SVGGraphicsElement>(
      'line[data-tick], .ni-fline__strip, .ni-fline__ruler, .ni-fline__axis',
    ),
  ].map((t) => t.getBoundingClientRect().bottom);
  const lineBottom = Math.max(...bottoms);
  // Vertical clearance from the DRAWN digits (the text line box includes the font's tall ascent):
  // the top of the ink is the baseline minus the digits' measured ascent.
  const ctx = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
  for (const text of root.querySelectorAll<SVGTextElement>('.ni-fline__labels text')) {
    const cs = getComputedStyle(text);
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const ascent = ctx.measureText(text.textContent ?? '0').actualBoundingBoxAscent;
    const svgTop = (text.ownerSVGElement as SVGSVGElement).getBoundingClientRect().top;
    const baseline = svgTop + (text.y.baseVal.getItem(0)?.value ?? 0);
    await expect(baseline - ascent - lineBottom, 'label clear of the line').toBeGreaterThanOrEqual(
      11.5,
    );
  }
  const sorted = [...labels].sort((a, b) => a.left - b.left);
  for (let i = 1; i < sorted.length; i += 1) {
    const a = sorted[i - 1] as DOMRect;
    const b = sorted[i] as DOMRect;
    await expect(b.left - a.right, 'labels apart').toBeGreaterThanOrEqual(11.5);
  }
}

// Stress (authored): a line to 3 in twelfths, every tick labelled where it fits.
const twelfthsToThree: Line = {
  ...base,
  max: 3,
  denominator: 12,
  labels: 'all',
  mode: 'place',
  target: { a: 30, b: 12 },
};

async function expectTwelfthsFit(canvasElement: HTMLElement, ageMode: 'k' | 'g1-up') {
  const root = await findWidget(canvasElement, ROOT);
  const dot = within(root).getByRole('button', { name: 'Your dot' });
  await expectFitsArea(root, areaBox(canvasElement), ageMode, [dot, check(root)]);
  await expectTicksExact(root, 12, 3);
  await expectBigNumerals(root, 4);
  await expectLabelsClear(root);
}

/** Stress: 0 to 3 in twelfths (37 ticks), labels thinned to fit, at the tablet area. */
export const TwelfthsToThreeTablet: Story = {
  args: { config: twelfthsToThree },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => expectTwelfthsFit(canvasElement, 'g1-up'),
};

/** Stress: the same at the smallest landscape area, K. */
export const TwelfthsToThreeLandscapeMinK: Story = {
  globals: { ageMode: 'k' },
  args: { config: twelfthsToThree },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => expectTwelfthsFit(canvasElement, 'k'),
};

/**
 * Stress: a strip marked into sixths (the most a partition asks for) at the smallest landscape
 * area: all five pins fit, each a full target, 12 px apart.
 */
export const SixthsMarksLandscapeMin: Story = {
  args: { config: { ...stripHalves, denominator: 6 } },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    for (let k = 1; k < 6; k += 1) await tapAt(root, k / 6, 1);
    await expect(marks(root)).toHaveLength(5);
    await expectFitsArea(root, areaBox(canvasElement), 'g1-up', [...marks(root), check(root)]);
    for (const m of marks(root)) await expectTargetSize(m, 'g1-up');
    await expectTargetGaps(marks(root));
  },
};

/** The same in K: five 80 px pins keep their 12 px gaps. */
export const SixthsMarksLandscapeMinK: Story = {
  globals: { ageMode: 'k' },
  args: { config: { ...stripHalves, denominator: 6 } },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    for (let k = 1; k < 6; k += 1) await tapAt(root, k / 6, 1);
    await expect(marks(root)).toHaveLength(5);
    await expectFitsArea(root, areaBox(canvasElement), 'k', [...marks(root), check(root)]);
    for (const m of marks(root)) await expectTargetSize(m, 'k');
    await expectTargetGaps(marks(root));
  },
};

// ---------- taking back where it sits ----------

/** A mark is taken away by tapping the line where it stands, or with Enter on its pin. */
export const MarkTakenBackOnTheLine: Story = {
  args: { config: stripFourths },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await tapAt(root, 0.25, 1);
    await tapAt(root, 0.5, 1);
    await expect(marks(root)).toHaveLength(2);
    // The line itself, where the first mark stands.
    await tapAt(root, 0.25, 1);
    await expect(marks(root)).toHaveLength(1);
    await expect(root.querySelector('line.ni-fline__cut')).toHaveAttribute('data-cut', '0.5');
    // The keyboard: Tab reaches the pin, Enter takes it away.
    const pin = marks(root)[0] as HTMLElement;
    pin.focus();
    await expect(pin).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(marks(root)).toHaveLength(0);
    await expect(check(root)).toBeDisabled();
    await expect(traceOf(args.onInteract).map((e) => `${e.t}:${e.target}`)).toEqual([
      'tap:line',
      'tap:line',
      'undo:mark-0',
      'undo:mark-0',
    ]);
  },
};

/** The placed dot is taken back by tapping it, by Enter on it, or by dragging it off the line. */
export const PlacedDotTakenBack: Story = {
  args: { config: placeFourths },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const placed = () => root.querySelector<HTMLElement>('.ni-fline__dot--on');
    const home = () => root.querySelector<HTMLElement>('.ni-fline__home .ni-fline__dot');
    await tapAt(root, 0.5, 1);
    await expect(placed()).not.toBeNull();
    await expect(home()).toBeNull();
    await expectTargetSize(placed() as HTMLElement, 'g1-up');
    // Tap it where it sits.
    await userEvent.click(placed() as HTMLElement);
    await expect(placed()).toBeNull();
    await expect(home()).not.toBeNull();
    await expect(check(root)).toBeDisabled();
    // Keyboard.
    await tapAt(root, 0.75, 1);
    (placed() as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    await expect(placed()).toBeNull();
    // Dragged off the line.
    await tapAt(root, 0.75, 1);
    const box = root.getBoundingClientRect();
    await pointerDrag(placed() as HTMLElement, { x: box.left + 40, y: box.bottom + 300 }, 'touch');
    await expect(placed()).toBeNull();
    await expect(home()).not.toBeNull();
    await expect(
      traceOf(args.onInteract)
        .map((e) => `${e.t}:${e.target}`)
        .filter((e) => e.startsWith('undo')),
    ).toEqual(['undo:dot', 'undo:dot', 'undo:dot']);
    // And it can be placed again and checked.
    await tapAt(root, 0.75, 1);
    await userEvent.click(check(root));
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'placement', value: 0.75 });
  },
};

// #17 slice 5b: a screen-reader child learns where the point is by counting ticks, never by
// hearing the fraction.
const placeFourthsTwo: Line = {
  ...base,
  max: 2,
  denominator: 4,
  labels: 'wholes',
  mode: 'place',
  target: { a: 5, b: 4 },
};

/** The slider says "Tick k of n between lo and hi", and a whole its number (FRA.11 on 0 to 2). */
export const PlaceSliderCountsTicks: Story = {
  args: { config: placeFourthsTwo },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const range = within(root).getByRole('slider', { name: 'The number line' });
    range.focus();
    await expect(range).toHaveAttribute('aria-valuetext', '0');
    await userEvent.keyboard('{ArrowRight}');
    await expect(range).toHaveAttribute('aria-valuetext', 'Tick 1 of 4 between 0 and 1');
    for (let i = 0; i < 3; i += 1) await userEvent.keyboard('{ArrowRight}');
    await expect(range).toHaveAttribute('aria-valuetext', '1');
    await userEvent.keyboard('{ArrowRight}');
    await expect(range).toHaveAttribute('aria-valuetext', 'Tick 1 of 4 between 1 and 2');
    check(root).focus();
    await userEvent.keyboard('{Enter}');
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'placement', value: 1.25 });
  },
};

/** A read line's picture says where the flag is as a counted tick (FRA.11 on 0 to 2). */
export const ReadFlagCounted: Story = {
  args: { config: { ...placeFourthsTwo, mode: 'read' } },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(
      within(root).getByRole('img', {
        name: 'A number line from 0 to 2. The flag is on tick 1 of 4 between 1 and 2.',
      }),
    ).toBeVisible();
  },
};

// ---------- portrait (06 §1: 800 × 1280; #264) ----------

/** A centre's x. */
const centreX = (el: Element) => {
  const r = el.getBoundingClientRect();
  return (r.left + r.right) / 2;
};

/** The story area's content box, across. */
const areaAcross = (canvasElement: HTMLElement) => {
  const box = areaBox(canvasElement);
  const r = box.getBoundingClientRect();
  const cs = getComputedStyle(box);
  const n = (v: string) => Number.parseFloat(v) || 0;
  return (
    r.width -
    n(cs.borderLeftWidth) -
    n(cs.paddingLeft) -
    n(cs.borderRightWidth) -
    n(cs.paddingRight)
  );
};

/**
 * Portrait: one column. The line over the whole width, the answer group (the fraction boxes and
 * their keys, or the fraction to place and its dot) 12 px or more under it, and Check on its own
 * row 12 px or more under the answer group and centred on it within 8 px. The numerals are larger
 * than landscape's 52 px with the height portrait has to spare.
 */
async function expectPortraitColumn(canvasElement: HTMLElement, root: HTMLElement) {
  await expect(root).toHaveAttribute('data-portrait', 'true');
  const stage = (root.querySelector('.ni-fline__stage') as HTMLElement).getBoundingClientRect();
  const parts = root.querySelector('.ni-fentry')
    ? [root.querySelector('.ni-fentry__fraction'), root.querySelector('.ni-fentry__pad')]
    : [root.querySelector('.ni-fline__goalrow')];
  const rects = parts.map((p) => (p as Element).getBoundingClientRect());
  const group = {
    left: Math.min(...rects.map((r) => r.left)),
    right: Math.max(...rects.map((r) => r.right)),
    top: Math.min(...rects.map((r) => r.top)),
    bottom: Math.max(...rects.map((r) => r.bottom)),
  };
  const c = check(root).getBoundingClientRect();
  await expect(group.top - stage.bottom, 'the answer group under the line').toBeGreaterThanOrEqual(
    11.5,
  );
  await expect(c.top - group.bottom, 'Check under the answer group').toBeGreaterThanOrEqual(11.5);
  await expect(
    Math.abs(centreX(check(root)) - (group.left + group.right) / 2),
    'Check centred under the answer group',
  ).toBeLessThanOrEqual(8);
  await expect(stage.width, 'the line over the whole width').toBeGreaterThanOrEqual(
    areaAcross(canvasElement) * 0.85,
  );
  for (const n of root.querySelectorAll('.ni-fline__num')) {
    await expect(
      Number.parseFloat(getComputedStyle(n).fontSize),
      'portrait numerals',
    ).toBeGreaterThan(52);
  }
}

/** Read on a line to 2 in fourths (FRA.11.t3 seed 1, the flag at 7/4). */
const readFourthsTwo: Line = {
  ...base,
  max: 2,
  denominator: 4,
  labels: 'wholes',
  mode: 'read',
  target: { a: 7, b: 4 },
};

/**
 * Portrait (G1+), FRA.11.t3 seed 1: the line over the whole width, the boxes and keys under it,
 * Check centred under them. Typing 7, then 3 for the bottom number, "Go back one" and 4 leaves the
 * line where it was; Check sends 7 over 4.
 */
export const ReadPortrait: Story = {
  args: { config: readFourthsTwo },
  render: inArea('portrait'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    const top = canvas.getByRole('button', { name: 'Top number' });
    const bottom = canvas.getByRole('button', { name: 'Bottom number' });
    await expectFitsArea(root, areaBox(canvasElement), 'g1-up', [
      top,
      bottom,
      ...root.querySelectorAll<HTMLElement>('.ni-fentry__key'),
      check(root),
    ]);
    await expectPortraitColumn(canvasElement, root);
    await expectTicksExact(root, 4, 2);
    await expectBigNumerals(root, 3);
    await expectLabelsClear(root);
    const line = () =>
      (root.querySelector('.ni-fline__svg') as SVGSVGElement).getBoundingClientRect();
    const before = line();
    await userEvent.click(top);
    await userEvent.click(canvas.getByRole('button', { name: '7' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Bottom number' }));
    await userEvent.click(canvas.getByRole('button', { name: '3' }));
    await expect(canvas.getByRole('button', { name: 'Bottom number 3' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Go back one' }));
    await userEvent.click(canvas.getByRole('button', { name: '4' }));
    await expect(canvas.getByRole('button', { name: 'Bottom number 4' })).toBeVisible();
    await expect(line().left).toBeCloseTo(before.left, 1);
    await expect(line().top).toBeCloseTo(before.top, 1);
    await expect(line().width).toBeCloseTo(before.width, 1);
    await userEvent.click(check(root));
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'numbers', values: [7, 4] });
  },
};

/**
 * Portrait in kindergarten mode (80 px keys), FRA.04.t2 seed 1: a ruler in eighths, the densest
 * fraction ruler a template draws. Typed on the keyboard (1, ArrowDown, 8, Enter on Check): the
 * same answer as tapping.
 */
export const ReadRulerEighthsPortraitK: Story = {
  args: {
    config: { ...readRuler, denominator: 8, labels: 'ends', target: { a: 1, b: 8 } },
  },
  globals: { ageMode: 'k' },
  render: inArea('portrait'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    const top = canvas.getByRole('button', { name: 'Top number' });
    await expectFitsArea(root, areaBox(canvasElement), 'k', [
      top,
      canvas.getByRole('button', { name: 'Bottom number' }),
      ...root.querySelectorAll<HTMLElement>('.ni-fentry__key'),
      check(root),
    ]);
    await expectPortraitColumn(canvasElement, root);
    await expectTicksExact(root, 8, 1);
    await expectLabelsClear(root);
    top.focus();
    await userEvent.keyboard('1{ArrowDown}8');
    await expect(canvas.getByRole('button', { name: 'Bottom number 8' })).toBeVisible();
    check(root).focus();
    await userEvent.keyboard('{Enter}');
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'numbers', values: [1, 8] });
  },
};

/**
 * Portrait in kindergarten mode, placing on a line to 2 in fourths: the dot at the first tick and
 * at the last (Home, End) stands inside the area over its tick, both end labels in view; dragged by
 * touch to three halves, Check sends 1.5.
 */
export const PlacePortraitEndsK: Story = {
  args: { config: { ...placeFourthsTwo, target: { a: 3, b: 2 } } },
  globals: { ageMode: 'k' },
  render: inArea('portrait'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const dot = within(root).getByRole('button', { name: 'Your dot' });
    await expectFitsArea(root, areaBox(canvasElement), 'k', [dot, check(root)]);
    await expectPortraitColumn(canvasElement, root);
    const inner = areaBox(canvasElement).getBoundingClientRect();
    const range = within(root).getByRole('slider', { name: 'The number line' });
    for (const [k, at] of [
      ['{Home}', 0],
      ['{End}', 2],
    ] as const) {
      range.focus();
      await userEvent.keyboard(k);
      const placed = root.querySelector('.ni-fline__dot--on') as HTMLElement;
      await expect(placed).not.toBeNull();
      const r = placed.getBoundingClientRect();
      await expect(r.left, `the dot at ${at}: left`).toBeGreaterThanOrEqual(inner.left);
      await expect(r.right, `the dot at ${at}: right`).toBeLessThanOrEqual(inner.right);
      await expect(r.top, `the dot at ${at}: top`).toBeGreaterThanOrEqual(inner.top);
      const tick = root.querySelector(`line[data-tick="${at * 4}"]`) as Element;
      await expect(Math.abs(centreX(placed) - centreX(tick))).toBeLessThan(1);
      for (const label of root.querySelectorAll('.ni-fline__labels > text')) {
        const l = label.getBoundingClientRect();
        await expect(l.left).toBeGreaterThanOrEqual(inner.left);
        await expect(l.right).toBeLessThanOrEqual(inner.right);
      }
    }
    const placed = root.querySelector('.ni-fline__dot--on') as HTMLElement;
    await pointerDrag(placed, scaleOf(root, 2).at(1.5), 'touch');
    // The dot stands over the tick for 6/4 (the slider keeps its keyboard cursor while focused).
    await waitFor(() =>
      expect(
        Math.abs(
          centreX(root.querySelector('.ni-fline__dot--on') as Element) -
            centreX(root.querySelector('line[data-tick="6"]') as Element),
        ),
      ).toBeLessThan(1),
    );
    await userEvent.click(check(root));
    await expect(lastResponse(args.onResponse)).toEqual({ kind: 'placement', value: 1.5 });
  },
};

/** Every tick 0 … den × max is drawn (none dropped), at exact even spacing. */
async function expectEveryTick(root: HTMLElement, den: number, max: number) {
  const ks = [...root.querySelectorAll<SVGLineElement>('line[data-tick]')]
    .map((l) => Number(l.dataset.tick))
    .sort((a, b) => a - b);
  await expect(ks).toEqual(Array.from({ length: den * max + 1 }, (_, k) => k));
  await expectTicksExact(root, den, max);
}

/** The fraction labels drawn, as `a/b`. */
const fractionLabels = (root: HTMLElement) =>
  [...root.querySelectorAll('.ni-fline__labels > .ni-fline__frac')].map((g) =>
    [...g.querySelectorAll('text')].map((t) => (t.textContent ?? '').trim()).join('/'),
  );

/**
 * Every whole number on the line is labelled, at least `fractions` ticks between them keep their
 * fraction labels, and no two labels touch (12 px apart).
 */
async function expectWholesLabelledAndClear(root: HTMLElement, max: number, fractions: number) {
  const texts = [...root.querySelectorAll('.ni-fline__labels > text')].map((t) =>
    (t.textContent ?? '').trim(),
  );
  for (let w = 0; w <= max; w += 1) await expect(texts).toContain(String(w));
  await expect(fractionLabels(root).length, 'fraction labels kept').toBeGreaterThanOrEqual(
    fractions,
  );
  await expectLabelsClear(root);
}

/**
 * A read line to 2 in eighths with every tick labelled where it fits (authored stress: no template
 * labels every tick). Labels are kept on a stride plus every whole; a stride label too close to a
 * whole's label is left out (15/8 beside 2), so every whole is labelled and all labels are 12 px
 * apart.
 */
const readEighthsAllTwo: Line = {
  ...base,
  max: 2,
  denominator: 8,
  labels: 'all',
  mode: 'read',
  target: { a: 7, b: 8 },
};

/** Portrait (G1+): the larger numerals keep every whole labelled and every label apart. */
export const ReadEighthsAllPortrait: Story = {
  args: { config: readEighthsAllTwo },
  render: inArea('portrait'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPortraitColumn(canvasElement, root);
    await expectEveryTick(root, 8, 2);
    await expectWholesLabelledAndClear(root, 2, 1);
  },
};

/** The same line in landscape, at the tablet area and at the smallest one. */
export const ReadEighthsAllTablet: Story = {
  args: { config: readEighthsAllTwo },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectEveryTick(root, 8, 2);
    await expectWholesLabelledAndClear(root, 2, 1);
  },
};

/**
 * At the smallest area the ticks are 14.5 px apart: the stride's 6/8 and 12/8 would come within a
 * label's gap of 1 and 2 (they overlapped them by 13 px before), so only the wholes are labelled.
 */
export const ReadEighthsAllLandscapeMinK: Story = {
  args: { config: readEighthsAllTwo },
  globals: { ageMode: 'k' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectEveryTick(root, 8, 2);
    await expectWholesLabelledAndClear(root, 2, 0);
  },
};

/**
 * Keyboard order follows the layout. Portrait: the boxes, the keys, then Check (on the row under
 * them): Tab from the bottom box reaches the first key, and from "Go back one" reaches Check.
 * Landscape keeps its order: the boxes, Check under them, then the keys.
 */
async function typeSevenFourths(root: HTMLElement) {
  const canvas = within(root);
  await userEvent.click(canvas.getByRole('button', { name: 'Top number' }));
  await userEvent.click(canvas.getByRole('button', { name: '7' }));
  await userEvent.click(canvas.getByRole('button', { name: 'Bottom number' }));
  await userEvent.click(canvas.getByRole('button', { name: '4' }));
  await expect(check(root)).toBeEnabled();
}

export const ReadPortraitTabOrder: Story = {
  args: { config: readFourthsTwo },
  render: inArea('portrait'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    await expect(root).toHaveAttribute('data-portrait', 'true');
    await typeSevenFourths(root);
    canvas.getByRole('button', { name: 'Bottom number 4' }).focus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: '1' })).toHaveFocus();
    canvas.getByRole('button', { name: 'Go back one' }).focus();
    await userEvent.tab();
    await expect(check(root)).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(canvas.getByRole('button', { name: 'Go back one' })).toHaveFocus();
  },
};

export const ReadTabletTabOrder: Story = {
  args: { config: readFourthsTwo },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    await expect(root).not.toHaveAttribute('data-portrait');
    await typeSevenFourths(root);
    canvas.getByRole('button', { name: 'Bottom number 4' }).focus();
    await userEvent.tab();
    await expect(check(root)).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: '1' })).toHaveFocus();
  },
};

/**
 * A line to 1 in fifths, every tick labelled where it fits, at the smallest landscape area in K:
 * the stride keeps 2/5 and 4/5, and 4/5 clears the label 1 beside it, so both stay.
 */
export const ReadFifthsAllLandscapeMinK: Story = {
  args: {
    config: { ...base, denominator: 5, labels: 'all', mode: 'read', target: { a: 3, b: 5 } },
  },
  globals: { ageMode: 'k' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectEveryTick(root, 5, 1);
    await expectWholesLabelledAndClear(root, 1, 2);
    await expect(fractionLabels(root)).toEqual(expect.arrayContaining(['2/5', '4/5']));
  },
};

/**
 * A line to 1 in ninths, every tick labelled where it fits, in a card `card` px wide (between the
 * smallest landscape area and the tablet's), so the line is `line` px (± 2.5, in the loaded type).
 * The stride keeps every second ninth; whether 8/9 stays beside the label 1 is decided from the
 * drawn widths: it stays while it is drawn at least the 12 px labels keep apart from 1, as main
 * draws it, and goes once it would come closer. The labels left are clear of each other.
 */
const ninthsOnLine = (card: number, line: number, fractions: string[]): Story => ({
  args: {
    config: { ...base, denominator: 9, labels: 'all', mode: 'read', target: { a: 4, b: 9 } },
  },
  render: (args) => (
    <div
      className="story-widget-area"
      style={{
        width: card,
        height: 493,
        boxSizing: 'border-box',
        display: 'grid',
        placeItems: 'center',
        overflow: 'auto',
        padding: 24,
        border: '3px solid var(--color-sand-deep)',
        background: 'var(--color-sand)',
      }}
    >
      <WidgetHost {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    // The side's width (and so the line's) and the labels' widths are the loaded type's.
    await document.fonts.ready;
    for (let i = 0; i < 3; i += 1) await new Promise((r) => requestAnimationFrame(r));
    const lineW = (root.querySelector('.ni-fline__svg') as SVGSVGElement).getBoundingClientRect()
      .width;
    await expect(lineW, 'the line this case is about').toBeGreaterThanOrEqual(line - 2.5);
    await expect(lineW, 'the line this case is about').toBeLessThanOrEqual(line + 2.5);
    await expectEveryTick(root, 9, 1);
    await expectWholesLabelledAndClear(root, 1, fractions.length);
    await expect(fractionLabels(root)).toEqual(fractions);
  },
});

/** A 502 px line: 8/9 is drawn about 20 px from 1, so it stays. */
export const ReadNinthsAllLine502 = ninthsOnLine(1093, 502, ['2/9', '4/9', '6/9', '8/9']);
/**
 * A 484 px line: 8/9 is drawn about 18 px from 1, so it stays (an estimate of the digits' width,
 * wider than the drawn one, left it out).
 */
export const ReadNinthsAllLine484 = ninthsOnLine(1075, 484, ['2/9', '4/9', '6/9', '8/9']);
/** A 424 px line: 8/9 would be drawn about 11 px from 1, closer than 12, so it goes. */
export const ReadNinthsAllLine424 = ninthsOnLine(1014, 424, ['2/9', '4/9', '6/9']);

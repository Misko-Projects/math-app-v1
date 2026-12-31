import { FRACTION_PARTS_MAX, type StimulusSpec, type WidgetConfig } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { expectPictureNumerals, setAreaRoom } from '../../test-support/pictureNumerals';
import { expectFractionPictures, expectOneScale } from '../../test-support/pictureStory';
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
  expectInside,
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
 * `order` (03 §5.5): put the cards in order, left to right. Growing pebbles above the slots say
 * "small to big" without words (shrinking for big to small). Drag, tap-to-place or keyboard; tap a
 * placed card to send it back. Pinned cards (`fixed`) cannot move. "Check" answers the values in
 * slot order. Fixtures are what `count.sequence` builds for CNT.01.t3 and CNT.09.t4.
 */

type Config = ConfigFor<'order'>;

const cards = (values: number[]): Config['items'] =>
  values.map((v, i) => ({ id: `item-${i}`, value: v, label: String(v) }));

/** CNT.01.t3: order 4 numbers, small to big (shuffled by the item RNG). */
const fourUp: Config = { format: 'order', items: cards([8, 6, 9, 7]), direction: 'asc' };

/** CNT.09.t4-style across a decade, with one pinned card. */
const decade: Config = {
  format: 'order',
  items: cards([31, 29, 30, 28]),
  direction: 'asc',
  fixed: { 2: 'item-2' },
};

/** Big to small. */
const down: Config = { format: 'order', items: cards([12, 15, 13, 14, 11]), direction: 'desc' };

/** Picture cards (pictorial): order the dice by how many dots. */
const pictures: Config = {
  format: 'order',
  items: [
    { id: 'a', value: 5, stimulus: { kind: 'dots', arrangement: 'dice', groups: [5] } },
    { id: 'b', value: 2, stimulus: { kind: 'dots', arrangement: 'dice', groups: [2] } },
    { id: 'c', value: 4, stimulus: { kind: 'dots', arrangement: 'dice', groups: [4] } },
  ],
  direction: 'asc',
};

// Real content shapes (what the K01 generators build: compare.numbers, compare.sets, mea.length,
// mea.massvolume, count.sequence).

/** CNT.01.t3: five two-digit cards, small to big (the most a K order item has). */
const fiveUp: Config = { format: 'order', items: cards([14, 11, 15, 12, 13]), direction: 'asc' };

/** CNT.09.t4: across a hundred, three-digit labels. */
const hundred: Config = { format: 'order', items: cards([99, 101, 100, 98]), direction: 'asc' };

/** A number-path card (compare.numbers `number-path`): the numeral, and where it sits on 0–20. */
const pathCard = (v: number, i: number): Config['items'][number] => ({
  id: `item-${i}`,
  value: v,
  label: String(v),
  stimulus: {
    kind: 'number-line',
    min: 0,
    max: 20,
    ticksEvery: 1,
    labelsEvery: 1,
    marks: [{ at: v, arrow: true }],
  },
});

/** CMP.06.t1 (K): four number-path cards, 0–20. */
const pathCards: Config = {
  format: 'order',
  items: [8, 20, 17, 15].map(pathCard),
  direction: 'asc',
};

/** CMP.01.t5 (K): dot pictures, fewest first; one is a line of ten. */
const dotCards: Config = {
  format: 'order',
  items: [1, 10, 7].map((count, i) => ({
    id: `item-${i}`,
    value: count,
    stimulus: {
      kind: 'objects',
      set: { count, sprite: 'dot', layout: 'line', layoutSeed: 3 + i },
    },
  })),
  direction: 'asc',
};

/** CMP.07.t3 (K): double ten-frames (teen numbers). */
const frameCards: Config = {
  format: 'order',
  items: [18, 13, 20].map((v, i) => ({
    id: `item-${i}`,
    value: v,
    stimulus: { kind: 'ten-frame', frames: 2, filled: [10, v - 10] },
  })),
  direction: 'asc',
};

/** PV.02.t2 (G1): base-ten blocks. */
const blockCards: Config = {
  format: 'order',
  items: [99, 22, 91].map((v, i) => ({
    id: `item-${i}`,
    value: v,
    stimulus: { kind: 'base-ten', hundreds: 0, tens: Math.floor(v / 10), ones: v % 10 },
  })),
  direction: 'asc',
};

/** MEA.01.t5 (K): ruler strips, longest first. */
const rulerCards: Config = {
  format: 'order',
  items: [10, 4, 7].map((v, i) => ({
    id: `item-${i}`,
    value: v,
    stimulus: {
      kind: 'number-line',
      min: 0,
      max: 11,
      ticksEvery: 1,
      labelsEvery: null,
      marks: [{ at: v, arrow: true }],
    },
  })),
  direction: 'desc',
};

/** MEA.16.t3 (K): heaviest first, one object a card. */
const weightCards: Config = {
  format: 'order',
  items: ['apple', 'feather', 'pumpkin'].map((sprite, i) => ({
    id: `item-${i}`,
    value: [3, 1, 9][i] as number,
    stimulus: { kind: 'objects', set: { count: 1, sprite, layout: 'line', layoutSeed: 1 } },
  })),
  direction: 'desc',
};

const meta = {
  title: 'Widgets/Order',
  args: {
    config: fourUp as WidgetConfig,
    tier: 'abstract',
    disabled: false,
    onResponse: fn(),
    onInteract: fn(),
  },
  parameters: { ui: { stage: 'centered' } },
  render: renderWidget,
  // Every order story: each numeral a card shows (numeral cards and picture-card tags) is ≥ 32 px.
  afterEach: async ({ canvasElement }) => {
    // The area card is centred in the stage on both axes (story harness, #92).
    await expectAreaCentred(canvasElement);
    // In a workshop area: the widget uses the room (its content covers ≥ 60 % of it).
    const box = canvasElement.querySelector<HTMLElement>('.story-widget-area');
    const root = canvasElement.querySelector<HTMLElement>('.ni-ord');
    if (box && root) {
      await expectFill(box, [
        ...root.querySelectorAll('.ni-ord__board, .ni-ord__tray, .ni-ord__check'),
      ]);
    }
    for (const el of canvasElement.querySelectorAll<HTMLElement>(
      '.ni-ord .ni-ord__numeral, .ni-ord .ni-ord__tag',
    )) {
      if (!el.textContent?.trim()) continue;
      await expect(
        Number.parseFloat(getComputedStyle(el).fontSize),
        `numeral ${el.textContent} size`,
      ).toBeGreaterThanOrEqual(32);
    }
  },
} satisfies Meta<WidgetHostProps>;

export default meta;
type Story = StoryObj<typeof meta>;

const ROOT = '.ni-ord';
const card = (root: HTMLElement, name: string) =>
  within(root.querySelector('.ni-ord__tray') as HTMLElement).getByRole('button', { name });
const slot = (root: HTMLElement, n: number) =>
  within(root).getByRole('button', { name: `Box ${n}` });
/** A CSS colour token as the browser computes it (rgb()). */
function rgbOf(root: HTMLElement, cssVar: string) {
  const probe = document.createElement('span');
  probe.style.color = `var(${cssVar})`;
  root.append(probe);
  const c = getComputedStyle(probe).color;
  probe.remove();
  return c;
}

/**
 * The keyboard focus ring on a box (06 §7): an ink ring outside it (box-shadow, ≥ 3 px of ink past
 * a paper gap), visible whatever the box's outline shows (the guide's teal invite ring, or none).
 */
async function expectInkFocusRing(el: HTMLElement) {
  await waitForSettled(el);
  const shadow = getComputedStyle(el).boxShadow;
  const ink = rgbOf(el.closest('.ni-ord') as HTMLElement, '--color-ink');
  const rings = shadow.split(/,(?![^(]*\))/).map((r) => r.trim());
  const inkRing = rings.find((r) => r.startsWith(ink));
  await expect(inkRing, `an ink focus ring in "${shadow}"`).toBeDefined();
  const spreads = (inkRing ?? '').match(/(-?[\d.]+)px/g)?.map((v) => Number.parseFloat(v)) ?? [];
  const paperSpread = Math.max(
    0,
    ...rings
      .filter((r) => r !== inkRing)
      .map((r) => Number.parseFloat(r.match(/(-?[\d.]+)px\s*$/)?.[1] ?? '0')),
  );
  await expect((spreads.at(-1) ?? 0) - paperSpread).toBeGreaterThanOrEqual(3);
}

/** Box n's pad: a drop target, or (holding a card) only its backdrop. */
const padOf = (root: HTMLElement, n: number) =>
  root.querySelector(`[data-slot-pad="${n - 1}"]`) as HTMLElement;
const placed = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('.ni-ord__slot')].map(
    (s) => s.querySelector('.ni-ord__card')?.textContent ?? '',
  );

/** K: tap a card (it speaks its number), tap a box; fill the row and check. K-sized and spaced. */
export const TapToPlaceK: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  globals: { ageMode: 'k' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const trayCards = [...root.querySelectorAll<HTMLElement>('.ni-ord__tray .ni-ord__card')];
    await expect(trayCards).toHaveLength(4);
    for (const c of trayCards) await expectTargetSize(c, 'k');
    await expectTargetGaps(trayCards);
    const slots = [1, 2, 3, 4].map((n) => slot(root, n));
    for (const s of slots) await expectTargetSize(s, 'k');
    await expectTargetGaps(slots);
    await expect(within(root).getByRole('img', { name: 'Small to big' })).toBeVisible();
    const check = within(root).getByRole('button', { name: 'Check' });
    for (const [value, box] of [
      ['6', 1],
      ['7', 2],
      ['8', 3],
    ] as const) {
      await userEvent.click(card(root, value));
      await userEvent.click(slot(root, box));
    }
    await expect(audio.sayPhrases).toHaveBeenCalledWith([{ number: 6 }]);
    // Never submittable on a partial row.
    await expect(check).toBeDisabled();
    await userEvent.click(card(root, '9'));
    await userEvent.click(slot(root, 4));
    await expect(placed(root)).toEqual(['6', '7', '8', '9']);
    await userEvent.click(check);
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [6, 7, 8, 9] });
    const trace = traceOf(args.onInteract);
    await expect(trace.map((e) => `${e.t}:${e.target}`)).toEqual([
      'tap:item-1',
      'tap:slot-0',
      'tap:item-3',
      'tap:slot-1',
      'tap:item-0',
      'tap:slot-2',
      'tap:item-2',
      'tap:slot-3',
    ]);
    await expectTraceOrdered(trace);
  },
};

/**
 * G1: drag with the mouse and with a finger, send one back (undo), and fill the rest by tap. A
 * full box takes no second card (it glides home).
 */
export const DragMouseAndTouch: Story = {
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    for (const c of root.querySelectorAll('.ni-ord__tray .ni-ord__card')) {
      await expectTargetSize(c, 'g1-up');
    }
    await pointerDrag(card(root, '9'), center(slot(root, 4)), 'mouse');
    await waitFor(() => expect(placed(root)[3]).toBe('9'));
    await pointerDrag(card(root, '6'), center(slot(root, 1)), 'touch');
    await waitFor(() => expect(placed(root)[0]).toBe('6'));
    // Onto a full box: nothing moves.
    await pointerDrag(card(root, '8'), center(padOf(root, 1)), 'mouse');
    await expect(placed(root)).toEqual(['6', '', '', '9']);
    // Tap a placed card: it goes back to the tray.
    await userEvent.click(
      within(root.querySelector('.ni-ord__slots') as HTMLElement).getByRole('button', {
        name: '9',
      }),
    );
    await expect(placed(root)).toEqual(['6', '', '', '']);
    await pointerDrag(card(root, '7'), center(slot(root, 2)), 'touch');
    await pointerDrag(card(root, '8'), center(slot(root, 3)), 'mouse');
    await pointerDrag(card(root, '9'), center(slot(root, 4)), 'touch');
    await waitFor(() => expect(placed(root)).toEqual(['6', '7', '8', '9']));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [6, 7, 8, 9] });
    const trace = traceOf(args.onInteract).map((e) => `${e.t}:${e.target}`);
    await expect(trace.slice(0, 7)).toEqual([
      'drag:item-2',
      'drop:slot-3',
      'drag:item-1',
      'drop:slot-0',
      'drag:item-0',
      'drop:none',
      'undo:item-2',
    ]);
  },
};

/**
 * Keyboard (06 §7): Enter picks a card up and jumps to the first empty box, arrows move between
 * boxes, Enter puts it down. A double Enter and Check inside 400 ms answer once.
 */
export const Keyboard: Story = {
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    card(root, '9').focus();
    await userEvent.keyboard('{Enter}');
    await expect(slot(root, 1)).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    await expect(slot(root, 4)).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(placed(root)[3]).toBe('9');
    // Check on an unfinished row sends nothing and does not start the 400 ms window.
    const check = within(root).getByRole('button', { name: 'Check' });
    await userEvent.click(check, { pointerEventsCheck: 0 });
    await expect(args.onResponse).not.toHaveBeenCalled();
    for (const [value, rights] of [
      ['6', 0],
      ['7', 0],
      ['8', 0],
    ] as const) {
      card(root, value).focus();
      await userEvent.keyboard('{Enter}');
      for (let i = 0; i < rights; i++) await userEvent.keyboard('{ArrowRight}');
      await userEvent.keyboard('{Enter}');
    }
    await expect(placed(root)).toEqual(['6', '7', '8', '9']);
    check.focus();
    await userEvent.keyboard('{Enter}{Enter}');
    await userEvent.click(check);
    await expect(args.onInteract).toHaveBeenCalled();
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [6, 7, 8, 9] });
  },
};

/**
 * Keyboard: a box holding a card (placed or pinned) is not a target: its pad leaves the tab order
 * and the arrow keys step over it, from the first empty box to the next empty one.
 */
export const KeyboardSkipsFullBoxes: Story = {
  args: { config: decade },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    // Box 3 holds the pinned 30; put 29 in box 2.
    await userEvent.click(card(root, '29'));
    await userEvent.click(slot(root, 2));
    await expect(placed(root)).toEqual(['', '29', '30', '']);
    for (const n of [2, 3]) {
      await expect(padOf(root, n)).not.toHaveAttribute('role');
      await expect(padOf(root, n)).not.toHaveAttribute('tabindex');
    }
    card(root, '31').focus();
    await userEvent.keyboard('{Enter}');
    await expect(slot(root, 1)).toHaveFocus();
    // The focused box shows a visible focus ring even while armed for the picked-up card (06 §7).
    const expectFocusRing = expectInkFocusRing;
    await expect(slot(root, 1)).toHaveAttribute('data-armed', 'true');
    await expectFocusRing(slot(root, 1));
    await userEvent.keyboard('{ArrowRight}');
    await expect(slot(root, 4)).toHaveFocus();
    await expectFocusRing(slot(root, 4));
    await userEvent.keyboard('{ArrowRight}');
    await expect(slot(root, 1)).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{Enter}');
    await expect(placed(root)).toEqual(['', '29', '30', '31']);
  },
};

const keyInvite: WidgetDemo = createDemoController({ strict: true });

/**
 * Keyboard and invite on one box: the card picked up with Enter moves focus to the invited first
 * box; it shows BOTH the guide's teal invite ring (on its edge) and the ink keyboard focus ring outside.
 */
export const KeyboardOnInvitedBox: Story = {
  args: { demo: keyInvite },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    keyInvite.invite({ op: 'drag', args: { id: 'item-1', slot: 0 } });
    await waitFor(() => expect(card(root, '6')).toHaveClass('ni-invite'));
    card(root, '6').focus();
    await userEvent.keyboard('{Enter}');
    const box = slot(root, 1);
    await expect(box).toHaveFocus();
    await waitFor(() => expect(box).toHaveClass('ni-invite'));
    await expect(box).toHaveAttribute('data-armed', 'true');
    await waitForSettled(box);
    const cs = getComputedStyle(box);
    await expect(cs.outlineStyle).toBe('solid');
    await expect(cs.outlineWidth).toBe('5px');
    await expect(cs.outlineColor).toBe(rgbOf(root, '--color-sea-deep'));
    await expectInkFocusRing(box);
    await expect(root.querySelectorAll('.ni-invite')).toHaveLength(1);
    // Forced colours (06 §7) draw no box shadows: the focused box draws a solid Highlight outline
    // there, outside the box, unlike the guide's ring on an unfocused invited box (the same box, blurred).
    const forced = forcedColorOutline(box);
    await expect(forced, 'a forced-colours focus outline for the focused box').not.toBeNull();
    await expect(forced?.style).toBe('solid');
    await expect(forced?.color.toLowerCase()).toBe('highlight');
    await expect(Number.parseFloat(forced?.width ?? '0')).toBeGreaterThanOrEqual(3);
    box.blur();
    await waitFor(() => expect(box).not.toHaveFocus());
    await expect(forcedColorOutline(box), 'no focus outline once blurred').toBeNull();
    const invited = getComputedStyle(box);
    await expect(
      `${invited.outlineStyle} ${invited.outlineColor} ${invited.outlineOffset}`,
    ).not.toBe(`${forced?.style} ${forced?.color} ${forced?.offset}`);
    await expect(invited.outlineOffset).toBe('-5px');
    // Without forced colours, a focused box that is not invited carries the same solid outline
    // (transparent, so only the ink ring shows); an unfocused one has none of its own.
    const other = padOf(root, 3);
    await expect(getComputedStyle(other).outlineColor).toBe('rgba(0, 0, 0, 0)');
    other.focus();
    await waitFor(() => expect(other).toHaveFocus());
    await expect(other.matches(':focus')).toBe(true);
    await expect(getComputedStyle(other).outlineStyle).toBe('solid');
    await expect(getComputedStyle(other).outlineWidth).toBe('4px');
    await expect(forcedColorOutline(other)?.color.toLowerCase()).toBe('highlight');
  },
};

/**
 * The outline the `(forced-colors: active)` rules of the page's stylesheets give `el` as it is
 * now (focused or not), or null. The story runner can't switch forced colours on, so the rules are
 * matched directly (selectors against the live element).
 */
function forcedColorOutline(el: Element) {
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of rules) {
      if (
        !(rule instanceof CSSMediaRule) ||
        !/forced-colors:\s*active/.test(rule.media.mediaText)
      ) {
        continue;
      }
      for (const inner of rule.cssRules) {
        if (!(inner instanceof CSSStyleRule) || !el.matches(inner.selectorText)) continue;
        if (!inner.style.outlineStyle) continue;
        return {
          style: inner.style.outlineStyle,
          color: inner.style.outlineColor,
          width: inner.style.outlineWidth,
          offset: inner.style.outlineOffset,
        };
      }
    }
  }
  return null;
}

/** A pinned card stays put (pin icon) and its box takes no card; the answer includes it. */
export const FixedSlot: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  args: { config: decade },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const pinned = within(root).getByRole('button', { name: "30 can't move" });
    await expect(pinned.querySelector('.ni-ord__pin')).not.toBeNull();
    await expect(root.querySelectorAll('.ni-ord__tray .ni-ord__card')).toHaveLength(3);
    // Box 3 holds the pin: a drag onto it glides home.
    await pointerDrag(card(root, '31'), center(pinned), 'mouse');
    await expect(placed(root)).toEqual(['', '', '30', '']);
    for (const [value, box] of [
      ['28', 1],
      ['29', 2],
      ['31', 4],
    ] as const) {
      await userEvent.click(card(root, value));
      await userEvent.click(slot(root, box));
    }
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({
      kind: 'numbers',
      values: [28, 29, 30, 31],
    });
  },
};

/** Big to small: the pebbles shrink. */
export const BigToSmall: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  args: { config: down },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(within(root).getByRole('img', { name: 'Big to small' })).toBeVisible();
    const sizes = [...root.querySelectorAll('.ni-ord__pebble')].map((p) => p.clientWidth);
    await expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
    for (const [value, box] of [
      ['15', 1],
      ['14', 2],
    ] as const) {
      await userEvent.click(card(root, value));
      await userEvent.click(slot(root, box));
    }
    await expect(args.onResponse).not.toHaveBeenCalled();
  },
};

/** Pictorial: picture cards (dice), K. */
export const PictureCardsK: Story = {
  globals: { ageMode: 'k' },
  args: { config: pictures, tier: 'pictorial' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    for (const [name, box] of [
      ['Picture 2', 1],
      ['Picture 3', 2],
      ['Picture 1', 3],
    ] as const) {
      await userEvent.click(card(root, name));
      await userEvent.click(slot(root, box));
    }
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [2, 4, 5] });
  },
};

/** `disabled`: nothing moves. */
export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await pointerDrag(card(root, '6'), center(slot(root, 1)), 'mouse');
    await userEvent.click(card(root, '6'), { pointerEventsCheck: 0 });
    await expect(placed(root)).toEqual(['', '', '', '']);
    await expect(args.onInteract).not.toHaveBeenCalled();
  },
};

const demoController: WidgetDemo = createDemoController({ strict: true });

/**
 * Demo mode (03 §6.3): the guide points at 6 and slides it into the first box. While the host keeps
 * input off, an invite shows nothing (the child can't act yet).
 */
export const DemoMode: Story = {
  args: { disabled: true, demo: demoController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await demoController.play({ op: 'highlight', args: { id: 'item-1' } });
    await demoController.play({ op: 'drag', args: { id: 'item-1', slot: 0 } });
    await expect(placed(root)).toEqual(['6', '', '', '']);
    await expect(root.querySelector('.ni-ord__flight')).toBeNull();
    await expect(demoController.play({ op: 'tap' })).rejects.toBeInstanceOf(
      UnsupportedWidgetOpError,
    );
    demoController.invite({ op: 'drag', args: { id: 'item-3', slot: 1 } });
    await new Promise((r) => setTimeout(r, 100));
    await expect(root.querySelector('.ni-invite')).toBeNull();
    await expect(root.querySelector('.ni-hand')).toBeNull();
  },
};

/** Every target a child can use: tray cards, placed cards, empty slots (drop pads), check. */
const targets = (root: HTMLElement) => [
  ...root.querySelectorAll<HTMLElement>(
    '.ni-ord__tray .ni-ord__card, button.ni-ord__card, .ni-ord__pad.ni-drop-target',
  ),
  within(root).getByRole('button', { name: 'Check' }),
];

/**
 * The invite ring, at rest, stays ≥ 12 px inside the board or tray it sits in (inside their
 * border) and ≥ 12 px below the cue arrow.
 */
async function expectRingInside(root: HTMLElement, el: HTMLElement) {
  const loops = root
    .getAnimations({ subtree: true })
    .filter((a) => a.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY);
  for (const a of loops) {
    a.pause();
    a.currentTime = 0;
  }
  try {
    const cs = getComputedStyle(el);
    const reach = Math.max(
      0,
      Number.parseFloat(cs.outlineOffset) + Number.parseFloat(cs.outlineWidth),
    );
    const r = el.getBoundingClientRect();
    const ring = {
      left: r.left - reach,
      top: r.top - reach,
      right: r.right + reach,
      bottom: r.bottom + reach,
    };
    const box = el.closest('.ni-ord__board, .ni-ord__tray') as HTMLElement;
    const b = box.getBoundingClientRect();
    const border = Number.parseFloat(getComputedStyle(box).borderTopWidth);
    await expect(ring.left - (b.left + border), 'ring to the left edge').toBeGreaterThanOrEqual(
      11.5,
    );
    await expect(b.right - border - ring.right, 'ring to the right edge').toBeGreaterThanOrEqual(
      11.5,
    );
    await expect(b.bottom - border - ring.bottom, 'ring to the bottom edge').toBeGreaterThanOrEqual(
      11.5,
    );
    const arrow = box.querySelector('.ni-ord__arrow');
    const above = arrow ? arrow.getBoundingClientRect().bottom : b.top + border;
    await expect(ring.top - above, 'ring below the arrow or edge').toBeGreaterThanOrEqual(11.5);
  } finally {
    for (const a of loops) a.play();
  }
}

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
  await expectRingInside(root, el);
  // The guide's hand covers no other control: ≥ 12 px from each, off every glyph.
  await expectHandClearOfOthers(root, el);
}

const noInvite = async (root: HTMLElement) => {
  await waitFor(() => expect(root.querySelector('.ni-invite')).toBeNull());
  await expect(root.querySelector('.ni-hand')).toBeNull();
};

const dragInvite: WidgetDemo = createDemoController({ strict: true });

/**
 * The child's turn (03 §6.3), `drag {id, slot}`: the ring and the guide's hand on the card; once the
 * child has picked it up, on its box; once it is in, nothing.
 */
export const InviteDragK: Story = {
  globals: { ageMode: 'k' },
  args: { demo: dragInvite },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    dragInvite.invite({ op: 'drag', args: { id: 'item-3', slot: 1 } });
    await expectInviteOn(root, card(root, '7'));
    await userEvent.click(card(root, '7'));
    await expectInviteOn(root, root.querySelector('[data-slot-pad="1"]') as HTMLElement);
    await userEvent.click(slot(root, 2));
    await expect(placed(root)).toEqual(['', '7', '', '']);
    await noInvite(root);
  },
};

const answerInvite: WidgetDemo = createDemoController({ strict: true });

/**
 * `answer {values}`: the next card the model's solution puts in the first box that is not yet
 * right; the cue moves on as the child fills the row. A highlight rings the card only.
 */
export const InviteAnswer: Story = {
  args: { demo: answerInvite },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    answerInvite.invite({ op: 'answer', args: { values: [6, 7, 8, 9] } });
    await expectInviteOn(root, card(root, '6'));
    await userEvent.click(card(root, '6'));
    await userEvent.click(slot(root, 1));
    await expectInviteOn(root, card(root, '7'));
    answerInvite.invite({ op: 'highlight', args: { id: 'item-2' } });
    await expectInviteOn(root, card(root, '9'));
    answerInvite.invite(null);
    await noInvite(root);
  },
};

// ---------- real content shapes ----------

/** Three-digit labels (CNT.09.t4) stay one size on K cards, numerals ≥ 32 px. */
export const ThreeDigitK: Story = {
  globals: { ageMode: 'k' },
  args: { config: hundred },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const trayCards = [...root.querySelectorAll<HTMLElement>('.ni-ord__tray .ni-ord__card')];
    for (const c of trayCards) {
      await expectTargetSize(c, 'k');
      const numeral = c.querySelector('.ni-ord__numeral') as HTMLElement;
      await expect(Number.parseFloat(getComputedStyle(numeral).fontSize)).toBeGreaterThanOrEqual(
        32,
      );
      // The numeral fits inside its card.
      await expect(numeral.scrollWidth).toBeLessThanOrEqual(c.clientWidth);
    }
    await expectTargetGaps(trayCards);
  },
};

/** Picture cards keep the size of their neighbours; each shows its picture. */
async function expectPictureCards(root: HTMLElement, n: number, ageMode: 'k' | 'g1-up') {
  const trayCards = [...root.querySelectorAll<HTMLElement>('.ni-ord__tray .ni-ord__card')];
  await expect(trayCards).toHaveLength(n);
  const sizes = trayCards.map((c) => c.getBoundingClientRect());
  for (const r of sizes) {
    await expect(Math.round(r.width)).toBe(Math.round((sizes[0] as DOMRect).width));
    await expect(Math.round(r.height)).toBe(Math.round((sizes[0] as DOMRect).height));
  }
  for (const c of trayCards) {
    await expectTargetSize(c, ageMode);
    const pic = c.querySelector('.ni-fitpic') as HTMLElement;
    await expect(pic).not.toBeNull();
    // The picture sits inside its card.
    const p = pic.getBoundingClientRect();
    const r = c.getBoundingClientRect();
    await expect(p.left).toBeGreaterThanOrEqual(r.left);
    await expect(p.right).toBeLessThanOrEqual(r.right + 0.5);
    await expect(p.top).toBeGreaterThanOrEqual(r.top);
    await expect(p.bottom).toBeLessThanOrEqual(r.bottom + 0.5);
  }
  await expectTargetGaps(trayCards);
}

/** CMP.06.t1 (K): number-path cards; the numeral above where it sits on the path. */
export const PathCardsK: Story = {
  globals: { ageMode: 'k' },
  args: { config: pathCards, tier: 'pictorial' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureCards(root, 4, 'k');
    await expect(card(root, '8').querySelector('.ni-ord__tag')).toHaveTextContent('8');
    for (const [value, box] of [
      ['8', 1],
      ['15', 2],
      ['17', 3],
      ['20', 4],
    ] as const) {
      await userEvent.click(card(root, value));
      await userEvent.click(slot(root, box));
    }
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({
      kind: 'numbers',
      values: [8, 15, 17, 20],
    });
  },
};

/** CMP.01.t5 (K): dot pictures, one a line of ten; no numeral gives the order away. */
export const DotCardsK: Story = {
  globals: { ageMode: 'k' },
  args: { config: dotCards, tier: 'pictorial' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureCards(root, 3, 'k');
    await expect(root.querySelector('.ni-ord__tag')).toBeNull();
    await expect(root.querySelector('.ni-ord__numeral')).toBeNull();
  },
};

/** CMP.07.t3 (K): double ten-frames, stacked on each card so the counters stay big. */
export const FrameCardsK: Story = {
  globals: { ageMode: 'k' },
  args: { config: frameCards, tier: 'pictorial' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureCards(root, 3, 'k');
    // Two frames a card, the counters 10 + 8 on the first.
    const first = card(root, 'Picture 1');
    await expect(first.querySelectorAll('.ni-objects__frame')).toHaveLength(2);
    await expect(first.querySelectorAll('.ni-objects__item')).toHaveLength(18);
  },
};

/** PV.02.t2 (G1): base-ten blocks, scaled as a whole to the card. */
export const BlockCards: Story = {
  args: { config: blockCards, tier: 'pictorial' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureCards(root, 3, 'g1-up');
    await expect(card(root, 'Picture 1').querySelectorAll('.ni-baseten__block')).toHaveLength(9);
  },
};

/** MEA.01.t5 (K): ruler strips, longest first. */
export const RulerCardsK: Story = {
  globals: { ageMode: 'k' },
  args: { config: rulerCards, tier: 'pictorial' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureCards(root, 3, 'k');
    await expect(within(root).getByRole('img', { name: 'Big to small' })).toBeVisible();
  },
};

/** MEA.16.t3 (K): one object a card, heaviest first. */
export const WeightCardsK: Story = {
  // In the workshop's tablet widget area (1226 × 493), as the evidence shows it.
  render: inArea('tablet'),
  globals: { ageMode: 'k' },
  args: { config: weightCards, tier: 'pictorial' },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPictureCards(root, 3, 'k');
  },
};

// ---------- the workshop's widget area (06 §1, §2) ----------

/** What a number-path card measures as drawn (CSS px). */
interface PathMeasure {
  /** The card's size. */
  card: { w: number; h: number };
  /** Ticks drawn on each path, and the value step between them. */
  ticks: number;
  every: number;
  /** Drawn px between neighbouring ticks (the tightest card). */
  pitch: number;
}

/**
 * Maths truth and legibility on number-path cards, measured as drawn: the whole path from its
 * first to its last value; ticks evenly spaced ≥ 8 px apart: every unit tick when that fits,
 * else the largest of 10, 5, 2 units that divides the span (ranked by value, 5s and 10s longer);
 * the mark's pointer exactly over its own value's place, standing clear above every tick (never on one) and ≥ 4 px clear of the
 * end arrow.
 */
async function expectPaths(root: HTMLElement): Promise<PathMeasure> {
  const tray = [...root.querySelectorAll<HTMLElement>('.ni-ord__tray .ni-ord__card')];
  await expect(tray.length).toBeGreaterThan(0);
  let pitch = Number.POSITIVE_INFINITY;
  let ticksDrawn = 0;
  let every = 0;
  for (const c of tray) {
    const item = pathCards.items.find((it) => it.label === c.getAttribute('aria-label'));
    const spec = item?.stimulus;
    if (spec?.kind !== 'number-line' || !spec.ticksEvery) throw new Error('not a path card');
    const ticks = [...c.querySelectorAll<SVGLineElement>('.ni-numberline__tick')];
    const at = ticks.map((t) => Number(t.dataset.at));
    // The whole path: from its first value to its last.
    await expect(at[0]).toBe(spec.min);
    await expect(at.at(-1)).toBe(spec.max);
    const step = (at[1] ?? 0) - (at[0] ?? 0);
    await expect([1, 2, 5, 10].map((k) => k * (spec.ticksEvery ?? 1))).toContain(step);
    await expect(ticks).toHaveLength((spec.max - spec.min) / step + 1);
    const xs = ticks.map((t) => {
      const r = t.getBoundingClientRect();
      return r.left + r.width / 2;
    });
    const gap = (xs[1] ?? 0) - (xs[0] ?? 0);
    for (let i = 1; i < xs.length; i++) {
      await expect((xs[i] ?? 0) - (xs[i - 1] ?? 0), 'ticks evenly spaced').toBeCloseTo(gap, 1);
    }
    await expect(gap, 'drawn tick pitch').toBeGreaterThanOrEqual(8);
    pitch = Math.min(pitch, gap);
    ticksDrawn = ticks.length;
    every = step;
    for (const t of ticks) {
      const v = Number(t.dataset.at);
      await expect(t.dataset.rank).toBe(v % 10 === 0 ? 'ten' : v % 5 === 0 ? 'five' : 'one');
    }
    // The mark: a pointer over its own value's place (between the ticks, by the scale).
    const mark = spec.marks?.[0]?.at ?? Number.NaN;
    await expect(c.querySelector('.ni-numberline__mark circle')).toBeNull();
    const pointer = (
      c.querySelector('.ni-numberline__pointer') as SVGPathElement
    ).getBoundingClientRect();
    const x0 = xs[0] ?? 0;
    const x1 = xs.at(-1) ?? 0;
    const want = x0 + ((mark - spec.min) / (spec.max - spec.min)) * (x1 - x0);
    await expect(pointer.left + pointer.width / 2, `mark ${mark} on its place`).toBeCloseTo(
      want,
      0,
    );
    const tickTop = Math.min(...ticks.map((t) => t.getBoundingClientRect().top));
    await expect(tickTop - pointer.bottom, 'the pointer stands above the ticks').toBeGreaterThan(
      0.5,
    );
    // The end arrow (NumberLineView: 18–30 px past the last value, 9 px each side of the line),
    // at the line's drawn scale.
    const svg = c.querySelector('svg.ni-numberline') as SVGSVGElement;
    const s = svg.getBoundingClientRect().width / svg.width.baseVal.value;
    const axis = (
      c.querySelector('.ni-numberline__axis') as SVGLineElement
    ).getBoundingClientRect();
    // A compact path draws each end arrow on its own (`data-end`); a scaled one draws both in one.
    const maxCap = c.querySelector('.ni-numberline__cap[data-end="max"]');
    const capBox = maxCap?.getBoundingClientRect();
    const capLeft = capBox ? capBox.left : x1 + 18 * s;
    const capTop = capBox ? capBox.top : axis.top + axis.height / 2 - 9 * s;
    await expect(
      Math.max(capLeft - pointer.right, capTop - pointer.bottom),
      'the pointer clear of the end arrow',
    ).toBeGreaterThanOrEqual(4);
  }
  const r = (tray[0] as HTMLElement).getBoundingClientRect();
  return { card: { w: r.width, h: r.height }, ticks: ticksDrawn, every, pitch };
}

/** Records a path measure for the evidence label (`data-m-path`). */
const notePaths = (canvasElement: HTMLElement, m: PathMeasure) =>
  noteMeasure(
    canvasElement,
    'path',
    `cards ${Math.round(m.card.w)}×${Math.round(m.card.h)} px, ${m.ticks} ticks @ ${m.pitch.toFixed(1)} px`,
  );

/** The tablet card's path ink in screen px (PathCardsKTablet measures it: track 3.5, ticks 2.8). */
const TABLET_INK = { track: 3.5, tick: 2.8 };

/**
 * K-legible path ink on every tray card, measured in screen px (strokes at the drawn scale):
 * the track and ticks at least as heavy as the tablet card's, every tick ≥ 12 px tall, the mark's
 * pointer ≥ 16 px each way, and ≥ 6 px of air between the pointer and the tallest tick under it
 * and between the pointer and the end arrow (ink to ink, strokes included). Returns the smallest
 * of each, for the label.
 */
async function expectPathInk(root: HTMLElement) {
  const ink = { track: Infinity, tick: Infinity, tall: Infinity, pointer: Infinity, gap: Infinity };
  for (const c of root.querySelectorAll<HTMLElement>('.ni-ord__tray .ni-ord__card')) {
    const svg = c.querySelector('svg.ni-numberline') as SVGSVGElement;
    const s = svg.getBoundingClientRect().width / svg.width.baseVal.value;
    const stroke = (el: Element) => Number.parseFloat(getComputedStyle(el).strokeWidth) * s;
    const axis = c.querySelector('.ni-numberline__axis') as SVGLineElement;
    const ticks = [...c.querySelectorAll<SVGLineElement>('.ni-numberline__tick')];
    const pointer = c.querySelector('.ni-numberline__pointer') as SVGPathElement;
    const ps = stroke(pointer);
    const p = pointer.getBoundingClientRect();
    const pInk = { left: p.left - ps / 2, right: p.right + ps / 2, bottom: p.bottom + ps / 2 };
    ink.track = Math.min(ink.track, stroke(axis));
    for (const t of ticks) {
      ink.tick = Math.min(ink.tick, stroke(t));
      ink.tall = Math.min(ink.tall, t.getBoundingClientRect().height);
    }
    ink.pointer = Math.min(ink.pointer, p.width, p.height);
    // The tallest tick's ink top (its round cap past the line's end).
    const tickTop = Math.min(...ticks.map((t) => t.getBoundingClientRect().top - stroke(t) / 2));
    ink.gap = Math.min(ink.gap, tickTop - pInk.bottom);
    for (const cap of c.querySelectorAll('.ni-numberline__cap[data-end]')) {
      const b = cap.getBoundingClientRect();
      ink.gap = Math.min(
        ink.gap,
        Math.max(b.left - pInk.right, pInk.left - b.right, b.top - pInk.bottom),
      );
    }
  }
  await expect(ink.track, 'track stroke (screen px)').toBeGreaterThanOrEqual(TABLET_INK.track);
  await expect(ink.tick, 'tick stroke (screen px)').toBeGreaterThanOrEqual(TABLET_INK.tick);
  await expect(ink.tall, 'tick height (screen px)').toBeGreaterThanOrEqual(12);
  await expect(ink.pointer, 'pointer size (screen px)').toBeGreaterThanOrEqual(16);
  await expect(ink.gap, 'pointer to tick and end arrow (screen px)').toBeGreaterThanOrEqual(6);
  return ink;
}

/** Records the path ink for the evidence label (`data-m-ink`). */
const noteInk = (canvasElement: HTMLElement, ink: Awaited<ReturnType<typeof expectPathInk>>) =>
  noteMeasure(
    canvasElement,
    'ink',
    `track ${ink.track.toFixed(1)} px, ticks ≥ ${ink.tall.toFixed(0)} px, pointer ${ink.pointer.toFixed(0)} px, gaps ≥ ${ink.gap.toFixed(0)} px`,
  );

/**
 * The guide's hand at rest (its bob included) covers no ink of the cue or of any path: no pebble, no
 * arrow, no tick, line, end arrow or mark.
 */
async function expectHandOffInk(root: HTMLElement) {
  const loops = root
    .getAnimations({ subtree: true })
    .filter((a) => a.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY);
  for (const a of loops) {
    a.pause();
    a.currentTime = 0;
  }
  try {
    const h = (root.querySelector('.ni-hand svg') as SVGElement).getBoundingClientRect();
    const reach = { left: h.left - 6, right: h.right, top: h.top, bottom: h.bottom + 8 };
    const ink = root.querySelectorAll(
      '.ni-ord__pebble, .ni-ord__arrow, .ni-ord__arrowhead, .ni-numberline__tick, .ni-numberline__axis, .ni-numberline__cap, .ni-numberline__pointer',
    );
    for (const el of ink) {
      const r = el.getBoundingClientRect();
      const apart =
        reach.right <= r.left ||
        r.right <= reach.left ||
        reach.bottom <= r.top ||
        r.bottom <= reach.top;
      await expect(apart, `the hand clear of ${el.getAttribute('class')}`).toBe(true);
    }
  } finally {
    for (const a of loops) a.play();
  }
}

/** The widget fits the area: no scroll, every part inside, every target full size and spaced. */
async function expectOrderFits(canvasElement: HTMLElement, root: HTMLElement, age: 'k' | 'g1-up') {
  await waitForSettled(root);
  const parts = [
    root.querySelector('.ni-ord__board'),
    root.querySelector('.ni-ord__tray'),
    root.querySelector('.ni-ord__check'),
  ].filter((p): p is HTMLElement => p !== null);
  // The invite ring's pulse scales its card or box up to 5 % and back, without end. A drawn box
  // read mid-pulse is up to 2 px wider a side than the layout's, so the 12 px gap to a neighbour
  // read 11.26 px on a CI run and 12 px or more on others, by the pulse's phase alone. The bars
  // are defined on the layout, so the pulse is held at its rest pose while they are measured.
  const pulses = root
    .getAnimations({ subtree: true })
    .filter((a) => a.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY)
    .map((a) => ({ a, at: a.currentTime, running: a.playState === 'running' }));
  for (const { a } of pulses) {
    a.pause();
    a.currentTime = 0;
  }
  try {
    await expectFitsArea(areaBox(canvasElement), parts, targets(root), age);
  } finally {
    for (const { a, at, running } of pulses) {
      a.currentTime = at;
      if (running) a.play();
    }
  }
  // The tray sits centred right under the board (Check beside it, not shifting it).
  const board = (root.querySelector('.ni-ord__board') as HTMLElement).getBoundingClientRect();
  const tray = (root.querySelector('.ni-ord__tray') as HTMLElement).getBoundingClientRect();
  await expect(Math.abs(board.left + board.width / 2 - (tray.left + tray.width / 2))).toBeLessThan(
    1,
  );
}

/**
 * K at the 960 × 600 minimum (852 × 319 inside the area): five cards, the compact cue, Check
 * beside the tray, no scroll. Then the row is filled by tap and still fits.
 */
export const FiveCardsKMinLandscape: Story = {
  globals: { ageMode: 'k' },
  args: { config: fiveUp },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(root).toHaveAttribute('data-chrome', 'compact');
    await expect(root).toHaveAttribute('data-check', 'beside');
    await expectOrderFits(canvasElement, root, 'k');
    for (const [value, box] of [
      ['11', 1],
      ['12', 2],
      ['13', 3],
      ['14', 4],
      ['15', 5],
    ] as const) {
      await userEvent.click(card(root, value));
      await userEvent.click(slot(root, box));
    }
    await expectOrderFits(canvasElement, root, 'k');
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({
      kind: 'numbers',
      values: [11, 12, 13, 14, 15],
    });
  },
};

const minInvite: WidgetDemo = createDemoController({ strict: true });

/**
 * The same area with a drag invite: the guide's hand under the tray card still fits; no scroll. At the
 * minimum area (and only there) the hand may cross the tray's lower edge (the Orchestrator's
 * min-area relief), as long as it covers nothing: it stays ≥ 12 px from every other target and
 * off its own card's numeral.
 */
export const FiveCardsKMinLandscapeInvite: Story = {
  globals: { ageMode: 'k' },
  args: { config: fiveUp, demo: minInvite },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    minInvite.invite({ op: 'drag', args: { id: 'item-1', slot: 0 } });
    const invited = card(root, '11');
    await expectInviteOn(root, invited);
    await expectOrderFits(canvasElement, root, 'k');
    await expectHandClear(root, invited, false);
    await expectHandOffInk(root);
    // Measured for the label: does the hand (bob included) cross the tray's edge?
    const h = (root.querySelector('.ni-hand svg') as SVGElement).getBoundingClientRect();
    const tray = (root.querySelector('.ni-ord__tray') as HTMLElement).getBoundingClientRect();
    noteMeasure(
      canvasElement,
      'relief',
      h.bottom + 8 > tray.bottom - 3 ? 'hand crosses tray edge' : '',
    );
  },
};

/** K at the minimum: four number-path cards (wider than tall), every part in the area. */
export const PathCardsKMinLandscape: Story = {
  globals: { ageMode: 'k' },
  args: { config: pathCards, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    // The whole path stays at the minimum (CMP.06's hint points at it). Its 21 unit ticks would
    // be ~5 px apart on cards this size, too close to read, so the card draws a compact path in
    // K-sized ink, its numeral beside it: its 10s (0, 10, 20: the largest step that divides 20)
    // ≥ 8 px apart, the mark's pointer over its own place.
    await expect(root).toHaveAttribute('data-cards', 'picture');
    await expectPathCards(root);
    await expectOrderFits(canvasElement, root, 'k');
    const m = await expectPaths(root);
    await expect(m.every).toBe(10);
    notePaths(canvasElement, m);
    noteInk(canvasElement, await expectPathInk(root));
  },
};

/**
 * Path cards: numeral tags ≥ 32 px inside the card, above the path (beside a compact path, never
 * on it), the path ≥ 16 px from the card's sides.
 */
async function expectPathCards(root: HTMLElement) {
  for (const c of root.querySelectorAll<HTMLElement>('.ni-ord__tray .ni-ord__card')) {
    await expectTargetSize(c, 'k');
    const tag = c.querySelector('.ni-ord__tag') as HTMLElement;
    await expect(Number.parseFloat(getComputedStyle(tag).fontSize)).toBeGreaterThanOrEqual(32);
    const t = tag.getBoundingClientRect();
    const line = (c.querySelector('.ni-numberline') as SVGElement).getBoundingClientRect();
    const r = c.getBoundingClientRect();
    if (c.querySelector('[data-face="side"]')) {
      await expect(t.right).toBeLessThanOrEqual(line.left + 0.5);
      await expect(line.top).toBeGreaterThanOrEqual(r.top);
      await expect(r.right - line.right).toBeGreaterThanOrEqual(16 - 0.5);
      await expect(t.left - r.left).toBeGreaterThanOrEqual(16 - 0.5);
    } else {
      await expect(t.bottom).toBeLessThanOrEqual(line.top + 0.5);
    }
    await expect(line.left).toBeGreaterThanOrEqual(r.left);
    await expect(line.right).toBeLessThanOrEqual(r.right + 0.5);
    await expect(line.bottom).toBeLessThanOrEqual(r.bottom + 0.5);
  }
}

/**
 * The biggest numbers at the minimum: five three-digit cards (the top of CNT.09's range) in K at
 * 906 × 373, every numeral ≥ 32 px and inside its card, nothing clipped, no scroll.
 */
export const ThreeDigitFiveKMinLandscape: Story = {
  globals: { ageMode: 'k' },
  args: { config: { format: 'order', items: cards([997, 999, 995, 998, 996]), direction: 'asc' } },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectOrderFits(canvasElement, root, 'k');
    for (const c of root.querySelectorAll<HTMLElement>('.ni-ord__tray .ni-ord__card')) {
      const numeral = c.querySelector('.ni-ord__numeral') as HTMLElement;
      await expect(Number.parseFloat(getComputedStyle(numeral).fontSize)).toBeGreaterThanOrEqual(
        32,
      );
      const n = numeral.getBoundingClientRect();
      const r = c.getBoundingClientRect();
      // Exact (no rounding): ≥ 80 px both ways; the numeral ≥ 16 px from the card's sides.
      await expect(r.width).toBeGreaterThanOrEqual(80);
      await expect(r.height).toBeGreaterThanOrEqual(80);
      await expect(n.left - r.left).toBeGreaterThanOrEqual(16);
      await expect(r.right - n.right).toBeGreaterThanOrEqual(16);
    }
  },
};

const pathInvite: WidgetDemo = createDemoController({ strict: true });

/**
 * The same area with an invite on a picture card: the layout already holds room for the guide's hand
 * under the tray, so nothing moves or scrolls; then on its box once the card is picked up.
 */
export const PathCardsKMinLandscapeInvite: Story = {
  globals: { ageMode: 'k' },
  args: { config: pathCards, tier: 'pictorial', demo: pathInvite },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    // Layout boxes (offset*), not drawn ones: the invite ring's pulse scales the card a little.
    const box = (el: HTMLElement) => [el.offsetTop, el.offsetLeft, el.offsetWidth, el.offsetHeight];
    const before = box(card(root, '8'));
    pathInvite.invite({ op: 'drag', args: { id: 'item-0', slot: 0 } });
    await expectInviteOn(root, card(root, '8'));
    await expect(root).toHaveAttribute('data-cards', 'picture');
    await expectPathCards(root);
    notePaths(canvasElement, await expectPaths(root));
    // The compact path's ink reads at K size (screen px), as on the tablet card.
    noteInk(canvasElement, await expectPathInk(root));
    await expectOrderFits(canvasElement, root, 'k');
    // Under the card, the guide's hand stays off its path (and off every cue mark).
    await expectHandOffInk(root);
    // The cards did not move or resize when the guide came in.
    const after = box(card(root, '8'));
    await expect(after).toEqual(before);
    await userEvent.click(card(root, '8'));
    await expectInviteOn(root, root.querySelector('[data-slot-pad="0"]') as HTMLElement);
    await expectOrderFits(canvasElement, root, 'k');
    // In the empty box, pointing down into it: off the cue's pebbles and arrow, off every path.
    await expectHandOffInk(root);
    // The picked-up card is lifted (raised, a little bigger, a deeper shadow) with no ring; the
    // invited box wears the guide's teal ring; the other open boxes show no ring: one ring on screen.
    const picked = card(root, '8');
    await expect(picked).toHaveAttribute('data-selected', 'true');
    picked.blur();
    await waitForSettled(picked);
    await expect(getComputedStyle(picked).outlineStyle).toBe('none');
    await expect(getComputedStyle(picked).transform).not.toBe('none');
    // Lifted, it stays ≥ 12 px inside the tray.
    const trayBox = contentBox(root.querySelector('.ni-ord__tray') as HTMLElement);
    const lifted = picked.getBoundingClientRect();
    await expect(lifted.top - (trayBox.top - 16)).toBeGreaterThanOrEqual(12 - 0.5);
    const invited = padOf(root, 1);
    await expect(getComputedStyle(invited).outlineColor).toBe(rgbOf(root, '--color-sea-deep'));
    await expect(getComputedStyle(invited).outlineWidth).toBe('5px');
    for (const n of [2, 3, 4]) {
      const pad = padOf(root, n);
      await expect(pad).toHaveAttribute('data-armed', 'true');
      await expect(getComputedStyle(pad).outlineColor).toBe('rgba(0, 0, 0, 0)');
    }
    await expectHandClear(root, invited);
  },
};

/**
 * The guide's hand (at rest, bob included) stays ≥ 12 px from every target but its own and from the
 * cue's pebbles and arrow, and ≥ 12 px inside the panel its control sits in (the board or the
 * tray), crossing no panel edge.
 */
async function expectHandClear(root: HTMLElement, el: HTMLElement, inPanel = true) {
  const loops = root
    .getAnimations({ subtree: true })
    .filter((a) => a.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY);
  for (const a of loops) {
    a.pause();
    a.currentTime = 0;
  }
  try {
    const h = (root.querySelector('.ni-hand svg') as SVGElement).getBoundingClientRect();
    // The tap bob moves the hand 6 px left and 8 px down.
    const reach = { left: h.left - 6, right: h.right, top: h.top, bottom: h.bottom + 8 };
    // ≥ 12 px from every other target (06 §4), and from the cue's pebbles and arrow.
    const others = [
      ...targets(root).filter((t) => t !== el),
      ...root.querySelectorAll('.ni-ord__pebble, .ni-ord__arrow, .ni-ord__arrowhead'),
    ];
    for (const t of others) {
      const r = t.getBoundingClientRect();
      const gap = Math.max(
        r.left - reach.right,
        reach.left - r.right,
        r.top - reach.bottom,
        reach.top - r.bottom,
      );
      await expect(
        gap,
        `the hand clear of ${t.getAttribute('aria-label') ?? t.getAttribute('class')}`,
      ).toBeGreaterThanOrEqual(12 - 0.5);
    }
    if (!inPanel) return;
    const panel = el.closest('.ni-ord__board, .ni-ord__tray') as HTMLElement;
    const p = panel.getBoundingClientRect();
    const bw = Number.parseFloat(getComputedStyle(panel).borderTopWidth);
    const inner = {
      left: p.left + bw,
      top: p.top + bw,
      right: p.right - bw,
      bottom: p.bottom - bw,
    };
    await expectInside(reach, inner, 12, 'the hand inside its panel');
  } finally {
    for (const a of loops) a.play();
  }
}

/** Portrait tablet (746 × 812): five K cards, the full cue, bigger cards. */
export const FiveCardsKPortrait: Story = {
  globals: { ageMode: 'k' },
  args: { config: fiveUp },
  render: inArea('portrait'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(root.getAttribute('data-chrome')).not.toBe('compact');
    await expectOrderFits(canvasElement, root, 'k');
  },
};

/** Portrait: four number-path cards. */
export const PathCardsKPortrait: Story = {
  globals: { ageMode: 'k' },
  args: { config: pathCards, tier: 'pictorial' },
  render: inArea('portrait'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectOrderFits(canvasElement, root, 'k');
    // Four cards across 746 px: the whole path on each, its ticks ≥ 8 px apart (the largest step
    // that divides the span when the unit ticks would crowd).
    await expect(root).toHaveAttribute('data-cards', 'picture');
    await expectPathCards(root);
    notePaths(canvasElement, await expectPaths(root));
  },
};

/** Tablet landscape (1226 × 493): five K cards, the full cue. */
export const FiveCardsKTablet: Story = {
  globals: { ageMode: 'k' },
  args: { config: fiveUp },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(root.getAttribute('data-chrome')).not.toBe('compact');
    await expectOrderFits(canvasElement, root, 'k');
  },
};

/** Tablet landscape: four number-path cards. */
export const PathCardsKTablet: Story = {
  globals: { ageMode: 'k' },
  args: { config: pathCards, tier: 'pictorial' },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectOrderFits(canvasElement, root, 'k');
    await expectPathCards(root);
    // The tablet area has the width for every unit tick ≥ 8 px apart: all 21 are drawn. The card
    // size and pitch the label quotes are measured here.
    const m = await expectPaths(root);
    await expect(m.every).toBe(1);
    notePaths(canvasElement, m);
    // The tablet card's ink in screen px: the bar a compact path matches (TABLET_INK).
    const c = root.querySelector('.ni-ord__tray .ni-ord__card') as HTMLElement;
    const svg = c.querySelector('svg.ni-numberline') as SVGSVGElement;
    const s = svg.getBoundingClientRect().width / svg.width.baseVal.value;
    const px = (sel: string) =>
      Number.parseFloat(getComputedStyle(c.querySelector(sel) as Element).strokeWidth) * s;
    await expect(px('.ni-numberline__axis')).toBeCloseTo(TABLET_INK.track, 1);
    await expect(px('.ni-numberline__tick')).toBeCloseTo(TABLET_INK.tick, 1);
  },
};

/**
 * Tablet: dot cards use the room. A plain line of ten dots wraps into two rows of five (reading
 * order kept), so every card's dots draw big (one shared size).
 */
export const DotCardsKTablet: Story = {
  globals: { ageMode: 'k' },
  args: { config: dotCards, tier: 'pictorial' },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectOrderFits(canvasElement, root, 'k');
    await expectPictureCards(root, 3, 'k');
    const ten = card(root, 'Picture 2');
    const dots = [...ten.querySelectorAll('.ni-objects__item')].map((d) =>
      d.getBoundingClientRect(),
    );
    await expect(dots).toHaveLength(10);
    await expect(new Set(dots.map((d) => Math.round(d.top))).size).toBe(2);
    for (const d of dots) await expect(d.width).toBeGreaterThanOrEqual(28);
  },
};

/** Tablet (G1): base-ten cards use the room, rods wide enough to count. */
export const BlockCardsTablet: Story = {
  args: { config: blockCards, tier: 'pictorial' },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectOrderFits(canvasElement, root, 'g1-up');
    await expectPictureCards(root, 3, 'g1-up');
    const rods = [...root.querySelectorAll('.ni-baseten__block--rod')].map((r) =>
      r.getBoundingClientRect(),
    );
    for (const r of rods) await expect(r.width).toBeGreaterThanOrEqual(10.5);
    await expect(new Set(rods.map((r) => Math.round(r.height))).size).toBe(1);
    // Every DRAWN picture (its rods and cubes, not its box) centred in its card: left and right
    // margins ≥ 16 px and within 2 px of each other (91's lone one leaves no empty column).
    const margins: string[] = [];
    for (const c of root.querySelectorAll<HTMLElement>('.ni-ord__tray .ni-ord__card')) {
      const r = c.getBoundingClientRect();
      const drawn = [...c.querySelectorAll('.ni-baseten__block, .ni-baseten__unit')].map((b) =>
        b.getBoundingClientRect(),
      );
      const left = Math.min(...drawn.map((b) => b.left)) - r.left;
      const right = r.right - Math.max(...drawn.map((b) => b.right));
      await expect(left).toBeGreaterThanOrEqual(16);
      await expect(right).toBeGreaterThanOrEqual(16);
      await expect(
        Math.abs(left - right),
        `${c.getAttribute('aria-label')} centred`,
      ).toBeLessThanOrEqual(2);
      margins.push(`${Math.round(left)}/${Math.round(right)}`);
    }
    noteMeasure(canvasElement, 'margins', margins.join(', '));
  },
};

const reducedController: WidgetDemo = createDemoController({ strict: true });

/** Reduced motion: `answer {values}` fills the row instantly and replaces what was there. */
export const DemoReducedMotion: Story = {
  globals: { motion: 'reduced' },
  args: { disabled: true, demo: reducedController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const started = performance.now();
    await reducedController.play({ op: 'drag', args: { id: 'item-2', slot: 0 } });
    await reducedController.play({ op: 'answer', args: { values: [6, 7, 8, 9] } });
    await expect(performance.now() - started).toBeLessThan(500);
    await expect(placed(root)).toEqual(['6', '7', '8', '9']);
  },
};

/** MEA.01.t5-shaped (K): five unlabelled 0–11 ruler cards, longest first, at the minimum area. */
const fiveRulers: Config = {
  format: 'order',
  items: [10, 4, 7, 2, 9].map((v, i) => ({
    id: `item-${i}`,
    value: v,
    stimulus: {
      kind: 'number-line',
      min: 0,
      max: 11,
      ticksEvery: 1,
      labelsEvery: null,
      marks: [{ at: v, arrow: true }],
    },
  })),
  direction: 'desc',
};

/**
 * Five 0–11 ruler cards at the 960 × 600 minimum: compact paths. 11 has no step but 1 that
 * divides it, and unit ticks would crowd, so each path keeps every 5th tick (evenly spaced) and
 * both ends (0 and 11) as long ticks of their own, without the 10 that would crowd the 11; each
 * mark's pointer sits over its own value.
 * The ink reads at K size (screen px); everything fits, targets ≥ 80 px.
 */
export const RulerCardsKMinLandscape: Story = {
  globals: { ageMode: 'k' },
  args: { config: fiveRulers, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectOrderFits(canvasElement, root, 'k');
    const cards = [...root.querySelectorAll<HTMLElement>('.ni-ord__tray .ni-ord__card')];
    await expect(cards).toHaveLength(5);
    for (const c of cards) {
      await expectTargetSize(c, 'k');
      const at = (t: SVGLineElement) => Number(t.dataset.at);
      const centre = (t: Element) => {
        const r = t.getBoundingClientRect();
        return r.left + r.width / 2;
      };
      const ticks = [...c.querySelectorAll<SVGLineElement>('.ni-numberline__tick')];
      // Both ends, as long ticks.
      const first = ticks[0] as SVGLineElement;
      const last = ticks.at(-1) as SVGLineElement;
      await expect(at(first)).toBe(0);
      await expect(at(last)).toBe(11);
      await expect(last.dataset.rank).toBe('end');
      await expect(last.getBoundingClientRect().height).toBeGreaterThanOrEqual(
        first.getBoundingClientRect().height - 0.5,
      );
      // The grid (all but the extra end) evenly spaced, ≥ 8 px apart, on whole steps.
      const grid = ticks.filter((t) => t.dataset.rank !== 'end');
      const step = at(grid[1] as SVGLineElement) - at(grid[0] as SVGLineElement);
      const gap = centre(grid[1] as SVGLineElement) - centre(grid[0] as SVGLineElement);
      await expect(gap).toBeGreaterThanOrEqual(8);
      for (let i = 1; i < grid.length; i++) {
        await expect(at(grid[i] as SVGLineElement) - at(grid[i - 1] as SVGLineElement)).toBe(step);
        await expect(
          centre(grid[i] as SVGLineElement) - centre(grid[i - 1] as SVGLineElement),
        ).toBeCloseTo(gap, 1);
      }
      // No tick crowds another: every neighbouring pair (the end's own tick included) ≥ 8 px apart,
      // so the 10 beside the 11 is not drawn.
      for (let i = 1; i < ticks.length; i++) {
        await expect(
          centre(ticks[i] as SVGLineElement) - centre(ticks[i - 1] as SVGLineElement),
        ).toBeGreaterThanOrEqual(8);
      }
      // One scale: the end tick at 11 and the mark at its own value.
      const perUnit = gap / step;
      const x0 = centre(first);
      await expect(centre(last)).toBeCloseTo(x0 + 11 * perUnit, 0);
      const pointer = c.querySelector('.ni-numberline__pointer') as SVGPathElement;
      const mark = Number((pointer.closest('.ni-numberline__mark') as SVGGElement).dataset.at);
      await expect(centre(pointer)).toBeCloseTo(x0 + mark * perUnit, 0);
    }
    noteInk(canvasElement, await expectPathInk(root));
  },
};

/**
 * A card of objects names its thing on tap ("apple"; never how much it weighs): 06 §5 with
 * speak-on-tap on. No number is spoken for a picture.
 */
export const ObjectCardSpeaksOnTap: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  args: { config: weightCards, tier: 'pictorial' },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await userEvent.click(root.querySelector('.ni-ord__tray [data-card="item-0"]') as HTMLElement);
    await expect(audio.say).toHaveBeenCalledWith('ui.sprite.apple', undefined);
    await expect(audio.sayPhrases).not.toHaveBeenCalled();
  },
};

/** A placed numeral speaks again when it is tapped back to the tray; the undo is still traced. */
export const PlacedNumeralSpeaks: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    const root = await findWidget(canvasElement, ROOT);
    await userEvent.click(card(root, '6'));
    await userEvent.click(slot(root, 1));
    await waitFor(() => expect(placed(root)[0]).toBe('6'));
    clearSpies(audio);
    await userEvent.click(root.querySelector('[data-placed="item-1"]') as HTMLElement);
    await expect(audio.sayPhrases).toHaveBeenCalledWith([{ number: 6 }]);
    await waitFor(() => expect(placed(root)[0]).toBe(''));
    await expect(traceOf(args.onInteract).at(-1)).toMatchObject({ t: 'undo', target: 'item-1' });
  },
};

const twins: Config = {
  format: 'order',
  items: [
    { id: 'item-0', value: 2, label: '2' },
    { id: 'item-1', value: 1, label: '1' },
    { id: 'item-2', value: 2, label: '2' },
  ],
  direction: 'asc',
};
const twinsInvite: WidgetDemo = createDemoController({ strict: true });

/**
 * Cards of one value are interchangeable: with 1, 2, 2 in the boxes (the two 2s the other way
 * round from the model's own assignment) the row is right, so an answer invite shows no ring and
 * no hand.
 */
export const AnswerInviteEqualValues: Story = {
  args: { config: twins, demo: twinsInvite },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const trayCard = (id: string) =>
      root.querySelector(`.ni-ord__tray [data-card="${id}"]`) as HTMLElement;
    await userEvent.click(trayCard('item-1'));
    await userEvent.click(slot(root, 1));
    // Partial row, the second "2" (item-2) picked up: the invite goes on with that card (its box
    // is ringed), never back to the other 2.
    await userEvent.click(trayCard('item-2'));
    twinsInvite.invite({ op: 'answer', args: { values: [1, 2, 2] } });
    await waitFor(() => expect(slot(root, 2)).toHaveClass('ni-invite'));
    await expect(trayCard('item-0')).not.toHaveClass('ni-invite');
    await expect(root.querySelectorAll('.ni-invite')).toHaveLength(1);
    await userEvent.click(slot(root, 2));
    await userEvent.click(trayCard('item-0'));
    await userEvent.click(slot(root, 3));
    await waitFor(() => expect(placed(root)).toEqual(['1', '2', '2']));
    // The row is right with the 2s this way round: no ring, no hand.
    await waitFor(() => expect(root.querySelectorAll('.ni-invite')).toHaveLength(0));
    await expect(root.querySelector('.ni-invite-hand')).toBeNull();
    twinsInvite.invite(null);
  },
};

/**
 * A pinned numeral speaks when tapped (06 §5) and from the keyboard (it is a button: Tab reaches
 * it, Enter and Space activate it); it stays pinned and nothing is undone.
 */
export const PinnedNumeralSpeaks: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { audio: spyAudio() } },
  args: { config: decade },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const pinned = within(root).getByRole('button', { name: "30 can't move" });
    await userEvent.click(pinned);
    await expect(audio.sayPhrases).toHaveBeenCalledWith([{ number: 30 }]);
    // Tab reaches it (sequential focus, not a scripted focus()): from the box before it.
    slot(root, 2).focus();
    await userEvent.tab();
    await expect(pinned).toHaveFocus();
    for (const key of ['{Enter}', ' ']) {
      clearSpies(audio);
      await userEvent.keyboard(key);
      await expect(pinned).toHaveFocus();
      await expect(audio.sayPhrases).toHaveBeenCalledWith([{ number: 30 }]);
    }
    await expect(placed(root)).toEqual(['', '', '30', '']);
    await expect(args.onInteract).not.toHaveBeenCalled();
    pinned.blur();
  },
};

/**
 * While the widget is off (a demo, feedback) the pinned card is disabled like the other cards:
 * Tab skips it, a tap says nothing, and it looks the same (its own background, no shadow).
 */
export const PinnedNumeralDisabled: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { audio: spyAudio() } },
  args: { config: decade, disabled: true },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const pinned = within(root).getByRole('button', { name: "30 can't move" });
    await expect(pinned).toBeDisabled();
    const look = getComputedStyle(pinned);
    await expect(look.backgroundColor).toBe(rgbOf(root, '--color-pebble'));
    await expect(look.boxShadow).toBe('none');
    await expect(look.opacity).toBe('1');
    // Tab through the whole story: focus never lands on the pinned card.
    (document.activeElement as HTMLElement | null)?.blur();
    for (let i = 0; i < 12; i++) {
      await userEvent.tab();
      await expect(pinned).not.toHaveFocus();
    }
    await userEvent.click(pinned, { pointerEventsCheck: 0 });
    await expect(audio.sayPhrases).not.toHaveBeenCalled();
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

/** The day's events in the order they happen (time.sequence `DAY_EVENTS`). */
const DAY = ['wake-up', 'breakfast', 'lunch', 'dinner', 'bedtime'];

/** TIM.08 (K): five pictures of the day, shuffled, to put in order from first to last. */
const dayEvents: Config = {
  format: 'order',
  items: ['lunch', 'bedtime', 'wake-up', 'dinner', 'breakfast'].map((event, i) => ({
    id: `item-${i}`,
    value: DAY.indexOf(event) + 1,
    stimulus: {
      kind: 'objects',
      set: { count: 1, sprite: `event-${event}`, layout: 'line', layoutSeed: 1 },
    },
  })),
  direction: 'asc',
};

/** TIM.08 in the workshop's tablet widget area: the five event cards, pictures at their K size. */
export const DailyEventsKTablet: Story = {
  globals: { ageMode: 'k' },
  args: { config: dayEvents, tier: 'pictorial' },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectOrderFits(canvasElement, root, 'k');
    await expectPictureCards(root, 5, 'k');
  },
};

/**
 * TIM.08 at the 960 × 600 minimum (852 × 319): the five daily events as cards, each with its own
 * kit drawing (none falls back to the pebble), K targets and gaps, nothing scrolls. A tapped card
 * says its event.
 */
export const DailyEventsKMinLandscape: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  args: { config: dayEvents, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await expectOrderFits(canvasElement, root, 'k');
    await expectPictureCards(root, 5, 'k');
    const cards = [...root.querySelectorAll<HTMLElement>('.ni-ord__tray .ni-ord__card')];
    const sprites = cards.map((c) => c.querySelector('[data-sprite]')?.getAttribute('data-sprite'));
    await expect(sprites).toEqual([
      'event-lunch',
      'event-bedtime',
      'event-wake-up',
      'event-dinner',
      'event-breakfast',
    ]);
    // Each is its own drawing: five different pictures (a pebble fallback would repeat).
    const drawings = cards.map((c) => c.querySelector('[data-sprite]')?.innerHTML);
    await expect(new Set(drawings).size).toBe(5);
    await userEvent.click(cards[2] as HTMLElement);
    await expect(audio.say).toHaveBeenCalledWith('ui.sprite.event-wake-up', undefined);
    await userEvent.click(cards[2] as HTMLElement);
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

/** FRA.08.t4's cards: each shows a part count and sorts by its piece size (24 ÷ parts). */
const partCounts: Config = {
  format: 'order',
  items: [
    { id: 'item-0', value: 12, label: '2' },
    { id: 'item-1', value: 3, label: '8' },
    { id: 'item-2', value: 6, label: '4' },
  ],
  direction: 'desc',
};

/**
 * A numeral card speaks the numeral it shows, not the value it sorts by (06 §5): the card showing
 * 2 says "two", never "twelve". The row is still ordered and reported by value.
 */
export const NumeralCardSpeaksWhatItShows: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  args: { config: partCounts, tier: 'abstract' },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    const root = await findWidget(canvasElement, ROOT);
    clearSpies(audio);
    await userEvent.click(card(root, '2'));
    await expect(audio.sayPhrases).toHaveBeenLastCalledWith([{ number: 2 }]);
    await userEvent.click(card(root, '8'));
    await expect(audio.sayPhrases).toHaveBeenLastCalledWith([{ number: 8 }]);
    await expect(audio.sayPhrases).not.toHaveBeenCalledWith([{ number: 12 }]);
    await expect(audio.sayPhrases).not.toHaveBeenCalledWith([{ number: 3 }]);
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

// ---------- fraction pictures (U05, #14). An order card never shows a chart: the order model
// refuses one, because a card cannot keep a chart's numerals at 32 px. ----------

const strip = (parts: number, shaded = 1): StimulusSpec => ({
  kind: 'fraction',
  shape: 'bar',
  parts,
  shaded,
  equalParts: true,
});
/** A piece's size in 24ths (the order format compares numbers; the widget never shows them). */
const piece = (parts: number) => 24 / parts;

/** FRA.08.t3 (grade 1): three strips, one piece of each filled, biggest piece first. */
const fractionStripCards: Config = {
  format: 'order',
  items: [4, 2, 8].map((parts, i) => ({
    id: `obj-${i}`,
    value: piece(parts),
    stimulus: strip(parts),
  })),
  direction: 'desc',
};
/** The most parts a picture has: twelfths, with 3, 9 and 6 of them filled. */
const fractionTwelfthCards: Config = {
  format: 'order',
  items: [3, 9, 6].map((shaded, i) => ({
    id: `obj-${i}`,
    value: shaded,
    stimulus: strip(FRACTION_PARTS_MAX, shaded),
  })),
  direction: 'asc',
};

/** Three picture cards of one kind: real drawings, each a named button, all inside the area. */
async function expectDrawnCards(canvasElement: HTMLElement, root: HTMLElement) {
  const kind = 'fraction';
  await expectOrderFits(canvasElement, root, 'g1-up');
  await expectPictureCards(root, 3, 'g1-up');
  const pictures = [...root.querySelectorAll<HTMLElement>('.ni-ord__tray .ni-fitpic')];
  await expect(pictures.map((p) => p.dataset.kind)).toEqual([kind, kind, kind]);
  await expect(root.querySelector('[data-unsupported]')).toBeNull();
  // Each card's spoken label is its place in the tray, never the quantity it shows.
  for (const n of [1, 2, 3]) await expect(card(root, `Picture ${n}`)).toBeVisible();
}

/** Tap each named card into its box, in the order given, and check. */
async function placeAndCheck(root: HTMLElement, order: number[]) {
  for (const [k, n] of order.entries()) {
    await userEvent.click(card(root, `Picture ${n}`));
    await userEvent.click(slot(root, k + 1));
  }
  await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
}

/**
 * FRA.08.t3 on the tablet: strips in fourths, halves and eighths, one piece of each filled. The
 * strips are one size, each one's parts equal; ordered biggest piece first.
 */
export const FractionStripCardsTablet: Story = {
  args: { config: fractionStripCards, tier: 'pictorial' },
  render: inArea('tablet'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectDrawnCards(canvasElement, root);
    const m = await expectFractionPictures(root);
    await expect(m.map((p) => [p.shape, p.parts, p.shaded])).toEqual([
      ['bar', 4, 1],
      ['bar', 2, 1],
      ['bar', 8, 1],
    ]);
    await expectOneScale(
      m.map((p) => p.width),
      'wholes are one width',
    );
    noteMeasure(canvasElement, 'whole', `${m[0]?.width}x${m[0]?.height}`);
    await placeAndCheck(root, [2, 1, 3]);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [12, 6, 3] });
  },
};

/** FRA.08.t3 at the 960 × 600 minimum (852 × 319): the three strips, still one size. */
export const FractionStripCardsMin: Story = {
  args: { config: fractionStripCards, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectDrawnCards(canvasElement, root);
    const m = await expectFractionPictures(root);
    await expectOneScale(
      m.map((p) => p.width),
      'wholes are one width',
    );
    noteMeasure(canvasElement, 'whole', `${m[0]?.width}x${m[0]?.height}`);
  },
};

/** Stress: twelfths (the most parts) at the minimum area, 3, 9 and 6 of them filled. */
export const FractionTwelfthCardsMin: Story = {
  args: { config: fractionTwelfthCards, tier: 'pictorial' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectDrawnCards(canvasElement, root);
    const m = await expectFractionPictures(root);
    await expect(m.map((p) => [p.parts, p.shaded])).toEqual([
      [12, 3],
      [12, 9],
      [12, 6],
    ]);
    noteMeasure(canvasElement, 'whole', `${m[0]?.width}x${m[0]?.height}`);
  },
};

// MON.08.t3 / t4 (money.coins compare on order, PR #132 review): purse cards and amount cards.
const purses: ConfigFor<'order'> = {
  format: 'order',
  direction: 'asc',
  items: [
    { id: 'obj-0', value: 40, stimulus: { kind: 'coins', coins: ['quarter', 'dime', 'nickel'] } },
    { id: 'obj-1', value: 15, stimulus: { kind: 'coins', coins: ['dime', 'nickel'] } },
    { id: 'obj-2', value: 26, stimulus: { kind: 'coins', coins: ['quarter', 'penny'] } },
  ],
};
const amounts: ConfigFor<'order'> = {
  format: 'order',
  direction: 'asc',
  items: [
    { id: 'obj-0', value: 40, label: '40¢' },
    { id: 'obj-1', value: 15, label: '15¢' },
    { id: 'obj-2', value: 26, label: '26¢' },
  ],
};

/** Purse cards: named by the coins' looks and said as a piece count on tap, never the total. */
export const MoneyPurseCards: Story = {
  args: { config: purses, tier: 'pictorial' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const two = card(
      root,
      '2 pieces of money: a small silver coin with a ridged edge, a big silver coin with a smooth edge',
    );
    await userEvent.click(two);
    await expect(audio.say).toHaveBeenCalledWith('ui.coin.count', { n: 2 });
    const trayCards = within(root.querySelector('.ni-ord__tray') as HTMLElement).getAllByRole(
      'button',
    );
    await expect(trayCards).toHaveLength(3);
    for (const b of trayCards) {
      await expect(b.getAttribute('aria-label') ?? '').not.toMatch(
        /\d+¢|cents|dime|nickel|quarter|penny/,
      );
    }
  },
};

/** Amount cards say their amount on tap. */
export const MoneyAmountCards: Story = {
  args: { config: amounts, tier: 'abstract' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await userEvent.click(card(root, '15¢'));
    await expect(audio.say).toHaveBeenCalledWith('ui.money.amount', { cents: 15 });
  },
};

const moneyDemo: WidgetDemo = createDemoController({ strict: true });

/**
 * A worked MON.08 move speaks no card: the lesson line plays over the move, and a card's speech
 * would cut it off (PR #132 review round 2). A one-coin purse says the singular on a child's tap.
 */
export const MoneyDemoQuiet: Story = {
  args: {
    config: {
      ...purses,
      items: [
        ...purses.items.slice(0, 2),
        { id: 'obj-2', value: 5, stimulus: { kind: 'coins', coins: ['nickel'] } },
      ],
    },
    tier: 'pictorial',
    disabled: true,
    demo: moneyDemo,
  },
  parameters: { ui: { audio: spyAudio() } },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    await findWidget(canvasElement, ROOT);
    await moneyDemo.play({ op: 'highlight', args: { id: 'obj-1' } });
    await moneyDemo.play({ op: 'drag', args: { id: 'obj-2', slot: 0 } });
    await expect(audio.say).not.toHaveBeenCalled();
  },
};

export const MoneyOneCoinTap: Story = {
  args: {
    config: {
      ...purses,
      items: [
        ...purses.items.slice(0, 2),
        { id: 'obj-2', value: 5, stimulus: { kind: 'coins', coins: ['nickel'] } },
      ],
    },
    tier: 'pictorial',
  },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await userEvent.click(card(root, 'a big silver coin with a smooth edge'));
    await expect(audio.say).toHaveBeenCalledWith('ui.coin.count-one', { n: 1 });
  },
};

const objectDemo: WidgetDemo = createDemoController({ strict: true });

/** An object card still names its thing during a demo move (TIM.08 events; PR #132 round 3). */
export const ObjectDemoSpeaks: Story = {
  args: {
    config: {
      format: 'order',
      direction: 'asc',
      items: [
        {
          id: 'e1',
          value: 1,
          stimulus: {
            kind: 'objects',
            set: { count: 1, sprite: 'event-wake-up', layout: 'line', layoutSeed: 1 },
          },
        },
        {
          id: 'e2',
          value: 2,
          stimulus: {
            kind: 'objects',
            set: { count: 1, sprite: 'event-lunch', layout: 'line', layoutSeed: 1 },
          },
        },
        {
          id: 'e3',
          value: 3,
          stimulus: {
            kind: 'objects',
            set: { count: 1, sprite: 'event-bedtime', layout: 'line', layoutSeed: 1 },
          },
        },
      ],
    },
    tier: 'pictorial',
    disabled: true,
    demo: objectDemo,
  },
  parameters: { ui: { audio: spyAudio() } },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    await findWidget(canvasElement, ROOT);
    await objectDemo.play({ op: 'drag', args: { id: 'e1', slot: 0 } });
    await expect(audio.say).toHaveBeenCalledWith('ui.sprite.event-wake-up', undefined);
  },
};

// ---------- digit-card puzzles (PUZ.06): place names, no size cue ----------

/** PUZ.06.t1: three digit cards, make the biggest number; the slots are named by place. */
const digitsBiggest: Config = {
  format: 'order',
  items: cards([4, 9, 7]),
  direction: 'desc',
  cue: 'places',
};
/** PUZ.06.t2: two digit cards, make the smallest number. */
const digitsSmallest: Config = {
  format: 'order',
  items: cards([8, 3]),
  direction: 'asc',
  cue: 'places',
};

/**
 * The places cue: one place name a slot (hundreds, tens, ones; the last slot is the ones), each
 * centred over its slot, 24 px, inside the board and clear of its neighbours; no pebbles, no
 * arrow, nothing that grows or shrinks.
 */
async function expectPlaces(root: HTMLElement, words: string[]) {
  await waitForSettled(root);
  await expect(root.querySelector('.ni-ord__pebble')).toBeNull();
  await expect(root.querySelector('.ni-ord__arrow')).toBeNull();
  const labels = [...root.querySelectorAll<HTMLElement>('.ni-ord__place')];
  await expect(labels.map((l) => l.textContent)).toEqual(words);
  const board = (root.querySelector('.ni-ord__board') as HTMLElement).getBoundingClientRect();
  const pads = [...root.querySelectorAll<HTMLElement>('.ni-ord__slot')].map((s) =>
    s.getBoundingClientRect(),
  );
  const boxes = labels.map((l) => l.getBoundingClientRect());
  for (const [k, b] of boxes.entries()) {
    await expect(Number.parseFloat(getComputedStyle(labels[k] as HTMLElement).fontSize)).toBe(24);
    await expect(b.left).toBeGreaterThanOrEqual(board.left);
    await expect(b.right).toBeLessThanOrEqual(board.right);
    const pad = pads[k] as DOMRect;
    await expect(Math.abs(b.left + b.width / 2 - (pad.left + pad.width / 2))).toBeLessThan(2);
    await expect(b.bottom).toBeLessThanOrEqual(pad.top);
    const next = boxes[k + 1];
    if (next) await expect(next.left - b.right).toBeGreaterThanOrEqual(8);
  }
}

const placeSlot = (root: HTMLElement, place: string) =>
  within(root).getByRole('button', { name: `The ${place} place` });

/** Three cards at the smallest area: fits, and each placed card says its place. */
export const DigitCardsPlacesMinLandscape: Story = {
  args: { config: digitsBiggest },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPlaces(root, ['hundreds', 'tens', 'ones']);
    await expectOrderFits(canvasElement, root, 'g1-up');
    await expect(within(root).queryByRole('img', { name: /big|small/i })).toBeNull();
    await userEvent.click(card(root, '9'));
    await userEvent.click(placeSlot(root, 'hundreds'));
    await userEvent.click(card(root, '7'));
    await userEvent.click(placeSlot(root, 'tens'));
    await userEvent.click(card(root, '4'));
    await userEvent.click(placeSlot(root, 'ones'));
    await expect(
      within(root).getByRole('button', { name: '9 in the hundreds place' }),
    ).toBeInTheDocument();
    await expect(
      within(root).getByRole('button', { name: '4 in the ones place' }),
    ).toBeInTheDocument();
    await expectPlaces(root, ['hundreds', 'tens', 'ones']);
    await expectOrderFits(canvasElement, root, 'g1-up');
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [9, 7, 4] });
  },
};

/**
 * Two cards, tens and ones, by keyboard: Enter picks a card up, Enter on a slot puts it down.
 * (The stage, not a workshop area: two numeral cards cover under 60 % of an area at the card
 * size cap, as shipped; the fit test checks both viewports.)
 */
export const DigitCardsTwoPlacesKeyboard: Story = {
  args: { config: digitsSmallest },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectPlaces(root, ['tens', 'ones']);
    card(root, '3').focus();
    await userEvent.keyboard('{Enter}');
    await expect(placeSlot(root, 'tens')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    card(root, '8').focus();
    await userEvent.keyboard('{Enter}{Enter}');
    await expect(
      within(root).getByRole('button', { name: '3 in the tens place' }),
    ).toBeInTheDocument();
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [3, 8] });
  },
};

// ---------- K02 slice 5a: fractions ----------

const fractionStrip = (a: number, b: number): StimulusSpec => ({
  kind: 'fraction',
  shape: 'bar',
  parts: b,
  shaded: a,
  equalParts: true,
});
/** FRA.06.t2's hardest draw: two strips in eighths, each with its fraction at its left. */
const fractionStrips: Config = {
  format: 'order',
  items: [
    { id: 'obj-0', value: 9, label: '3/8', stimulus: fractionStrip(3, 8) },
    { id: 'obj-1', value: 21, label: '7/8', stimulus: fractionStrip(7, 8) },
  ],
  direction: 'desc',
};
/** FRA.13.t4: three fractions alone, stacked. */
const fractionCards: Config = {
  format: 'order',
  items: [
    { id: 'obj-0', value: 16, label: '2/3' },
    { id: 'obj-1', value: 6, label: '2/8' },
    { id: 'obj-2', value: 12, label: '2/4' },
  ],
  direction: 'desc',
};

/** A stacked fraction's digits are ≥ 28 px tall (46 px type, 0.62 em a digit), inside its card. */
async function expectStackedDigits(root: HTMLElement, n: number) {
  const nums = [...root.querySelectorAll<HTMLElement>('.ni-ord__fracnum')];
  await expect(nums).toHaveLength(n);
  for (const el of nums) {
    const px = Number.parseFloat(getComputedStyle(el).fontSize);
    await expect(Math.floor(px * 0.62), 'digit height').toBeGreaterThanOrEqual(28);
    const card = el.closest('.ni-ord__card') as HTMLElement;
    const a = el.getBoundingClientRect();
    const b = card.getBoundingClientRect();
    await expect(a.left >= b.left && a.right <= b.right).toBe(true);
    await expect(a.top >= b.top && a.bottom <= b.bottom).toBe(true);
  }
}

/**
 * Strips with their fractions at 960 × 600: the fraction stacked at each strip's left, every
 * strip one size (one whole), each part ≥ 22 px; a card is named and says its fraction in words.
 */
export const FractionStrips: Story = {
  globals: { ageMode: 'g1-up' },
  render: inArea('landscapeMin'),
  args: { config: fractionStrips as WidgetConfig, tier: 'pictorial' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await expectStackedDigits(root, 2);
    const pics = await expectFractionPictures(root);
    await expect(pics).toHaveLength(2);
    const boxes = [...root.querySelectorAll<HTMLElement>('.ni-fraction svg')].map((s) =>
      s.getBoundingClientRect(),
    );
    await expect(Math.abs((boxes[0]?.width ?? 0) - (boxes[1]?.width ?? 1))).toBeLessThan(1);
    await expect(Math.abs((boxes[0]?.height ?? 0) - (boxes[1]?.height ?? 1))).toBeLessThan(1);
    const area = canvasElement.querySelector('.story-widget-area')?.getBoundingClientRect();
    const card = root.querySelector('.ni-ord__card')?.getBoundingClientRect();
    for (const b of boxes) {
      await expect(
        b.width / 8,
        `strip ${b.width}x${b.height} card ${card?.width}x${card?.height} area ${area?.width}x${area?.height}`,
      ).toBeGreaterThanOrEqual(22);
    }
    const trayCards = [...root.querySelectorAll<HTMLElement>('.ni-ord__tray .ni-ord__card')];
    await expect(trayCards.map((c) => c.getAttribute('aria-label'))).toEqual([
      'three eighths',
      'seven eighths',
    ]);
    for (const c of trayCards) await expectTargetSize(c, 'g1-up');
    await userEvent.click(trayCards[0] as HTMLElement);
    await expect(audio.say).toHaveBeenCalledWith('ui.frac.value', { f: '3/8' });
  },
};

/** Fractions alone at 960 × 600: stacked, digits ≥ 28 px, named in words, never "2/3". */
export const FractionCards: Story = {
  globals: { ageMode: 'g1-up' },
  render: inArea('landscapeMin'),
  args: { config: fractionCards as WidgetConfig, tier: 'abstract' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await expectStackedDigits(root, 3);
    const trayCards = [...root.querySelectorAll<HTMLElement>('.ni-ord__tray .ni-ord__card')];
    await expect(trayCards.map((c) => c.getAttribute('aria-label'))).toEqual([
      'two thirds',
      'two eighths',
      'two fourths',
    ]);
    await userEvent.click(trayCards[0] as HTMLElement);
    await expect(audio.say).toHaveBeenCalledWith('ui.frac.value', { f: '2/3' });
    await userEvent.click(padOf(root, 1));
    await waitFor(() => expect(placed(root)[0]).not.toBe(''));
  },
};

/** A repeating picture pattern with two pinned units and one to finish. */
export const NinePicturesPortrait: Story = {
  globals: { ageMode: 'k' },
  render: inArea('portrait'),
  args: {
    tier: 'pictorial',
    config: {
      format: 'order',
      direction: 'asc',
      fixed: { 0: 'p1', 1: 'p2', 2: 'p3', 3: 'p4', 4: 'p5', 5: 'p6' },
      items: [1, 2, 3, 4, 5, 6, 9, 7, 8].map((value) => ({
        id: `p${value}`,
        value,
        stimulus: {
          kind: 'objects' as const,
          set: {
            count: 1,
            sprite: (['fish', 'leaf', 'starfish'] as const)[(value - 1) % 3] ?? 'fish',
            layout: 'line' as const,
            layoutSeed: 1,
          },
        },
      })),
    },
  },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await waitForSettled(root);
    await expect(root.querySelectorAll('.ni-ord__arrow')).toHaveLength(3);
    await expectTargetSize(slot(root, 9), 'k');
    await pointerDrag(card(root, 'Picture 7'), center(slot(root, 9)), 'touch');
    await userEvent.click(within(root).getByRole('button', { name: 'Picture 7' }));
    card(root, 'Picture 7').focus();
    await userEvent.keyboard('{Enter}{ArrowRight}{ArrowRight}');
    await expect(slot(root, 9)).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(within(root).getByRole('button', { name: 'Picture 7' })).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(card(root, 'Picture 7')).toHaveFocus();
    for (const [picture, box] of [
      [7, 9],
      [8, 7],
      [9, 8],
    ] as const) {
      await userEvent.click(card(root, `Picture ${picture}`));
      await userEvent.click(slot(root, box));
    }
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({
      kind: 'numbers',
      values: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    });
  },
};

function frameInviteStory(ageMode: 'k' | 'g1-up'): Story {
  const demo = createDemoController({ strict: true });
  return {
    globals: { ageMode },
    args: { config: frameCards, tier: 'pictorial', demo },
    render: inArea('pierMinK'),
    play: async ({ canvasElement }) => {
      // At 960 × 600 the grade 1+ mat is eight pixels shorter.
      if (ageMode === 'g1-up') areaBox(canvasElement).style.height = '412px';
      const root = await findWidget(canvasElement, ROOT);
      await waitForSettled(root);
      demo.invite({ op: 'drag', args: { id: 'item-0', slot: 0 } });
      const first = card(root, 'Picture 1');
      await expectInviteOn(root, first);
      await expectOrderFits(canvasElement, root, ageMode);
      await userEvent.click(first);
      await expectInviteOn(root, slot(root, 1));
      await userEvent.click(slot(root, 2));
      await expectInviteOn(root, within(root).getByRole('button', { name: 'Picture 1' }));
      await expectOrderFits(canvasElement, root, ageMode);
    },
  };
}

export const FrameCardsKMinInvite = frameInviteStory('k');
export const FrameCardsGradeOneMinInvite = frameInviteStory('g1-up');

/** Taps each card into its box, first to last. */
async function placeInOrder(root: HTMLElement, ids: readonly string[]) {
  for (const [k, id] of ids.entries()) {
    await userEvent.click(root.querySelector(`[data-card="${id}"]`) as HTMLElement);
    await userEvent.click(root.querySelector(`[data-slot-pad="${k}"]`) as HTMLElement);
  }
}

/** PV.06.t3: three numbers, each only at its place on a line from 0 to 1,000. */
const placedNumbers: Config = {
  format: 'order',
  items: [480, 909, 120].map((v, i) => ({
    id: `item-${i}`,
    value: v,
    label: String(v),
    stimulus: {
      kind: 'number-line',
      min: 0,
      max: 1000,
      ticksEvery: 100,
      labelsEvery: null,
      marks: [{ at: v, label: String(v), arrow: true }],
    },
  })),
  direction: 'asc',
};

/**
 * The numbers printed on the cards' lines read at 32 px in kindergarten's smallest room (#333), in
 * the tray and in the boxes, each over its own mark, every line drawn to one scale.
 */
export const LineNumbersReadK: Story = {
  globals: { ageMode: 'k' },
  args: { config: placedNumbers, tier: 'pictorial' },
  render: inArea('pierMinK'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, '.ni-ord');
    const pics = () => [...root.querySelectorAll('.ni-ord__pic')];
    const readAll = async (numbers: string[]) => {
      await waitFor(() => expect(pics().map((p) => p.textContent?.trim())).toEqual(numbers));
      await waitForSettled(root);
      for (const [i, pic] of pics().entries()) {
        await expectPictureNumerals(pic, [numbers[i] as string]);
      }
      const widths = pics().map((p) => p.querySelector('svg')?.getBoundingClientRect().width ?? 0);
      await expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(0.5);
    };
    await readAll(['480', '909', '120']);
    await placeInOrder(root, ['item-2', 'item-0', 'item-1']);
    await readAll(['120', '480', '909']);
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({
      kind: 'numbers',
      values: [120, 480, 909],
    });
  },
};

/** A card whose line, 0 to `max`, has one mark: at `value`, with `mark` over it (none: bare). */
const markedCard = (
  value: number,
  max: number,
  ticksEvery: number,
  mark?: string,
  label?: string,
): Config['items'][number] => ({
  id: `item-${value}`,
  value,
  ...(label === undefined ? {} : { label }),
  stimulus: {
    kind: 'number-line',
    min: 0,
    max,
    ticksEvery,
    labelsEvery: null,
    marks: [{ at: value, arrow: true, ...(mark === undefined ? {} : { label: mark }) }],
  },
});

/** The widget at another room, once its layout for it has settled; the height of its cards. */
async function resizeOrder(
  canvasElement: HTMLElement,
  root: HTMLElement,
  room: { w: number; h: number },
) {
  const area = areaBox(canvasElement);
  const cardHeight = () => root.style.getPropertyValue('--ord-h');
  const layout = () =>
    [
      area.scrollHeight,
      ...[...root.querySelectorAll<HTMLElement>('.ni-ord__card')].map(
        (c) => `${c.offsetLeft},${c.offsetTop},${c.offsetWidth},${c.offsetHeight}`,
      ),
    ].join(' ');
  setAreaRoom(canvasElement, room);
  // The cards may keep their size in the new room, so that says nothing. A size is told to observers
  // in the order they were made: once this one has it, so has the widget.
  await new Promise<void>((told) => {
    const observer = new ResizeObserver(() => {
      observer.disconnect();
      told();
    });
    observer.observe(area);
  });
  let last = '';
  await waitFor(() => {
    const was = last;
    last = layout();
    expect(last).toBe(was);
  });
  return Number.parseFloat(cardHeight());
}

/** A number's ink as drawn: its em box less what the face (Baloo 2 800) leaves empty over it. */
function numeralInk(el: Element) {
  const range = document.createRange();
  range.selectNodeContents(el);
  const svg = el instanceof SVGElement ? el.ownerSVGElement : null;
  const box = svg ? el.getBoundingClientRect() : range.getBoundingClientRect();
  const scale = svg ? svg.getBoundingClientRect().width / svg.width.baseVal.value : 1;
  const px = Number.parseFloat(getComputedStyle(el).fontSize) * scale;
  const bottom = box.top + (box.height * 1.078) / 1.602;
  return { left: box.left, right: box.right, top: bottom - 0.636 * px, bottom, px };
}

/** What is written in `el`: its text, or a fraction, whose numbers are drawn as content. */
const writtenIn = (el: Element) =>
  [...el.querySelectorAll<HTMLElement>('[data-n]')].map((n) => n.dataset.n).join('/') ||
  el.textContent;

/**
 * What a card says and prints: its name, its own label, and its line's number and where it is; where
 * the line begins and ends, and the very ticks it draws, where a story asks for them.
 */
interface Face {
  name: string;
  own?: string;
  mark?: string;
  at?: number;
  ends?: [number, number];
  ticks?: number[];
}

/**
 * Every number on every card is `floor` px or more and inside the card; the line's is over its own
 * mark, clear of the card's own label by 4 px; every mark is at its own place on a line that has a
 * tick at both ends and one or more between, each 8 px from the next; and all the lines are equally
 * long.
 */
async function expectFaces(
  canvasElement: HTMLElement,
  root: HTMLElement,
  faces: Face[],
  age: 'k' | 'g1-up',
  floor = 32,
) {
  await expectOrderFits(canvasElement, root, age);
  const drawn = [...root.querySelectorAll<HTMLElement>('.ni-ord__card')];
  await expect(drawn).toHaveLength(faces.length);
  for (const [i, c] of drawn.entries()) {
    const face = faces[i] as Face;
    await expect(c).toHaveAccessibleName(face.name);
    const inner = contentBox(c);
    const own = [...c.querySelectorAll('.ni-ord__tag, .ni-ord__fracside')].find(writtenIn);
    await expect(own && writtenIn(own)).toBe(face.own);
    const number = c.querySelector('.ni-numberline__marklabel');
    await expect(number?.textContent).toBe(face.mark);
    const stacked = own?.matches('.ni-ord__fracside');
    const ink = number && numeralInk(number);
    for (const n of [...(ink ? [ink] : []), ...(own && !stacked ? [numeralInk(own)] : [])]) {
      await expect(n.px).toBeGreaterThanOrEqual(floor - 0.05);
      await expect(n.left).toBeGreaterThanOrEqual(inner.left - 0.5);
      await expect(n.right).toBeLessThanOrEqual(inner.right + 0.5);
      await expect(n.top).toBeGreaterThanOrEqual(inner.top - 0.5);
    }
    if (ink && own && stacked) {
      await expect(ink.left - own.getBoundingClientRect().right).toBeGreaterThanOrEqual(4);
    } else if (ink && own) {
      await expect(ink.top - numeralInk(own).bottom).toBeGreaterThanOrEqual(3.9);
    }
    if (face.at === undefined) continue;
    const middle = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.left + r.width / 2;
    };
    const ticks = [...c.querySelectorAll<SVGElement>('.ni-numberline__tick')].map((el) => ({
      at: Number(el.dataset.at),
      x: middle(el),
    }));
    const [first, last] = [ticks[0], ticks.at(-1)] as [(typeof ticks)[0], (typeof ticks)[0]];
    await expect(ticks.length).toBeGreaterThan(2);
    if (face.ends) await expect([first.at, last.at]).toEqual(face.ends);
    if (face.ticks) await expect(ticks.map(({ at }) => at)).toEqual(face.ticks);
    for (const [k, { at, x }] of ticks.entries()) {
      // Each at its own place on the line, and no nearer to the next than 8 px.
      const share = (at - first.at) / (last.at - first.at);
      await expect(Math.abs(x - first.x - share * (last.x - first.x))).toBeLessThan(0.5);
      const gap = (ticks[k + 1]?.x ?? Number.POSITIVE_INFINITY) - x;
      await expect(gap).toBeGreaterThanOrEqual(face.ticks ? 8 : 7.9);
    }
    const place = first.x + ((face.at - first.at) / (last.at - first.at)) * (last.x - first.x);
    const tip = middle(c.querySelector('.ni-numberline__pointer') as Element);
    await expect(Math.abs(tip - place)).toBeLessThan(1);
    if (ink) await expect(Math.abs((ink.left + ink.right) / 2 - tip)).toBeLessThanOrEqual(1);
  }
  // Lines of one set are one length, and strips beside them still wholes of one size.
  for (const alike of ['.ni-numberline__axis', '.ni-fraction svg']) {
    const widths = [...root.querySelectorAll(`.ni-ord__card ${alike}`)].map(
      (el) => el.getBoundingClientRect().width,
    );
    for (const w of widths) await expect(Math.abs(w - (widths[0] ?? 0))).toBeLessThan(1);
  }
}

/** The pier's rooms for these cards, at the answer and beside feedback, and their numbers' floor. */
const PIER_ROOMS = {
  // 960 × 600, and a room a little taller.
  short: {
    area: 'pierMinK',
    floor: 32,
    answer: { w: 858, h: 366 },
    feedback: { w: 858, h: 346 },
    taller: { w: 858, h: 400 },
  },
  // 960 × 600 from grade 1 on: the mat is 8 px shorter.
  shortGradeOne: {
    area: 'pierMinK',
    floor: 32,
    answer: { w: 858, h: 358 },
    feedback: { w: 858, h: 338 },
    taller: undefined,
  },
  // 800 × 1280, in kindergarten and from grade 1 on.
  portrait: {
    area: 'pierPortrait',
    floor: 32,
    answer: { w: 698, h: 1046 },
    feedback: { w: 698, h: 1026 },
    taller: undefined,
  },
  portraitGradeOne: {
    area: 'pierPortrait',
    floor: 32,
    answer: { w: 698, h: 1014 },
    feedback: { w: 698, h: 994 },
    taller: undefined,
  },
  // 1180 × 820.
  smallTablet: {
    area: 'pierTablet',
    floor: 40,
    answer: { w: 1078, h: 566 },
    feedback: { w: 1078, h: 546 },
    taller: undefined,
  },
  // 1280 × 800.
  tablet: {
    area: 'pierTablet',
    floor: 40,
    answer: { w: 1178, h: 566 },
    feedback: { w: 1178, h: 546 },
    taller: undefined,
  },
} as const;
const SHORT_ROOMS = PIER_ROOMS.short;

/**
 * The portrait rooms are taller than the 1200 × 900 page story tests open, and a touch below its
 * edge lands on nothing: their stories run on their own screen, 800 × 1280.
 */
const PORTRAIT_SCREEN = {
  parameters: {
    viewport: {
      options: {
        portrait: {
          name: 'Tablet 800 × 1280',
          styles: { width: '800px', height: '1280px' },
          type: 'tablet',
        },
      },
    },
  },
  globals: { viewport: { value: 'portrait', isRotated: false } },
} as const;

/** A set in every room of a screen, in the tray and then in its boxes, and the answer. */
const lineRoomsStory = (
  screen: keyof typeof PIER_ROOMS,
  age: 'k' | 'g1-up',
  items: Config['items'],
  printed: Face[],
): Story => ({
  parameters: PIER_ROOMS[screen].area === 'pierPortrait' ? PORTRAIT_SCREEN.parameters : {},
  globals: {
    ageMode: age,
    ...(PIER_ROOMS[screen].area === 'pierPortrait' ? PORTRAIT_SCREEN.globals : {}),
  },
  args: { config: { format: 'order', items, direction: 'asc' }, tier: 'pictorial' },
  render: inArea(PIER_ROOMS[screen].area),
  play: async ({ canvasElement, args }) => {
    const { floor, answer, feedback, taller } = PIER_ROOMS[screen];
    const faces = printed.map((face, i): Face => {
      const line = items[i]?.stimulus;
      return line?.kind === 'number-line' ? { ...face, ends: [line.min, line.max] } : face;
    });
    const root = await findWidget(canvasElement, ROOT);
    await expectFaces(canvasElement, root, faces, age, floor);
    const sorted = [...items].sort((a, b) => a.value - b.value);
    const placedFaces = sorted.map((it) => faces[items.indexOf(it)] as Face);
    for (const room of [feedback, ...(taller ? [taller] : [])]) {
      await resizeOrder(canvasElement, root, room);
      await expectFaces(canvasElement, root, faces, age, floor);
    }
    await resizeOrder(canvasElement, root, answer);
    await placeInOrder(
      root,
      sorted.map((it) => it.id),
    );
    await expectFaces(canvasElement, root, placedFaces, age, floor);
    await resizeOrder(canvasElement, root, feedback);
    await expectFaces(canvasElement, root, placedFaces, age, floor);
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({
      kind: 'numbers',
      values: sorted.map((it) => it.value),
    });
  },
});
const shortRoomsStory = (age: 'k' | 'g1-up', items: Config['items'], faces: Face[]) =>
  lineRoomsStory('short', age, items, faces);

/** A number only the mark gives (a card's own `label` is optional) is over its mark at every size. */
export const MarkNumbersOnShortCardsK: Story = shortRoomsStory(
  'k',
  [8888, 1204, 4560].map((v) => markedCard(v, 10000, 1000, String(v))),
  [8888, 1204, 4560].map((v) => ({ name: String(v), mark: String(v), at: v })),
);

/**
 * Two of the three cards give their fraction twice, so it is printed once and their marks are bare;
 * the third has a decimal at its mark (#333, review round 5). All three lines are one length: 0 to 1
 * on one card is 0 to 1 on the next.
 */
const fractionTwice: [Config['items'], Face[]] = [
  [
    markedCard(0.75, 1, 0.1, '3/4', '3/4'),
    markedCard(0.5, 1, 0.1, '0.5', '1/2'),
    markedCard(0.25, 1, 0.1, '1/4', '1/4'),
  ],
  [
    { name: 'three fourths', own: '3/4', at: 0.75 },
    { name: 'one half 0.5', own: '1/2', mark: '0.5', at: 0.5 },
    { name: 'one fourth', own: '1/4', at: 0.25 },
  ],
];
export const FractionTwiceBesideDecimal = lineRoomsStory('short', 'g1-up', ...fractionTwice);
export const FractionTwiceBesideDecimalTablet = lineRoomsStory('tablet', 'g1-up', ...fractionTwice);

/** Fractions given twice on lines in thousandths (#333, review round 5): stacked, on a full line. */
const thousandths: [Config['items'], Face[]] = [
  [0.75, 0.25, 0.5].map((v, i) => {
    const f = ['3/4', '1/4', '1/2'][i] as string;
    return markedCard(v, 1, 0.001, f, f);
  }),
  [
    { name: 'three fourths', own: '3/4', at: 0.75 },
    { name: 'one fourth', own: '1/4', at: 0.25 },
    { name: 'one half', own: '1/2', at: 0.5 },
  ],
];
export const FractionsInThousandths = lineRoomsStory('short', 'g1-up', ...thousandths);
export const FractionsInThousandthsTablet = lineRoomsStory('tablet', 'g1-up', ...thousandths);

/** Every way a card can carry a number, on lines from hundreds to ones: one size, one length. */
const denseMixed: [Config['items'], Face[]] = [
  [
    markedCard(750, 1000, 1, '750'),
    markedCard(400, 1000, 100, undefined, '400'),
    markedCard(100, 1000, 5, '?', '100'),
  ],
  [
    { name: '750', mark: '750', at: 750 },
    { name: '400', own: '400', at: 400 },
    { name: '100 a missing number', own: '100', mark: '?', at: 100 },
  ],
];
export const DenseMixedLinesK = lineRoomsStory('short', 'k', ...denseMixed);
export const DenseMixedLinesKTablet = lineRoomsStory('tablet', 'k', ...denseMixed);

/**
 * Only one line's ticks are too close for the scaled path: all three take the compact one, or, where
 * the numbers read at 40 px, all three the scaled one.
 */
const unlikeTicks: [Config['items'], Face[]] = [
  [
    markedCard(17, 20, 10, undefined, '17'),
    markedCard(4, 20, 0.5, undefined, '4'),
    markedCard(11, 20, 5, undefined, '11'),
  ],
  [17, 4, 11].map((v) => ({ name: String(v), own: String(v), at: v })),
];
export const UnlikeTicksDrawnOneWayK = lineRoomsStory('short', 'k', ...unlikeTicks);
export const UnlikeTicksDrawnOneWayKTablet = lineRoomsStory('tablet', 'k', ...unlikeTicks);

/**
 * A card with a label of its own over a line that gives another number, or a "?" (#333): both read
 * on every short card, each where it belongs, and a line with too many ticks keeps some of them.
 */
export const OwnNumberOverMarkK: Story = shortRoomsStory(
  'k',
  [
    markedCard(8888, 10000, 1000, '8888', '4321'),
    markedCard(37, 100, 1, '?', '37'),
    markedCard(88, 101, 1, '88', '1/2'),
  ],
  [
    { name: '4321 8888', own: '4321', mark: '8888', at: 8888 },
    { name: '37 a missing number', own: '37', mark: '?', at: 37 },
    { name: 'one half 88', own: '1/2', mark: '88', at: 88 },
  ],
);

/** The same with a stacked fraction beside each line, one of them in hundredths. */
export const FractionBesideMarkedLine: Story = shortRoomsStory(
  'g1-up',
  [
    markedCard(0.5, 1, 0.1, '0.5', '1/2'),
    markedCard(0.25, 1, 0.01, '?', '1/4'),
    markedCard(0.9, 1, 0.1, '0.9', '9/10'),
  ],
  [
    { name: 'one half 0.5', own: '1/2', mark: '0.5', at: 0.5 },
    { name: 'one fourth a missing number', own: '1/4', mark: '?', at: 0.25 },
    { name: 'nine tenths 0.9', own: '9/10', mark: '0.9', at: 0.9 },
  ],
);

/**
 * A marked line among pictures of another kind (#333): the pictures share their scale, and the line
 * keeps its own, or its number would shrink with them to half its size.
 */
export const MarkedLineAmongStrips: Story = shortRoomsStory(
  'g1-up',
  [
    { id: 'item-1', value: 0.75, label: '3/4', stimulus: strip(4, 3) },
    markedCard(0.5, 1, 0.1, '0.5', '1/2'),
    { id: 'item-2', value: 0.25, label: '1/4', stimulus: strip(4) },
  ],
  [
    { name: 'three fourths', own: '3/4' },
    { name: 'one half 0.5', own: '1/2', mark: '0.5', at: 0.5 },
    { name: 'one fourth', own: '1/4' },
  ],
);
export const MarkedLineAmongBlocksK: Story = shortRoomsStory(
  'k',
  [
    { id: 'item-1', value: 245, stimulus: { kind: 'base-ten', hundreds: 2, tens: 4, ones: 5 } },
    markedCard(700, 1000, 100, '700'),
    { id: 'item-2', value: 132, stimulus: { kind: 'base-ten', hundreds: 1, tens: 3, ones: 2 } },
  ],
  [{ name: 'Picture 1' }, { name: '700', mark: '700', at: 700 }, { name: 'Picture 3' }],
);

const readOnce = shortRoomsStory(
  'g1-up',
  [
    markedCard(0.5, 1, 0.1, ' 1/2', '1/2 '),
    markedCard(37, 100, 10, '37 ', ' 37'),
    markedCard(88, 100, 10, ' ? ', ' 88¢ '),
  ],
  [
    { name: 'one half', own: '1/2', at: 0.5 },
    { name: '37', mark: '37', at: 37 },
    { name: '88¢ a missing number', own: '88¢', mark: '?', at: 88 },
  ],
);
/**
 * A number a card is given twice, or with spaces around it, is printed, named and said once and
 * alike (#333): a fraction as the card's own, any other number at its mark.
 */
export const NumberGivenTwiceReadOnce: Story = {
  ...readOnce,
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async (context) => {
    const audio = context.parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    await readOnce.play?.(context);
    await expect(audio.say).toHaveBeenCalledWith('ui.frac.value', { f: '1/2' });
    await expect(audio.say).toHaveBeenCalledWith('ui.money.amount', { cents: 88 });
    const numbers = audio.sayPhrases.mock.calls
      .flat(2)
      .filter((p) => typeof p === 'object' && 'number' in p);
    await expect(numbers.length).toBeGreaterThan(0);
    for (const p of numbers) await expect(p).toEqual({ number: 37 });
  },
};

/**
 * Five cards of two numbers of five digits (#333): in a short room one row beside a Check without
 * its word where that leaves too little, in a tall one two rows, boxes and cards alike.
 */
const fiveLong: [Config['items'], Face[]] = [
  [88000, 12000, 45000, 67000, 28000].map((v) =>
    markedCard(v, 100000, 10000, String(v + 4), String(v)),
  ),
  [88000, 12000, 45000, 67000, 28000].map((v) => ({
    name: `${v} ${v + 4}`,
    own: String(v),
    mark: String(v + 4),
    at: v,
  })),
];
export const FiveLongNumbersK = lineRoomsStory('short', 'k', ...fiveLong);
export const FiveLongNumbersGradeOne = lineRoomsStory('shortGradeOne', 'g1-up', ...fiveLong);
export const FiveLongNumbersPortraitK = lineRoomsStory('portrait', 'k', ...fiveLong);
export const FiveLongNumbersPortraitGradeOne = lineRoomsStory(
  'portraitGradeOne',
  'g1-up',
  ...fiveLong,
);

/**
 * Five cards on one line of five steps, 21 px long at 960 × 600 (#333, review round 6): no even step
 * with ticks 8 px apart lands on both ends, so the line keeps the two and its own tick nearest the
 * middle, at its own place. From grade 1 on the row is another one beside feedback.
 */
const FIVE_STEPS = [81006, 81000, 81004, 81008, 81002];
const fiveSteps: [Config['items'], Face[]] = [
  FIVE_STEPS.map((v) => ({
    id: `item-${v}`,
    value: v,
    stimulus: {
      kind: 'number-line',
      min: 81000,
      max: 81010,
      ticksEvery: 2,
      labelsEvery: null,
      marks: [{ at: v, arrow: true, label: String(v) }],
    },
  })),
  FIVE_STEPS.map((v) => ({
    name: String(v),
    mark: String(v),
    at: v,
    ticks: [81000, 81004, 81010],
  })),
];
export const FiveStepLinesK = lineRoomsStory('short', 'k', ...fiveSteps);
export const FiveStepLinesGradeOne = lineRoomsStory('shortGradeOne', 'g1-up', ...fiveSteps);

/** Five short paths from 0 to 10 (#333): the 10s alone would leave only their ends, so the 5 stays. */
export const FivePathsKeepTheirMiddleK = lineRoomsStory(
  'short',
  'k',
  [6, 0, 4, 8, 2].map((v) => markedCard(v, 10, 1, undefined, String(v))),
  [6, 0, 4, 8, 2].map((v) => ({ name: String(v), own: String(v), at: v })),
);

const FIVE_FRACTIONS = [
  [0.75, '3/4', 'three fourths'],
  [0.1, '1/10', 'one tenth'],
  [0.5, '1/2', 'one half'],
  [0.9, '9/10', 'nine tenths'],
  [0.25, '1/4', 'one fourth'],
] as const;
/** Fractions too many to stand beside their lines (#333): written over them, each with a "?". */
const fiveFractions: [Config['items'], Face[]] = [
  FIVE_FRACTIONS.map(([v, f]) => markedCard(v, 1, 0.1, '?', f)),
  FIVE_FRACTIONS.map(([at, own, name]) => ({
    name: `${name} a missing number`,
    own,
    mark: '?',
    at,
  })),
];
export const FiveFractionsK = lineRoomsStory('short', 'k', ...fiveFractions);
export const FiveFractionsGradeOne = lineRoomsStory('shortGradeOne', 'g1-up', ...fiveFractions);
export const FiveFractionsSmallTablet = lineRoomsStory('smallTablet', 'g1-up', ...fiveFractions);

/** Six cards in one row beside Check (#333), as big as targets are at least. */
export const SixLinesK = lineRoomsStory(
  'short',
  'k',
  [750, 100, 500, 900, 250, 400].map((v) => markedCard(v, 1000, 100, String(v))),
  [750, 100, 500, 900, 250, 400].map((v) => ({ name: String(v), mark: String(v), at: v })),
);

const twoRowsDemo: WidgetDemo = createDemoController({ strict: true });
/**
 * Two rows of cards under two rows of boxes (#333): the guide's hand finds a card in the second row
 * and covers no other, and touch, tap and keys take a card from either row to either.
 */
export const TwoRowsByHandPortrait: Story = {
  parameters: PORTRAIT_SCREEN.parameters,
  globals: { ageMode: 'k', ...PORTRAIT_SCREEN.globals },
  args: {
    config: { format: 'order', items: fiveLong[0], direction: 'asc' },
    tier: 'pictorial',
    demo: twoRowsDemo,
  },
  render: inArea('pierPortrait'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await waitForSettled(root);
    const rowsOf = (selector: string) => {
      const rows = new Map<number, number>();
      for (const el of root.querySelectorAll(selector)) {
        const top = Math.round(el.getBoundingClientRect().top);
        rows.set(top, (rows.get(top) ?? 0) + 1);
      }
      return [...rows.values()];
    };
    await expect(rowsOf('.ni-ord__slot')).toEqual([3, 2]);
    await expect(rowsOf('.ni-ord__tray .ni-ord__card')).toEqual([3, 2]);
    await expect(root.querySelectorAll('.ni-ord__arrow')).toHaveLength(2);
    // The guide: a card of the second row, then its box in the second row.
    twoRowsDemo.invite({ op: 'drag', args: { id: 'item-67000', slot: 3 } });
    await expectInviteOn(root, card(root, '67000 67004'));
    await expectOrderFits(canvasElement, root, 'k');
    await userEvent.click(card(root, '67000 67004'));
    await expectInviteOn(root, slot(root, 4));
    await userEvent.click(slot(root, 4));
    await noInvite(root);
    // By touch from the second row up to the first.
    await pointerDrag(card(root, '28000 28004'), center(slot(root, 2)), 'touch');
    await expect(rowsOf('.ni-ord__tray .ni-ord__card')).toEqual([3]);
    // By keys from the first row down to the second, over the full boxes.
    card(root, '88000 88004').focus();
    await userEvent.keyboard('{Enter}');
    await expect(slot(root, 1)).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await expect(slot(root, 5)).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await placeInOrder(root, ['item-12000']);
    await userEvent.click(card(root, '45000 45004'));
    await userEvent.click(slot(root, 3));
    await expectOrderFits(canvasElement, root, 'k');
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({
      kind: 'numbers',
      values: [12000, 28000, 45000, 67000, 88000],
    });
  },
};

/**
 * Two places whose number is missing, one on a line with too many ticks to draw, and a blank card
 * pinned in its box.
 */
const hiddenNumbers: Config = {
  format: 'order',
  items: [
    markedCard(9100, 10000, 1000, '?'),
    markedCard(45, 100, 1, ' ? '),
    { id: 'item-2345', value: 2345, label: '' },
  ],
  direction: 'asc',
  fixed: { 1: 'item-2345' },
};

/**
 * A card that hides its number never gives it (#333): not in its name, on the card or aloud, in the
 * tray, in a box or pinned there.
 */
export const HiddenNumbersStayHiddenK: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  args: { config: hiddenNumbers, tier: 'pictorial' },
  render: inArea('pierMinK'),
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const hidden = async (printed: string[]) => {
      const all = () => [...root.querySelectorAll<HTMLElement>('.ni-ord__card')];
      await waitFor(() => expect(all().map((c) => c.textContent?.trim())).toEqual(printed));
      await expectOrderFits(canvasElement, root, 'k');
      await expect(root.querySelectorAll('.ni-numberline__marklabel')).toHaveLength(2);
      const names = [...root.querySelectorAll('[aria-label]')].map((el) => el.ariaLabel).join(' ');
      await expect(names).toContain('Picture 3');
      await expect(names).toContain('a missing number');
      await expect(names).not.toMatch(/9100|45|2345|\?/);
    };
    await hidden(['', '?', '?']);
    await resizeOrder(canvasElement, root, SHORT_ROOMS.taller);
    await hidden(['', '?', '?']);
    await userEvent.click(root.querySelector('[data-fixed="true"]') as HTMLElement);
    for (const [k, id] of [
      [0, 'item-45'],
      [2, 'item-9100'],
    ] as const) {
      await userEvent.click(root.querySelector(`[data-card="${id}"]`) as HTMLElement);
      await userEvent.click(root.querySelector(`[data-slot-pad="${k}"]`) as HTMLElement);
    }
    await hidden(['?', '', '?']);
    await resizeOrder(canvasElement, root, SHORT_ROOMS.answer);
    await hidden(['?', '', '?']);
    // No number was said: none of the taps, on a card, a box or the pinned card, gave one away.
    await expect(
      audio.sayPhrases.mock.calls.flat(2).filter((p) => typeof p === 'object' && 'number' in p),
    ).toEqual([]);
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({
      kind: 'numbers',
      values: [45, 2345, 9100],
    });
  },
};

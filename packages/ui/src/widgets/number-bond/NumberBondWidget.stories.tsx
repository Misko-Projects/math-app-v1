import type { WidgetConfig } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import {
  expectFill,
  expectNumeralsInside,
  expectOneInvite,
  holdEnter,
  lookOf,
  settledAll,
  targetsOf,
} from '../../test-support/inviteStory';
import {
  center,
  clearSpies,
  expectAreaCentred,
  expectTargetGaps,
  expectTargetSize,
  pointerDrag,
  spyAudio,
  touchDragAndHold,
} from '../../test-support/storyHelpers';
import {
  areaBox,
  expectFitsArea,
  expectHandClearOfOthers,
  expectTraceOrdered,
  findWidget,
  inArea,
  renderWidget,
  traceOf,
} from '../../test-support/widgetStory';
import type { AgeMode } from '../../tokens/tokens';
import { createDemoController, UnsupportedWidgetOpError, type WidgetDemo } from '../demo';
import type { ConfigFor } from '../types';
import type { WidgetHostProps } from '../WidgetHost';

/**
 * `number-bond` (03 §5.5): pictorial (a bond with blanks, filled from the numeral tray or the pad)
 * and concrete (counters split across the bond). Missing-part and missing-whole answer `number`;
 * split and new-way answer `{ parts }`. Responses come from the engine model. Fixtures mirror the
 * generated items (CPS.01.t4, CPS.03.t3, CPS.01.t5, CPS.08.t3, SUB.06.t1, CPS.07.t1, CPS.09.t3).
 */

type Config = ConfigFor<'number-bond'>;

/** CPS.01.t4 (K): 5 is 4 and what? */
const missing5: Config = {
  format: 'number-bond',
  whole: 5,
  parts: [4, null],
  mode: 'missing-part',
  counters: false,
  nonZero: false,
};

/** CPS.03.t3 (K): 10 is 6 and what? */
const missing10: Config = { ...missing5, whole: 10, parts: [6, null] };

/** CPS.01.t5 (K): split 5 into two parts. */
const split5: Config = {
  format: 'number-bond',
  whole: 5,
  parts: [null, null],
  mode: 'split',
  counters: false,
  nonZero: true,
};

/** CPS.08.t3 (G1): a new way to make 16 (two found already). */
const newWay16: Config = {
  ...split5,
  whole: 16,
  mode: 'new-way',
  found: [
    [10, 6],
    [15, 1],
  ],
};

/** SUB.06.t1 (concrete, G1): 3 and 1, how many in all? */
const wholeFromParts: Config = {
  format: 'number-bond',
  whole: null,
  parts: [3, 1],
  mode: 'missing-whole',
  counters: true,
  nonZero: true,
};

/** SUB.06.t1 at its largest: 5 and 5. */
const wholeFromParts55: Config = { ...wholeFromParts, parts: [5, 5] };

/** Concrete split of 6 with counters. */
const splitCounters6: Config = {
  format: 'number-bond',
  whole: 6,
  parts: [null, null],
  mode: 'split',
  counters: true,
  nonZero: false,
};

/** CPS.07.t1 (K): 17 is 10 and what? */
const teen17: Config = { ...missing5, whole: 17, parts: [10, null] };

/** CPS.07.t1 (K): 10 and 9, how many in all? */
const teenWhole: Config = { ...missing5, whole: null, parts: [10, 9], mode: 'missing-whole' };

/** CPS.09.t3 (G1): 100 is 40 and what? (the pad answers above 20) */
const hundred: Config = { ...missing5, whole: 100, parts: [40, null] };

const meta = {
  title: 'Widgets/Number bond',
  args: {
    config: missing5 as WidgetConfig,
    tier: 'pictorial',
    disabled: false,
    onResponse: fn(),
    onInteract: fn(),
  },
  parameters: { ui: { stage: 'centered' } },
  render: renderWidget,
  // Every story ends with nothing focused: a leftover keyboard focus ring must not read as an
  // invite in the evidence (invite stories keep their one ring and hand: those are not focus).
  // Every area story's card is centred in the stage on both axes (#92).
  afterEach: async ({ canvasElement }) => {
    (document.activeElement as HTMLElement | null)?.blur();
    await expectAreaCentred(canvasElement);
  },
} satisfies Meta<WidgetHostProps>;

export default meta;
type Story = StoryObj<typeof meta>;

const ROOT = '.ni-bondw';
const counter = (root: HTMLElement, id: number) =>
  root.querySelector(`[data-counter="${id}"]`) as HTMLElement;
const poolPad = (root: HTMLElement, slot: string) =>
  root.querySelector(`[data-pool="${slot}"] .ni-bondw__pad`) as HTMLElement;
const inPool = (root: HTMLElement, slot: string) =>
  root.querySelectorAll(`[data-pool="${slot}"] .ni-bondw__counter`).length;
const button = (root: HTMLElement, name: string) => within(root).getByRole('button', { name });
const circleCentre = (root: HTMLElement, slot: string) => {
  const r = (
    root.querySelector(`.ni-bondw__circle[data-slot="${slot}"]`) as HTMLElement
  ).getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/**
 * Pictorial missing part (CPS.01.t4): the tray offers 0–5. Tapping the given 4 speaks it; picking
 * 1 fills the blank; check answers `{ kind: 'number', value: 1 }`. Maths truth: the whole sits
 * above, centred between its two parts, joined to each by a leg.
 */
export const MissingPart: Story = {
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await expect(within(root).getByRole('group', { name: 'Look at the picture' })).toBeVisible();
    const whole = circleCentre(root, 'whole');
    const p0 = circleCentre(root, 'part-0');
    const p1 = circleCentre(root, 'part-1');
    await expect(whole.y).toBeLessThan(p0.y);
    await expect(Math.abs(p0.y - p1.y)).toBeLessThan(1);
    await expect(Math.abs(whole.x - (p0.x + p1.x) / 2)).toBeLessThan(1);
    await expect(root.querySelectorAll('.ni-bondw__legs line')).toHaveLength(2);
    await expect(root.querySelectorAll('.ni-pick')).toHaveLength(6);
    const check = button(root, 'Check');
    await expect(check).toBeDisabled();
    await userEvent.click(button(root, 'Part 1: 4'));
    await expect(audio.sayPhrases).toHaveBeenCalledWith([{ number: 4 }]);
    await userEvent.click(button(root, '1'));
    await expect(button(root, 'Part 2: 1')).toBeVisible();
    await expect(audio.sayPhrases).toHaveBeenLastCalledWith([{ number: 1 }]);
    await userEvent.click(check);
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 1 });
    const trace = traceOf(args.onInteract);
    await expect(trace.map((e) => `${e.t}:${e.target}`)).toEqual(['tap:part-0', 'tap:opt-1']);
  },
};

/** K mode (CPS.03.t3): circles and numeral cards are ≥ 80 px and ≥ 12 px apart. */
export const MissingPartK: Story = {
  globals: { ageMode: 'k' },
  args: { config: missing10 },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const cards = [...root.querySelectorAll<HTMLElement>('.ni-pick')];
    await expect(cards).toHaveLength(11);
    for (const c of cards) await expectTargetSize(c, 'k');
    await expectTargetGaps(cards);
    const circles = [...root.querySelectorAll<HTMLElement>('.ni-bondw__circle')];
    for (const c of circles) await expectTargetSize(c, 'k');
    await expectTargetGaps(circles);
    await userEvent.click(button(root, '4'));
    await userEvent.click(button(root, 'Check'));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 4 });
  },
};

/**
 * Split (CPS.01.t5): two blanks. Picking fills the active blank and moves on to the next; tapping
 * a blank makes it active again (an ink ring and a caret, not the teal invite ring).
 */
export const Split: Story = {
  args: { config: split5 },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(button(root, 'Part 1:')).toHaveAttribute('aria-current', 'true');
    await expect(root.querySelector('.ni-invite')).toBeNull();
    await userEvent.click(button(root, '2'));
    await expect(button(root, 'Part 2:')).toHaveAttribute('aria-current', 'true');
    await userEvent.click(button(root, '3'));
    await userEvent.click(button(root, 'Part 1: 2'));
    await userEvent.click(button(root, '1'));
    await expect(button(root, 'Part 1: 1')).toBeVisible();
    await userEvent.click(button(root, 'Part 2: 3'));
    await userEvent.click(button(root, '4'));
    await userEvent.click(button(root, 'Check'));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'state', value: { parts: [1, 4] } });
    await expectTraceOrdered(traceOf(args.onInteract));
  },
};

/** new-way (CPS.08.t3): the ways already found are shown as small bonds beside the one to fill. */
export const NewWay: Story = {
  args: { config: newWay16 },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const found = within(root).getByRole('region', { name: 'What you did' });
    await expect(within(found).getAllByRole('img')).toHaveLength(2);
    // Every numeral in the small bonds stays ≥ 32 px (05 §11).
    for (const n of found.querySelectorAll<HTMLElement>('.ni-bondw__num')) {
      await expect(Number.parseFloat(getComputedStyle(n).fontSize)).toBeGreaterThanOrEqual(32);
    }
    await userEvent.click(button(root, '12'));
    await expectNumeralsInside(root);
    await userEvent.click(button(root, '4'));
    await userEvent.click(button(root, 'Check'));
    await expect(args.onResponse).toHaveBeenCalledWith({
      kind: 'state',
      value: { parts: [12, 4] },
    });
  },
};

/**
 * Concrete missing whole (SUB.06.t1), K mode: the counters start in the parts. Drag them up into
 * the whole (mouse, touch, tap-to-place); tap one there to send it home. Then pick 4.
 */
export const WholeFromPartsK: Story = {
  globals: { ageMode: 'k' },
  args: { config: wholeFromParts, tier: 'concrete' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(inPool(root, 'part-0')).toBe(3);
    await expect(inPool(root, 'part-1')).toBe(1);
    const counters = [...root.querySelectorAll<HTMLElement>('.ni-bondw__counter')];
    for (const c of counters) await expectTargetSize(c, 'k');
    await expectTargetGaps(counters);

    await pointerDrag(counter(root, 0), center(poolPad(root, 'whole')), 'mouse');
    await waitFor(() => expect(inPool(root, 'whole')).toBe(1));
    await pointerDrag(counter(root, 3), center(poolPad(root, 'whole')), 'touch');
    await waitFor(() => expect(inPool(root, 'whole')).toBe(2));
    await userEvent.click(counter(root, 1));
    await userEvent.click(poolPad(root, 'whole'));
    await waitFor(() => expect(inPool(root, 'whole')).toBe(3));
    await userEvent.click(button(root, 'Counter 4'));
    await waitFor(() => expect(inPool(root, 'part-1')).toBe(1));

    if (root.dataset.step === 'bond') await userEvent.click(button(root, 'Next'));
    await userEvent.click(button(root, '4'));
    await userEvent.click(button(root, 'Check'));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 4 });
    const trace = traceOf(args.onInteract)
      .map((e) => `${e.t}:${e.target}`)
      .filter((e) => e !== 'tap:next');
    await expect(trace).toEqual([
      'drag:counter-0',
      'drop:whole',
      'drag:counter-3',
      'drop:whole',
      'tap:counter-1',
      'tap:whole',
      'undo:counter-3',
      'tap:opt-4',
    ]);
  },
};

/** Concrete split with the keyboard and a drag: the parts' badges show their live counts. */
export const SplitCounters: Story = {
  args: { config: splitCounters6, tier: 'concrete' },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    counter(root, 0).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(document.activeElement).toBe(poolPad(root, 'part-0')));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(inPool(root, 'part-0')).toBe(1));
    counter(root, 1).focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(inPool(root, 'part-1')).toBe(1));
    await pointerDrag(counter(root, 2), center(poolPad(root, 'part-1')), 'touch');
    await waitFor(() => expect(inPool(root, 'part-1')).toBe(2));
    await expect(root.querySelector('.ni-bondw__badge[data-slot="part-1"]')?.textContent).toBe('2');
    // Maths truth: whole = part + part, always (the counters never leave the bond).
    await expect(inPool(root, 'whole') + inPool(root, 'part-0') + inPool(root, 'part-1')).toBe(6);
    await userEvent.click(button(root, 'Check'));
    await expect(args.onInteract).toHaveBeenCalled();
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'state', value: { parts: [1, 2] } });
  },
};

/**
 * CPS.09.t3: 100 is 40 and what? The pad answers (above 20). Enter on an empty answer does
 * nothing; a double Enter and Enter-then-Check inside 400 ms submit once (06 §4).
 */
export const HundredPad: Story = {
  args: { config: hundred },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    if (root.dataset.step === 'bond') await userEvent.click(button(root, 'Next'));
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('60');
    await expect(args.onResponse).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}{Enter}');
    await userEvent.click(button(root, 'Check'));
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 60 });
  },
};

/** `disabled`: no input at all, and a tap leaves no focus or drop style behind. */
export const Disabled: Story = {
  args: { config: splitCounters6, tier: 'concrete', disabled: true },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const pool = (slot: string) => root.querySelector(`[data-pool="${slot}"]`) as HTMLElement;
    const watched = [pool('whole'), pool('part-0'), poolPad(root, 'part-0'), counter(root, 0)];
    const before = watched.map(lookOf);
    await userEvent.click(pool('whole'));
    await userEvent.click(pool('part-0'));
    await expect(inPool(root, 'part-0')).toBe(0);
    await expect(watched.map(lookOf)).toEqual(before);
    await expect(button(root, 'Check')).toBeDisabled();
    await expect(args.onInteract).not.toHaveBeenCalled();
    // Roomy pools where the room allows (the stage is unbounded): ≥ 16 px around the counters.
    await expectPoolMargins(root, 16);
  },
};

const demoController: WidgetDemo = createDemoController({ strict: true });

/** Demo mode (pictorial): the guide highlights the whole and fills the parts; strict mode throws. */
export const DemoMode: Story = {
  args: { config: split5, disabled: true, demo: demoController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await demoController.play({ op: 'highlight', args: { slot: 'whole' } });
    await demoController.play({ op: 'split-counters', args: { left: 3, right: 2 } });
    await expect(button(root, 'Part 2: 2')).toBeVisible();
    await demoController.play({ op: 'fill', args: { slot: 'part-0', value: 1 } });
    await expect(button(root, 'Part 1: 1')).toBeVisible();
    await expect(demoController.play({ op: 'slide' })).rejects.toBeInstanceOf(
      UnsupportedWidgetOpError,
    );
    demoController.invite({ op: 'fill', args: { slot: 'part-1', value: 4 } });
    await expect(root.querySelector('.ni-invite')).toBeNull();
  },
};

const inviteController: WidgetDemo = createDemoController({ strict: true });

/**
 * Invites (K): `fill` a blank that isn't active → the blank itself; once it is active → the
 * numeral card; when the number is in → Check. One ring at a time, the guide's fingertip on it.
 */
export const DemoInviteK: Story = {
  globals: { ageMode: 'k' },
  args: { config: split5, demo: inviteController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    inviteController.invite({ op: 'fill', args: { slot: 'part-1', value: 4 } });
    const ringed = await waitFor(() => {
      const el = root.querySelector<HTMLElement>('.ni-invite');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    if (ringed.classList.contains('ni-bondw__circle')) {
      await expect(ringed.dataset.slot).toBe('part-1');
      await expectOneInvite(root, ringed);
      await userEvent.click(ringed);
    }
    const card = await waitFor(() => {
      const el = root.querySelector<HTMLElement>('.ni-pick.ni-invite');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    await expect(card.dataset.id).toBe('opt-4');
    await expectOneInvite(root, card);
  },
};

/**
 * The same invite in the tablet widget area (1226 × 493), where the bond is drawn to the room: one
 * ring on the numeral card, the guide's hand clear of the other cards, and the bond centred.
 */
export const AreaTabletInviteK: Story = {
  ...DemoInviteK,
  render: inArea('tablet'),
  play: async (context) => {
    await DemoInviteK.play?.(context);
    const root = await findWidget(context.canvasElement, ROOT);
    const card = root.querySelector('.ni-pick.ni-invite') as HTMLElement;
    await waitFor(() => expect(root.querySelector('.ni-hand svg')).not.toBeNull());
    await expectHandClearOfOthers(root, card);
  },
};

const concreteController: WidgetDemo = createDemoController({ strict: true });

/** Demo mode (concrete): `split-counters` slides counters out of the whole into the parts. */
export const DemoConcrete: Story = {
  args: { config: splitCounters6, tier: 'concrete', demo: concreteController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await concreteController.play({ op: 'split-counters', args: { left: 2, right: 1 } });
    await expect(inPool(root, 'part-0')).toBe(2);
    await expect(inPool(root, 'part-1')).toBe(1);
    concreteController.invite({ op: 'split-counters', args: { left: 2, right: 3 } });
    const ringed = await waitFor(() => {
      const el = root.querySelector<HTMLElement>('.ni-bondw__counter.ni-invite');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    await expect(ringed.closest('[data-pool]')?.getAttribute('data-pool')).toBe('whole');
    await expectOneInvite(root, ringed);
  },
};

const reducedController: WidgetDemo = createDemoController({ strict: true });

/** Reduced motion: highlight and answer are instant, and `play` resolves after the commit. */
export const DemoReducedMotion: Story = {
  globals: { motion: 'reduced' },
  args: { config: wholeFromParts, tier: 'concrete', disabled: true, demo: reducedController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const started = performance.now();
    await reducedController.play({ op: 'highlight', args: { slot: 'whole' } });
    await reducedController.play({ op: 'answer', args: { value: 4 } });
    await expect(performance.now() - started).toBeLessThan(500);
    if (root.dataset.step === 'ask') {
      await expect(button(root, '4')).toHaveAttribute('aria-pressed', 'true');
    } else {
      await expect(root.querySelector('.ni-bondw__badge[data-slot="whole"]')?.textContent).toBe(
        '4',
      );
    }
  },
};

// ---------- the real widget area (06 §1, §2): 960 × 600, portrait, tablet ----------

/**
 * A pool is a picture: its counters sit at least `min` px inside its outer edge (border
 * included) on every side, ≥ 16 px; the minimum area's relief allows ≥ 7. Full pools only show
 * every side (a pool's counters fill from the top left).
 */
async function expectPoolMargins(root: HTMLElement, min: number) {
  for (const pool of root.querySelectorAll<HTMLElement>('.ni-bondw__pool')) {
    const counters = [...pool.querySelectorAll('.ni-bondw__counter')].map((c) =>
      c.getBoundingClientRect(),
    );
    if (counters.length === 0) continue;
    const p = pool.getBoundingClientRect();
    const left = Math.min(...counters.map((c) => c.left)) - p.left;
    const top = Math.min(...counters.map((c) => c.top)) - p.top;
    await expect(left, `pool ${pool.dataset.pool} left margin`).toBeGreaterThanOrEqual(min - 0.5);
    await expect(top, `pool ${pool.dataset.pool} top margin`).toBeGreaterThanOrEqual(min - 0.5);
  }
}

async function expectFits(canvasElement: HTMLElement, ageMode: AgeMode) {
  const root = await findWidget(canvasElement, ROOT);
  await settledAll(root);
  const parts = [
    ...root.querySelectorAll<HTMLElement>(
      '.ni-bondw__bond, .ni-bondw__pool, .ni-bondw__found, .ni-entry, .ni-bondw__act',
    ),
  ];
  // A pool's drop pad lies under its counters: the counters are the targets to measure.
  const targets = targetsOf(root).filter((el) => !el.classList.contains('ni-bondw__pad'));
  await expectFitsArea(areaBox(canvasElement), parts, targets, ageMode);
  await expectNumeralsInside(root);
  await expectFill(areaBox(canvasElement), parts);
  const minArea = ['landscapeMin', 'pierMinK'].includes(
    areaBox(canvasElement).dataset.areaSize ?? '',
  );
  await expectPoolMargins(root, minArea ? 7 : 16);
  return root;
}

async function throughSteps(root: HTMLElement, ageMode: AgeMode, canvasElement: HTMLElement) {
  if (root.dataset.step !== 'bond') return;
  // Next, or (the concrete bond) the asked number's blank badge, opens the answer step.
  const opener =
    root.querySelector<HTMLElement>('[data-cue="next"] button') ??
    (root.querySelector('button.ni-bondw__badge') as HTMLElement);
  opener.focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(root.dataset.step).toBe('ask'));
  await waitFor(() => expect(document.activeElement).toBe(button(root, 'Go back')));
  await expectFits(canvasElement, ageMode);
  await userEvent.click(button(root, 'Go back'));
  await waitFor(() => expect(root.dataset.step).toBe('bond'));
}

/** CPS.01.t4 in K at 960 × 600. */
export const AreaLandscapeMinK: Story = {
  globals: { ageMode: 'k' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await expectFits(canvasElement, 'k');
    await throughSteps(root, 'k', canvasElement);
  },
};

/** CPS.03.t3 (0–10) in K at 960 × 600: a tapped blank opens the answer step. */
export const AreaLandscapeMinTenK: Story = {
  globals: { ageMode: 'k' },
  args: { config: missing10 },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await expectFits(canvasElement, 'k');
    await throughSteps(root, 'k', canvasElement);
    if (root.dataset.step === 'bond') {
      await userEvent.click(button(root, 'Part 2:'));
      await waitFor(() => expect(root.dataset.step).toBe('ask'));
    }
    await userEvent.click(button(root, '4'));
    await userEvent.click(button(root, 'Check'));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 4 });
  },
};

/** CPS.08.t3 (new-way) in G1 at 960 × 600. */
export const AreaLandscapeMinNewWayG1: Story = {
  args: { config: newWay16 },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await expectFits(canvasElement, 'g1-up');
    await throughSteps(root, 'g1-up', canvasElement);
  },
};

/**
 * new-way with three ways already found (the generator's order for 16: 10 and 6, 15 and 1, 8 and
 * 8), the most the panel holds at 960 × 600: all three small bonds are whole and inside the panel
 * and the area, none is drawn smaller than the others, and their numerals stay 32 px.
 */
export const AreaLandscapeMinNewWayThreeFoundG1: Story = {
  args: {
    config: {
      ...newWay16,
      found: [
        [10, 6],
        [15, 1],
        [8, 8],
      ],
    },
  },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await expectFits(canvasElement, 'g1-up');
    const panel = root.querySelector('.ni-bondw__found') as HTMLElement;
    const p = panel.getBoundingClientRect();
    const bonds = [...panel.querySelectorAll<HTMLElement>('.ni-bondw__mini-bond')];
    await expect(bonds).toHaveLength(3);
    const widths = bonds.map((b) => Math.round(b.getBoundingClientRect().width));
    await expect(new Set(widths).size, 'small bonds all the same size').toBe(1);
    for (const b of bonds) {
      const r = b.getBoundingClientRect();
      await expect(r.left).toBeGreaterThanOrEqual(p.left);
      await expect(r.right).toBeLessThanOrEqual(p.right);
      await expect(r.top).toBeGreaterThanOrEqual(p.top);
      await expect(r.bottom).toBeLessThanOrEqual(p.bottom);
      for (const num of b.querySelectorAll<HTMLElement>('.ni-bondw__num')) {
        const size = Number.parseFloat(getComputedStyle(num).fontSize);
        const drawn = num.getBoundingClientRect().height / num.offsetHeight || 1;
        await expect(size * drawn, 'found numeral').toBeGreaterThanOrEqual(32);
        const circle = (num.closest('.ni-bondw__circle') as HTMLElement).getBoundingClientRect();
        const n = num.getBoundingClientRect();
        await expect(n.left).toBeGreaterThanOrEqual(circle.left);
        await expect(n.right).toBeLessThanOrEqual(circle.right);
      }
    }
    await expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
    await throughSteps(root, 'g1-up', canvasElement);
  },
};

// ---------- the biggest bonds on the pier (#36) ----------

/**
 * SUB.06.t1 seed 5 (5 and 2, how many in all?) in kindergarten on the pier at 960 × 600: the bond
 * of 80 px counters is taller than the room, so its bond step is drawn as piles (34 px counters,
 * each pool one target), and the asked whole's blank badge opens the answer step as before.
 */
export const WholeFromParts52PierK: Story = {
  globals: { ageMode: 'k' },
  args: { config: { ...wholeFromParts, parts: [5, 2] }, tier: 'concrete' },
  render: inArea('pierMinK'),
  play: async ({ canvasElement, args }) => {
    const root = await expectFits(canvasElement, 'k');
    await expect(root).toHaveAttribute('data-pile', 'true');
    await expect(root).toHaveAttribute('data-step', 'bond');
    // Each pile's pool says how many it holds.
    await expect(within(root).getByRole('button', { name: /: 5$/ })).toBeInTheDocument();
    await expect(within(root).getByRole('button', { name: /: 2$/ })).toBeInTheDocument();
    await throughSteps(root, 'k', canvasElement);
    await userEvent.click(root.querySelector('button.ni-bondw__badge') as HTMLElement);
    await waitFor(() => expect(root.dataset.step).toBe('ask'));
    await userEvent.click(button(root, '7'));
    await userEvent.click(button(root, 'Check'));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 7 });
  },
};

/** CPS.06.t1 seed 6: a new way to make 10, four ways found (one missing). */
const newWayTen: Config = {
  format: 'number-bond',
  whole: 10,
  parts: [null, null],
  mode: 'new-way',
  counters: true,
  nonZero: true,
  found: [
    [1, 9],
    [2, 8],
    [3, 7],
    [5, 5],
  ],
};

/** The found ways wrapped: all four small bonds inside the panel, two or more rows. */
async function expectFoundWrapped(root: HTMLElement) {
  const panel = root.querySelector('.ni-bondw__found') as HTMLElement;
  if (root.dataset.pile !== 'true') await expect(panel).toHaveAttribute('data-wrap', 'true');
  const p = panel.getBoundingClientRect();
  const bonds = [...panel.querySelectorAll<HTMLElement>('.ni-bondw__mini-bond')];
  await expect(bonds).toHaveLength(4);
  const tops = new Set(bonds.map((b) => Math.round(b.getBoundingClientRect().top)));
  await expect(tops.size, 'more than one row').toBeGreaterThan(1);
  for (const b of bonds) {
    const r = b.getBoundingClientRect();
    await expect(r.left).toBeGreaterThanOrEqual(p.left);
    await expect(r.right).toBeLessThanOrEqual(p.right);
    await expect(r.top).toBeGreaterThanOrEqual(p.top);
    await expect(r.bottom).toBeLessThanOrEqual(p.bottom);
  }
}

/**
 * CPS.06.t1 seed 6 in kindergarten on the pier at 1280 × 800: one row of four found ways under
 * the bond was 48 px too tall. The found ways wrap two a row beside the bond; where that is not
 * enough either (this room measures a few px shorter than the pier's), the bond is drawn as piles.
 * Everything fits, every control at 80 px.
 */
export const NewWayFourFoundPierTabletK: Story = {
  globals: { ageMode: 'k' },
  args: { config: newWayTen, tier: 'concrete' },
  render: inArea('pierTablet'),
  play: async ({ canvasElement }) => {
    const root = await expectFits(canvasElement, 'k');
    await expectFoundWrapped(root);
  },
};

/**
 * The same on the portrait pier (800 × 1280) in Grade 1: one row of four was 11 px too wide; wrapped,
 * the bond keeps its 64 px counters. (The area is taller than the story's 900 px viewport, so this
 * checks the boxes, not touches.)
 */
export const NewWayFourFoundPierPortraitG1: Story = {
  args: { config: newWayTen, tier: 'concrete' },
  render: inArea('pierPortrait'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await settledAll(root);
    await expect(root).not.toHaveAttribute('data-pile');
    const area = areaBox(canvasElement) as HTMLElement;
    await expect(area.scrollHeight).toBeLessThanOrEqual(area.clientHeight + 1);
    await expect(area.scrollWidth).toBeLessThanOrEqual(area.clientWidth + 1);
    const box = area.getBoundingClientRect();
    for (const el of targetsOf(root)) {
      const r = el.getBoundingClientRect();
      await expect(r.left).toBeGreaterThanOrEqual(box.left);
      await expect(r.right).toBeLessThanOrEqual(box.right);
      await expect(r.top).toBeGreaterThanOrEqual(box.top);
      await expect(r.bottom).toBeLessThanOrEqual(box.bottom);
    }
    await expectFoundWrapped(root);
  },
};

/** SUB.06.t1 (concrete, 3 and 1) in G1 at 960 × 600. */
export const AreaLandscapeMinConcreteG1: Story = {
  args: { config: wholeFromParts, tier: 'concrete' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await expectFits(canvasElement, 'g1-up');
    await throughSteps(root, 'g1-up', canvasElement);
  },
};

/** SUB.06.t1 (concrete, 5 and 5) in G1 on a tablet. */
export const AreaTabletConcreteG1: Story = {
  args: { config: wholeFromParts55, tier: 'concrete' },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await expectFits(canvasElement, 'g1-up');
    // The build step shows the bond alone (no tray, no button yet): it sits in the middle of the
    // area, with no gap kept for the empty column beside it.
    const r = root.getBoundingClientRect();
    const m = (root.querySelector('.ni-bondw__main') as HTMLElement).getBoundingClientRect();
    await expect(Math.abs(m.left - r.left - (r.right - m.right)), 'bond centred').toBeLessThan(1);
    await throughSteps(root, 'g1-up', canvasElement);
  },
};

/** CPS.07.t1 (0–17) in K, portrait. */
export const AreaPortraitK: Story = {
  globals: { ageMode: 'k' },
  args: { config: teen17 },
  render: inArea('portrait'),
  play: async ({ canvasElement }) => {
    const root = await expectFits(canvasElement, 'k');
    await throughSteps(root, 'k', canvasElement);
  },
};

/** CPS.09.t3 (the pad) in G1 at 960 × 600. */
export const AreaLandscapeMinHundredG1: Story = {
  args: { config: hundred },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await expectFits(canvasElement, 'g1-up');
    await throughSteps(root, 'g1-up', canvasElement);
  },
};

/** CPS.03.t3 in K on a tablet. */
export const AreaTabletK: Story = {
  globals: { ageMode: 'k' },
  args: { config: missing10 },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await expectFits(canvasElement, 'k');
    await throughSteps(root, 'k', canvasElement);
  },
};

/** CPS.07.t1 (missing part, 0–17) in K at 960 × 600: both steps fit; a shown bond is legible. */
export const AreaLandscapeMinTeenK: Story = {
  globals: { ageMode: 'k' },
  args: { config: teen17 },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await expectFits(canvasElement, 'k');
    if (root.dataset.step === 'bond') {
      await userEvent.click(button(root, 'Part 2:'));
      await waitFor(() => expect(root.dataset.step).toBe('ask'));
      await expectFits(canvasElement, 'k');
    }
    await expectLegibleBond(root);
    await userEvent.click(button(root, '7'));
    await userEvent.click(button(root, 'Check'));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 7 });
  },
};

/** CPS.07.t1 (missing whole 10 + 9, 0–20) in K at 960 × 600. */
export const AreaLandscapeMinTeenWholeK: Story = {
  globals: { ageMode: 'k' },
  args: { config: teenWhole },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await expectFits(canvasElement, 'k');
    await throughSteps(root, 'k', canvasElement);
    if (root.dataset.step === 'bond') {
      await userEvent.click(button(root, 'Whole:'));
      await waitFor(() => expect(root.dataset.step).toBe('ask'));
      await expectFits(canvasElement, 'k');
    }
    await expectLegibleBond(root);
  },
};

/** CPS.03.t3 (0–10) in K at 960 × 600, the answer step: the bond (the question) is shown, legible. */
export const AreaLandscapeMinAskTenK: Story = {
  globals: { ageMode: 'k' },
  args: { config: missing10 },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await expectFits(canvasElement, 'k');
    if (root.dataset.step === 'bond') {
      await userEvent.click(button(root, 'Part 2:'));
      await waitFor(() => expect(root.dataset.step).toBe('ask'));
    }
    await expect(root.querySelector('.ni-bondw__bond')).not.toBeNull();
    await expectLegibleBond(root);
    await expectFits(canvasElement, 'k');
  },
};

/** SUB.06.t1 at its largest (5 + 5) in G1 at 960 × 600: the pools and their blank fit, both steps. */
export const AreaLandscapeMinConcrete55G1: Story = {
  args: { config: wholeFromParts55, tier: 'concrete' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await expectFits(canvasElement, 'g1-up');
    const counters = [...root.querySelectorAll<HTMLElement>('.ni-bondw__counter')];
    await expect(counters).toHaveLength(10);
    await pointerDrag(counter(root, 0), center(poolPad(root, 'whole')), 'touch');
    await waitFor(() => expect(inPool(root, 'whole')).toBe(1));
    await expectFits(canvasElement, 'g1-up');
    if (root.dataset.step === 'bond') {
      button(root, 'Whole:').focus();
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(root.dataset.step).toBe('ask'));
      await expectFits(canvasElement, 'g1-up');
      await expectLegibleBond(root);
    }
  },
};

/** A shown bond keeps its numerals ≥ 32 px. */
async function expectLegibleBond(root: HTMLElement) {
  for (const n of root.querySelectorAll<HTMLElement>('.ni-bondw__num, .ni-bondw__badge')) {
    await expect(Number.parseFloat(getComputedStyle(n).fontSize)).toBeGreaterThanOrEqual(32);
  }
}

/** PR #93 F3: a missing whole above 20 (12 + 13) is answered on the pad, as many digits as 25. */
export const MissingWholeAbove20: Story = {
  args: { config: { ...missing5, whole: null, parts: [12, 13], mode: 'missing-whole' } },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    if (root.dataset.step === 'bond') await userEvent.click(button(root, 'Next'));
    await expect(root.querySelector('.ni-pad')).not.toBeNull();
    await expect(root.querySelector('.ni-pick')).toBeNull();
    const key = (k: string) => root.querySelector(`.ni-pad__key[data-key="${k}"]`) as HTMLElement;
    await userEvent.click(key('2'));
    await userEvent.click(key('5'));
    // A third digit is refused: the answer has two.
    await userEvent.click(key('7'));
    await userEvent.click(button(root, 'Check'));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 25 });
  },
};

/**
 * PR #93 F6: a split of 12 (two-digit tray): picking a single-digit number for part 1 hands over
 * to part 2 at once.
 */
export const SplitSingleDigitAdvances: Story = {
  args: { config: { ...split5, whole: 12 } },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    if (root.dataset.step === 'bond') await userEvent.click(button(root, 'Next'));
    await userEvent.click(button(root, '5'));
    if (root.dataset.step === 'ask') await userEvent.click(button(root, 'Go back'));
    await expect(button(root, 'Part 2:')).toHaveAttribute('aria-current', 'true');
    if (root.dataset.step === 'bond') await userEvent.click(button(root, 'Next'));
    await userEvent.click(button(root, '7'));
    await userEvent.click(button(root, 'Check'));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'state', value: { parts: [5, 7] } });
  },
};

/**
 * PR #93 round 2 F2: the concrete bond drawn above 1× (SUB.06.t1 5 + 5 in G1 on a tablet area:
 * 1.36×). A counter dragged from a part to the whole stays under the finger the whole way (no CSS
 * `zoom` multiplying the pointer delta) and lands in the whole's pool.
 */
export const DragAtScaleConcreteG1: Story = {
  args: { config: wholeFromParts55, tier: 'concrete' },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await expectFits(canvasElement, 'g1-up');
    await expect(Number(root.style.getPropertyValue('--bond-zoom'))).toBeGreaterThan(1.2);
    await expect(
      (root.querySelector('.ni-bondw__counter') as HTMLElement).getBoundingClientRect().width,
    ).toBeGreaterThan(64 * 1.2);
    // The layout is final (fonts in, measured buttons) before the finger goes down.
    await document.fonts.ready;
    await new Promise((r) => setTimeout(r, 300));
    const item = root.querySelector('[data-pool="part-1"] .ni-bondw__counter') as HTMLElement;
    const to = center(poolPad(root, 'whole'));
    const lift = await touchDragAndHold(item, to, 12);
    // Before release: the counter's centre is under the finger.
    const at = center(item);
    await expect(Math.abs(at.x - to.x)).toBeLessThan(2);
    await expect(Math.abs(at.y - to.y)).toBeLessThan(2);
    await expect(poolPad(root, 'whole')).toHaveAttribute('data-over', 'true');
    await lift();
    await waitFor(() => expect(inPool(root, 'whole')).toBe(1));
    await expect(inPool(root, 'part-1')).toBe(4);
  },
};

/**
 * PR #93 (successor review) F2: Enter held down on Back returns to the bond once. Back hands the
 * focus to the blank (which opens the answer step again): the held key's repeats do nothing there
 * until the key is released, so the steps never flip back and forth.
 */
export const HeldEnterOnBackG1: Story = {
  args: { config: wholeFromParts55, tier: 'concrete' },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await expectFits(canvasElement, 'g1-up');
    await expect(root.dataset.step).toBe('bond');
    button(root, 'Whole:').focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(root.dataset.step).toBe('ask'));
    const back = button(root, 'Go back');
    await waitFor(() => expect(document.activeElement).toBe(back));
    const before = traceOf(args.onInteract).length;
    await holdEnter(back, 4, async () => {
      await waitFor(() => expect(root.dataset.step).toBe('bond'));
      // The blank has the focus now: the held key must not open the answer step again.
      await expect(document.activeElement).toBe(button(root, 'Whole:'));
    });
    await expect(root.dataset.step).toBe('bond');
    await expect(traceOf(args.onInteract)).toHaveLength(before + 1);
    await expect(traceOf(args.onInteract).at(-1)?.target).toBe('back');
  },
};

const splitInviteController: WidgetDemo = createDemoController({ strict: true });

/** Follows the one invite to the numeral card it leads to (through a ringed blank, never Check). */
async function followInviteToCard(root: HTMLElement) {
  const ringed = await waitFor(() => {
    const el = root.querySelector<HTMLElement>('.ni-invite');
    expect(el).not.toBeNull();
    return el as HTMLElement;
  });
  await expectOneInvite(root, ringed);
  await expect(ringed.closest('[data-cue="check"]')).toBeNull();
  if (!ringed.classList.contains('ni-pick')) await userEvent.click(ringed);
  return waitFor(() => {
    const el = root.querySelector<HTMLElement>('.ni-pick.ni-invite');
    expect(el).not.toBeNull();
    return el as HTMLElement;
  });
}

/**
 * PR #93 (successor review) F3: a `split-counters` invite on the numeral bond (5 as 2 and 3). It
 * leads to 2 in the first part, then to 3 in the second, also when the second part holds a wrong
 * number (2 and 2): the ring never goes to Check while the bond would be rejected.
 */
export const SplitInviteNumeralsK: Story = {
  globals: { ageMode: 'k' },
  args: { config: split5, demo: splitInviteController },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const invite = () =>
      splitInviteController.invite({ op: 'split-counters', args: { left: 2, right: 3 } });
    invite();
    let card = await followInviteToCard(root);
    await expect(card.dataset.id).toBe('opt-2');
    await userEvent.click(card);
    // [2, blank]: the same invite now leads to 3 in the second part (the host gives it again).
    invite();
    card = await followInviteToCard(root);
    await expect(card.dataset.id).toBe('opt-3');
    // [2, 2]: a wrong second part. The invite still leads to 3 there, not to Check.
    await userEvent.click(button(root, '2'));
    invite();
    card = await followInviteToCard(root);
    await expect(card.dataset.id).toBe('opt-3');
    await userEvent.click(card);
    // [2, 3]: now Check.
    invite();
    await waitFor(() =>
      expect(
        root.querySelector('[data-cue="check"] .ni-invite, [data-cue="check"].ni-invite'),
      ).not.toBeNull(),
    );
    await userEvent.click(button(root, 'Check'));
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
  },
};

const twoStepSplitController: WidgetDemo = createDemoController({ strict: true });

/**
 * PR #93 (successor review, round 2) F2: the `split-counters` invite in the two-step layout (16 as
 * 9 and 7 at 960 × 600). With 7 in the first part and the second blank active on the answer step,
 * the cue leads through Go back to the first blank; with both parts right and the bond step in
 * view, it leads through Next to Check. There is always one ring.
 */
export const SplitInviteTwoStepsG1: Story = {
  args: { config: newWay16, demo: twoStepSplitController },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await expectFits(canvasElement, 'g1-up');
    await expect(root.dataset.step).toBe('bond');
    const invite = () =>
      twoStepSplitController.invite({ op: 'split-counters', args: { left: 9, right: 7 } });
    /** The one ringed element, which must be inside the control named by `cue`. */
    const ringIn = (cue: string) =>
      waitFor(async () => {
        const el = root.querySelector<HTMLElement>('.ni-invite');
        expect(el).not.toBeNull();
        expect((el as HTMLElement).closest('[data-cue]')?.getAttribute('data-cue')).toBe(cue);
        return el as HTMLElement;
      });
    const ringedCard = (v: number) =>
      waitFor(() => {
        const el = root.querySelector<HTMLElement>('.ni-pick.ni-invite');
        expect(el?.dataset.id).toBe(`opt-${v}`);
        return el as HTMLElement;
      });

    await userEvent.click(button(root, 'Next'));
    await waitFor(() => expect(root.dataset.step).toBe('ask'));
    await expect(root.querySelector('.ni-entry')).toHaveAttribute('data-kind', 'tray');
    // 7 in the first part (the invite wants 9 there): the second blank becomes the active one.
    await userEvent.click(button(root, '7'));
    invite();
    let ring = await ringIn('back');
    await expectOneInvite(root, ring);
    await userEvent.click(button(root, 'Go back'));
    await waitFor(() => expect(root.dataset.step).toBe('bond'));
    ring = await ringIn('slot:part-0');
    await expectOneInvite(root, ring);
    await userEvent.click(ring);
    await waitFor(() => expect(root.dataset.step).toBe('ask'));
    await userEvent.click(await ringedCard(9));
    invite();
    await userEvent.click(await ringedCard(7));
    // Both parts right. On the answer step the cue is Check; from the bond step it is Next.
    invite();
    await ringIn('check');
    await userEvent.click(button(root, 'Go back'));
    await waitFor(() => expect(root.dataset.step).toBe('bond'));
    ring = await ringIn('next');
    await expectOneInvite(root, ring);
    await userEvent.click(button(root, 'Next'));
    await waitFor(() => expect(root.dataset.step).toBe('ask'));
    await ringIn('check');
    await userEvent.click(button(root, 'Check'));
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
  },
};

const concreteAnswerController: WidgetDemo = createDemoController({ strict: true });

/**
 * PR #93 round 3 F2: the concrete bond that asks for a number (5 and 5 at 960 × 600) has no Next:
 * its blank badge opens the answer step. With the right number entered and the bond step in view,
 * the invite rings that badge (the way to Check), never a control that is not there.
 */
export const AnswerInviteCompleteConcreteG1: Story = {
  args: { config: wholeFromParts55, tier: 'concrete', demo: concreteAnswerController },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await expectFits(canvasElement, 'g1-up');
    await expect(root.dataset.step).toBe('bond');
    await expect(root.querySelector('[data-cue="next"]')).toBeNull();
    const invite = () => concreteAnswerController.invite({ op: 'answer', args: { value: 10 } });
    const ringed = () =>
      waitFor(() => {
        const el = root.querySelector<HTMLElement>('.ni-invite');
        expect(el).not.toBeNull();
        return el as HTMLElement;
      });
    const cueOf = (el: HTMLElement) => el.closest('[data-cue]')?.getAttribute('data-cue');

    // Follow the invite: the blank badge, then the card (or the pad keys) for 10, up to Check.
    invite();
    let ring = await ringed();
    await expect(cueOf(ring)).toBe('slot:whole');
    for (let i = 0; i < 4 && cueOf(ring) !== 'check'; i++) {
      const was = ring;
      await userEvent.click(ring);
      invite();
      ring = await waitFor(async () => {
        const el = await ringed();
        expect(el === was && cueOf(el) !== 'check').toBe(false);
        return el;
      });
    }
    await expect(root.dataset.step).toBe('ask');
    await expect(cueOf(ring)).toBe('check');

    // Back on the bond with 10 entered: one ring, on the badge that leads to Check.
    await userEvent.click(button(root, 'Go back'));
    await waitFor(() => expect(root.dataset.step).toBe('bond'));
    invite();
    ring = await waitFor(async () => {
      const el = await ringed();
      expect(cueOf(el)).toBe('slot:whole');
      return el;
    });
    await expectOneInvite(root, ring);
    await userEvent.click(ring);
    await waitFor(() => expect(root.dataset.step).toBe('ask'));
    invite();
    await waitFor(async () => expect(cueOf(await ringed())).toBe('check'));
    await userEvent.click(button(root, 'Check'));
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
  },
};

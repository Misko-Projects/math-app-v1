import {
  CLOCK_READ_LABEL_MAX,
  CLOCK_READ_OPTIONS_MAX,
  type WidgetConfig,
} from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { expectHandsLeaveNumerals, expectNumeralsSolid } from '../../test-support/clockChecks';
import { expectControls, expectOneInvite } from '../../test-support/controlChecks';
import {
  clearSpies,
  expectTargetGaps,
  expectTargetSize,
  spyAudio,
} from '../../test-support/storyHelpers';
import { expectFitsArea, inArea } from '../../test-support/widgetArea';
import {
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
 * `clock-read` (03 §5.5, pictorial): what time does the clock show? Configs are real generated
 * items (`generateItem(template, seed)` on the compiled #84 TIM templates), except the a.m. / p.m.
 * item: TIM.05 is K02's, so that one is hand-made and spec-valid.
 */

/** TIM.09.t2 seed 1: 3:30 on a face with no numbers, typed on the pad. */
const halfPast: ConfigFor<'clock-read'> = {
  format: 'clock-read',
  time: { h: 3, m: 30 },
  numerals: true,
  input: 'digital-pad',
};

/** TIM.04.t3 seed 2: 5:30 with numbers. */
const fiveThirty: ConfigFor<'clock-read'> = {
  format: 'clock-read',
  time: { h: 5, m: 30 },
  numerals: true,
  input: 'digital-pad',
};

/** TIM.09.t3 seed 1: which hour is it after? 8:10, hours to pick (MC distractors). */
const hourPick: ConfigFor<'clock-read'> = {
  format: 'clock-read',
  time: { h: 8, m: 10 },
  numerals: true,
  input: 'pick',
  options: [
    { id: 'opt-8', label: '8' },
    { id: 'opt-7', label: '7' },
    { id: 'opt-9', label: '9' },
    { id: 'opt-2', label: '2' },
  ],
};

/** Hand-made TIM.05-style: morning or evening? */
const amPm: ConfigFor<'clock-read'> = {
  format: 'clock-read',
  time: { h: 7, m: 0 },
  numerals: true,
  input: 'pick',
  ampm: { scene: 'breakfast', isPm: false },
};

/**
 * After every story: a clock face that has numbers has all twelve, each drawn at 32 px or more
 * (rubric: numerals ≥ 32 px). Only a story that says so (`parameters.bareFace`) shows the harder
 * face without numbers, which the model asks for with `numerals: false`.
 */
async function numeralsAfterEach({
  canvasElement,
  parameters,
}: {
  canvasElement: HTMLElement;
  parameters: { bareFace?: boolean };
}) {
  for (const face of canvasElement.querySelectorAll<SVGSVGElement>('.ni-clock')) {
    const nums = [...face.querySelectorAll<SVGTextElement>('[data-numeral]')];
    if (parameters.bareFace) {
      await expect(nums).toHaveLength(0);
      continue;
    }
    await expect(nums.map((n) => n.textContent)).toEqual(
      Array.from({ length: 12 }, (_, i) => String(i + 1)),
    );
    const scale = face.getBoundingClientRect().width / face.viewBox.baseVal.width;
    for (const n of nums) {
      await expect(Number(n.getAttribute('font-size')) * scale).toBeGreaterThanOrEqual(32);
    }
  }
}

const meta = {
  title: 'Widgets/Clock read',
  args: {
    config: halfPast as WidgetConfig,
    tier: 'pictorial',
    disabled: false,
    onResponse: fn(),
    onInteract: fn(),
  },
  parameters: { ui: { stage: 'centered' } },
  render: renderWidget,
  afterEach: numeralsAfterEach,
} satisfies Meta<WidgetHostProps>;

export default meta;
type Story = StoryObj<typeof meta>;

const ROOT = '.ni-cread';
const key = (root: HTMLElement, k: string) =>
  root.querySelector(`.ni-pad__key[data-key="${k}"]`) as HTMLElement;
const hand = (root: HTMLElement, h: 'hour' | 'minute') =>
  root.querySelector(`.ni-clock__hand[data-hand="${h}"]`) as SVGGElement;

/**
 * Maths truth: both hands come from the one time: the minute hand at 6° a minute, the hour hand at
 * 30° an hour plus 0.5° a minute (at 3:30 halfway between 3 and 4: 105°); 60 ticks, 12 of them
 * long; numbers 1–12 where the long ticks are.
 */
async function expectGeared(root: HTMLElement, h: number, m: number) {
  const face = root.querySelector('.ni-clock') as SVGSVGElement;
  await expect(face.getAttribute('data-time')).toBe(`${h}:${String(m).padStart(2, '0')}`);
  await expect(Number(hand(root, 'hour').dataset.angle)).toBeCloseTo((h % 12) * 30 + m * 0.5, 2);
  await expect(Number(hand(root, 'minute').dataset.angle)).toBeCloseTo(m * 6, 2);
  await expect(face.querySelectorAll('[data-tick]')).toHaveLength(60);
  await expect(face.querySelectorAll('[data-tick="five"]')).toHaveLength(12);
}

/**
 * Digital pad: 3:30. Type 3, tap the minutes box, type 3 and 0. Check waits for both minute
 * digits. Sizes: keys ≥ 64 px, ≥ 12 px apart.
 */
export const DigitalPad: Story = {
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectGeared(root, 3, 30);
    await expect(Number(hand(root, 'hour').dataset.angle)).toBe(105);
    await expect(root.querySelectorAll('[data-numeral]')).toHaveLength(12);
    const keys = [...root.querySelectorAll<HTMLElement>('.ni-pad__key')];
    for (const k of keys) await expectTargetSize(k, 'g1-up');
    await expectTargetGaps(keys);
    const canvas = within(root);
    const check = canvas.getByRole('button', { name: 'Check' });
    await userEvent.click(key(root, '3'));
    await userEvent.click(canvas.getByRole('button', { name: 'Minutes:' }));
    await userEvent.click(key(root, '3'));
    await expect(check).toBeDisabled();
    await userEvent.click(key(root, '0'));
    await expect(canvas.getByRole('button', { name: 'Hours: 3' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Minutes: 30' })).toBeVisible();
    await userEvent.click(check);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [3, 30] });
    const trace = traceOf(args.onInteract);
    await expect(trace.map((e) => `${e.t}:${e.target}`)).toEqual([
      'tap:key-3',
      'tap:box-minutes',
      'tap:key-3',
      'tap:key-0',
    ]);
    await expectTraceOrdered(trace);
  },
};

/** Numbers on the face: they sit at their long ticks, 1 at 30°, 12 at the top. */
export const WithNumerals: Story = {
  args: { config: fiveThirty },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectGeared(root, 5, 30);
    const nums = [...root.querySelectorAll<SVGTextElement>('[data-numeral]')];
    await expect(nums.map((n) => n.textContent)).toEqual(
      Array.from({ length: 12 }, (_, i) => String(i + 1)),
    );
    // Each number is in the direction of its hour: x = sin(30°·n), y = −cos(30°·n).
    for (const n of nums) {
      const k = Number(n.dataset.numeral);
      const x = Number(n.getAttribute('x'));
      const y = Number(n.getAttribute('y')) - 8;
      const deg = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
      const off = Math.abs(deg - ((k * 30) % 360));
      await expect(Math.min(off, 360 - off)).toBeLessThan(0.5);
    }
    // Every number the same ink at full opacity, nothing pale over it (the 11 once sat under the
    // face's glass shine), and the hands leave every number readable.
    const face = root.querySelector('.ni-clock') as SVGSVGElement;
    await expectNumeralsSolid(face);
    await expectHandsLeaveNumerals(face);
    // Numerals ≥ 32 px.
    await expect((nums[0] as SVGTextElement).getBoundingClientRect().height).toBeGreaterThanOrEqual(
      32,
    );
    // Keyboard: digits typed; Enter checks.
    await userEvent.keyboard('5');
    await userEvent.click(within(root).getByRole('button', { name: 'Minutes:' }));
    await userEvent.keyboard('30');
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard('{Enter}');
    await expect(args.onInteract).toHaveBeenCalled();
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [5, 30] });
  },
};

/** Hour pick: tapping an hour says it; check sends its id. */
export const HourPick: Story = {
  args: { config: hourPick },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await expectGeared(root, 8, 10);
    const cards = [...root.querySelectorAll<HTMLElement>('.ni-cread__options .ni-pick')];
    await expect(cards.map((c) => c.dataset.id)).toEqual(['opt-8', 'opt-7', 'opt-9', 'opt-2']);
    for (const c of cards) await expectTargetSize(c, 'g1-up');
    await expectTargetGaps(cards);
    await userEvent.click(cards[1] as HTMLElement);
    await expect(audio.sayPhrases).toHaveBeenLastCalledWith([{ number: 7 }]);
    await userEvent.click(cards[0] as HTMLElement);
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'opt-8' });
  },
};

/** a.m. or p.m. (TIM.05-style): two cards. */
export const AmPm: Story = {
  args: { config: amPm },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    const cards = [...root.querySelectorAll<HTMLElement>('.ni-cread__options .ni-pick')];
    await expect(cards.map((c) => c.dataset.id)).toEqual(['am', 'pm']);
    await userEvent.click(cards[0] as HTMLElement);
    await expect(audio.say).toHaveBeenLastCalledWith('ui.clock.am', undefined);
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'am' });
  },
};

/**
 * The a.m. / p.m. clue (PR #101 reviews 1 and 2): 5:00 in the morning and 5:00 in the evening
 * show the same face. What is happening tells them apart before anything is picked: waking up
 * (a.m.) or dinner (p.m.), each drawn and named, with the sky then beside it. Picking the
 * matching half of the day answers it. In the smallest area.
 */
export const AmPmClue: Story = {
  args: { config: { ...amPm, time: { h: 5, m: 0 }, ampm: { scene: 'wake-up', isPm: false } } },
  render: (args) => (
    <div style={{ display: 'grid', gap: 16 }}>
      {inArea('landscapeMin')(args)}
      {inArea('landscapeMin')({
        ...args,
        config: {
          ...amPm,
          time: { h: 17, m: 0 },
          ampm: { scene: 'dinner', isPm: true },
        } as WidgetConfig,
      })}
    </div>
  ),
  play: async ({ canvasElement, args }) => {
    const roots = await waitFor(() => {
      const els = [...canvasElement.querySelectorAll<HTMLElement>(ROOT)];
      if (els.length < 2) throw new Error('no widgets yet');
      return els;
    });
    const [morning, evening] = roots as [HTMLElement, HTMLElement];
    // The same face time on both clocks.
    const faceOf = (root: HTMLElement) => (root.querySelector('.ni-clock') as SVGElement).dataset.t;
    await expect(faceOf(morning)).toBe(faceOf(evening));
    // A different, named scene on each, there before any answer: what a child reads the half of
    // the day from.
    await expect(within(morning).getByRole('img', { name: 'Waking up' })).toBeVisible();
    await expect(within(evening).getByRole('img', { name: 'Dinner' })).toBeVisible();
    await expect(morning.querySelector('.ni-cread__scene')).toHaveAttribute(
      'data-scene',
      'wake-up',
    );
    await expect(evening.querySelector('.ni-cread__scene')).toHaveAttribute('data-scene', 'dinner');
    await expect(
      morning.querySelector('.ni-cread__scene [data-sprite="event-wake-up"]'),
    ).not.toBeNull();
    await expect(
      evening.querySelector('.ni-cread__scene [data-sprite="event-dinner"]'),
    ).not.toBeNull();
    // The sky beside it is named too.
    await expect(within(morning).getByRole('img', { name: /It is (day|night)/ })).toBeVisible();
    await expect(within(evening).getByRole('img', { name: /It is (day|night)/ })).toBeVisible();
    const areas = [...canvasElement.querySelectorAll<HTMLElement>('.story-widget-area')];
    for (const [i, root] of [morning, evening].entries()) {
      const area = areas[i] as HTMLElement;
      await expect(area.scrollHeight).toBeLessThanOrEqual(area.clientHeight + 1);
      await expect(area.scrollWidth).toBeLessThanOrEqual(area.clientWidth + 1);
      const clue = (root.querySelector('.ni-cread__clue') as HTMLElement).getBoundingClientRect();
      for (const pick of root.querySelectorAll<HTMLElement>('.ni-cread__options .ni-pick')) {
        const r = pick.getBoundingClientRect();
        await expect(r.top - clue.bottom).toBeGreaterThanOrEqual(12);
        await expectTargetSize(pick, 'g1-up');
      }
    }
    await userEvent.click(evening.querySelector('.ni-pick[data-id="pm"]') as HTMLElement);
    await userEvent.click(within(evening).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenLastCalledWith({ kind: 'choice', id: 'pm' });
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(key(root, '3')).toBeDisabled();
    await userEvent.keyboard('3');
    await expect(within(root).getByRole('button', { name: 'Hours:' })).toBeDisabled();
    await expect(args.onInteract).not.toHaveBeenCalled();
  },
};

const demoController: WidgetDemo = createDemoController({ strict: true });

/**
 * Demo: the guide points at the short hand (it lights up, the hand pointer rests on it), counts the long
 * hand round by fives (5, 10, … 30, a dot on each five-minute mark) and types 3:30.
 */
export const DemoMode: Story = {
  args: { disabled: true, demo: demoController },
  parameters: { ui: { audio: spyAudio() } },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await demoController.play({ op: 'point-hour' });
    await expect(hand(root, 'hour')).toHaveAttribute('data-lit', 'true');
    await expectPointerOn(
      root.querySelector('.ni-cread__hand') as HTMLElement,
      root.querySelector('.ni-cread__face') as HTMLElement,
      root,
    );
    await demoController.play({ op: 'point-minute' });
    await expect(hand(root, 'minute')).toHaveAttribute('data-lit', 'true');
    await demoController.play({ op: 'count-fives', args: { to: 30 } });
    await expect(root.querySelectorAll('.ni-clock__five')).toHaveLength(6);
    const counted = (audio.sayPhrases.mock.calls as unknown as [{ number: number }[]][]).map(
      ([p]) => p[0]?.number,
    );
    await expect(counted).toEqual([5, 10, 15, 20, 25, 30]);
    await demoController.play({ op: 'answer', args: { values: [3, 30] } });
    await expect(within(root).getByRole('button', { name: 'Minutes: 30' })).toBeVisible();
    await expectGeared(root, 3, 30);
    await expect(demoController.play({ op: 'drag-minute' })).rejects.toBeInstanceOf(
      UnsupportedWidgetOpError,
    );
    demoController.invite({ op: 'answer', args: { values: [3, 30] } });
    await waitFor(() => expect(root.querySelector('.ni-padbox.ni-invite')).not.toBeNull());
  },
};

const pickDemo: WidgetDemo = createDemoController({ strict: true });

/** Demo on the hour pick: point at the short hand, then pick 8; reduced motion: instant. */
export const DemoPickReducedMotion: Story = {
  globals: { motion: 'reduced' },
  args: { config: hourPick, disabled: true, demo: pickDemo },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await pickDemo.play({ op: 'point-hour' });
    await pickDemo.play({ op: 'count-fives', args: { to: 10 } });
    await pickDemo.play({ op: 'answer', args: { id: 'opt-8' } });
    // Reduced motion is judged by its effect, not by a stopwatch: no glide, pop or sweep was
    // started (a control's own colour transition is not motion).
    await expect(
      root.getAnimations({ subtree: true }).filter((a) => !(a instanceof CSSTransition)),
    ).toHaveLength(0);
    await expect(root.querySelector('.ni-pick[data-id="opt-8"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    pickDemo.invite({ op: 'answer', args: { id: 'opt-8' } });
    await waitFor(() => expect(root.querySelector('.ni-pick.ni-invite')).not.toBeNull());
    await expectPointerOn(
      root.querySelector('.ni-invite-hand') as HTMLElement,
      root.querySelector('.ni-pick.ni-invite') as HTMLElement,
      root,
    );
  },
};

export const TabletArea: Story = {
  args: { config: fiveThirty },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectFitsArea(canvasElement, root);
  },
};

export const LandscapeMinArea: Story = {
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectFitsArea(canvasElement, root);
    await expectGeared(root, 3, 30);
  },
};

export const PickLandscapeMin: Story = {
  args: { config: hourPick },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectFitsArea(canvasElement, root);
  },
};

/**
 * The most a pick shows, in the smallest area: `CLOCK_READ_OPTIONS_MAX` options with the longest
 * labels the schema takes (`CLOCK_READ_LABEL_MAX` characters). Every label is whole, and the
 * options keep their size and gaps.
 */
export const PickMaxLandscapeMin: Story = {
  args: {
    config: {
      ...hourPick,
      time: { h: 12, m: 45 },
      numerals: true,
      options: ['12:45 pm', '11:45 pm', '12:15 pm', '10:45 pm'].map((label, i) => ({
        id: `t-${i}`,
        label,
      })),
    },
  },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const picks = [...root.querySelectorAll<HTMLElement>('.ni-cread__options .ni-pick')];
    await expect(picks).toHaveLength(CLOCK_READ_OPTIONS_MAX);
    for (const el of picks) {
      await expect(el.textContent?.trim().length).toBe(CLOCK_READ_LABEL_MAX);
      await expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth + 1);
      await expect(el.scrollHeight).toBeLessThanOrEqual(el.clientHeight + 1);
      await expectTargetSize(el, 'g1-up');
    }
    await expectTargetGaps(picks);
    await expectFitsArea(canvasElement, root);
  },
};

const inviteController: WidgetDemo = createDemoController({ strict: true });

/**
 * Demo invite (03 §6.3): the guide invites the child to type the time: the hours box is ringed and the guide's hand hangs under it. The story ends in the invited state, so the settled
 * picture shows the ring and the hand.
 */
export const DemoInvite: Story = {
  // In the tablet's widget area, so the picture shows the widget at the size a child meets it.
  render: inArea('tablet'),
  args: { disabled: true, demo: inviteController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    inviteController.invite({ op: 'answer', args: { values: [3, 30] } });
    await waitFor(() => expect(root.querySelector('.ni-padbox.ni-invite')).not.toBeNull());
    await waitFor(() => expect(root.querySelector('.ni-invite-hand')).not.toBeNull());
    const hand = root.querySelector('.ni-invite-hand') as HTMLElement;
    await expect(hand).toBeVisible();
    await expectPointerOn(hand, root.querySelector('.ni-padbox.ni-invite') as HTMLElement, root);
    await expectOneInvite(root);
  },
};

/**
 * Evidence audit (06 §4): in K every control is at least 80 px both ways and 12 px from every
 * other control.
 */
export const SizesK: Story = {
  // In the tablet's widget area, so the picture shows the widget at the size a child meets it.
  render: inArea('tablet'),
  globals: { ageMode: 'k' },
  // The youngest read whole hours: 3 o'clock.
  args: { config: { ...halfPast, time: { h: 3, m: 0 } } },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectControls(root, 'k');
  },
};

/** Evidence audit: in G1+ every control is at least 64 px both ways and 12 px apart. */
export const SizesG1: Story = {
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectControls(root, 'g1-up');
  },
};

/** Evidence audit: the hour pick in K, every choice and check at least 80 px and 12 px apart. */
export const PickSizesK: Story = {
  // In the tablet's widget area, so the picture shows the widget at the size a child meets it.
  render: inArea('tablet'),
  globals: { ageMode: 'k' },
  // A whole hour for the youngest: 8 o'clock. The cards are hour numbers by the model's design
  // for the shipped hour pick (TIM.09.t3, "What hour is it after?": option ids `opt-<h>`,
  // labels "<h>", engine README "Time formats"), which this story sizes at the K targets.
  args: { config: { ...hourPick, time: { h: 8, m: 0 } } },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectControls(root, 'k');
  },
};

// ---------- K02 slice 6b (#17): the minute lens (TIM.03) ----------

/** TIM.03.t3-style: 9:52 with the lens, four times to the minute (hour pair × the minute's mirror). */
const lensPick: ConfigFor<'clock-read'> = {
  format: 'clock-read',
  time: { h: 9, m: 52 },
  numerals: true,
  input: 'pick',
  lens: true,
  options: [
    { id: 'time-9-52', label: '9:52' },
    { id: 'time-10-53', label: '10:53' },
    { id: 'time-9-53', label: '9:53' },
    { id: 'time-10-52', label: '10:52' },
  ],
};

/** TIM.03.t2-style: 4:35, the hand on a long tick, typed on the pad. */
const lensPad: ConfigFor<'clock-read'> = {
  format: 'clock-read',
  time: { h: 4, m: 35 },
  numerals: true,
  input: 'digital-pad',
  lens: true,
};

/**
 * The lens is the face's own drawing magnified about the stretch the long hand is in: the two
 * long ticks that bound it and the four minute ticks between, the hand at the same angle as on
 * the face, nothing numbered; a ring on the face's rim marks where it looks; it is named, not
 * read out, and its ticks are at least 22 px apart.
 */
async function expectLens(root: HTMLElement, m: number) {
  const lens = root.querySelector('.ni-clock-lens') as SVGSVGElement;
  await expect(lens).not.toBeNull();
  await expect(lens.getAttribute('role')).toBe('img');
  await expect(lens.getAttribute('aria-label')).toBe('The rim by the long hand, made bigger');
  await expect(Number(lens.dataset.lensFrom)).toBe(m - (m % 5));
  await expect(lens.querySelectorAll('[data-tick="five"]')).toHaveLength(2);
  await expect(lens.querySelectorAll('[data-tick="one"]')).toHaveLength(4);
  await expect(lens.querySelector('text')).toBeNull();
  await expect(Number(lens.dataset.tickPx)).toBeGreaterThanOrEqual(22);
  const lensHand = lens.querySelector('[data-lens-hand="minute"]') as SVGPathElement;
  await expect(lensHand.getAttribute('transform')).toBe(
    `rotate(${hand(root, 'minute').dataset.angle?.replace(/\.?0+$/, '')})`,
  );
  await expect(root.querySelectorAll('[data-lens-ring="true"]')).toHaveLength(1);
  await expect(root.querySelector('.ni-cread__leader path')).not.toBeNull();
}

export const LensPick: Story = {
  args: { config: lensPick },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectGeared(root, 9, 52);
    await expectLens(root, 52);
    // Review R1: a screen reader hears where the hands point (as a child sees them), not the time.
    const face = root.querySelector('.ni-clock') as SVGSVGElement;
    await expect(face.getAttribute('aria-label')).toBe(
      'The long hand points 2 little marks past the 10. The short hand is between the 9 and the 10.',
    );
    await expect(face.getAttribute('aria-label') ?? '').not.toMatch(/\d:\d\d/);
    await userEvent.click(within(root).getByRole('button', { name: '9:52' }));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'time-9-52' });
  },
};

export const LensOnAFive: Story = {
  args: { config: lensPad },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectGeared(root, 4, 35);
    await expectLens(root, 35);
    await expect(root.querySelector('.ni-clock')?.getAttribute('aria-label')).toBe(
      'The long hand points at the 7. The short hand is between the 4 and the 5.',
    );
  },
};

export const LensPickLandscapeMin: Story = {
  args: { config: lensPick },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectFitsArea(canvasElement, root);
  },
};

export const LensPadTablet: Story = {
  args: { config: lensPad },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectFitsArea(canvasElement, root);
  },
};

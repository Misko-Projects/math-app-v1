import type { WidgetConfig } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { expectControls, expectOneInvite } from '../../test-support/controlChecks';
import {
  clearSpies,
  expectTargetGaps,
  expectTargetSize,
  spyAudio,
} from '../../test-support/storyHelpers';
import { AREA, areaBox, expectFitsArea, inArea } from '../../test-support/widgetArea';
import {
  expectPointerOn,
  expectTraceOrdered,
  findWidget,
  inArea as inPierArea,
  renderWidget,
  traceOf,
} from '../../test-support/widgetStory';
import { createDemoController, UnsupportedWidgetOpError, type WidgetDemo } from '../demo';
import type { ConfigFor } from '../types';
import type { WidgetHostProps } from '../WidgetHost';

/**
 * `coin-count` (03 §5.5, pictorial): how much money is in the purse? No money template exists
 * yet (K02 authors MON), so these are hand-made, spec-valid configs (each passes the engine's
 * coin-count `configSchema`).
 */

/** MON.02-style: a mix of six coins, 51¢, counted biggest first. */
const mixed: ConfigFor<'coin-count'> = {
  format: 'coin-count',
  coins: ['dime', 'penny', 'quarter', 'nickel', 'dime', 'penny'],
  bills: [],
  arrangement: 'mixed',
  answerUnit: 'cents',
};

/** MON.06-style: a dollar bill, a quarter and a nickel, written $1.30. */
const dollars: ConfigFor<'coin-count'> = {
  format: 'coin-count',
  coins: ['quarter', 'nickel'],
  bills: [1],
  arrangement: 'sorted',
  answerUnit: 'dollars-cents',
};

/** MON.08-style: which purse has more? 30¢ against 31¢. */
const compare: ConfigFor<'coin-count'> = {
  format: 'coin-count',
  coins: ['quarter', 'nickel'],
  bills: [],
  arrangement: 'sorted',
  answerUnit: 'cents',
  compareWith: { coins: ['dime', 'dime', 'dime', 'penny'], bills: [] },
};

/** The fullest purse the format allows (12 coin slots): 2 bills and 6 coins, $2.67. */
const full: ConfigFor<'coin-count'> = {
  format: 'coin-count',
  coins: ['quarter', 'quarter', 'dime', 'nickel', 'penny', 'penny'],
  bills: [1, 1],
  arrangement: 'sorted',
  answerUnit: 'dollars-cents',
};

/** Twelve coins (the most a purse holds), $1.10. */
const twelve: ConfigFor<'coin-count'> = {
  format: 'coin-count',
  coins: [
    'quarter',
    'penny',
    'dime',
    'quarter',
    'nickel',
    'penny',
    'quarter',
    'dime',
    'penny',
    'nickel',
    'penny',
    'penny',
  ],
  bills: [],
  arrangement: 'mixed',
  answerUnit: 'cents',
};

/** The fullest cents tray the pier plays (MON.02.t3 seed 1): ten mixed coins, $1.08. */
const ten: ConfigFor<'coin-count'> = {
  format: 'coin-count',
  coins: [
    'penny',
    'nickel',
    'dime',
    'quarter',
    'nickel',
    'quarter',
    'dime',
    'penny',
    'penny',
    'quarter',
  ],
  bills: [],
  arrangement: 'mixed',
  answerUnit: 'cents',
};

/** The fullest dollars tray the pier plays (MON.06.t2 seed 17): a bill and eight coins, $2.00. */
const billAndEight: ConfigFor<'coin-count'> = {
  format: 'coin-count',
  coins: ['quarter', 'quarter', 'dime', 'dime', 'dime', 'dime', 'nickel', 'nickel'],
  bills: [1],
  arrangement: 'sorted',
  answerUnit: 'dollars-cents',
};

/** Two bills and two pennies, $2.02: one row, as wide as the least area takes. */
const twoBills: ConfigFor<'coin-count'> = {
  format: 'coin-count',
  coins: ['penny', 'penny'],
  bills: [1, 1],
  arrangement: 'sorted',
  answerUnit: 'dollars-cents',
};

/** A bill and four quarters, $2.00: at main's coin size two rows in the least area. */
const billAndQuarters: ConfigFor<'coin-count'> = {
  format: 'coin-count',
  coins: ['quarter', 'quarter', 'quarter', 'quarter'],
  bills: [1],
  arrangement: 'sorted',
  answerUnit: 'dollars-cents',
};

/** A bill and four dimes, $1.40. */
const billAndDimes: ConfigFor<'coin-count'> = {
  format: 'coin-count',
  coins: ['dime', 'dime', 'dime', 'dime'],
  bills: [1],
  arrangement: 'sorted',
  answerUnit: 'dollars-cents',
};

/** A bill and four coins (MON.06.t2 seed 5), $1.65. */
const billAndFour: ConfigFor<'coin-count'> = {
  format: 'coin-count',
  coins: ['quarter', 'quarter', 'dime', 'nickel'],
  bills: [1],
  arrangement: 'sorted',
  answerUnit: 'dollars-cents',
};

/** A sparse tray (MON.02.t3 seed 6): two nickels and a penny, 11¢. */
const three: ConfigFor<'coin-count'> = {
  format: 'coin-count',
  coins: ['nickel', 'nickel', 'penny'],
  bills: [],
  arrangement: 'mixed',
  answerUnit: 'cents',
};

const meta = {
  title: 'Widgets/Coin count',
  args: {
    config: mixed as WidgetConfig,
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

const ROOT = '.ni-ccount';
const key = (root: HTMLElement, k: string) =>
  root.querySelector(`.ni-pad__key[data-key="${k}"]`) as HTMLElement;
const pieces = (root: HTMLElement, side = 'left') => [
  ...root.querySelectorAll<HTMLElement>(`.ni-ccount__purse[data-side="${side}"] .ni-ccount__piece`),
];
const centsOf = (els: HTMLElement[]) => els.reduce((a, el) => a + Number(el.dataset.cents), 0);
const diameter = (root: HTMLElement, coin: string) =>
  Number(
    (root.querySelector(`.ni-coin-art[data-coin="${coin}"]`) as SVGElement).getAttribute(
      'data-diameter',
    ),
  );

/** Maths truth: the coins drawn are the config's coins, and they compare by size as real ones do. */
async function expectTruePurse(root: HTMLElement, config: ConfigFor<'coin-count'>) {
  const ps = pieces(root);
  await expect(ps.map((p) => p.dataset.kind)).toEqual([
    ...config.bills.map(() => 'bill'),
    ...config.coins,
  ]);
  const want =
    config.coins.reduce((a, c) => a + { penny: 1, nickel: 5, dime: 10, quarter: 25 }[c], 0) +
    100 * config.bills.reduce((a, b) => a + b, 0);
  await expect(centsOf(ps)).toBe(want);
}

/**
 * Cents: tap a coin to hear its name and value (and mark it), type 51 on the pad, check. Sizes:
 * every coin and key ≥ 64 px and ≥ 12 px apart; the dime is the smallest coin, then the penny,
 * the nickel and the quarter, as real coins are.
 */
export const Cents: Story = {
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await expectTruePurse(root, mixed);
    await expect(diameter(root, 'dime')).toBeLessThan(diameter(root, 'penny'));
    await expect(diameter(root, 'penny')).toBeLessThan(diameter(root, 'nickel'));
    await expect(diameter(root, 'nickel')).toBeLessThan(diameter(root, 'quarter'));
    // Reeded rims on the dime and quarter, smooth on the penny and nickel.
    await expect(root.querySelector('[data-coin="dime"]')).toHaveAttribute('data-rim', 'reeded');
    await expect(root.querySelector('[data-coin="quarter"]')).toHaveAttribute('data-rim', 'reeded');
    await expect(root.querySelector('[data-coin="penny"]')).toHaveAttribute('data-rim', 'smooth');
    await expect(root.querySelector('[data-coin="nickel"]')).toHaveAttribute('data-rim', 'smooth');

    const ps = pieces(root);
    for (const p of ps) await expectTargetSize(p, 'g1-up');
    await expectTargetGaps(ps);
    const keys = [...root.querySelectorAll<HTMLElement>('.ni-pad__key')];
    for (const k of keys) await expectTargetSize(k, 'g1-up');
    await expectTargetGaps(keys);

    // Tapping the quarter says "a quarter, twenty-five cents" and marks it.
    const quarter = ps[2] as HTMLElement;
    await expect(quarter).toHaveAccessibleName('A quarter, 25¢');
    await userEvent.click(quarter);
    await expect(audio.say).toHaveBeenLastCalledWith('ui.money.quarter', { cents: 25 });
    await expect(quarter).toHaveAttribute('data-marked', 'true');
    await expect(quarter).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(ps[1] as HTMLElement);
    await expect(audio.say).toHaveBeenLastCalledWith('ui.money.penny', { cents: 1 });
    // Tapping again unmarks it.
    await userEvent.click(quarter);
    await expect(quarter).not.toHaveAttribute('data-marked');

    const check = within(root).getByRole('button', { name: 'Check' });
    await expect(check).toBeDisabled();
    await userEvent.click(key(root, '5'));
    await userEvent.click(key(root, '1'));
    await expect(within(root).getByRole('button', { name: 'Cents: 51' })).toBeVisible();
    await userEvent.click(check);
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 51 });
    const trace = traceOf(args.onInteract);
    await expect(trace.map((e) => `${e.t}:${e.target}`)).toEqual([
      'tap:coin-2',
      'tap:coin-1',
      'tap:coin-2',
      'tap:key-5',
      'tap:key-1',
    ]);
    await expectTraceOrdered(trace);
  },
};

/**
 * Dollars and cents: `$ _ . _ _`. Check waits for both cents digits (so .3 is never read as .30
 * or .03); a full dollars box moves on to the cents. The bill speaks "paper money, one dollar".
 */
export const DollarsAndCents: Story = {
  args: { config: dollars },
  parameters: { ui: { speakOnTap: true, audio: spyAudio() } },
  play: async ({ canvasElement, args, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await expectTruePurse(root, dollars);
    const bill = pieces(root)[0] as HTMLElement;
    await expect(bill.querySelector('.ni-bill-art')).toHaveAttribute('data-bill', '1');
    await userEvent.click(bill);
    await expect(audio.say).toHaveBeenLastCalledWith('ui.money.bill', { cents: 100 });
    const canvas = within(root);
    const check = canvas.getByRole('button', { name: 'Check' });
    await userEvent.click(key(root, '1'));
    // Tap the cents box to type there.
    await userEvent.click(canvas.getByRole('button', { name: 'Cents:' }));
    await userEvent.click(key(root, '3'));
    await expect(check).toBeDisabled();
    await userEvent.click(key(root, '0'));
    await expect(canvas.getByRole('button', { name: 'Dollars: 1' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Cents: 30' })).toBeVisible();
    await userEvent.click(check);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [1, 30] });
  },
};

/** A leading zero in the cents stays: 1, 0, 5 → $1.05 (typing moves on from a full box). */
export const CentsLeadingZero: Story = {
  args: { config: { ...dollars, coins: ['nickel'] } },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const canvas = within(root);
    // The dollars box holds up to three digits, so tap the cents box after the 1.
    await userEvent.click(key(root, '1'));
    await userEvent.click(canvas.getByRole('button', { name: 'Cents:' }));
    await userEvent.click(key(root, '0'));
    await userEvent.click(key(root, '5'));
    await expect(canvas.getByRole('button', { name: 'Cents: 05' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [1, 5] });
  },
};

/** Keyboard: digits typed on a keyboard fill the box; Enter checks. */
export const Keyboard: Story = {
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await userEvent.keyboard('52');
    await userEvent.keyboard('{Backspace}');
    await userEvent.keyboard('1');
    await expect(within(root).getByRole('button', { name: 'Cents: 51' })).toBeVisible();
    // Coins are reachable by Tab and speak on Enter.
    (pieces(root)[0] as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    await expect(pieces(root)[0]).toHaveAttribute('data-marked', 'true');
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard('{Enter}');
    await expect(args.onInteract).toHaveBeenCalled();
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 51 });
  },
};

/**
 * Which purse has more? Two purses, a choice under each and "they are the same". Picking speaks
 * nothing new; check sends `left`, `right` or `same`.
 */
export const ComparePurses: Story = {
  args: { config: compare },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(centsOf(pieces(root, 'left'))).toBe(30);
    await expect(centsOf(pieces(root, 'right'))).toBe(31);
    await expect(pieces(root, 'right').map((p) => p.dataset.id)).toEqual([
      'r-coin-0',
      'r-coin-1',
      'r-coin-2',
      'r-coin-3',
    ]);
    const choices = [...root.querySelectorAll<HTMLElement>('.ni-ccount__choice .ni-pick')];
    // Tab order: "same" (between the purses), then "this one" under the left and right purse.
    await expect(choices.map((c) => c.dataset.id)).toEqual(['same', 'left', 'right']);
    const [, left, right] = choices as [HTMLElement, HTMLElement, HTMLElement];
    // The two cards read "This one", but their names say which purse (PR #132 review).
    await expect(
      within(root).getByRole('button', { name: 'This one: the purse on the left' }),
    ).toBe(left);
    await expect(
      within(root).getByRole('button', { name: 'This one: the purse on the right' }),
    ).toBe(right);
    await expect(left).toHaveTextContent('This one');
    // Each "this one" sits under its own purse.
    const leftPurse = root.querySelector('[data-side="left"]') as HTMLElement;
    const rightPurse = root.querySelector('[data-side="right"]') as HTMLElement;
    await expect(left.getBoundingClientRect().top).toBeGreaterThan(
      leftPurse.getBoundingClientRect().bottom,
    );
    await expect(right.getBoundingClientRect().left).toBeGreaterThan(
      leftPurse.getBoundingClientRect().right,
    );
    await expect(right.getBoundingClientRect().top).toBeGreaterThan(
      rightPurse.getBoundingClientRect().bottom,
    );
    for (const c of choices) await expectTargetSize(c, 'g1-up');
    await expectTargetGaps([...choices, ...pieces(root, 'left'), ...pieces(root, 'right')]);
    const check = within(root).getByRole('button', { name: 'Check' });
    await expect(check).toBeDisabled();
    await userEvent.click(left);
    await userEvent.click(right);
    await expect(right).toHaveAttribute('aria-pressed', 'true');
    await expect(left).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(check);
    await expect(args.onResponse).toHaveBeenCalledTimes(1);
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'choice', id: 'right' });
    await expect(traceOf(args.onInteract).map((e) => `${e.t}:${e.target}`)).toEqual([
      'tap:left',
      'tap:right',
    ]);
  },
};

/** Disabled: nothing responds, nothing is traced. */
export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    for (const p of pieces(root)) await expect(p).toBeDisabled();
    await expect(key(root, '3')).toBeDisabled();
    await userEvent.keyboard('3');
    await expect(within(root).getByRole('button', { name: 'Cents:' })).toBeDisabled();
    await expect(args.onInteract).not.toHaveBeenCalled();
  },
};

const demoController: WidgetDemo = createDemoController({ strict: true });

/**
 * Demo mode (03 §6.3): the guide sorts the coins biggest first, counts up (the ring grows and the
 * running total is always the exact sum of the ringed coins: 25, 35, 45, 50, 51, 52), says the
 * total and types it. Then it invites the child to count the next coin.
 */
export const DemoMode: Story = {
  args: { disabled: true, demo: demoController },
  parameters: { ui: { audio: spyAudio() } },
  play: async ({ canvasElement, parameters }) => {
    const audio = parameters.ui.audio as ReturnType<typeof spyAudio>;
    clearSpies(audio);
    const root = await findWidget(canvasElement, ROOT);
    await demoController.play({ op: 'sort-coins' });
    const sorted = pieces(root).map((p) => Number(p.dataset.cents));
    await expect(sorted).toEqual([25, 10, 10, 5, 1, 1]);
    const running = [25, 35, 45, 50, 51, 52];
    for (let i = 0; i < 6; i++) {
      await demoController.play({ op: 'count-up', args: { index: i } });
      const counted = pieces(root).filter((p) => p.dataset.counted === 'true');
      await expect(counted).toHaveLength(i + 1);
      const shown = root.querySelector('.ni-ccount__running') as HTMLElement;
      // Maths truth: the running total is the sum of the coins ringed so far.
      await expect(Number(shown.dataset.cents)).toBe(centsOf(counted));
      await expect(Number(shown.dataset.cents)).toBe(running[i]);
      await expect(audio.sayPhrases).toHaveBeenLastCalledWith([{ number: running[i] }]);
    }
    await expect(root.querySelector('.ni-ccount__running')).toHaveTextContent('52¢');
    await demoController.play({ op: 'say-running', args: { value: 52 } });
    await expect(audio.say).toHaveBeenLastCalledWith('ui.money.total', { cents: 52 });
    await demoController.play({ op: 'answer', args: { value: 52 } });
    await expect(within(root).getByRole('button', { name: 'Cents: 52' })).toBeVisible();
    await expect(demoController.play({ op: 'drop' })).rejects.toBeInstanceOf(
      UnsupportedWidgetOpError,
    );
    demoController.invite({ op: 'count-up', args: { index: 1 } });
    await waitFor(() => expect(root.querySelector('.ni-ccount__piece.ni-invite')).not.toBeNull());
    const invited = root.querySelector('.ni-ccount__piece.ni-invite') as HTMLElement;
    await expect(invited.dataset.cents).toBe('10');
    await expectPointerOn(root.querySelector('.ni-invite-hand') as HTMLElement, invited, root);
    demoController.invite(null);
    await waitFor(() => expect(root.querySelector('.ni-invite-hand')).toBeNull());
  },
};

const reducedController: WidgetDemo = createDemoController({ strict: true });

/** Reduced motion: sorting and typing are instant state changes. */
export const DemoReducedMotion: Story = {
  globals: { motion: 'reduced' },
  args: { config: dollars, disabled: true, demo: reducedController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await reducedController.play({ op: 'sort-coins' });
    await reducedController.play({ op: 'count-up', args: { index: 2 } });
    await reducedController.play({ op: 'answer', args: { values: [1, 30] } });
    // Reduced motion is judged by its effect, not by a stopwatch: no glide, pop or sweep was
    // started (a control's own colour transition is not motion).
    await expect(
      root.getAnimations({ subtree: true }).filter((a) => !(a instanceof CSSTransition)),
    ).toHaveLength(0);
    await expect(root.querySelector('.ni-ccount__running')).toHaveTextContent('$1.30');
    await expect(within(root).getByRole('button', { name: 'Cents: 30' })).toBeVisible();
  },
};

const compareDemo: WidgetDemo = createDemoController({ strict: true });

/** Demo on two purses: count the right purse up, then pick it. */
export const DemoCompare: Story = {
  args: { config: compare, disabled: true, demo: compareDemo },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await compareDemo.play({ op: 'count-up', args: { index: 3, side: 'right' } });
    const running = root.querySelector('[data-side="right"] .ni-ccount__running') as HTMLElement;
    await expect(running).toHaveTextContent('31¢');
    await compareDemo.play({ op: 'answer', args: { id: 'right' } });
    await expect(root.querySelector('.ni-pick[data-id="right"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  },
};

/** Tablet (1280 × 800 → 1226 × 493 widget area): the fullest purse, no scroll. */
export const TabletArea: Story = {
  args: { config: full },
  render: inArea('tablet'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectTruePurse(root, full);
    await expectFitsArea(canvasElement, root);
    await userEvent.click(key(root, '2'));
    await userEvent.click(within(root).getByRole('button', { name: 'Cents:' }));
    await userEvent.click(key(root, '6'));
    await userEvent.click(key(root, '7'));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [2, 67] });
  },
};

/** The smallest landscape area (960 × 600 → 906 × 373): twelve coins beside the pad, no scroll. */
/**
 * Small purses of the biggest coin on the tablet (PR #101 review 2): one to eight quarters. Each
 * purse stands in ONE row, the whole widget fits its area, and the answer box and Check are in
 * view. Five quarters is the case that wrapped into two rows too tall for the area.
 */
const quarterPurses = [1, 3, 5, 6, 8];
async function playQuarterPurses(canvasElement: HTMLElement, mode: 'k' | 'g1-up') {
  const areas = [...canvasElement.querySelectorAll<HTMLElement>('.story-widget-area')];
  await expect(areas).toHaveLength(quarterPurses.length);
  for (const [i, area] of areas.entries()) {
    const root = await waitFor(() => {
      const el = area.querySelector<HTMLElement>(ROOT);
      if (!el) throw new Error('no widget yet');
      return el;
    });
    const pieces = [...root.querySelectorAll<HTMLElement>('.ni-ccount__piece')];
    await expect(pieces).toHaveLength(quarterPurses[i] as number);
    const tops = pieces.map((el) => el.getBoundingClientRect().top);
    await expect(
      Math.max(...tops) - Math.min(...tops),
      `${quarterPurses[i]} quarters`,
    ).toBeLessThan(4);
    await expect(area.scrollHeight, `${quarterPurses[i]} quarters`).toBeLessThanOrEqual(
      area.clientHeight + 1,
    );
    await expect(area.scrollWidth).toBeLessThanOrEqual(area.clientWidth + 1);
    const a = area.getBoundingClientRect();
    for (const el of root.querySelectorAll<HTMLElement>('button, [role="button"]')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      await expect(r.bottom).toBeLessThanOrEqual(a.bottom - 3);
      await expect(r.top).toBeGreaterThanOrEqual(a.top + 3);
    }
    await expectControls(root, mode);
  }
}
const quarterPursesRender = (args: WidgetHostProps) => (
  <div style={{ display: 'grid', gap: 16 }}>
    {quarterPurses.map((n) => (
      <div key={n}>
        {inArea('tablet')({
          ...args,
          config: {
            ...mixed,
            coins: Array.from({ length: n }, () => 'quarter'),
            arrangement: 'sorted',
          } as WidgetConfig,
        })}
      </div>
    ))}
  </div>
);
export const QuartersTablet: Story = {
  render: quarterPursesRender,
  play: async ({ canvasElement }) => {
    await playQuarterPurses(canvasElement, 'g1-up');
  },
};
export const QuartersTabletK: Story = {
  globals: { ageMode: 'k' },
  render: quarterPursesRender,
  play: async ({ canvasElement }) => {
    await playQuarterPurses(canvasElement, 'k');
  },
};

/** The bound on the tablet: a purse of twelve coins (COIN_SLOTS_MAX), every one a target. */
export const TwelveTablet: Story = {
  args: { config: twelve },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expect(root.querySelectorAll('.ni-ccount__piece')).toHaveLength(12);
    await expectFitsArea(canvasElement, root);
    await expectControls(root, 'g1-up');
  },
};

export const LandscapeMinArea: Story = {
  args: { config: twelve },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectTruePurse(root, twelve);
    await expectFitsArea(canvasElement, root);
    const ps = pieces(root);
    for (const p of ps) await expectTargetSize(p, 'g1-up');
    await expectTargetGaps(ps);
  },
};

/** The two purses at the smallest landscape area. */
export const CompareLandscapeMin: Story = {
  args: {
    config: {
      ...compare,
      coins: ['quarter', 'quarter', 'dime', 'nickel', 'penny', 'penny'],
      compareWith: { coins: [], bills: [1] },
    },
  },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectFitsArea(canvasElement, root);
  },
};

const inviteController: WidgetDemo = createDemoController({ strict: true });

/**
 * Demo invite (03 §6.3): the guide invites the child to count the third coin: it is ringed and the guide's hand hangs under it. The story ends in the invited state, so the settled
 * picture shows the ring and the hand.
 */
export const DemoInvite: Story = {
  // In the tablet's widget area, so the picture shows the widget at the size a child meets it.
  render: inArea('tablet'),
  args: { disabled: true, demo: inviteController },
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    inviteController.invite({ op: 'count-up', args: { index: 2 } });
    await waitFor(() => expect(root.querySelector('.ni-ccount__piece.ni-invite')).not.toBeNull());
    await waitFor(() => expect(root.querySelector('.ni-invite-hand')).not.toBeNull());
    const hand = root.querySelector('.ni-invite-hand') as HTMLElement;
    await expect(hand).toBeVisible();
    await expectPointerOn(
      hand,
      root.querySelector('.ni-ccount__piece.ni-invite') as HTMLElement,
      root,
    );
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

/** The fullest comparison (6 coin slots a purse): six coins against two bills. */
const compareMax: ConfigFor<'coin-count'> = {
  format: 'coin-count',
  coins: ['quarter', 'quarter', 'dime', 'nickel', 'penny', 'penny'],
  bills: [],
  arrangement: 'sorted',
  answerUnit: 'cents',
  compareWith: { coins: [], bills: [1, 1] },
};

/** Both purses draw coins at ONE scale (a quarter the same size on either side). */
async function expectOneScale(root: HTMLElement) {
  const scales = new Set(
    [...root.querySelectorAll<HTMLElement>('.ni-ccount__purse')].map((p) => p.dataset.quarter),
  );
  await expect(scales.size).toBe(1);
}

/** Stress, tablet: the fullest comparison; nothing clips or scrolls. */
export const CompareMaxTablet: Story = {
  args: { config: compareMax },
  render: inArea('tablet'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectOneScale(root);
    await expectFitsArea(canvasElement, root);
    await expectControls(root, 'g1-up');
  },
};

/** Stress, smallest landscape area: the fullest comparison. */
export const CompareMaxLandscapeMin: Story = {
  args: { config: compareMax },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await expectOneScale(root);
    await expectFitsArea(canvasElement, root);
  },
};

const runningController: WidgetDemo = createDemoController({ strict: true });

/**
 * Stress, smallest landscape area: twelve coins counted up to the last one; the running total sits
 * in the purse's top band, over no coin, and nothing scrolls.
 */
export const RunningLandscapeMin: Story = {
  args: { config: twelve, disabled: true, demo: runningController },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await runningController.play({ op: 'count-up', args: { index: 11 } });
    const tag = root.querySelector('.ni-ccount__running') as HTMLElement;
    await expect(Number(tag.dataset.cents)).toBe(110);
    const t = tag.getBoundingClientRect();
    for (const p of pieces(root)) {
      const r = p.getBoundingClientRect();
      const apart =
        t.right <= r.left || r.right <= t.left || t.bottom <= r.top || r.bottom <= t.top;
      await expect(apart, `running total clear of ${p.dataset.id}`).toBe(true);
    }
    await expectFitsArea(canvasElement, root);
  },
};

// ---------- portrait (06 §1: 800 × 1280; #265) ----------

/** Each coin's radius in the kit's art units: every coin is drawn at one scale. */
const RADIUS = { penny: 35, nickel: 39, dime: 32, quarter: 44 } as const;
const centreOf = (el: Element) => {
  const r = el.getBoundingClientRect();
  return (r.left + r.right) / 2;
};
const quarterOf = (root: HTMLElement) =>
  Number(root.querySelector<HTMLElement>('.ni-ccount__purse')?.dataset.quarter);

/** A coin's diameter as the page draws it, CSS px: its disc's, through every scale put on it. */
function drawnDiameter(art: Element): number {
  const disc = art.querySelector<SVGCircleElement>('.ni-coin-art__disc circle');
  const m = disc?.getScreenCTM();
  if (!disc || !m) throw new Error('no coin drawn');
  return 2 * disc.r.baseVal.value * Math.hypot(m.a, m.b);
}

/** Every coin at the quarter's scale: what it says of its size, and what is drawn. */
async function expectToScale(root: HTMLElement) {
  const quarter = quarterOf(root);
  for (const art of root.querySelectorAll<SVGElement>('.ni-coin-art')) {
    const kind = art.dataset.coin as keyof typeof RADIUS;
    const want = (quarter * RADIUS[kind]) / 44;
    await expect(Number(art.dataset.diameter)).toBeCloseTo(want, 1);
    await expect(drawnDiameter(art), `${kind} drawn to scale`).toBeCloseTo(want, 0);
  }
}

/**
 * Portrait, the fullest purse (twelve coins, COIN_SLOTS_MAX) in the pier's 800 × 1280 room: the
 * purse across the whole width over the boxes and the pad, Check on its own row centred under
 * them. Every coin to scale with its rim, every coin a target 12 px apart, nothing scrolls; a coin
 * marked, $1.10 typed as 110 and checked.
 */
async function playPortraitFullest(
  canvasElement: HTMLElement,
  args: { onResponse: unknown },
  ageMode: 'g1-up' | 'k',
) {
  const root = await findWidget(canvasElement, ROOT);
  await waitFor(() => expect(root).toHaveAttribute('data-portrait', 'true'));
  // At least as large as the 1280 × 800 tablet draws twelve coins (a 78 px quarter).
  await waitFor(() => expect(quarterOf(root)).toBeGreaterThanOrEqual(78));
  await expectFitsArea(canvasElement, root);
  await expectTruePurse(root, twelve);
  const ps = pieces(root);
  for (const p of ps) await expectTargetSize(p, ageMode);
  await expectTargetGaps(ps);
  await expectToScale(root);
  for (const art of root.querySelectorAll('.ni-coin-art')) {
    await expect(art).toHaveAttribute('data-detail', 'rim');
  }
  const purse = (root.querySelector('.ni-ccount__purse') as HTMLElement).getBoundingClientRect();
  const a = (root.querySelector('.ni-ccount__answer') as HTMLElement).getBoundingClientRect();
  const p = (root.querySelector('.ni-ccount__pad') as HTMLElement).getBoundingClientRect();
  const check = root.querySelector('.ni-check') as HTMLElement;
  const c = check.getBoundingClientRect();
  await expect(a.top - purse.bottom, 'the answer row under the purse').toBeGreaterThanOrEqual(12);
  await expect(a.right, 'the boxes left of the pad').toBeLessThanOrEqual(p.left);
  await expect(c.top - Math.max(a.bottom, p.bottom), 'Check under them').toBeGreaterThanOrEqual(12);
  await expect(
    Math.abs(centreOf(check) - (a.left + p.right) / 2),
    'Check centred under the boxes and pad',
  ).toBeLessThanOrEqual(8);

  await userEvent.click(ps[3] as HTMLElement);
  await expect(ps[3]).toHaveAttribute('aria-pressed', 'true');
  for (const k of ['1', '1', '0']) await userEvent.click(key(root, k));
  await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
  await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'number', value: 110 });
}

export const PortraitFullest: Story = {
  args: { config: twelve },
  render: inPierArea('pierPortrait'),
  play: async ({ canvasElement, args }) => playPortraitFullest(canvasElement, args, 'g1-up'),
};

export const PortraitFullestK: Story = {
  args: { config: twelve },
  render: inPierArea('pierPortrait'),
  globals: { ageMode: 'k' },
  play: async ({ canvasElement, args }) => playPortraitFullest(canvasElement, args, 'k'),
};

/** Portrait, dollars and cents: two bills and six coins (every slot) with the `$ _ . _ _` boxes. */
export const PortraitDollarsFullest: Story = {
  args: { config: full },
  render: inPierArea('pierPortrait'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await waitFor(() => expect(root).toHaveAttribute('data-portrait', 'true'));
    await expectFitsArea(canvasElement, root);
    await expectTruePurse(root, full);
    const quarter = quarterOf(root);
    for (const bill of root.querySelectorAll<SVGElement>('.ni-bill-art')) {
      await expect(bill.getBoundingClientRect().height).toBeCloseTo(
        Math.round((quarter * 74) / 60),
        0,
      );
    }
    await userEvent.click(within(root).getByRole('button', { name: /^Dollars/ }));
    await userEvent.click(key(root, '2'));
    await userEvent.click(within(root).getByRole('button', { name: /^Cents/ }));
    for (const k of ['6', '7']) await userEvent.click(key(root, k));
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [2, 67] });
  },
};

// ---------- landscape: full and sparse trays in the pier's rooms (#342) ----------

/** The purse's rows as drawn, top to bottom: how many pieces stand at each height, as "5+5". */
function drawnRows(root: HTMLElement): string {
  const rows: number[] = [];
  let middle = Number.NEGATIVE_INFINITY;
  for (const piece of pieces(root)) {
    const r = piece.getBoundingClientRect();
    const y = (r.top + r.bottom) / 2;
    if (Math.abs(y - middle) > 2) rows.push(0);
    rows.push((rows.pop() ?? 0) + 1);
    middle = y;
  }
  return rows.join('+');
}

/**
 * A tray in the pier's room: its rows as given (never one coin alone on the last), its coins at
 * least `quarter` px a quarter. Every piece marked at once keeps its ring clear of the others and
 * inside the purse; marking and typing move no coin; Check sends the total.
 */
async function playLandscapeTray(
  canvasElement: HTMLElement,
  args: { onResponse: unknown },
  tray: {
    config: ConfigFor<'coin-count'>;
    ageMode: 'g1-up' | 'k';
    rows: string;
    quarter: number;
    typed: Partial<Record<'dollars' | 'cents', string>>;
    response: unknown;
  },
) {
  const root = await findWidget(canvasElement, ROOT);
  await waitFor(() => expect(drawnRows(root)).toBe(tray.rows));
  await expect(root).not.toHaveAttribute('data-portrait');
  await expect(quarterOf(root)).toBeGreaterThanOrEqual(tray.quarter);
  await expectFitsArea(canvasElement, root);
  await expectControls(root, tray.ageMode);
  await expectTruePurse(root, tray.config);
  await expectToScale(root);
  for (const art of root.querySelectorAll('.ni-coin-art')) {
    await expect(art).toHaveAttribute('data-detail', 'rim');
  }

  const ps = pieces(root);
  const stand = () =>
    ps.map((p) => {
      const r = p.getBoundingClientRect();
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
    });
  const before = stand();
  for (const p of ps) await userEvent.click(p);
  const reach = 6; // the ring: 3 px dashed, 3 px out (coin-count.css)
  const purse = (root.querySelector('.ni-ccount__purse') as HTMLElement).getBoundingClientRect();
  for (const [i, p] of ps.entries()) {
    await expect(p).toHaveAttribute('aria-pressed', 'true');
    const cs = getComputedStyle(p);
    await expect(
      Number.parseFloat(cs.outlineOffset) + Number.parseFloat(cs.outlineWidth),
      `ring of ${i}`,
    ).toBe(reach);
    const r = p.getBoundingClientRect();
    await expect(
      Math.min(
        r.left - purse.left,
        purse.right - r.right,
        r.top - purse.top,
        purse.bottom - r.bottom,
      ),
      `ring of ${i} inside the purse`,
    ).toBeGreaterThan(reach);
    for (const other of ps.slice(i + 1)) {
      const o = other.getBoundingClientRect();
      const apart = Math.max(
        o.left - r.right,
        r.left - o.right,
        o.top - r.bottom,
        r.top - o.bottom,
      );
      await expect(apart, `ring of ${i} clear of the next`).toBeGreaterThan(2 * reach);
    }
  }
  for (const [box, digits] of Object.entries(tray.typed)) {
    await userEvent.click(root.querySelector(`.ni-padbox[data-box="${box}"]`) as HTMLElement);
    for (const k of digits) await userEvent.click(key(root, k));
  }
  await expect(stand(), 'marked and typed, no coin moves').toEqual(before);
  await expectFitsArea(canvasElement, root);
  await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
  await expect(args.onResponse).toHaveBeenCalledWith(tray.response);
}

/** Ten coins at 1280 × 800: five over five, where nine and a lone coin stood before. */
export const LandscapeFullest: Story = {
  args: { config: ten },
  render: inPierArea('pierTablet'),
  play: async ({ canvasElement, args }) =>
    playLandscapeTray(canvasElement, args, {
      config: ten,
      ageMode: 'g1-up',
      rows: '5+5',
      quarter: 140,
      typed: { cents: '108' },
      response: { kind: 'number', value: 108 },
    }),
};

export const LandscapeFullestK: Story = {
  args: { config: ten },
  globals: { ageMode: 'k' },
  render: inPierArea('pierTablet'),
  play: async ({ canvasElement, args }) =>
    playLandscapeTray(canvasElement, args, {
      config: ten,
      ageMode: 'k',
      rows: '5+5',
      quarter: 140,
      typed: { cents: '108' },
      response: { kind: 'number', value: 108 },
    }),
};

/** The same ten coins in the smallest pier room (960 × 600, kindergarten). */
export const LandscapeFullestMinK: Story = {
  args: { config: ten },
  globals: { ageMode: 'k' },
  render: inPierArea('pierMinK'),
  play: async ({ canvasElement, args }) =>
    playLandscapeTray(canvasElement, args, {
      config: ten,
      ageMode: 'k',
      rows: '5+5',
      quarter: 70,
      typed: { cents: '108' },
      response: { kind: 'number', value: 108 },
    }),
};

/** A bill and eight coins at 1280 × 800: the bill and two quarters over the six smaller coins. */
export const LandscapeDollarsFullest: Story = {
  args: { config: billAndEight },
  render: inPierArea('pierTablet'),
  play: async ({ canvasElement, args }) =>
    playLandscapeTray(canvasElement, args, {
      config: billAndEight,
      ageMode: 'g1-up',
      rows: '3+6',
      quarter: 140,
      typed: { dollars: '2', cents: '00' },
      response: { kind: 'numbers', values: [2, 0] },
    }),
};

/** A sparse tray: three coins in one line, at the largest size a coin is drawn. */
export const LandscapeSparseK: Story = {
  args: { config: three },
  globals: { ageMode: 'k' },
  render: inPierArea('pierTablet'),
  play: async ({ canvasElement, args }) =>
    playLandscapeTray(canvasElement, args, {
      config: three,
      ageMode: 'k',
      rows: '3',
      quarter: 150,
      typed: { cents: '11' },
      response: { kind: 'number', value: 11 },
    }),
};

/**
 * Check stands above the area's padding. `expectFitsArea` lets a control stand in it, and a purse
 * too tall for its room pushes Check there first.
 */
async function expectCheckAbovePadding(canvasElement: HTMLElement, root: HTMLElement) {
  const area = canvasElement.querySelector('.story-widget-area') as HTMLElement;
  const foot =
    area.getBoundingClientRect().top +
    area.clientTop +
    area.clientHeight -
    Number.parseFloat(getComputedStyle(area).paddingBottom);
  const check = root.querySelector('.ni-check') as HTMLElement;
  await expect(
    check.getBoundingClientRect().bottom,
    'Check stands above the padding',
  ).toBeLessThanOrEqual(foot + 0.5);
}

/**
 * Two bills in the least area a widget gets: at main's coin size, with the bills to its scale, they
 * need two rows, and the answer row would stand below the area. Drawn smaller they stand in one.
 */
export const LandscapeBillsLeastArea: Story = {
  args: { config: twoBills },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    await waitFor(() => expect(root.querySelector('[data-rows]')).not.toBeNull());
    await expectFitsArea(canvasElement, root);
    await expectCheckAbovePadding(canvasElement, root);
    await expect(drawnRows(root)).toBe('4');
    await expectTruePurse(root, twoBills);
    await expectToScale(root);
    await expectControls(root, 'g1-up');
    await userEvent.click(root.querySelector('.ni-padbox[data-box="dollars"]') as HTMLElement);
    await userEvent.click(key(root, '2'));
    await userEvent.click(root.querySelector('.ni-padbox[data-box="cents"]') as HTMLElement);
    for (const k of ['0', '2']) await userEvent.click(key(root, k));
    await expectFitsArea(canvasElement, root);
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(args.onResponse).toHaveBeenCalledWith({ kind: 'numbers', values: [2, 2] });
  },
};

// ---------- a demo counts a full tray (#342) ----------

/**
 * The worked solution's own steps on a full tray in a pier room: the coins sorted, then counted, the
 * first and the last. From sorted to the last coin every piece stays in its row, the widget and its controls
 * stay as tall and where they were, the total covers no coin and nothing scrolls.
 */
async function playCount(
  canvasElement: HTMLElement,
  demo: WidgetDemo,
  tray: { ageMode: 'g1-up' | 'k'; rows: string; cents: number },
) {
  const root = await findWidget(canvasElement, ROOT);
  await demo.play({ op: 'sort-coins' });
  await waitFor(() => expect(drawnRows(root)).toBe(tray.rows));
  await expectFitsArea(canvasElement, root);
  const target = tray.ageMode === 'k' ? 80 : 64;
  const height = root.getBoundingClientRect().height;
  const controls = () =>
    [...root.querySelectorAll<HTMLElement>('.ni-pad__key, .ni-padbox, .ni-check')].map((el) => {
      const r = el.getBoundingClientRect();
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
    });
  const before = controls();
  await expect(before.length).toBeGreaterThan(11);
  const order = pieces(root).map((p) => p.dataset.id);

  for (const index of [0, order.length - 1]) {
    await demo.play({ op: 'count-up', args: { index } });
    const at = `counted ${index + 1}`;
    await expect(drawnRows(root), `${at}: every coin in its row`).toBe(tray.rows);
    await expect(
      pieces(root).map((p) => p.dataset.id),
      `${at}: in order`,
    ).toEqual(order);
    await expect(root.getBoundingClientRect().height, `${at}: no taller`).toBe(height);
    await expect(controls(), `${at}: no control moves`).toEqual(before);
    const tag = (root.querySelector('.ni-ccount__running') as HTMLElement).getBoundingClientRect();
    const purse = (root.querySelector('.ni-ccount__purse') as HTMLElement).getBoundingClientRect();
    const box = (root.querySelector('.ni-padbox') as HTMLElement).getBoundingClientRect();
    await expect(box.top - purse.bottom, `${at}: purse clear of the answer`).toBeGreaterThanOrEqual(
      12,
    );
    const ps = pieces(root).map((p) => p.getBoundingClientRect());
    for (const [i, r] of ps.entries()) {
      await expect(Math.min(r.width, r.height), `${at}: target ${i}`).toBeGreaterThanOrEqual(
        target - 0.1,
      );
      await expect(
        Math.max(r.top - tag.bottom, tag.left - r.right),
        `${at}: total clear of ${i}`,
      ).toBeGreaterThanOrEqual(0);
      await expect(purse.bottom - r.bottom, `${at}: ${i} inside the purse`).toBeGreaterThan(5);
    }
  }
  await expect(root.querySelector('.ni-ccount__running')).toHaveAttribute(
    'data-cents',
    String(tray.cents),
  );
  await expectFitsArea(canvasElement, root);
}

const countMinK: WidgetDemo = createDemoController({ strict: true });
/** Ten coins in the smallest kindergarten room, where the total has the least to spare. */
export const CountFullestMinK: Story = {
  args: { config: ten, disabled: true, demo: countMinK },
  globals: { ageMode: 'k' },
  render: inPierArea('pierMinK'),
  play: async ({ canvasElement }) =>
    playCount(canvasElement, countMinK, { ageMode: 'k', rows: '5+5', cents: 108 }),
};

const countDollarsMinK: WidgetDemo = createDemoController({ strict: true });
/** The bill and eight coins there: the bill's row is the taller one. */
export const CountDollarsMinK: Story = {
  args: { config: billAndEight, disabled: true, demo: countDollarsMinK },
  globals: { ageMode: 'k' },
  render: inPierArea('pierMinK'),
  play: async ({ canvasElement }) =>
    playCount(canvasElement, countDollarsMinK, { ageMode: 'k', rows: '4+5', cents: 200 }),
};

const countBillMinK: WidgetDemo = createDemoController({ strict: true });
/** A bill and four coins there: main's size would stand the bill's row over its 80 px target. */
export const CountBillMinK: Story = {
  args: { config: billAndFour, disabled: true, demo: countBillMinK },
  globals: { ageMode: 'k' },
  render: inPierArea('pierMinK'),
  play: async ({ canvasElement }) =>
    playCount(canvasElement, countBillMinK, { ageMode: 'k', rows: '2+3', cents: 165 }),
};

const countBillLeastArea: WidgetDemo = createDemoController({ strict: true });
/**
 * A bill and four quarters in the least area a widget gets. A count keeps every coin in its row, and
 * two rows would push the answer row down once the total shows; so the tray opens in one row.
 */
export const CountBillLeastArea: Story = {
  args: { config: billAndQuarters, disabled: true, demo: countBillLeastArea },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    await waitFor(() => expect(drawnRows(root)).toBe('5'));
    await expectCheckAbovePadding(canvasElement, root);
    await playCount(canvasElement, countBillLeastArea, { ageMode: 'g1-up', rows: '5', cents: 200 });
    await expectCheckAbovePadding(canvasElement, root);
  },
};

/** Gives the mounted widget's area another size, px, and lets the widget measure it. */
async function resizeArea(canvasElement: HTMLElement, size: { width?: number; height: number }) {
  const area = areaBox(canvasElement);
  if (size.width !== undefined) area.style.width = `${size.width}px`;
  area.style.height = `${size.height}px`;
  for (let i = 0; i < 4; i += 1) await new Promise((r) => requestAnimationFrame(r));
}

const countShrunkArea: WidgetDemo = createDemoController({ strict: true });
/**
 * The same tray, mounted in a room that then gets lower at the same width. 22 px over the least area
 * it stands in two rows, and a count can keep them; 8 px lower the coins would still fit so at rest,
 * but not once the total shows. The tray is laid out again before the count, and Check stays put.
 */
export const CountBillShrunkArea: Story = {
  args: { config: billAndQuarters, disabled: true, demo: countShrunkArea },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const { height } = AREA.landscapeMin;
    await resizeArea(canvasElement, { height: height + 22 });
    await waitFor(() => expect(drawnRows(root)).toBe('2+3'));
    await expectCheckAbovePadding(canvasElement, root);
    await resizeArea(canvasElement, { height: height + 14 });
    await expectCheckAbovePadding(canvasElement, root);
    const rows = drawnRows(root);
    await playCount(canvasElement, countShrunkArea, { ageMode: 'g1-up', rows, cents: 200 });
    await expectCheckAbovePadding(canvasElement, root);
    await expect(rows).toBe('5');
  },
};

const countPortraitMinK: WidgetDemo = createDemoController({ strict: true });
/**
 * A bill and four dimes in the pier's 768 × 1024 kindergarten room, then 6 px lower, as under the
 * header with its Next button: the coins keep their size, and their count, 4 px taller than the
 * total leaves, stands in the purse's padding, clear of the total, with every control in place.
 */
export const CountBillPortraitMinK: Story = {
  args: { config: billAndDimes, disabled: true, demo: countPortraitMinK },
  globals: { ageMode: 'k' },
  render: inPierArea('pierPortrait'),
  play: async ({ canvasElement }) => {
    const root = await findWidget(canvasElement, ROOT);
    const purse = root.querySelector('.ni-ccount__purse') as HTMLElement;
    const size = () => {
      const r = purse.getBoundingClientRect();
      return [Math.round(r.width), Math.round(r.height)];
    };
    await resizeArea(canvasElement, { width: 720, height: 844 });
    await waitFor(() => expect(size()).toEqual([642, 260]));
    await waitFor(() => expect(drawnRows(root)).toBe('2+3'));
    const quarter = purse.dataset.quarter;
    await resizeArea(canvasElement, { width: 720, height: 838 });
    await waitFor(() => expect(size()).toEqual([642, 254]));
    await expect(purse.dataset.quarter, 'the coins keep their size').toBe(quarter);
    await playCount(canvasElement, countPortraitMinK, { ageMode: 'k', rows: '2+3', cents: 140 });
  },
};

const countTablet: WidgetDemo = createDemoController({ strict: true });
/** The bill and eight coins at 1280 × 800: there is room for the total, and no coin moves. */
export const CountDollarsTablet: Story = {
  args: { config: billAndEight, disabled: true, demo: countTablet },
  render: inPierArea('pierTablet'),
  play: async ({ canvasElement }) =>
    playCount(canvasElement, countTablet, { ageMode: 'g1-up', rows: '3+6', cents: 200 }),
};

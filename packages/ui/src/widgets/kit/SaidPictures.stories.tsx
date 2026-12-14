import type { StimulusSpec } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { StimulusView } from './StimulusView';

/**
 * Pictures of numbers a prompt says (#234): the in/out table (ALG.09.t3/t4), digit cards
 * (PUZ.06.t3), a count's rule (CNT.12.t3) and the plain area model with no unit (GEO.04.t4). Each
 * story checks that every numeral is at least the answer pad's 48 px digits, the picture is drawn
 * whole (nothing clipped or overlapping), it shows exactly the numbers given, and its accessible
 * name says those numbers and never the answer.
 */

const meta = {
  title: 'Widgets/Kit/Said pictures',
  parameters: { ui: { stage: 'centered' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The answer pad's digits (`--text-numeral`, 48 px). */
const PAD_DIGIT_PX = 48;

const fontPx = (el: Element) => Number.parseFloat(getComputedStyle(el).fontSize);

const overlaps = (a: DOMRect, b: DOMRect) =>
  a.left < b.right - 0.5 &&
  b.left < a.right - 0.5 &&
  a.top < b.bottom - 0.5 &&
  b.top < a.bottom - 0.5;

/** Every numeral element: at least the pad's size, drawn whole, inside the picture, none overlapping. */
async function numeralsLegible(pic: HTMLElement, selector: string) {
  const els = [...pic.querySelectorAll<HTMLElement>(selector)];
  await expect(els.length).toBeGreaterThan(0);
  const outer = pic.getBoundingClientRect();
  const boxes = els.map((el) => el.getBoundingClientRect());
  for (const [i, el] of els.entries()) {
    await expect(fontPx(el)).toBeGreaterThanOrEqual(PAD_DIGIT_PX);
    await expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth + 1);
    const r = boxes[i] as DOMRect;
    await expect(r.left).toBeGreaterThanOrEqual(outer.left - 1);
    await expect(r.right).toBeLessThanOrEqual(outer.right + 1);
    await expect(r.top).toBeGreaterThanOrEqual(outer.top - 1);
    await expect(r.bottom).toBeLessThanOrEqual(outer.bottom + 1);
    for (const other of boxes.slice(i + 1)) await expect(overlaps(r, other)).toBe(false);
  }
}

const nameOf = (pic: HTMLElement) => pic.getAttribute('aria-label') ?? '';
const mentions = (text: string, n: number) => new RegExp(`(?<!\\d)${n}(?!\\d)`).test(text);

// ---------- in/out table ----------

type InOut = Extract<StimulusSpec, { kind: 'in-out' }>;

async function checkInOut(root: HTMLElement, spec: InOut, rule: number | null, words: boolean) {
  const pic = root.querySelector<HTMLElement>('.ni-io');
  await expect(pic).toBeTruthy();
  if (!pic) return;
  await numeralsLegible(pic, '.ni-io__cell:not([data-empty])');
  const cells = [...pic.querySelectorAll<HTMLElement>('.ni-io__cell')].map((c) => c.textContent);
  await expect(cells).toEqual(
    spec.rows.flatMap((r) => [r.in, r.out]).map((v) => (v === '?' ? '' : String(v))),
  );
  await expect(pic.querySelectorAll('.ni-io__arrow')).toHaveLength(spec.rows.length);
  // The column words in text mode only: kindergarten reads the arrows and the colours.
  await expect(pic.querySelectorAll('.ni-io__head-word')).toHaveLength(words ? 2 : 0);
  const name = nameOf(pic);
  for (const r of spec.rows) {
    for (const v of [r.in, r.out]) if (v !== '?') await expect(mentions(name, v)).toBe(true);
  }
  // Never the rule: no "+5" anywhere, and the rule's number only where a cell is that number.
  await expect(pic.textContent ?? '').not.toMatch(/[+−-]\s*\d/);
  if (rule !== null && !spec.rows.some((r) => r.in === rule || r.out === rule)) {
    await expect(mentions(name, rule)).toBe(false);
  }
}

const shipped: InOut = {
  kind: 'in-out',
  rows: [
    { in: 34, out: 39 },
    { in: 23, out: 28 },
  ],
};
/** ALG.09.t3 as shipped: "34 gives 39, and 23 gives 28" (adds 5), in kindergarten mode. */
export const InOutShippedKindergarten: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={shipped} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkInOut(canvasElement, shipped, 5, false),
};

const smallest: InOut = {
  kind: 'in-out',
  rows: [
    { in: 3, out: 1 },
    { in: 9, out: 7 },
  ],
};
/** The smallest numbers ALG.09.t4 draws (takes away 2), one digit a cell, in text mode. */
export const InOutSmallest: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={smallest} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkInOut(canvasElement, smallest, 2, true),
};

const widest: InOut = {
  kind: 'in-out',
  rows: [
    { in: 999, out: 990 },
    { in: 105, out: 96 },
    { in: 470, out: '?' },
    { in: '?', out: 12 },
  ],
};
/** The widest the contract draws: four rows of three digits and two asked (empty) cells. */
export const InOutWidest: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={widest} maxWidth={640} maxHeight={480} />,
  play: async ({ canvasElement }) => {
    await checkInOut(canvasElement, widest, 9, true);
    await expect(canvasElement.querySelectorAll('.ni-io__cell[data-empty="true"]')).toHaveLength(2);
  },
};

// ---------- digit cards ----------

type Cards = Extract<StimulusSpec, { kind: 'digit-cards' }>;

async function checkCards(root: HTMLElement, spec: Cards, answer: number) {
  const pic = root.querySelector<HTMLElement>('.ni-dcards');
  await expect(pic).toBeTruthy();
  if (!pic) return;
  const cards = [...pic.querySelectorAll<HTMLElement>('.ni-dcard')];
  await expect(cards.map((c) => c.textContent)).toEqual(spec.digits.map(String));
  await numeralsLegible(pic, '.ni-dcard');
  // Loose cards, set well apart: never read as one number.
  const boxes = cards.map((c) => c.getBoundingClientRect());
  for (let i = 1; i < boxes.length; i += 1) {
    await expect(
      (boxes[i] as DOMRect).left - (boxes[i - 1] as DOMRect).right,
    ).toBeGreaterThanOrEqual(20);
  }
  const name = nameOf(pic);
  for (const d of spec.digits) await expect(mentions(name, d)).toBe(true);
  await expect(mentions(name, answer)).toBe(false);
}

const two: Cards = { kind: 'digit-cards', digits: [4, 7] };
/** The fewest cards: two, the biggest 74 never drawn. */
export const DigitCardsTwo: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={two} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkCards(canvasElement, two, 74),
};

const three: Cards = { kind: 'digit-cards', digits: [2, 3, 8] };
/** PUZ.06.t3 as shipped: "The cards are 2, 3 and 8", in kindergarten mode (the answer is 832). */
export const DigitCardsThreeKindergarten: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={three} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkCards(canvasElement, three, 832),
};

const four: Cards = { kind: 'digit-cards', digits: [9, 0, 5, 1] };
/** The widest the contract draws: four cards with a 0. */
export const DigitCardsFour: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={four} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkCards(canvasElement, four, 9510),
};

// ---------- skip rule ----------

async function checkRule(root: HTMLElement, by: number, text: string) {
  const pic = root.querySelector<HTMLElement>('.ni-skip');
  await expect(pic).toBeTruthy();
  if (!pic) return;
  await numeralsLegible(pic, '.ni-skip__rule');
  await expect(pic.querySelector('.ni-skip__rule')).toHaveTextContent(text);
  await expect(mentions(nameOf(pic), Math.abs(by))).toBe(true);
  // The hop lands the way the count goes: right counting on, left counting back.
  const hop = pic.querySelector('.ni-skip__hop')?.getBoundingClientRect();
  const tip = pic.querySelector('.ni-skip__tip')?.getBoundingClientRect();
  await expect(hop && tip).toBeTruthy();
  if (!hop || !tip) return;
  const tipX = tip.left + tip.width / 2;
  const mid = hop.left + hop.width / 2;
  await expect(by > 0 ? tipX > mid : tipX < mid).toBe(true);
}

/** CNT.12.t3 "Count on by 10", in kindergarten mode: the numeral is the rule. */
export const SkipRuleTensKindergarten: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={{ kind: 'skip-rule', by: 10 }} />,
  play: async ({ canvasElement }) => checkRule(canvasElement, 10, '+10'),
};

/** The smallest rule: +1. */
export const SkipRuleOne: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={{ kind: 'skip-rule', by: 1 }} />,
  play: async ({ canvasElement }) => checkRule(canvasElement, 1, '+1'),
};

/** The widest the contract draws: counting back by 1,000. */
export const SkipRuleWidest: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={{ kind: 'skip-rule', by: -1000 }} />,
  play: async ({ canvasElement }) => {
    await checkRule(canvasElement, -1000, '−1000');
    await expect(canvasElement.querySelector('.ni-skip')?.getAttribute('aria-label')).toContain(
      'back',
    );
  },
};

// ---------- the plain area model with no unit ----------

type Area = Extract<StimulusSpec, { kind: 'area-model' }>;
const bare = (cols: number, rows: number): Area => ({
  kind: 'area-model',
  w: cols,
  h: rows,
  unknown: 'area',
  unit: 'none',
});

async function checkBare(root: HTMLElement, spec: Area) {
  const pic = root.querySelector<HTMLElement>('.ni-am[data-bare="true"]');
  await expect(pic).toBeTruthy();
  if (!pic) return;
  await numeralsLegible(pic, '.ni-am__side, .ni-am__area');
  await expect(pic.querySelector('[data-side="w"]')).toHaveTextContent(String(spec.w));
  await expect(pic.querySelector('[data-side="h"]')).toHaveTextContent(String(spec.h));
  await expect(pic.querySelector('.ni-am__area')).toHaveTextContent('?');
  // No unit line, no parts, no ticks: nothing a child could count.
  await expect(pic.querySelector('.ni-am__sq')).toBeNull();
  await expect(pic.querySelectorAll('.ni-am__part')).toHaveLength(0);
  const rect = pic.querySelector('.ni-am__rect') as HTMLElement;
  await expect(getComputedStyle(rect).backgroundImage).not.toContain('linear-gradient');
  await expect(rect.dataset.ticks).toBeUndefined();
  const r = rect.getBoundingClientRect();
  const want = spec.w / spec.h;
  await expect(Math.abs(r.width / r.height - want) / want).toBeLessThanOrEqual(0.1);
  const name = nameOf(pic);
  await expect(name).toBe(`A rectangle of ${spec.h} rows of ${spec.w} squares.`);
  await expect(mentions(name, spec.w * spec.h)).toBe(false);
}

/** GEO.04.t4's smallest: 2 rows of 2, in kindergarten mode. */
export const AreaNoUnitSmallestKindergarten: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={bare(2, 2)} maxWidth={520} maxHeight={300} />,
  play: async ({ canvasElement }) => checkBare(canvasElement, bare(2, 2)),
};

/** The largest: 5 rows of 5. */
export const AreaNoUnitLargest: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={bare(5, 5)} maxWidth={520} maxHeight={300} />,
  play: async ({ canvasElement }) => checkBare(canvasElement, bare(5, 5)),
};

/** The widest: 2 rows of 5, long and low. */
export const AreaNoUnitWidest: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={bare(5, 2)} maxWidth={520} maxHeight={300} />,
  play: async ({ canvasElement }) => checkBare(canvasElement, bare(5, 2)),
};

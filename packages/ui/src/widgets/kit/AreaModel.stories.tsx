import type { StimulusSpec } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { StimulusView } from './StimulusView';

/**
 * The area model (MUL.23, #17 slice 6f): a felt rectangle drawn to its sides' proportions, its
 * sides and area labelled, the unknown a "?". Each story checks that the numerals are at least
 * 32 px, the drawn proportions are within 10% of the numbers, the labels sit inside the picture
 * without overlapping, and the accessible name never states the unknown.
 */

const meta = {
  title: 'Widgets/Kit/Area model',
  parameters: { ui: { stage: 'centered' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const box = (el: Element | null) => (el as HTMLElement).getBoundingClientRect();

async function check(root: HTMLElement, spec: Extract<StimulusSpec, { kind: 'area-model' }>) {
  const pic = root.querySelector('.ni-am') as HTMLElement;
  await expect(pic).toBeTruthy();
  const rect = box(root.querySelector('.ni-am__rect'));
  const want = spec.w / spec.h;
  await expect(Math.abs(rect.width / rect.height - want) / want).toBeLessThanOrEqual(0.1);
  const outer = box(pic);
  for (const el of root.querySelectorAll<HTMLElement>('.ni-am__side, .ni-am__area')) {
    await expect(Number.parseFloat(getComputedStyle(el).fontSize)).toBeGreaterThanOrEqual(32);
    // Every label is drawn whole inside the picture (no clipping, no ellipsis).
    const r = el.getBoundingClientRect();
    await expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth + 1);
    await expect(r.left).toBeGreaterThanOrEqual(outer.left - 1);
    await expect(r.right).toBeLessThanOrEqual(outer.right + 1);
  }
  const inside = box(root.querySelector('.ni-am__area'));
  const sq = box(root.querySelector('.ni-am__sq'));
  for (const r of [inside, sq]) {
    await expect(r.left).toBeGreaterThanOrEqual(rect.left);
    await expect(r.right).toBeLessThanOrEqual(rect.right);
    await expect(r.top).toBeGreaterThanOrEqual(rect.top);
    await expect(r.bottom).toBeLessThanOrEqual(rect.bottom);
  }
  // No ink outline on the felt rectangle.
  await expect(getComputedStyle(root.querySelector('.ni-am__rect') as Element).boxShadow).toBe(
    'none',
  );
  const answer = spec.unknown === 'w' ? spec.w : spec.unknown === 'h' ? spec.h : spec.w * spec.h;
  const name = pic.getAttribute('aria-label') ?? '';
  await expect(name).toContain('?');
  await expect(name).not.toMatch(new RegExp(`\\b${answer} (feet|meters)\\b`));
  const unknown = root.querySelector('[data-unknown="true"]');
  await expect(unknown).toHaveTextContent('?');
}

const longThin: Extract<StimulusSpec, { kind: 'area-model' }> = {
  kind: 'area-model',
  w: 9,
  h: 2,
  unknown: 'h',
  unit: 'ft',
};
/** 18 square feet, 9 feet across: the side down is "?" (2). Long and thin, never square. */
export const LongThinSideUnknown: Story = {
  render: () => <StimulusView spec={longThin} maxWidth={520} maxHeight={300} />,
  play: async ({ canvasElement }) => check(canvasElement, longThin),
};

const nearSquare: Extract<StimulusSpec, { kind: 'area-model' }> = {
  kind: 'area-model',
  w: 10,
  h: 9,
  unknown: 'w',
  unit: 'm',
};
/** The largest: 90 square meters, 9 meters down, the side across "?" (10), in meters. */
export const LargestAcrossUnknown: Story = {
  render: () => <StimulusView spec={nearSquare} maxWidth={520} maxHeight={300} />,
  play: async ({ canvasElement }) => check(canvasElement, nearSquare),
};

const smallest: Extract<StimulusSpec, { kind: 'area-model' }> = {
  kind: 'area-model',
  w: 3,
  h: 2,
  unknown: 'h',
  unit: 'ft',
};
/** The smallest: 6 square feet; it does not grow past its unit's cap. */
export const SmallestSideUnknown: Story = {
  render: () => <StimulusView spec={smallest} maxWidth={520} maxHeight={300} />,
  play: async ({ canvasElement }) => check(canvasElement, smallest),
};

// ---------- the split area model (#17 slice 7b: MUL.19, MUL.20) ----------

type AreaSpec = Extract<StimulusSpec, { kind: 'area-model' }>;

/** The drawn box of an element's own text (a label spans its whole part). */
function textBox(el: Element): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect();
}

/**
 * Every numeral is 32 px and sits whole over or inside its own part with 12 px clear of the
 * part's edges; to scale, each part's width is its share of the side within 2%; the name lists
 * the parts, says whether they are to scale, and never states the whole product.
 */
async function checkSplit(root: HTMLElement, spec: AreaSpec) {
  const split = spec.split as NonNullable<AreaSpec['split']>;
  const pic = root.querySelector('.ni-am') as HTMLElement;
  const rect = box(root.querySelector('.ni-am__rect'));
  const parts = [...root.querySelectorAll<HTMLElement>('.ni-am__part')];
  await expect(parts).toHaveLength(split.parts.length);
  for (const [i, part] of parts.entries()) {
    const p = part.getBoundingClientRect();
    if (split.scale === 'true') {
      const want = (split.parts[i] as number) / spec.w;
      await expect(Math.abs(p.width / rect.width - want)).toBeLessThanOrEqual(0.02 * want + 0.005);
    }
    const label = root.querySelector(`.ni-am__side[data-part="${i}"]`) as HTMLElement;
    for (const el of [label, part]) {
      if (!el.textContent) continue;
      await expect(Number.parseFloat(getComputedStyle(el).fontSize)).toBeGreaterThanOrEqual(32);
      const tb = textBox(el);
      await expect(tb.left - p.left).toBeGreaterThanOrEqual(12);
      await expect(p.right - tb.right).toBeGreaterThanOrEqual(12);
    }
    // A product only where `written` says; "?" only in the part asked, at the product's size.
    const text = part.textContent ?? '';
    await expect(Boolean(text)).toBe((split.written ?? []).includes(i) || split.asked === i);
    await expect(text === '?').toBe(split.asked === i);
  }
  const name = pic.getAttribute('aria-label') ?? '';
  if (split.asked !== undefined) {
    await expect(name).toContain(
      `The part for ${(split.parts[split.asked] as number).toLocaleString('en-US')} is the missing one.`,
    );
  }
  await expect(name).toContain(split.scale === 'true' ? 'drawn to scale' : 'not drawn to scale');
  await expect(name).not.toContain((spec.w * spec.h).toLocaleString('en-US'));
  await expect(name).not.toContain(String(spec.w * spec.h));
  await expect(getComputedStyle(root.querySelector('.ni-am__rect') as Element).boxShadow).toBe(
    'none',
  );
  // Ticks only on the picture drawn to scale.
  const ticks = getComputedStyle(root.querySelector('.ni-am__rect') as Element, '::before');
  await expect(ticks.content !== 'none' && ticks.content !== '').toBe(split.scale === 'true');
}

const mul19: AreaSpec = {
  kind: 'area-model',
  w: 37,
  h: 4,
  unknown: 'area',
  unit: 'none',
  split: { parts: [30, 7], scale: 'true' },
};
/** MUL.19 in the number pad's picture box at 960 × 600 (440 × 230): 4 × 37 as 30 + 7, to scale. */
export const SplitToScale: Story = {
  render: () => <StimulusView spec={mul19} maxWidth={440} maxHeight={230} />,
  play: async ({ canvasElement }) => checkSplit(canvasElement, mul19),
};

const mul19Hint: AreaSpec = { ...mul19, split: { parts: [30, 7], scale: 'true', written: [1] } };
/** Its hint picture: the thinner part's product written in (28), the other part blank. */
export const SplitToScaleHint: Story = {
  render: () => <StimulusView spec={mul19Hint} maxWidth={440} maxHeight={230} />,
  play: async ({ canvasElement }) => checkSplit(canvasElement, mul19Hint),
};

const mul20: AreaSpec = {
  kind: 'area-model',
  w: 9999,
  h: 9,
  unknown: 'area',
  unit: 'none',
  split: { parts: [9000, 900, 90, 9], scale: 'schematic' },
};
/** MUL.20's widest: 9 × 9,999 in four parts stepping down by place, not to scale. */
export const SplitSchematic: Story = {
  render: () => <StimulusView spec={mul20} maxWidth={440} maxHeight={230} />,
  play: async ({ canvasElement }) => checkSplit(canvasElement, mul20),
};

const mul20Hint: AreaSpec = {
  ...mul20,
  split: { parts: [9000, 900, 90, 9], scale: 'schematic', written: [0] },
};
/** Its hint picture with the widest product written in (81,000). */
export const SplitSchematicHint: Story = {
  render: () => <StimulusView spec={mul20Hint} maxWidth={440} maxHeight={230} />,
  play: async ({ canvasElement }) => checkSplit(canvasElement, mul20Hint),
};

const mul20Asked: AreaSpec = {
  ...mul20,
  split: { parts: [9000, 900, 90, 9], scale: 'schematic', written: [0], asked: 3 },
};
/** A missing-part hint (evidence R1): the narrowest part, the ones, marked "?" (fits 12 px clear). */
export const SplitSchematicAsked: Story = {
  render: () => <StimulusView spec={mul20Asked} maxWidth={440} maxHeight={230} />,
  play: async ({ canvasElement }) => checkSplit(canvasElement, mul20Asked),
};

const mul19Asked: AreaSpec = {
  kind: 'area-model',
  w: 48,
  h: 9,
  unknown: 'area',
  unit: 'none',
  split: { parts: [40, 8], scale: 'true', written: [0], asked: 1 },
};
/** MUL.19.t3's hint at the thinnest to-scale part (8 of 48): the "?" in the ones part. */
export const SplitToScaleAsked: Story = {
  render: () => <StimulusView spec={mul19Asked} maxWidth={440} maxHeight={230} />,
  play: async ({ canvasElement }) => checkSplit(canvasElement, mul19Asked),
};

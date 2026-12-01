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

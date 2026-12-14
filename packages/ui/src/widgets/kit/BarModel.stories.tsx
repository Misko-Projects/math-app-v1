import type { StimulusSpec } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { barHeight, pieceNeed, ROW_GAP } from './barModel';
import { StimulusView } from './StimulusView';

/**
 * The bar model (#17 slice 4d), as the story widget and the hint picture draw it: part–part–whole,
 * a comparison, and the two-step bars. Each story checks that the numerals are 32 px, no piece is
 * narrower than MIN_PIECE, the unknown is a "?" and the accessible name never states it.
 */

const meta = {
  title: 'Widgets/Kit/Bar model',
  parameters: { ui: { stage: 'centered' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

async function check(root: HTMLElement, unknown: number, pieces: number) {
  const bar = root.querySelector('.ni-bar') as HTMLElement;
  await expect(bar).toBeTruthy();
  const name = bar.getAttribute('aria-label') ?? '';
  await expect(name).not.toMatch(new RegExp(`\\b${unknown}\\b`));
  await expect(name).not.toMatch(/\b(add|subtract|plus|minus|take)\b/i);
  const ps = [...root.querySelectorAll<HTMLElement>('.ni-bar__piece')];
  await expect(ps).toHaveLength(pieces);
  for (const p of ps) {
    // Review #134: each piece is drawn at exactly its layout size (no shared numeral style grows it).
    const r = p.getBoundingClientRect();
    // #238: 48 px numerals (a two-step model 40), the bar as tall as they need.
    const px = Number.parseFloat(getComputedStyle(p).fontSize);
    await expect(Math.abs(r.height - barHeight(px))).toBeLessThanOrEqual(1);
    await expect(Math.abs(r.width - Number.parseFloat(p.style.width))).toBeLessThanOrEqual(1);
    await expect(p.getBoundingClientRect().width).toBeGreaterThanOrEqual(
      pieceNeed(p.textContent ?? '', px) - 1,
    );
    await expect(px).toBeGreaterThanOrEqual(40);
  }
  for (const w of root.querySelectorAll<HTMLElement>('.ni-bar__whole'))
    await expect(Number.parseFloat(getComputedStyle(w).fontSize)).toBeGreaterThanOrEqual(40);
  await expect(root.textContent ?? '').not.toMatch(new RegExp(`\\b${unknown}\\b`));
  await expect(within(root).getAllByText('?').length).toBeGreaterThanOrEqual(1);
}

const partWhole: StimulusSpec = { kind: 'bar-model', parts: [45, '?'], whole: 72 };
/** Part–part–whole with the unknown part: 45 and ? make 72 (? is 27). */
export const PartUnknown: Story = {
  render: () => <StimulusView spec={partWhole} maxWidth={360} />,
  play: async ({ canvasElement }) => check(canvasElement, 27, 2),
};

const total: StimulusSpec = { kind: 'bar-model', parts: [38, 25, 12], whole: '?' };
/** Three parts, the whole unknown (75). */
export const WholeUnknown: Story = {
  render: () => <StimulusView spec={total} maxWidth={360} />,
  play: async ({ canvasElement }) => check(canvasElement, 75, 3),
};

const compare: StimulusSpec = {
  kind: 'bar-model',
  parts: [45, '?'],
  whole: 72,
  compare: { bigger: 72, smaller: 45 },
};
/** A comparison: 72 and 45, how many more (27). */
export const Compare: Story = {
  render: () => <StimulusView spec={compare} maxWidth={360} />,
  play: async ({ canvasElement }) => {
    await check(canvasElement, 27, 3);
    const [big, , extra] = canvasElement.querySelectorAll<HTMLElement>('.ni-bar__piece');
    const b = big?.getBoundingClientRect();
    const e = extra?.getBoundingClientRect();
    await expect(Math.abs((b?.right ?? 0) - (e?.right ?? 0))).toBeLessThanOrEqual(2);
    // The rows do not overlap: the gap between them is ROW_GAP.
    await expect(Math.abs((e?.top ?? 0) - (b?.bottom ?? 0) - ROW_GAP)).toBeLessThanOrEqual(1);
  },
};

/**
 * In a hint card (HintPicture passes its title as the label), the name keeps the bar's structure
 * after the title (review #134).
 */
export const HintLabelKeepsStructure: Story = {
  render: () => <StimulusView spec={twoStep} maxWidth={420} label="A picture to help you" />,
  play: async ({ canvasElement }) => {
    const name = canvasElement.querySelector('.ni-bar')?.getAttribute('aria-label') ?? '';
    await expect(name).toMatch(/^A picture to help you: /);
    await expect(name).toContain('Bar 1');
    await expect(name).toContain('Bar 2');
    await expect(name).toContain('?');
    await expect(name).not.toMatch(/\b67\b/);
  },
};

const twoStep: StimulusSpec = {
  kind: 'bar-model',
  parts: [15, null],
  whole: 60,
  lower: { parts: [null, 22], whole: '?' },
};
/** Two steps: 60, 15 go, 22 come (67); the blank part is shared by both bars. */
export const TwoSteps: Story = {
  render: () => <StimulusView spec={twoStep} maxWidth={420} />,
  play: async ({ canvasElement }) => {
    await check(canvasElement, 67, 4);
    const blanks = [...canvasElement.querySelectorAll<HTMLElement>('[data-kind="first"]')];
    await expect(blanks).toHaveLength(2);
    const [a, b] = blanks.map((p) => p.getBoundingClientRect());
    await expect(Math.abs((a?.left ?? 0) - (b?.left ?? 9))).toBeLessThanOrEqual(1);
    await expect(Math.abs((a?.width ?? 0) - (b?.width ?? 9))).toBeLessThanOrEqual(1);
  },
};

// ---------- #17 slice 6f ----------

const groupsThenFind: StimulusSpec = {
  kind: 'bar-model',
  parts: [6, 6, 6, 6],
  whole: null,
  lower: { parts: [null, 7], whole: '?' },
};
/** MDA.20 ×+: 4 bags of 6, then 7 more (31): four equal parts feed the second bar. */
export const TwoStepsEqualGroups: Story = {
  render: () => <StimulusView spec={groupsThenFind} maxWidth={420} />,
  play: async ({ canvasElement }) => {
    await check(canvasElement, 31, 6);
    const tops = [...canvasElement.querySelectorAll<HTMLElement>('.ni-bar__piece')].slice(0, 4);
    const ws = tops.map((p) => p.getBoundingClientRect().width);
    await expect(Math.max(...ws) - Math.min(...ws)).toBeLessThanOrEqual(1);
  },
};

const findThenShare: StimulusSpec = {
  kind: 'bar-model',
  parts: [34, 14],
  whole: null,
  lower: { parts: ['?', '?', '?', '?', '?', '?'], whole: null },
};
/** MDA.20 +÷: 34 and 14 more, shared into 6 bags (8 each): six equal "?" parts. */
export const TwoStepsShareSix: Story = {
  render: () => <StimulusView spec={findThenShare} maxWidth={420} />,
  play: async ({ canvasElement }) => check(canvasElement, 8, 8),
};

const letterPart: StimulusSpec = { kind: 'bar-model', parts: [6, '?'], whole: 15, letter: 'n' };
/** ALG.08: 6 and n make 15 (n is 9): the unknown piece shows and is named by its letter. */
export const LetterUnknown: Story = {
  render: () => <StimulusView spec={letterPart} maxWidth={360} />,
  play: async ({ canvasElement }) => {
    const unknown = canvasElement.querySelector<HTMLElement>('[data-kind="unknown"]');
    await expect(unknown).toHaveTextContent('n');
    const name = canvasElement.querySelector('.ni-bar')?.getAttribute('aria-label') ?? '';
    await expect(name).toContain('n');
    await expect(name).not.toMatch(/\b9\b/);
    await expect(canvasElement.textContent ?? '').not.toContain('?');
  },
};

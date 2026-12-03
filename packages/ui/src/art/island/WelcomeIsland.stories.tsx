import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { FeltRowboat, WelcomeIsland } from './WelcomeIsland';

/**
 * The felt island behind Welcome, "Who is playing?" and the guide chooser (slice 7), full screen as
 * those screens draw it (xMidYMax slice). Check it at 960 × 600 and 1280 × 800.
 */
const meta = {
  title: 'Art Gallery/Island/Welcome island',
  component: WelcomeIsland,
  parameters: { layout: 'fullscreen' },
  args: { title: 'A sunny little island with palm trees and friendly shore critters.' },
  render: (args) => (
    <div style={{ position: 'fixed', inset: 0 }}>
      <WelcomeIsland {...args} className="absolute inset-0 size-full" />
    </div>
  ),
} satisfies Meta<typeof WelcomeIsland>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The scene: the home's sky, sea and land, a felt hut, palms, shore sprites, a pier and a boat. */
export const Scene: Story = {
  play: async ({ canvasElement }) => {
    const svg = canvasElement.querySelector('svg[data-scene="welcome"]') as SVGSVGElement;
    await expect(svg.getAttribute('role')).toBe('img');
    await expect(svg.querySelectorAll('[data-sprite]').length).toBe(3);
    // The hut is at its appliqué tier: its wall carries the scene's felt grain.
    const hut = svg.querySelector('[data-building="driftwood-hut"]') as SVGGElement;
    await expect(hut.querySelector('rect[fill^="url(#welcome-grain-"]')).toBeTruthy();
    // No ink outline and no gradient: felt pieces only.
    await expect(svg.querySelectorAll('linearGradient, radialGradient').length).toBe(0);
  },
};

/** The rowboat on its own (the placement adventure's beach, #26): felt only, decorative. */
export const Rowboat: Story = {
  render: () => (
    <div style={{ padding: 40, background: 'var(--color-sea)' }}>
      <FeltRowboat width={160} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const svg = canvasElement.querySelector('svg') as SVGSVGElement;
    await expect(svg.getAttribute('aria-hidden')).toBe('true');
    await expect(svg.getBoundingClientRect().width).toBe(160);
    await expect(svg.querySelectorAll('linearGradient, radialGradient').length).toBe(0);
  },
};

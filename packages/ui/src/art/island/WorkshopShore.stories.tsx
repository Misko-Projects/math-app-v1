import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { SunsetShore } from './SunsetShore';
import { ShoreSky } from './WorkshopShore';

/**
 * Felt slice 8: the workshop shore (sky and sand behind the play screen, the sun and one cloud on
 * its summary and break) and the wind-down sunset. Each is shown at 960 × 600 and 1280 × 800 (the sunset also in portrait, 800 × 1280).
 */
const meta = {
  title: 'Art Gallery/Island/Workshop shore and sunset',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** A play frame's shore at a fixed size: sky, a mat where the widget goes, the sand under it. */
function Shore({ w, h, full }: { w: number; h: number; full?: boolean }) {
  return (
    <div
      className="ni-shore relative isolate grid gap-3 overflow-clip px-6 pt-4 pb-4"
      style={{ width: w, height: h, gridTemplateRows: 'auto minmax(0,1fr) auto' }}
      data-testid="shore"
    >
      <header className="min-h-24" />
      <div className="relative grid min-h-0 grid-rows-[minmax(0,1fr)]">
        <div aria-hidden="true" className="ni-shore__sand" />
        <main className="ni-mat relative rounded-card border-[3px] border-sand-deep" />
      </div>
      <footer className="flex min-h-7 items-center justify-center gap-2">
        <span className="ni-bead" data-done="true" />
        <span className="ni-bead" />
        <span className="ni-bead" />
      </footer>
      {full ? <ShoreSky className="pointer-events-none absolute top-4 right-8" /> : null}
    </div>
  );
}

const quietPlay: Story['play'] = async ({ canvasElement }) => {
  const shore = canvasElement.querySelector('[data-testid="shore"]') as HTMLElement;
  // Two bands only: no sea layer, and nothing drawn on a question screen but sky and sand.
  await expect(shore.querySelector('.ni-shore__sea')).toBeNull();
  await expect(shore.querySelectorAll('svg').length).toBe(0);
  // The sand's edge starts behind the mat, never along its bottom edge.
  const mat = shore.querySelector('main') as HTMLElement;
  const sand = shore.querySelector('.ni-shore__sand') as HTMLElement;
  await expect(sand.getBoundingClientRect().top).toBeLessThan(mat.getBoundingClientRect().bottom);
};

export const Question960: Story = { render: () => <Shore w={960} h={600} />, play: quietPlay };
export const Question1280: Story = { render: () => <Shore w={1280} h={800} />, play: quietPlay };

const fullPlay: Story['play'] = async ({ canvasElement }) => {
  const sky = canvasElement.querySelector('svg.ni-felt-scene') as SVGSVGElement;
  await expect(sky.querySelectorAll('[data-part="sun"]').length).toBe(1);
  // Still: no idle loop anywhere on the shore.
  await expect(canvasElement.querySelectorAll('.motion-loop').length).toBe(0);
};

export const Summary960: Story = {
  render: () => <Shore w={960} h={600} full />,
  play: fullPlay,
};
export const Summary1280: Story = {
  render: () => <Shore w={1280} h={800} full />,
  play: fullPlay,
};

function Sunset({ w, h }: { w: number; h: number }) {
  return (
    <div style={{ position: 'relative', width: w, height: h, overflow: 'hidden' }}>
      <SunsetShore
        className="absolute inset-0 size-full"
        title="The sun sets over the sea behind the island."
      />
    </div>
  );
}

const sunsetPlay: Story['play'] = async ({ canvasElement }) => {
  const svg = canvasElement.querySelector('svg[data-scene="sunset"]') as SVGSVGElement;
  await expect(svg.getAttribute('role')).toBe('img');
  await expect(svg.getAttribute('data-lighting')).toBe('sunset');
  // Felt only: no gradients and no dark outlines, the felt sea and the far island's palm.
  await expect(svg.querySelectorAll('linearGradient, radialGradient').length).toBe(0);
  await expect(svg.querySelectorAll('[data-part="far-island"]').length).toBe(1);
  await expect(svg.querySelectorAll('[data-part="setting-sun"]').length).toBe(1);
  // The sun (with its halo) is whole on screen at every shape of screen, portrait included.
  const box = (svg.parentElement as HTMLElement).getBoundingClientRect();
  const sun = (
    svg.querySelector('[data-part="setting-sun"] circle') as SVGCircleElement
  ).getBoundingClientRect();
  await expect(sun.left).toBeGreaterThanOrEqual(box.left);
  await expect(sun.right).toBeLessThanOrEqual(box.right);
  await expect(sun.top).toBeGreaterThanOrEqual(box.top);
  // Every star is whole on screen (16:9 crops the sky's top; slice 9), above the warm band.
  const glowTop = (
    svg.querySelector('[data-part="glow"]') as SVGPathElement
  ).getBoundingClientRect().top;
  for (const star of svg.querySelectorAll('[data-part="star"]')) {
    const s = star.getBoundingClientRect();
    await expect(s.top).toBeGreaterThanOrEqual(box.top);
    await expect(s.left).toBeGreaterThanOrEqual(box.left);
    await expect(s.right).toBeLessThanOrEqual(box.right);
    await expect(s.bottom).toBeLessThan(glowTop);
  }
  // One continuous seam between the two sky bands: a single straight line at one height.
  const seam = svg.querySelector('[data-part="seam"]') as SVGPathElement;
  await expect(seam.getAttribute('d')).toMatch(/^M-?[\d.]+ ([\d.]+)H[\d.]+$/);
  await expect(seam.getBoundingClientRect().height).toBeLessThan(4);
};

export const Sunset960: Story = { render: () => <Sunset w={960} h={600} />, play: sunsetPlay };
export const Sunset1280: Story = { render: () => <Sunset w={1280} h={800} />, play: sunsetPlay };
/** 16:9 screens crop the top of the sky: the stars move down with what is shown (slice 9). */
export const Sunset16x9: Story = { render: () => <Sunset w={1280} h={720} />, play: sunsetPlay };
export const Sunset960x540: Story = { render: () => <Sunset w={960} h={540} />, play: sunsetPlay };
export const SunsetPortrait: Story = {
  render: () => <Sunset w={800} h={1280} />,
  play: sunsetPlay,
};

/** Reduced motion: the sun does not sink; it fades in where it rests (06 §7). */
export const SunsetReducedMotion: Story = {
  render: () => (
    <div data-reduced-motion="true">
      <Sunset w={960} h={600} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const sun = canvasElement.querySelector('[data-part="setting-sun"]') as SVGGElement;
    await expect(getComputedStyle(sun).animationName).toBe('ni-fade-in');
  },
};

/** Normal motion: the sun sinks once into place. */
export const SunsetMotion: Story = {
  render: () => <Sunset w={960} h={600} />,
  play: async ({ canvasElement }) => {
    const sun = canvasElement.querySelector('[data-part="setting-sun"]') as SVGGElement;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      await expect(getComputedStyle(sun).animationName).toBe('ni-sunset');
  },
};

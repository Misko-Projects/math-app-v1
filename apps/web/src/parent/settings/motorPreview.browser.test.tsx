// The try-it area in Parent Settings (06 §7, #270), laid out in Chromium: it previews the snap
// distance it names, so for every choice the whole dashed line is inside the area at its real
// size, the pebble starts outside it, and nothing runs off sideways. Measured at the area's full
// 480 px and in the wider column the tablet's portrait panel gives it (690 px). A pebble put in
// the ring is drawn at its resting size.

import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import '@/styles.css';
import { MotorPreview, PREVIEW_RING } from './MotorPreview';

const CHOICES = [24, 48, 72, 96, 120];

let root: Root | null = null;
let host: HTMLDivElement | null = null;

// The portrait tablet (P-tab), the narrowest supported viewport.
beforeAll(async () => {
  await page.viewport(800, 1280);
});

afterEach(() => {
  root?.unmount();
  host?.remove();
  root = null;
  host = null;
});

function show(width: number, snapRadiusPx: number, tapOnly = false) {
  if (!host) {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  }
  host.style.width = `${width}px`;
  flushSync(() =>
    root?.render(<MotorPreview childName="Ben" tapOnly={tapOnly} snapRadiusPx={snapRadiusPx} />),
  );
}

const box = (testId: string) =>
  (document.querySelector(`[data-testid="${testId}"]`) as HTMLElement).getBoundingClientRect();
const area = () => document.querySelector('[data-snap]') as HTMLElement;

describe('the try-it area shows the whole snap distance it previews', () => {
  for (const width of [480, 690]) {
    it(`every choice, in a ${width} px column`, () => {
      for (const r of CHOICES) {
        show(width, r);
        const a = area().getBoundingClientRect();
        const reach = box('motor-preview-reach');
        const ring = box('motor-preview-ring');
        const pebble = box('motor-preview-pebble');
        const at = `${r} px`;
        // Real size: the ring's box grown by the distance on every side.
        expect(reach.width, at).toBeCloseTo(PREVIEW_RING + 2 * r, 0);
        expect(reach.height, at).toBeCloseTo(PREVIEW_RING + 2 * r, 0);
        expect(ring.left - reach.left, at).toBeCloseTo(r, 0);
        expect(ring.top - reach.top, at).toBeCloseTo(r, 0);
        // All of it inside the area: nothing clipped.
        expect(reach.left, at).toBeGreaterThanOrEqual(a.left);
        expect(reach.right, at).toBeLessThanOrEqual(a.right);
        expect(reach.top, at).toBeGreaterThanOrEqual(a.top);
        expect(reach.bottom, at).toBeLessThanOrEqual(a.bottom);
        // The pebble starts inside the area and outside the dashed line.
        expect(pebble.left, at).toBeGreaterThanOrEqual(a.left);
        expect(pebble.right, at).toBeLessThan(reach.left);
        // No sideways scroll anywhere in the group.
        expect(area().scrollWidth, at).toBeLessThanOrEqual(area().clientWidth);
        expect(document.documentElement.scrollWidth, at).toBeLessThanOrEqual(
          document.documentElement.clientWidth,
        );
      }
    });
  }

  it('tap only keeps the same room, with no dashed line', () => {
    show(480, 72);
    const dragging = area().getBoundingClientRect().height;
    show(480, 72, true);
    expect(document.querySelector('[data-testid="motor-preview-reach"]')).toBeNull();
    expect(area().getBoundingClientRect().height).toBe(dragging);
  });

  it('a pebble put in the ring is drawn at its resting size', () => {
    show(480, 48, true);
    const resting = box('motor-preview-pebble');
    flushSync(() =>
      (document.querySelector('[data-testid="motor-preview-pebble"]') as HTMLElement).click(),
    );
    flushSync(() =>
      (document.querySelector('[data-testid="motor-preview-ring"]') as HTMLElement).click(),
    );
    const placed = box('motor-preview-placed');
    expect(placed.width).toBeCloseTo(resting.width, 0);
    expect(placed.height).toBeCloseTo(resting.height, 0);
    const ring = box('motor-preview-ring');
    expect(placed.left).toBeGreaterThanOrEqual(ring.left);
    expect(placed.right).toBeLessThanOrEqual(ring.right);
  });
});

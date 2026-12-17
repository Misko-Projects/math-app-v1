// The try-it area in Parent Settings (06 §7, #270), laid out in Chromium: for every snap distance
// the whole dashed line is inside the area, the pebble starts outside it (far enough that a short
// slip of the finger does not land it), and nothing runs off sideways. Measured in the column the
// parent area gives it at 320 CSS px (258 px, the reflow width), at 390 CSS px (328 px), at the
// area's full 480 px and in the tablet's wider portrait column (690 px, capped at 480). Where the
// row fits, everything is drawn at its real size; where only the stacked layout fits, too; where
// not even that fits, the distance is drawn smaller, the area says so, and the pebble snaps to the
// line as drawn. A pebble put in the ring is drawn at its resting size.

import { distanceToRect } from '@number-island/ui';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import '@/styles.css';
import { MotorPreview, PREVIEW_PAD, PREVIEW_PEBBLE, PREVIEW_RING } from './MotorPreview';
import { MOTOR_PREVIEW } from './model';

const CHOICES = [24, 48, 72, 96, 120];
/** The area's widths: the parent column at 320 and 390 CSS px, the area's widest, a wider column. */
const WIDTHS = [258, 328, 480, 690];

let root: Root | null = null;
let host: HTMLDivElement | null = null;

// The portrait tablet (P-tab), the narrowest supported play viewport; the narrow parent columns
// are hosts of their own width inside it.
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

const el = (testId: string) => document.querySelector(`[data-testid="${testId}"]`) as HTMLElement;
const box = (testId: string) => el(testId).getBoundingClientRect();
const area = () => document.querySelector('[data-snap]') as HTMLElement;
const drawn = () => Number(area().dataset.drawnSnap);
const centre = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

describe('the try-it area shows the whole snap distance it previews', () => {
  for (const width of WIDTHS) {
    it(`every choice, in a ${width} px column`, () => {
      for (const r of CHOICES) {
        show(width, r);
        const a = area().getBoundingClientRect();
        const reach = box('motor-preview-reach');
        const ring = box('motor-preview-ring');
        const pebble = box('motor-preview-pebble');
        const d = drawn();
        const at = `${r} px in ${width} px`;
        // Real size wherever the dashed line fits with room on both sides; never more than real.
        const fits = a.width >= PREVIEW_RING + 2 * r + 2 * PREVIEW_PAD;
        expect(d, at).toBe(fits ? r : Math.floor((a.width - 2 * PREVIEW_PAD - PREVIEW_RING) / 2));
        expect(el('motor-preview-smaller') !== null, at).toBe(!fits);
        // The dashed line is the ring's box grown by the drawn distance on every side.
        expect(reach.width, at).toBeCloseTo(PREVIEW_RING + 2 * d, 0);
        expect(reach.height, at).toBeCloseTo(PREVIEW_RING + 2 * d, 0);
        expect(ring.left - reach.left, at).toBeCloseTo(d, 0);
        expect(ring.top - reach.top, at).toBeCloseTo(d, 0);
        // All of it inside the area: nothing clipped.
        expect(reach.left, at).toBeGreaterThanOrEqual(a.left);
        expect(reach.right, at).toBeLessThanOrEqual(a.right);
        expect(reach.top, at).toBeGreaterThanOrEqual(a.top);
        expect(reach.bottom, at).toBeLessThanOrEqual(a.bottom);
        // The pebble starts inside the area, clear of the dashed line, and a short slip toward
        // the ring (half the pebble) still leaves its centre out of reach.
        expect(pebble.left, at).toBeGreaterThanOrEqual(a.left);
        expect(pebble.right, at).toBeLessThanOrEqual(a.right);
        const clear = pebble.right < reach.left || pebble.bottom < reach.top;
        expect(clear, at).toBe(true);
        expect(distanceToRect(centre(pebble), ring) - d, at).toBeGreaterThan(PREVIEW_PEBBLE / 2);
        // No sideways scroll anywhere in the group.
        expect(area().scrollWidth, at).toBeLessThanOrEqual(area().clientWidth);
        expect(document.documentElement.scrollWidth, at).toBeLessThanOrEqual(
          document.documentElement.clientWidth,
        );
      }
    });
  }

  it('tap only keeps the same room, with no dashed line', () => {
    for (const width of WIDTHS) {
      show(width, 72);
      const dragging = area().getBoundingClientRect().height;
      show(width, 72, true);
      expect(document.querySelector('[data-testid="motor-preview-reach"]')).toBeNull();
      expect(el('motor-preview-smaller')).toBeNull();
      expect(area().getBoundingClientRect().height).toBe(dragging);
    }
  });

  it('a pebble put in the ring is drawn at its resting size', () => {
    show(480, 48, true);
    const resting = box('motor-preview-pebble');
    flushSync(() => el('motor-preview-pebble').click());
    flushSync(() => el('motor-preview-ring').click());
    const placed = box('motor-preview-placed');
    expect(placed.width).toBeCloseTo(resting.width, 0);
    expect(placed.height).toBeCloseTo(resting.height, 0);
    const ring = box('motor-preview-ring');
    expect(placed.left).toBeGreaterThanOrEqual(ring.left);
    expect(placed.right).toBeLessThanOrEqual(ring.right);
  });
});

/** Presses the pebble at its centre, moves by (dx, dy) in steps and lets go. */
async function dragPebble(dx: number, dy: number) {
  const start = centre(box('motor-preview-pebble'));
  const at = (x: number, y: number) => ({
    bubbles: true,
    pointerId: 270,
    pointerType: 'touch',
    isPrimary: true,
    clientX: x,
    clientY: y,
  });
  el('motor-preview-pebble').dispatchEvent(new PointerEvent('pointerdown', at(start.x, start.y)));
  for (let i = 1; i <= 4; i += 1) {
    window.dispatchEvent(
      new PointerEvent('pointermove', at(start.x + (dx * i) / 4, start.y + (dy * i) / 4)),
    );
  }
  window.dispatchEvent(new PointerEvent('pointerup', at(start.x + dx, start.y + dy)));
  await new Promise((done) => setTimeout(done, 0));
}

const said = () =>
  (document.querySelector('[data-testid="motor-preview"] [role="status"]') as HTMLElement)
    .textContent;

describe('dragging in the try-it area', () => {
  it('a short slip toward the ring at 390 CSS px returns the pebble (Farthest)', async () => {
    show(328, 120);
    const pebble = centre(box('motor-preview-pebble'));
    const ring = centre(box('motor-preview-ring'));
    const len = Math.hypot(ring.x - pebble.x, ring.y - pebble.y);
    await dragPebble((12 * (ring.x - pebble.x)) / len, (12 * (ring.y - pebble.y)) / len);
    expect(said()).toBe(MOTOR_PREVIEW.missed);
    expect(el('motor-preview-placed')).toBeNull();
  });

  for (const width of [258, 480]) {
    it(`snaps to the line as drawn, in a ${width} px column (Farthest)`, async () => {
      show(width, 120);
      const d = drawn();
      // Above the ring, just inside and just outside the drawn line.
      for (const [gap, lands] of [
        [d + 4, false],
        [d - 4, true],
      ] as const) {
        const pebble = centre(box('motor-preview-pebble'));
        const ring = box('motor-preview-ring');
        const to = { x: ring.left + ring.width / 2, y: ring.top - gap };
        await dragPebble(to.x - pebble.x, to.y - pebble.y);
        expect(el('motor-preview-placed') !== null, `${gap} px above`).toBe(lands);
        expect(said()).toBe(lands ? MOTOR_PREVIEW.landedDrag : MOTOR_PREVIEW.missed);
        // Let the mis-dropped pebble finish going home before the next press.
        await new Promise((done) => setTimeout(done, 600));
      }
    });
  }
});

// The home's festival sign (#36): the weekly event's picture is centred in its box. For every
// weekly event in the game data (each festival's first reward piece, and Storm Watch's cloud), at
// the sign's two sizes (70 px with captions, 76 px in kindergarten), what the picture draws (its
// ink: every painted shape's box grown by half its stroke) is centred on the box within 1 px and
// fills at least 70 % of it on its longer side. Runs with the other fit checks (`web-fit`).

import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { EventPicture } from './EventPicture';

/** The weekly events (packages/content/game/progression.yaml): kind and first reward piece. */
const EVENTS = [
  { id: 'lantern-night', kind: 'festival', art: 'decor/lantern-string' },
  { id: 'storm-watch', kind: 'storm-watch', art: 'decor/rainbow-arch' },
  { id: 'shell-parade', kind: 'festival', art: 'decor/shell-chime' },
  { id: 'drum-dance', kind: 'festival', art: 'decor/festival-drum' },
] as const;

function measure(root: HTMLElement) {
  const box = root.firstElementChild?.getBoundingClientRect();
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const n of root.querySelectorAll<SVGGraphicsElement>(
    'path, ellipse, circle, rect, polygon, polyline, line',
  )) {
    if (n.closest('defs, clipPath, mask, pattern')) continue;
    const r = n.getBoundingClientRect();
    if (r.width <= 0 && r.height <= 0) continue;
    const style = getComputedStyle(n);
    if (style.visibility === 'hidden' || style.display === 'none') continue;
    const fill = style.fill !== 'none' && style.fill !== '';
    const stroked = style.stroke !== 'none' && style.stroke !== '';
    if (!fill && !stroked) continue;
    const m = stroked ? n.getScreenCTM() : null;
    const half = stroked
      ? ((Number.parseFloat(style.strokeWidth) || 0) / 2) * (m ? Math.hypot(m.a, m.b) : 1)
      : 0;
    left = Math.min(left, r.left - half);
    top = Math.min(top, r.top - half);
    right = Math.max(right, r.right + half);
    bottom = Math.max(bottom, r.bottom + half);
  }
  if (!box || !Number.isFinite(left)) return null;
  return {
    fill: Math.max((right - left) / box.width, (bottom - top) / box.height),
    dx: (left + right) / 2 - (box.left + box.right) / 2,
    dy: (top + bottom) / 2 - (box.top + box.bottom) / 2,
  };
}

describe('the festival sign picture (#36)', () => {
  for (const ev of EVENTS) {
    for (const size of [70, 76]) {
      it(`${ev.id} at ${size} px is centred and fills its box`, () => {
        const host = document.createElement('div');
        host.style.cssText = 'position:fixed;left:40px;top:40px';
        document.body.append(host);
        const root = createRoot(host);
        flushSync(() =>
          root.render(<EventPicture festival={{ kind: ev.kind }} art={ev.art} size={size} />),
        );
        const m = measure(host);
        root.unmount();
        host.remove();
        expect(m).not.toBeNull();
        if (!m) return;
        expect
          .soft(Math.abs(m.dx), `${ev.id} ${size}: ${m.dx.toFixed(2)} px across`)
          .toBeLessThanOrEqual(1);
        expect
          .soft(Math.abs(m.dy), `${ev.id} ${size}: ${m.dy.toFixed(2)} px down`)
          .toBeLessThanOrEqual(1);
        expect(m.fill, `${ev.id} ${size}: fill`).toBeGreaterThanOrEqual(0.7);
      });
    }
  }
});

import type { CSSProperties } from 'react';

/** Where the corner guide stands: its inline style, and `k`, its scale of the full 104 px. */
export type GuideSpot = CSSProperties & { k: number };

const CONTROLS =
  'button,[role="button"],[role="slider"],input,select,a[href],[draggable="true"],.ni-draggable';

/**
 * Places the corner guide `el` (drawn at its full size over the bottom-left corner of its
 * parent, the stage's box) where it covers no control: there when that is 4 px clear of every
 * control's box; otherwise the first place that is, smaller in the same corner (down to 55%),
 * then the bottom-right corner, then standing under the stage; with none it is not drawn. A
 * feedback line can make the header taller and the widget lay itself out again, so it looks again
 * a frame after the stage's box changes. Loaded with the first feedback (kept out of the initial
 * bundle). Returns the cleanup.
 */
export function guideSpot(el: HTMLElement, set: (spot: GuideSpot) => void): () => void {
  const parent = el.parentElement;
  if (!parent) return () => {};
  const [w, h] = [el.offsetWidth, el.offsetHeight];
  const place = () => {
    const area = parent.getBoundingClientRect();
    const boxes = [...document.querySelectorAll(CONTROLS)]
      .filter((c) => !el.contains(c) && !c.closest('[aria-hidden="true"],[inert]'))
      .map((c) => c.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0);
    for (const [right, below, k] of [
      ...[false, true].flatMap((r) => [1, 0.85, 0.7, 0.55].map((s) => [r, false, s] as const)),
      [false, true, Math.min(1, (innerHeight - area.bottom - 8) / h)] as const,
    ]) {
      const left = right ? area.right + 14 - w * k : area.left - 14;
      const bottom = below ? area.bottom + 4 + h * k : area.bottom + 18;
      if (
        k >= 0.5 &&
        boxes.every(
          (r) =>
            r.right + 4 <= left ||
            r.left - 4 >= left + w * k ||
            r.bottom + 4 <= bottom - h * k ||
            r.top - 4 >= bottom,
        )
      ) {
        set({ k, left: left - area.left, right: 'auto', bottom: area.bottom - bottom });
        return;
      }
    }
    set({ k: 1, display: 'none' });
  };
  place();
  if (typeof ResizeObserver === 'undefined') return () => {};
  let frame = 0;
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(place);
  });
  ro.observe(parent);
  return () => {
    ro.disconnect();
    cancelAnimationFrame(frame);
  };
}

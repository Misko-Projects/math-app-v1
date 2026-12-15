// A drawing as large as its box allows, and no larger (#25 book): the SVG's viewBox is cropped to
// what it actually draws (its geometry, plus a margin for strokes and an idle bob), then scaled to
// fit the box whole and centred. A wide, low building (the Ten-Boat Dock) and a tall one (the
// Clock Tower) both fill their box instead of floating small inside their design box. The box is
// the caller's: the drawing never leaves it.

import { type ReactNode, useLayoutEffect, useRef } from 'react';

/** Margin round the geometry, as a share of its larger side (strokes, the felt edge, the bob). */
const MARGIN = 0.045;

export function InkFit({
  children,
  className,
  fitKey,
}: {
  children: ReactNode;
  className?: string;
  /** Re-crop when this changes (another drawing in the same box). */
  fitKey: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: fitKey names the drawing to crop
  useLayoutEffect(() => {
    const span = box.current;
    const svg = span?.querySelector('svg');
    if (!span || !svg || typeof svg.getBBox !== 'function') return;
    /** Crops the viewBox to the drawing; false while it is not laid out (no geometry yet). */
    const fit = () => {
      let b: DOMRect;
      try {
        b = svg.getBBox();
      } catch {
        return false;
      }
      if (b.width <= 0 || b.height <= 0) return false;
      const m = MARGIN * Math.max(b.width, b.height);
      svg.setAttribute('viewBox', `${b.x - m} ${b.y - m} ${b.width + 2 * m} ${b.height + 2 * m}`);
      svg.setAttribute('width', '100%');
      svg.setAttribute('height', '100%');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.style.height = '100%';
      svg.style.width = '100%';
      svg.style.overflow = 'hidden';
      svg.dataset.inkFit = '';
      return true;
    };
    if (fit() || typeof ResizeObserver === 'undefined') return;
    // Drawn before its sheet is shown (a Build sheet's first page, #36): fitted once laid out.
    const ro = new ResizeObserver(() => {
      if (fit()) ro.disconnect();
    });
    ro.observe(span);
    return () => ro.disconnect();
  }, [fitKey]);
  return (
    <span
      ref={box}
      className={['flex items-center justify-center', className].filter(Boolean).join(' ')}
    >
      {children}
    </span>
  );
}

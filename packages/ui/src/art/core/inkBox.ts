/**
 * What an SVG picture really draws, on the screen: the union of its shapes' boxes, each grown by
 * half its stroke (a shape's box leaves its stroke out). Art may draw past its own box (the kit's
 * thin decor pieces do), so a picture that must fit a place is measured with this. Null when
 * nothing is drawn (or nothing is laid out, as in a test DOM without layout). Shapes inside `skip`
 * (a selector) are left out: `.art-glint`, a twinkle that fades in and out.
 */
export function inkBox(
  root: Element,
  skip?: string,
): { left: number; top: number; right: number; bottom: number } | null {
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const n of root.querySelectorAll<SVGGraphicsElement>(
    'path, ellipse, circle, rect, polygon, polyline, line',
  )) {
    if (skip && n.closest(skip)) continue;
    const r = n.getBoundingClientRect();
    if (r.width <= 0 && r.height <= 0) continue;
    const style = getComputedStyle(n);
    const stroked = style.stroke !== 'none' && style.stroke !== '';
    const m = stroked ? n.getScreenCTM?.() : null;
    const half = stroked
      ? ((Number.parseFloat(style.strokeWidth) || 0) / 2) * (m ? Math.hypot(m.a, m.b) : 1)
      : 0;
    left = Math.min(left, r.left - half);
    top = Math.min(top, r.top - half);
    right = Math.max(right, r.right + half);
    bottom = Math.max(bottom, r.bottom + half);
  }
  return Number.isFinite(left) ? { left, top, right, bottom } : null;
}

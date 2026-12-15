// What a control's picture draws, measured in the browser (#36): its ink (every painted shape's
// box, grown by half its stroke, as `inkBox` in the kit and e2e/tests/icon-centring.spec.ts)
// against the picture's own box. A picture on a control fills at least 70 % of its box on its
// longer side and its ink is centred in the box within 1 px, at the size the child sees.

export interface PictureInk {
  /** The picture's box (its svg) and its ink, in CSS px. */
  box: { width: number; height: number };
  ink: { width: number; height: number };
  /** The ink's longer side over the box's matching side (the larger of the two shares). */
  fill: number;
  /** How far the ink's centre is from the box's centre, the larger of x and y, in px. */
  offset: number;
}

/** Measures one svg as drawn now. Null when it draws nothing. */
export function measurePicture(svg: SVGSVGElement): PictureInk | null {
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const n of svg.querySelectorAll<SVGGraphicsElement>(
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
  if (!Number.isFinite(left)) return null;
  const b = svg.getBoundingClientRect();
  const ink = { width: right - left, height: bottom - top };
  return {
    box: { width: b.width, height: b.height },
    ink,
    fill: Math.max(ink.width / b.width, ink.height / b.height),
    offset: Math.max(
      Math.abs((left + right) / 2 - (b.left + b.right) / 2),
      Math.abs((top + bottom) / 2 - (b.top + b.bottom) / 2),
    ),
  };
}

/** The pictures under `root` that break the rule, one line each (empty when all keep it). */
export function picturesOffRule(
  pictures: readonly { name: string; svg: SVGSVGElement | null }[],
  minFill = 0.7,
  maxOffset = 1,
): string[] {
  const wrong: string[] = [];
  for (const { name, svg } of pictures) {
    const m = svg ? measurePicture(svg) : null;
    if (!m) {
      wrong.push(`${name}: no picture`);
      continue;
    }
    const at = `${m.box.width.toFixed(0)} px`;
    if (m.fill < minFill) wrong.push(`${name} at ${at}: fills ${(m.fill * 100).toFixed(0)} %`);
    if (m.offset > maxOffset) wrong.push(`${name} at ${at}: ${m.offset.toFixed(1)} px off centre`);
  }
  return wrong;
}

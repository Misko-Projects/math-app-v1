// What a control's picture draws, measured in the browser (#36): its ink (every painted shape's
// box, grown by half its stroke, as `inkBox` in the kit and e2e/tests/icon-centring.spec.ts)
// against the picture's own box. A picture on a control fills at least 70 % of its box on its
// longer side, its ink is centred in the box within 1 px and lies wholly inside the box (nothing
// painted is cut off at its edge), at the size the child sees; where a rule asks for it, no line it
// draws is thinner than 2.5 px.

export interface PictureInk {
  /** The picture's box (its svg) and its ink, in CSS px. */
  box: { width: number; height: number };
  ink: { width: number; height: number };
  /** The ink's longer side over the box's matching side (the larger of the two shares). */
  fill: number;
  /** How far the ink's centre is from the box's centre, the larger of x and y, in px. */
  offset: number;
  /** How far the ink reaches past the box on its worst side, in px (0 or less: wholly inside). */
  overflow: number;
  /**
   * The thinnest line drawn, in CSS px: a stroke's width, or half of it for a felt edge (a stroke
   * painted under its own fill, `paint-order: stroke`, shows only its outer half). Null when the
   * picture strokes nothing.
   */
  thinnest: number | null;
}

/**
 * One shape's outline box on screen. A rotated shape's client rect is the box of its rotated box,
 * corners it never paints included, so its outline is walked instead and each point mapped to the
 * screen (#36: the fraction cut's tilted paintbrush).
 */
function outlineBox(n: SVGGraphicsElement): {
  left: number;
  top: number;
  right: number;
  bottom: number;
} {
  const r = n.getBoundingClientRect();
  const m = n.getScreenCTM();
  if (!m || (Math.abs(m.b) < 1e-9 && Math.abs(m.c) < 1e-9) || !(n instanceof SVGGeometryElement)) {
    return r;
  }
  const length = n.getTotalLength();
  if (!(length > 0)) return r;
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  const steps = 600;
  for (let i = 0; i <= steps; i++) {
    const p = n.getPointAtLength((length * i) / steps);
    const x = m.a * p.x + m.c * p.y + m.e;
    const y = m.b * p.x + m.d * p.y + m.f;
    box.left = Math.min(box.left, x);
    box.top = Math.min(box.top, y);
    box.right = Math.max(box.right, x);
    box.bottom = Math.max(box.bottom, y);
  }
  return box;
}

/** Measures one svg as drawn now. Null when it draws nothing. */
export function measurePicture(svg: SVGSVGElement): PictureInk | null {
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  let thinnest = Number.POSITIVE_INFINITY;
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
    // A non-scaling stroke is drawn at its own width in CSS px, whatever the svg's scale.
    const m = stroked && style.vectorEffect !== 'non-scaling-stroke' ? n.getScreenCTM() : null;
    const width = stroked
      ? (Number.parseFloat(style.strokeWidth) || 0) * (m ? Math.hypot(m.a, m.b) : 1)
      : 0;
    if (width > 0) {
      const under = fill && style.paintOrder.startsWith('stroke');
      thinnest = Math.min(thinnest, under ? width / 2 : width);
    }
    const o = outlineBox(n);
    left = Math.min(left, o.left - width / 2);
    top = Math.min(top, o.top - width / 2);
    right = Math.max(right, o.right + width / 2);
    bottom = Math.max(bottom, o.bottom + width / 2);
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
    overflow: Math.max(b.left - left, b.top - top, right - b.right, bottom - b.bottom),
    thinnest: Number.isFinite(thinnest) ? thinnest : null,
  };
}

/** A picture to measure, with the rules it keeps (defaults: fill 70 %, offset 1 px, no stroke rule). */
export interface MeasuredPicture {
  name: string;
  svg: SVGSVGElement | null;
  minFill?: number;
  /** The thinnest line it may draw, in px (none: not checked). */
  minStroke?: number;
}

/** The pictures under `root` that break the rule, one line each (empty when all keep it). */
export function picturesOffRule(
  pictures: readonly MeasuredPicture[],
  minFill = 0.7,
  maxOffset = 1,
): string[] {
  const wrong: string[] = [];
  for (const { name, svg, ...rule } of pictures) {
    const m = svg ? measurePicture(svg) : null;
    if (!m) {
      wrong.push(`${name}: no picture`);
      continue;
    }
    const at = `${m.box.width.toFixed(0)} px`;
    if (m.fill < (rule.minFill ?? minFill))
      wrong.push(`${name} at ${at}: fills ${(m.fill * 100).toFixed(0)} %`);
    if (m.offset > maxOffset) wrong.push(`${name} at ${at}: ${m.offset.toFixed(1)} px off centre`);
    // A painted edge past the box is clipped there; 0.05 px absorbs rounding, never a cut edge.
    if (m.overflow > 0.05)
      wrong.push(`${name} at ${at}: painted ${m.overflow.toFixed(2)} px past its box`);
    if (rule.minStroke !== undefined && m.thinnest !== null && m.thinnest < rule.minStroke - 0.05)
      wrong.push(`${name} at ${at}: a ${m.thinnest.toFixed(1)} px line`);
  }
  return wrong;
}

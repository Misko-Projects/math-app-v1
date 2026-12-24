import { createContext, type ReactNode, useContext } from 'react';
import { BACKDROP, edgeOn } from './palette';

/*
 * How the doll is sewn (Felt & Stitch, the islanders' recipe of felt slice 6): the doll is drawn
 * twice, an edge pass (every outer piece in its same-hue edge colour, a little fatter) under the
 * fill pass, so only the outer silhouette shows an edge, and only where a felt does not hold 2:1
 * on the cream it stands on. Grain goes on the few big pieces, stitches are dashed thread, and no
 * piece has an SVG filter: the doll's one lift is a CSS drop-shadow on the whole drawing.
 *
 * Detail tiers by the drawn size of the avatar: `lg` (the whole doll, 96 px and up) and `md` (a
 * bust, 48–95 px) draw everything; `sm` (a bust, 16–47 px) drops stitching, grain, freckles, the
 * beauty mark, the nose and iris colour, and draws the glasses' frames thicker.
 */

export type AvatarTier = 'lg' | 'md' | 'sm';

export interface DollCtx {
  edge: boolean;
  tier: AvatarTier;
  grain: string | null;
  /** The id of the stuffed-piece puff gradient (light upper left, a little shade at the rim). */
  puff?: string | null;
  /** The edge pass's extra width on each side, in doll units. */
  edgeW: number;
}

export const Doll = createContext<DollCtx>({ edge: false, tier: 'lg', grain: null, edgeW: 1.6 });

export function useDoll(): DollCtx {
  return useContext(Doll);
}

/**
 * A felt piece. In the edge pass an outer piece draws its same-hue edge (or nothing when it holds
 * 2:1 on the cream); an `inner` piece (a face part, an appliqué) draws nothing there. `line` is a
 * same-hue edge on the piece itself, for a piece that does not hold 2:1 on what it sits on inside
 * the doll (hair on skin, a brow): a thin stroke, never a dark outline.
 */
export function P({
  d,
  fill,
  inner = false,
  grain = false,
  line,
  part,
  transform,
  holes = false,
  puff = false,
  lift = false,
}: {
  d: string;
  fill: string;
  inner?: boolean;
  grain?: boolean;
  /** A stuffed piece: the guides' puff over its felt. */
  puff?: boolean;
  /** A piece sewn over another: a soft contact shadow under it (no filter). */
  lift?: boolean;
  line?: string | null;
  part?: string;
  transform?: string;
  /** The path's later subpaths are holes (a hijab's face opening). */
  holes?: boolean;
}) {
  const rule = holes ? ('evenodd' as const) : undefined;
  const ctx = useDoll();
  if (ctx.edge) {
    if (inner) return null;
    const e = edgeOn(fill, BACKDROP);
    if (!e) return null;
    return (
      <path
        d={d}
        transform={transform}
        fill={e}
        fillRule={rule}
        stroke={e}
        strokeWidth={2 * ctx.edgeW}
        strokeLinejoin="round"
      />
    );
  }
  const big = ctx.tier !== 'sm';
  return (
    <g data-part={part} transform={transform}>
      {lift && big ? (
        <path
          d={d}
          fill="#4a2a12"
          fillRule={rule}
          opacity={0.2}
          transform="translate(1.2 2.6)"
          style={{ pointerEvents: 'none' }}
        />
      ) : null}
      <path
        d={d}
        fill={fill}
        fillRule={rule}
        {...(line
          ? { stroke: line, strokeWidth: ctx.tier === 'sm' ? 2.4 : 1.6, strokeLinejoin: 'round' }
          : {})}
      />
      {grain && ctx.grain && ctx.tier !== 'sm' ? (
        <path
          d={d}
          fill={`url(#${ctx.grain})`}
          fillRule={rule}
          style={{ mixBlendMode: 'soft-light', pointerEvents: 'none' }}
          opacity={0.9}
        />
      ) : null}
      {puff && ctx.puff && big ? (
        <path d={d} fill={`url(#${ctx.puff})`} fillRule={rule} style={{ pointerEvents: 'none' }} />
      ) : null}
    </g>
  );
}

/** The puff gradient (the guides' recipe), in each piece's own box: one per avatar svg. */
export function PuffDef({ id }: { id: string }) {
  return (
    <radialGradient id={id} cx={0.36} cy={0.3} r={0.78}>
      <stop offset={0} stopColor="#fff" stopOpacity={0.1} />
      <stop offset={0.6} stopColor="#fff" stopOpacity={0} />
      <stop offset={0.8} stopColor="#2a1208" stopOpacity={0} />
      <stop offset={1} stopColor="#2a1208" stopOpacity={0.15} />
    </radialGradient>
  );
}

/** Drawn only in the fill pass (face parts, appliqués, stitches). */
export function Fill({ children, min = 'sm' }: { children: ReactNode; min?: AvatarTier }) {
  const ctx = useDoll();
  if (ctx.edge) return null;
  if (min === 'md' && ctx.tier === 'sm') return null;
  return <>{children}</>;
}

/** A running stitch (dashed thread); never drawn at the small tier. */
export function Stitch({
  d,
  color,
  width = 1.6,
  dash = '4.2 3.4',
}: {
  d: string;
  color: string;
  width?: number;
  dash?: string;
}) {
  const ctx = useDoll();
  if (ctx.edge || ctx.tier === 'sm') return null;
  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeDasharray={dash}
      strokeLinecap="round"
      strokeLinejoin="round"
      data-part="stitch"
    />
  );
}

/** A sewn thread line (a closed eye, a smile): solid and round-ended; fill pass only. */
export function Thread({ d, color, width = 2.4 }: { d: string; color: string; width?: number }) {
  const ctx = useDoll();
  if (ctx.edge) return null;
  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

// ---------------------------------------------------------------- geometry

const f1 = (v: number) => {
  const s = v.toFixed(1);
  return s.endsWith('.0') ? s.slice(0, -2) : s;
};

export function ellipse(cx: number, cy: number, rx: number, ry: number): string {
  return `M${f1(cx - rx)},${f1(cy)}a${f1(rx)},${f1(ry)} 0 1 0 ${f1(2 * rx)},0a${f1(rx)},${f1(ry)} 0 1 0 ${f1(-2 * rx)},0z`;
}

export function circle(cx: number, cy: number, r: number): string {
  return ellipse(cx, cy, r, r);
}

export function roundRect(x: number, y: number, w: number, h: number, r: number): string {
  const q = Math.min(r, w / 2, h / 2);
  return `M${f1(x + q)},${f1(y)}h${f1(w - 2 * q)}a${f1(q)},${f1(q)} 0 0 1 ${f1(q)},${f1(q)}v${f1(h - 2 * q)}a${f1(q)},${f1(q)} 0 0 1 ${f1(-q)},${f1(q)}h${f1(-(w - 2 * q))}a${f1(q)},${f1(q)} 0 0 1 ${f1(-q)},${f1(-q)}v${f1(-(h - 2 * q))}a${f1(q)},${f1(q)} 0 0 1 ${f1(q)},${f1(-q)}z`;
}

/** A capsule from (x1,y1) to (x2,y2) of radius r (an arm, a leg, a braid strand). */
export function capsule(x1: number, y1: number, x2: number, y2: number, r: number): string {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const nx = -Math.sin(a) * r;
  const ny = Math.cos(a) * r;
  return `M${f1(x1 + nx)},${f1(y1 + ny)}L${f1(x2 + nx)},${f1(y2 + ny)}A${f1(r)},${f1(r)} 0 0 0 ${f1(x2 - nx)},${f1(y2 - ny)}L${f1(x1 - nx)},${f1(y1 - ny)}A${f1(r)},${f1(r)} 0 0 0 ${f1(x1 + nx)},${f1(y1 + ny)}z`;
}

/**
 * A scalloped outline through points on an ellipse from angle a0 to a1 (degrees, 0 = right,
 * clockwise in SVG), `k` bumps bulging outward; closed through the centre unless `closeTo` is given.
 */
export function scallopArc(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  a0: number,
  a1: number,
  k: number,
  bulge = 0.62,
): string {
  const pts = Array.from({ length: k + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / k) * Math.PI) / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as const;
  });
  const [s] = pts;
  let d = `M${f1(s?.[0] ?? cx)},${f1(s?.[1] ?? cy)}`;
  for (let i = 1; i < pts.length; i += 1) {
    const p = pts[i - 1] ?? [cx, cy];
    const q = pts[i] ?? [cx, cy];
    const r = Math.hypot(q[0] - p[0], q[1] - p[1]) * bulge;
    d += `A${f1(r)},${f1(r)} 0 0 1 ${f1(q[0])},${f1(q[1])}`;
  }
  return d;
}

export function scallopEllipse(cx: number, cy: number, rx: number, ry: number, k: number): string {
  return `${scallopArc(cx, cy, rx, ry, -90, 270, k)}z`;
}

/** A five-pointed felt star. */
export function star(cx: number, cy: number, r: number): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.48 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
  });
  return `M${pts.join('L')}Z`;
}

export { f1 };

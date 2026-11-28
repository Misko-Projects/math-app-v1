import { type CSSProperties, createContext, type ReactNode, useContext } from 'react';
import type { PaletteColor } from '../../tokens/tokens';
import { contrastRatio, feltColor } from '../../tokens/tokens';
import { paint } from '../core/paint';
import { CRITTER_EDGE, type CritterTier } from './felt';
import { PEBBLE_MARK, TEN_FRAME, tenFrameSlots } from './pebbling';

/**
 * Parts every character shares (05 §11): eyes, cheeks, mouths, limbs, the pebble frame, and the idle
 * loops. Since Felt & Stitch slice 6 they are felt: pieces with no ink outline (a thin same-hue edge
 * on the outer silhouette only, felt.ts), button-bead eyes, sewn smiles, solid felt cheeks, grain
 * and a stitched seam on the big pieces, no painted highlights.
 */

// ---------- motion ----------

/** Theme loop tokens (theme.css). Each one is `none` under reduced motion. */
export type LoopToken =
  | 'bob'
  | 'bob-slow'
  | 'sway'
  | 'blink'
  | 'pulse-soft'
  | 'wave-claw'
  | 'shimmer'
  | 'flutter';

export interface LoopTiming {
  /** Seconds; overrides the token's duration (the keyframes stay the token's). */
  duration?: number;
  /** Seconds; negative values start part-way through, so a group never moves in lockstep. */
  delay?: number;
}

function timing(t: LoopTiming): CSSProperties {
  const s: CSSProperties = {};
  if (t.duration !== undefined) s.animationDuration = `${t.duration}s`;
  if (t.delay !== undefined) s.animationDelay = `${t.delay}s`;
  return s;
}

/**
 * Props for an idle loop on a `<g>`: the animation comes from a theme token, so reduced motion (OS
 * or data-reduced-motion) turns it off; `motion-loop` stops it again for good measure.
 */
export function loopProps(token: LoopToken, t: LoopTiming = {}) {
  return {
    className: 'motion-loop art-loop',
    style: { animation: `var(--animate-${token})`, ...timing(t) } as CSSProperties,
  };
}

export function Loop({
  token,
  on = true,
  children,
  ...t
}: LoopTiming & { token: LoopToken; on?: boolean; children: ReactNode }) {
  if (!on) return <g>{children}</g>;
  return <g {...loopProps(token, t)}>{children}</g>;
}

/**
 * A hop (art.css `art-hop`, 5 units) amplified `amp` times by drawing it in a scaled frame, so a
 * cheer reads at character size without a new keyframe.
 */
export function Hop({
  on = true,
  amp = 3,
  children,
  ...t
}: LoopTiming & { on?: boolean; amp?: number; children: ReactNode }) {
  if (!on) return <g>{children}</g>;
  return (
    <g transform={`scale(${amp})`}>
      <g className="motion-loop art-loop art-hop" style={timing(t)}>
        <g transform={`scale(${1 / amp})`}>{children}</g>
      </g>
    </g>
  );
}

/**
 * A part that turns about a pivot (a claw on its shoulder, a beak on its hinge). Children are drawn
 * relative to the pivot, at rest. `angle` turns them outward (mirrored parts turn the mirrored way)
 * and `loop` adds an idle swing about the same pivot. A transparent circle centres the loop's
 * fill-box on the pivot, so `transform-origin: center` is the pivot in every browser.
 */
export function Pivot({
  x,
  y,
  angle = 0,
  mirror = false,
  reach = 80,
  loop,
  children,
}: {
  x: number;
  y: number;
  angle?: number;
  mirror?: boolean;
  reach?: number;
  loop?: { token: LoopToken } & LoopTiming;
  children: ReactNode;
}) {
  const turned = <g transform={`${mirror ? 'scale(-1 1) ' : ''}rotate(${angle})`}>{children}</g>;
  return (
    <g transform={`translate(${x} ${y})`}>
      {loop ? (
        <g {...loopProps(loop.token, loop)}>
          <circle r={reach} fill="none" />
          {turned}
        </g>
      ) : (
        turned
      )}
    </g>
  );
}

// ---------- felt (slice 6) ----------

/** Where a critter is being drawn: its edge pass or its fill pass, its tier and grain pattern. */
export interface CritterFeltCtx {
  /** The edge pass (under the fill pass): faces, slots, seams and grain draw nothing in it. */
  edge: boolean;
  /** The critter's body felt: what its eyes sit on unless a species says otherwise. */
  body?: PaletteColor;
  tier: CritterTier;
  /** The id of the grain pattern in this SVG, or null (no grain). */
  grain: string | null;
}

export const CritterFelt = createContext<CritterFeltCtx>({ edge: false, tier: 'lg', grain: null });

/** The felt context of the critter being drawn. */
export function useCritterFelt(): CritterFeltCtx {
  return useContext(CritterFelt);
}

/** The edge-pass custom properties of a piece of `fill` (theme: art.css `.ni-critter-edge`). */
function edgeStyle(fill: PaletteColor, extra = 0): CSSProperties {
  return { '--e': CRITTER_EDGE[fill] ?? 'transparent', '--ew': extra } as CSSProperties;
}

// ---------- shapes ----------

/**
 * A felt piece in `fill`: the colour, no ink outline. In the edge pass (art.css) it is drawn in its
 * thin same-hue edge colour (CRITTER_EDGE: none where the felt holds 3:1 on the sea band), so only
 * the islander's outer silhouette shows an edge. `_width` is kept for old call sites.
 */
export function fillOf(fill: PaletteColor, _width?: number) {
  return {
    fill: paint(fill),
    className: 'ni-pc',
    style: edgeStyle(fill),
    strokeLinejoin: 'round' as const,
    strokeLinecap: 'round' as const,
  };
}

/** A thick rounded felt strip (legs, stalks, arms): one stroke in the felt's colour. */
export function Tube({ d, w, fill }: { d: string; w: number; fill: PaletteColor }) {
  return (
    <path
      d={d}
      className="ni-pc ni-pc-tube"
      style={edgeStyle(fill, w)}
      fill="none"
      stroke={paint(fill)}
      strokeWidth={w}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** The felt grain over a big piece (the `lg` tier, fill pass only): soft overlay, never hit. */
export function Grain({ d, transform }: { d: string; transform?: string }) {
  const f = useCritterFelt();
  if (f.edge || f.tier !== 'lg' || !f.grain) return null;
  return (
    <path
      d={d}
      transform={transform}
      fill={`url(#${f.grain})`}
      opacity={0.7}
      style={{ mixBlendMode: 'overlay', pointerEvents: 'none' }}
    />
  );
}

/**
 * A running stitch in cream thread (the `lg` tier, fill pass only). `inset` draws `d` scaled about
 * (cx, cy), so a seam follows its piece's outline a little inside the edge.
 */
export function Seam({
  d,
  inset,
  color = 'cloud',
  width = 2.6,
  dash = '7 5',
}: {
  d: string;
  inset?: { cx: number; cy: number; k: number };
  color?: PaletteColor;
  width?: number;
  dash?: string;
}) {
  const f = useCritterFelt();
  if (f.edge || f.tier !== 'lg') return null;
  const transform = inset
    ? `translate(${inset.cx} ${inset.cy}) scale(${inset.k}) translate(${-inset.cx} ${-inset.cy})`
    : undefined;
  const k = inset?.k ?? 1;
  return (
    <path
      d={d}
      transform={transform}
      data-part="seam"
      fill="none"
      stroke={paint(color)}
      strokeWidth={width / k}
      strokeDasharray={dash
        .split(' ')
        .map((v) => Number(v) / k)
        .join(' ')}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={0.95}
    />
  );
}

// ---------- faces ----------

export interface EyeProps {
  x: number;
  y: number;
  /** The old eye-white radius: the bead is sized from it. */
  r?: number;
  /** Unused since felt (kept for call sites). */
  edge?: PaletteColor;
  /** Where the bead looks, as a fraction of a small room (−1 … 1). */
  look?: readonly [number, number];
  /** Unused since felt (beads have no white). */
  sclera?: boolean;
  /** The felt the eye sits on (default: the critter's body). */
  on?: PaletteColor;
}

/**
 * Whether an ink bead needs a cream eye patch on `on`: where the bead itself holds less than 3:1
 * on the felt it sits on (the deep navy islanders), it sits in a cream felt patch instead.
 */
export function needsEyePatch(on: PaletteColor | undefined): boolean {
  if (!on) return false;
  return (['day', 'sunset'] as const).some(
    (l) => contrastRatio(feltColor('ink', l), feltColor(on, l)) < 3,
  );
}

/** A bead's radius for an old eye radius (with or without a white). */
const beadR = (r: number, sclera: boolean) => (sclera ? r * 0.72 : r);

/** A button-bead eye like the guides': an ink bead and one small catch dot of light. */
export function Eye({ x, y, r = 10, look = [0, 0], sclera = true, on }: EyeProps) {
  const f = useCritterFelt();
  if (f.edge) return null;
  const br = beadR(r, sclera);
  const px = x + look[0] * br * 0.2;
  const py = y + look[1] * br * 0.2;
  const patch = needsEyePatch(on ?? f.body);
  return (
    <g data-part="eye" data-patch={patch ? 'cream' : undefined}>
      {patch ? <circle cx={x} cy={y} r={br * 1.4} fill={paint('cloud')} /> : null}
      <circle cx={px} cy={py} r={br} fill={paint('ink')} />
      <circle cx={px - br * 0.32} cy={py - br * 0.34} r={br * 0.3} fill={paint('cloud')} />
    </g>
  );
}

/** Kept for call sites (beads have no white bulb). */
export interface EyeBulb {
  edge: PaletteColor;
}

/** A closed eye: a sewn arc of ink thread. */
function Lid({ x, y, r, color }: { x: number; y: number; r: number; color: PaletteColor }) {
  return (
    <path
      d={`M${x - r * 0.9} ${y}Q${x} ${y + r * 0.75} ${x + r * 0.9} ${y}`}
      fill="none"
      stroke={paint(color)}
      strokeWidth={Math.max(2.5, r * 0.36)}
      strokeLinecap="round"
    />
  );
}

/**
 * Eyes that blink (art.css `art-blink-open` / `art-blink-lid`, 5 s): for a moment the beads hide and
 * sewn lids show. Under reduced motion the eyes stay open and the lids hidden.
 */
export function Blink({
  eyes,
  delay,
  lid = 'ink',
  children,
}: {
  /**
   * Each eye: the lid's radius `r`; `bead`, the open eye's bead radius (default: an eye of radius
   * `r` with a white); `on`, the felt the open eye sits on (default: the body), so the closed eye
   * keeps exactly the open eye's cream patch, or none.
   */
  eyes: readonly {
    x: number;
    y: number;
    r: number;
    bead?: number;
    on?: PaletteColor;
    bulb?: EyeBulb;
  }[];
  delay?: number;
  lid?: PaletteColor;
  children: ReactNode;
}) {
  const f = useCritterFelt();
  if (f.edge) return null;
  const style: CSSProperties | undefined =
    delay !== undefined ? { animationDelay: `${delay}s` } : undefined;
  return (
    <g data-part="blink">
      <g className="motion-loop art-blink-open" style={style}>
        {children}
      </g>
      <g className="motion-loop art-blink-lid" style={style} data-part="lids">
        {eyes.map((e) => (
          <g key={`${e.x},${e.y}`}>
            {/* On a body the open eye sits in a cream patch (navy islanders), the closed one does
                too: the patch never flashes away for the blink. */}
            {needsEyePatch(e.on ?? f.body) ? (
              <circle
                cx={e.x}
                cy={e.y}
                r={(e.bead ?? beadR(e.r, true)) * 1.4}
                fill={paint('cloud')}
                data-part="lid-patch"
              />
            ) : null}
            <Lid x={e.x} y={e.y} r={e.r} color={lid} />
          </g>
        ))}
      </g>
    </g>
  );
}

/** A pair of bead eyes that blink together. */
export function Eyes({
  left,
  right,
  delay,
  ...eye
}: Omit<EyeProps, 'x' | 'y'> & {
  left: readonly [number, number];
  right: readonly [number, number];
  delay?: number;
}) {
  const r = beadR(eye.r ?? 10, eye.sclera ?? true);
  return (
    <Blink
      eyes={[
        { x: left[0], y: left[1], r, bead: r, on: eye.on },
        { x: right[0], y: right[1], r, bead: r, on: eye.on },
      ]}
      delay={delay}
    >
      <Eye x={left[0]} y={left[1]} {...eye} />
      <Eye x={right[0]} y={right[1]} {...eye} />
    </Blink>
  );
}

/** Two little felt cheek dots, solid (no translucent blush). */
export function Cheeks({
  left,
  right,
  color = 'coral',
  rx = 7.5,
}: {
  left: readonly [number, number];
  right: readonly [number, number];
  color?: PaletteColor;
  rx?: number;
}) {
  const f = useCritterFelt();
  if (f.edge) return null;
  const r = rx * 0.7;
  return (
    <g fill={paint(color)} data-part="cheeks">
      <circle cx={left[0]} cy={left[1]} r={r} />
      <circle cx={right[0]} cy={right[1]} r={r} />
    </g>
  );
}

/** A smile sewn in ink thread; `open` is the cheer smile (an ink felt D with a coral tongue). */
export function Smile({
  x,
  y,
  w = 16,
  open = false,
}: {
  x: number;
  y: number;
  w?: number;
  open?: boolean;
}) {
  const f = useCritterFelt();
  if (f.edge) return null;
  const h = w / 2;
  if (open) {
    return (
      <g data-part="mouth">
        <path
          d={`M${x - h} ${y - 1}Q${x} ${y - 3} ${x + h} ${y - 1}Q${x + h * 0.8} ${y + w * 0.72} ${x} ${y + w * 0.72}Q${x - h * 0.8} ${y + w * 0.72} ${x - h} ${y - 1}Z`}
          fill={paint('ink')}
          strokeLinejoin="round"
        />
        <ellipse cx={x} cy={y + w * 0.5} rx={h * 0.5} ry={w * 0.16} fill={paint('coral')} />
      </g>
    );
  }
  return (
    <path
      data-part="mouth"
      d={`M${x - h} ${y}Q${x} ${y + w * 0.62} ${x + h} ${y}`}
      fill="none"
      stroke={paint('ink')}
      strokeWidth={f.tier === 'lg' ? 3 : 4.5}
      strokeLinecap="round"
    />
  );
}

// ---------- pebbles ----------

/** A lit pebble (a plain filled disc, no gloss) or an empty socket (a hollow ring). */
export function Pebble({
  x,
  y,
  lit,
  r = TEN_FRAME.pebbleR,
}: {
  x: number;
  y: number;
  lit: boolean;
  r?: number;
}) {
  if (!lit) {
    return (
      <circle
        data-pebble="empty"
        cx={x}
        cy={y}
        r={r * (TEN_FRAME.ringR / TEN_FRAME.pebbleR)}
        fill="none"
        stroke={paint(PEBBLE_MARK.empty)}
        strokeWidth={r * 0.27}
      />
    );
  }
  return (
    <g data-pebble="lit">
      <circle
        cx={x}
        cy={y}
        r={r}
        fill={paint(PEBBLE_MARK.lit)}
        stroke={paint(PEBBLE_MARK.litEdge)}
        strokeWidth={r * 0.2}
      />
    </g>
  );
}

/** The size of a ten-frame bed at a scale. */
export function frameSize(scale = 1) {
  const { pitch, pad, cols, rows } = TEN_FRAME;
  return { w: (cols * pitch + 2 * pad) * scale, h: (rows * pitch + 2 * pad) * scale };
}

/**
 * The 2 × 5 ten-frame on a Pebbling's shell, centred on (x, y): a pebble bed in the palette's light
 * fill, outlined in the body shade, with `lit` pebbles filled top row first.
 */
export function PebbleFrame({
  x,
  y,
  lit,
  bed,
  edge,
  scale = 1,
}: {
  x: number;
  y: number;
  lit: number;
  bed: PaletteColor;
  edge: PaletteColor;
  scale?: number;
}) {
  const { pitch, pebbleR } = TEN_FRAME;
  const { w, h } = frameSize(scale);
  const p = pitch * scale;
  return (
    <g data-part="ten-frame" data-lit={Math.max(0, Math.min(10, Math.round(lit)))}>
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={h * 0.36}
        fill={paint(bed)}
        stroke={paint(edge)}
        strokeWidth={3}
      />
      {/* The five-and-five seam: a soft centre line between the rows. */}
      <path
        d={`M${x - w / 2 + 10 * scale} ${y}H${x + w / 2 - 10 * scale}`}
        stroke={paint(edge)}
        strokeWidth={1.5}
        strokeLinecap="round"
        opacity={0.35}
      />
      {tenFrameSlots(lit).map((s) => (
        <Pebble
          key={s.index}
          x={x + (s.col - 2) * p}
          y={y + (s.row - 0.5) * p}
          lit={s.lit}
          r={pebbleR * scale}
        />
      ))}
    </g>
  );
}

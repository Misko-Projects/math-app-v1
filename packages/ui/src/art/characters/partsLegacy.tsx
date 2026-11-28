import type { CSSProperties, ReactNode } from 'react';
import type { PaletteColor } from '../../tokens/tokens';
import { OUTLINE_OF, paint } from '../core/paint';

/*
 * The pre-felt drawing helpers, kept for Glim only (Glim is not part of the felt islanders, slice 6):
 * fill + outline in the fill's own shade, outlined strips, and blinks that keep an eye's white.
 * The islanders use the felt helpers in parts.tsx.
 */

/** Fill + outline in the fill's own shade (05 §11), with rounded joins. */
export function fillOf(fill: PaletteColor, width = 3) {
  return {
    fill: paint(fill),
    stroke: paint(OUTLINE_OF[fill]),
    strokeWidth: width,
    strokeLinejoin: 'round' as const,
    strokeLinecap: 'round' as const,
  };
}

/** A thick rounded stroke with an outline (legs, stalks, arms, antennae). */
export function Tube({ d, w, fill }: { d: string; w: number; fill: PaletteColor }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={paint(OUTLINE_OF[fill])} strokeWidth={w + 5} />
      <path d={d} stroke={paint(fill)} strokeWidth={w} />
    </g>
  );
}

export interface EyeBulb {
  edge: PaletteColor;
}

/**
 * A closed eye: one clean curved lid line (no squashed eye, so no slivers at small sizes). An eye
 * with a white keeps its bulb and closes with the lid line across it.
 */
function Lid({
  x,
  y,
  r,
  color,
  bulb,
}: {
  x: number;
  y: number;
  r: number;
  color: PaletteColor;
  bulb?: EyeBulb;
}) {
  return (
    <g>
      {bulb ? (
        <circle
          cx={x}
          cy={y}
          r={r}
          fill={paint('cloud')}
          stroke={paint(bulb.edge)}
          strokeWidth={2.5}
          data-part="closed-bulb"
        />
      ) : null}
      <path
        d={`M${x - r * 0.8} ${y}Q${x} ${y + r * 0.6} ${x + r * 0.8} ${y}`}
        fill="none"
        stroke={paint(color)}
        strokeWidth={Math.max(2.5, r * 0.3)}
        strokeLinecap="round"
      />
    </g>
  );
}

/**
 * Eyes that blink (art.css `art-blink-open` / `art-blink-lid`, 5 s): for a moment the open eyes hide
 * and curved lids show. Under reduced motion the eyes stay open and the lids hidden. Lids are ink,
 * or `lid` on a dark face (Glim's screen).
 */
export function Blink({
  eyes,
  delay,
  lid = 'ink',
  children,
}: {
  eyes: readonly { x: number; y: number; r: number; bulb?: EyeBulb }[];
  delay?: number;
  lid?: PaletteColor;
  children: ReactNode;
}) {
  const style: CSSProperties | undefined =
    delay !== undefined ? { animationDelay: `${delay}s` } : undefined;
  return (
    <g data-part="blink">
      <g className="motion-loop art-blink-open" style={style}>
        {children}
      </g>
      <g className="motion-loop art-blink-lid" style={style} data-part="lids">
        {eyes.map((e) => (
          <Lid key={`${e.x},${e.y}`} {...e} color={lid} />
        ))}
      </g>
    </g>
  );
}

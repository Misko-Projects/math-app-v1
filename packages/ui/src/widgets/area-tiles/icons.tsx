import type { ReactNode } from 'react';

/**
 * Icons for the area-tiles widget, in the island style (05 §11): flat fills, a 3 px darker
 * outline. Decorative (aria-hidden): the control or caption around each icon carries its name.
 */

const INK = 'var(--color-ink)';

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width="100%"
      height="100%"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

const tile = (x: number, y: number, s: number, key?: string) => (
  <rect
    key={key}
    x={x}
    y={y}
    width={s}
    height={s}
    rx={s * 0.2}
    fill="var(--color-sun)"
    stroke="var(--color-sun-deep)"
    strokeWidth="3"
  />
);

/** Tile mode's caption: a plot with two tiles laid in its corner. */
export function TilesIcon() {
  return (
    <Svg>
      <rect
        x="4"
        y="6"
        width="40"
        height="36"
        rx="5"
        fill="var(--color-sand)"
        stroke="var(--color-wood-deep)"
        strokeWidth="3"
      />
      {tile(9, 11, 13)}
      {tile(25, 11, 13)}
    </Svg>
  );
}

/** Split captions (decompose, partition): a plot cut in two by a bold line. */
export function SplitIcon() {
  return (
    <Svg>
      <rect
        x="4"
        y="6"
        width="40"
        height="36"
        rx="5"
        fill="var(--color-sand)"
        stroke="var(--color-wood-deep)"
        strokeWidth="3"
      />
      <path d="M4 6h17v36H4z" fill="var(--color-leaf-light)" opacity="0.75" />
      <path d="M21 3v42" stroke={INK} strokeWidth="5" />
    </Svg>
  );
}

/**
 * "Fill this row" (#36): one felt strip of three tiles (its edge under its fill) with a bold arrow
 * running along it, centred in its box.
 */
export function FillRowIcon() {
  return (
    <Svg>
      <rect
        x="4"
        y="12.5"
        width="40"
        height="23"
        rx="5"
        fill="var(--color-sun)"
        stroke="var(--color-sun-deep)"
        strokeWidth="6"
        paintOrder="stroke"
      />
      <path d="M17 12v24M31 12v24" stroke="var(--color-sun-deep)" strokeWidth="3" />
      <path d="M9 24h27M30 18l7 6-7 6" stroke={INK} strokeWidth="4.5" />
    </Svg>
  );
}

/** A gap marker for an up-and-down line: a dashed cut with a notch arrow at each end. */
export function LineDownIcon() {
  return (
    <Svg>
      <path d="M24 9v30" stroke={INK} strokeWidth="5" strokeDasharray="7 5" />
      <path d="M17 8l7-5 7 5M17 40l7 5 7-5" stroke={INK} strokeWidth="3.5" />
    </Svg>
  );
}

/** A gap marker for a side-to-side line. */
export function LineAcrossIcon() {
  return (
    <Svg>
      <path d="M9 24h30" stroke={INK} strokeWidth="5" strokeDasharray="7 5" />
      <path d="M8 17l-5 7 5 7M40 17l5 7-5 7" stroke={INK} strokeWidth="3.5" />
    </Svg>
  );
}

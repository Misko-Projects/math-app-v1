// The puzzle grid's own drawings: the card that empties a box, the mark on a box to look at
// again, and the two pieces of a shape puzzle. Felt & Stitch (slice 10): Clear is the pad's
// backspace glyph, the pieces are the felt pieces the grid draws (same fills and same-hue edges),
// the look mark a coral disc with no ink ring; only marks that carry meaning stay ink (the line
// between a rectangle's two halves). Every drawing is decoration to assistive tech: its control
// carries the name.

const INK = 'var(--color-ink)';
/** The felt pieces' own edges (puzzle-grid.css .ni-pz__piece--*). */
const SUN_EDGE = 'color-mix(in srgb, var(--color-sunshine-deep) 60%, var(--color-wood-deep))';
/** Each piece's felt and edge, as the grid and its tray draw it (the spoken-number card too, K27). */
export const PIECE_PAINT = {
  rectangle: { fill: 'var(--color-sunshine)', edge: SUN_EDGE },
  square: { fill: 'var(--color-shallows)', edge: 'var(--color-sea)' },
} as const;

/** Take the number out of the box: a box with a cross in it, its left side a point. */
export function ClearArt() {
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
      data-art="clear"
    >
      <path
        d="M17 10h22a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H17L4 24 17 10Z"
        fill="var(--color-paper)"
        stroke="var(--color-wood-deep)"
        strokeWidth="3"
      />
      <path d="M22 18l12 12M34 18 22 30" stroke="var(--color-coral-deep)" strokeWidth="4" />
    </svg>
  );
}

/** "Look here again": a coral disc (≥ 3:1 on every box alone) with a white exclamation mark. */
export function LookArt() {
  return (
    <svg
      viewBox="0 0 28 28"
      width="100%"
      height="100%"
      fill="none"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      data-art="look"
    >
      <circle cx="14" cy="14" r="12" fill="var(--color-coral-deep)" />
      <path d="M14 7v8" stroke="var(--color-cloud)" strokeWidth="4" />
      <circle cx="14" cy="20.5" r="2.2" fill="var(--color-cloud)" />
    </svg>
  );
}

/** A piece on its tray card: a square, or a rectangle two squares long with its middle marked. */
export function PieceArt({ kind }: { kind: string }) {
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
      data-art={kind}
    >
      {kind === 'rectangle' ? (
        <>
          <rect
            x="4"
            y="14"
            width="40"
            height="20"
            rx="4"
            fill={PIECE_PAINT.rectangle.fill}
            stroke={PIECE_PAINT.rectangle.edge}
            strokeWidth="3"
          />
          <path d="M24 17v14" stroke={INK} strokeWidth="2" strokeDasharray="3 4" />
        </>
      ) : (
        <rect
          x="13"
          y="13"
          width="22"
          height="22"
          rx="4"
          fill={PIECE_PAINT.square.fill}
          stroke={PIECE_PAINT.square.edge}
          strokeWidth="3"
        />
      )}
    </svg>
  );
}

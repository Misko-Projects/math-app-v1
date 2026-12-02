/** A felt die showing five pips: "surprise me" (the creator's random button). Decorative. */
export function DiceIcon() {
  return (
    <svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true" focusable="false">
      <g transform="rotate(-8 24 24)">
        <rect
          x="8"
          y="8"
          width="32"
          height="32"
          rx="8"
          fill="var(--color-paper)"
          stroke="var(--color-coral-deep)"
          strokeWidth="3"
        />
        <g fill="var(--color-sea-dark)">
          <circle cx="16.5" cy="16.5" r="3" />
          <circle cx="31.5" cy="16.5" r="3" />
          <circle cx="24" cy="24" r="3" />
          <circle cx="16.5" cy="31.5" r="3" />
          <circle cx="31.5" cy="31.5" r="3" />
        </g>
      </g>
    </svg>
  );
}

/** A curved arrow turning back: "undo" (the look before). Decorative. */
export function UndoIcon() {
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
      <path d="M17 18h13a9.5 9.5 0 0 1 0 19H18" stroke="var(--color-sea-dark)" strokeWidth="5.5" />
      <path d="M21 10.5 13 18l8 7.5" stroke="var(--color-sea-dark)" strokeWidth="5.5" />
    </svg>
  );
}

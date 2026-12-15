import { UndoArrowIcon } from '../../primitives/icons';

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

/** "Undo" (the look before): the kit's one take-back arrow (#36). Decorative. */
export function UndoIcon() {
  return <UndoArrowIcon />;
}

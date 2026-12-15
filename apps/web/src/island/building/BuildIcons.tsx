// The hammer of the Build button and of the construction step. In the island's own chunk: the
// build sheet is loaded when it opens.

export function HammerIcon({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
      <path d="M21 20 8 40" stroke="#8e6741" strokeWidth={6} strokeLinecap="round" />
      <path
        d="M14 12 30 6l10 14-8 4-4-6-8 4Z"
        fill="#b7bcc0"
        stroke="#6f777e"
        strokeWidth={4}
        paintOrder="stroke"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * A road stone still to come, with its number as a numeral a child reads (32 px): the next stone
 * on its button, and the road length a locked building waits for.
 */
export function StoneChip({ n }: { n: number }) {
  return (
    <span
      className="flex items-center justify-center rounded-full bg-sand font-display font-bold leading-none text-ink"
      style={{
        flex: 'none',
        width: 68,
        height: 68,
        fontSize: n < 1000 ? 32 : 26,
        outline: '3px dashed rgb(58 45 41 / 0.75)',
        outlineOffset: -3,
      }}
      data-stone-chip={n}
    >
      {n}
    </span>
  );
}

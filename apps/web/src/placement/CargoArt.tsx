// The placement adventure's frame art (05 §10 step 4): the boxes the boat left on the beach. Felt
// and stitch, flat fills, no gloss, no dark outline; every picture is decorative (aria-hidden), the
// row of boxes speaks as one status line.

import { useNarrationText } from '@number-island/ui';

/** One box. `sorted`: closed and tied with a ribbon. Otherwise: an open, pale box waiting. */
export function CargoBox({ sorted, size }: { sorted: boolean; size: number }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      data-sorted={sorted ? 'true' : undefined}
    >
      {sorted ? (
        <>
          <rect x="3" y="7" width="26" height="21" rx="3" fill="var(--color-wood)" />
          <path d="M3 14h26M3 21h26" stroke="var(--color-wood-deep)" strokeWidth="1.5" />
          <rect
            x="3.75"
            y="7.75"
            width="24.5"
            height="19.5"
            rx="2.5"
            fill="none"
            stroke="var(--color-wood-deep)"
            strokeWidth="1.5"
            strokeDasharray="2.5 2"
          />
          <path d="M16 7v21" stroke="var(--color-sunshine)" strokeWidth="3.5" />
          <path
            d="M16 7c-2-4-7-4.5-7-1.5S13.5 8 16 7Zm0 0c2-4 7-4.5 7-1.5S18.5 8 16 7Z"
            fill="var(--color-sunshine)"
            stroke="var(--color-sunshine-deep)"
            strokeWidth="1.5"
          />
        </>
      ) : (
        <>
          <rect x="3" y="11" width="26" height="17" rx="3" fill="var(--color-sand)" />
          <rect
            x="3.75"
            y="11.75"
            width="24.5"
            height="15.5"
            rx="2.5"
            fill="none"
            stroke="var(--color-sand-deep)"
            strokeWidth="1.5"
          />
          <path d="M3 11 8 6M29 11l-5-5" stroke="var(--color-sand-deep)" strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
}

/** The minimum drawn size of a box in the progress row (look check: 22 px or more). */
export const BOX_PX = 24;

/**
 * Progress through today's boxes: one box per probe of the mini-session, closed and tied once
 * sorted (shape, not colour alone). The only progress mark; it says nothing about right or wrong.
 */
export function CargoRow({ done, total }: { done: number; total: number }) {
  const label = useNarrationText()('ui.placement.progress');
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      className="flex flex-wrap items-center justify-center gap-1.5"
      data-testid="placement-progress"
    >
      {Array.from({ length: total }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a box has no identity beyond its place
        <CargoBox key={i} sorted={i < done} size={BOX_PX} />
      ))}
    </div>
  );
}

/** A small pile of boxes on the sand (the invitation and the ends of a mini-session). */
export function CargoPile({ sorted, size }: { sorted: boolean; size: number }) {
  const s = size / 3;
  return (
    <div
      aria-hidden="true"
      className="grid justify-items-center"
      style={{ width: size, gridTemplateRows: `${s}px ${s}px` }}
    >
      <CargoBox sorted={sorted} size={s * 1.1} />
      <div className="flex">
        <CargoBox sorted={sorted} size={s * 1.1} />
        <CargoBox sorted={sorted} size={s * 1.1} />
      </div>
    </div>
  );
}

/** A felt moon (the boxes wait for tomorrow). */
export function FeltMoon({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false">
      <path
        d="M21 4a12 12 0 1 0 7 21.5A10 10 0 0 1 21 4Z"
        fill="var(--color-sunshine-light)"
        stroke="var(--color-sunshine-deep)"
        strokeWidth="1.5"
        strokeDasharray="2.5 2"
      />
    </svg>
  );
}

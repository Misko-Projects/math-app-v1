// The placement adventure's frame art (05 §10 step 4): the boxes the boat left on the beach. Felt
// and stitch, flat fills, no gloss, no dark outline; every picture is decorative (aria-hidden), the
// row of boxes speaks as one status line.

import { useNarrationText } from '@number-island/ui';

/**
 * One box. `waiting`: a closed wooden box from the boat. `sorted`: the same box tied with a
 * ribbon. `slot`: a box still to come today (the progress row), an outline with a stitched edge.
 */
export type BoxState = 'waiting' | 'sorted' | 'slot';

export function CargoBox({
  state,
  size,
  tying = false,
}: {
  state: BoxState;
  size: number;
  /** The bow is being tied (the beat after an answer); reduced motion: already tied. */
  tying?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      data-box={state}
    >
      {state === 'slot' ? (
        <>
          <rect x="3" y="8" width="26" height="20" rx="3" fill="var(--color-paper)" />
          <rect
            x="4"
            y="9"
            width="24"
            height="18"
            rx="2.5"
            fill="none"
            stroke="var(--color-wood-deep)"
            strokeWidth="2"
            strokeDasharray="3 2.5"
          />
        </>
      ) : (
        <>
          <rect x="3" y="8" width="26" height="20" rx="3" fill="var(--color-wood)" />
          <path d="M3 14.5h26M3 21h26" stroke="var(--color-wood-deep)" strokeWidth="1.5" />
          <rect
            x="4"
            y="9"
            width="24"
            height="18"
            rx="2.5"
            fill="none"
            stroke="var(--color-wood-deep)"
            strokeWidth="1.5"
            strokeDasharray="2.5 2"
          />
          {state === 'sorted' && (
            <g
              className={
                tying ? 'motion-safe:animate-[ni-bow-tie_320ms_ease-out_120ms_both]' : undefined
              }
              style={{ transformOrigin: '16px 9px' }}
              data-tying={tying ? 'true' : undefined}
            >
              <path d="M16 8v20" stroke="var(--color-sunshine)" strokeWidth="3.5" />
              <path
                d="M16 8c-2-4-7-4.5-7-1.5S13.5 9 16 8Zm0 0c2-4 7-4.5 7-1.5S18.5 9 16 8Z"
                fill="var(--color-sunshine)"
                stroke="var(--color-sunshine-deep)"
                strokeWidth="1.5"
              />
            </g>
          )}
        </>
      )}
    </svg>
  );
}

/** The drawn size of a box in the progress row (look check: 22 px or more; 20 fit at 960 × 600). */
export const BOX_PX = 24;

/**
 * Progress through today's boxes: one box per probe of the mini-session, tied once sorted (shape,
 * not colour alone). The only progress mark; it says nothing about right or wrong.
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
        <CargoBox key={i} state={i < done ? 'sorted' : 'slot'} size={BOX_PX} />
      ))}
    </div>
  );
}

/** A pile of boxes on the sand: waiting (the invitation) or sorted (the ends of a mini-session). */
export function CargoPile({ state, size }: { state: 'waiting' | 'sorted'; size: number }) {
  const s = size / 2.2;
  // A heap from the boat leans; a sorted stack stands straight.
  const tilt = state === 'waiting' ? [-8, 6, -3] : [0, 0, 0];
  return (
    <div aria-hidden="true" className="flex flex-col items-center" style={{ width: size }}>
      <span style={{ transform: `rotate(${tilt[2]}deg)`, marginBottom: -s * 0.12 }}>
        <CargoBox state={state} size={s} />
      </span>
      <span className="flex">
        <span style={{ transform: `rotate(${tilt[0]}deg)` }}>
          <CargoBox state={state} size={s} />
        </span>
        <span style={{ transform: `rotate(${tilt[1]}deg)` }}>
          <CargoBox state={state} size={s} />
        </span>
      </span>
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

/**
 * The boat that left the boxes: a felt sailboat (hull, mast, sail, a little flag), plain felt
 * shapes, standing on the water line at its foot.
 */
export function FeltSailboat({ height }: { height: number }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={height}
      height={height}
      aria-hidden="true"
      focusable="false"
      data-art="sailboat"
    >
      <path d="M33 6v42" stroke="var(--color-wood-deep)" strokeWidth="3" strokeLinecap="round" />
      <path d="M35 9c10 8 16 20 17 34H35Z" fill="var(--color-paper)" />
      <path
        d="M37 13c8 7 12 17 13 28H37Z"
        fill="none"
        stroke="var(--color-sand-deep)"
        strokeWidth="1.2"
        strokeDasharray="3 2.5"
      />
      <path d="M31 14c-6 7-10 17-11 28h11Z" fill="var(--color-sunshine-light)" />
      <path d="M33 5l9 3-9 3Z" fill="var(--color-sunshine)" />
      <path d="M6 48h52l-6 11a4 4 0 0 1-3.5 2H15.5a4 4 0 0 1-3.5-2Z" fill="var(--color-coral)" />
      <path d="M10 52h44" stroke="var(--color-paper)" strokeWidth="1.5" strokeDasharray="3 2.5" />
    </svg>
  );
}

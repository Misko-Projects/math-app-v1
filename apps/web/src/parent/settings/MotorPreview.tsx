// The try-it area under a child's motor settings (06 §7, #270): one pebble and one ring, moved
// with the values chosen above it, through the same drag primitive every game piece uses. In
// tap-only mode the pebble moves with two taps and a drag moves nothing; with dragging on, a
// dashed line shows the snap distance around the ring (the shared rule: a drop lands when the
// pebble's centre is within that distance of the ring's box, 06 §4). Nothing here is saved.

import { useDragToTarget } from '@number-island/ui';
import { useId, useState } from 'react';
import { MOTOR_PREVIEW } from './model';

/** The ring's box and the pebble, in CSS px. */
export const PREVIEW_RING = 80;
const PEBBLE = 64;
const EDGE = 20;
/** Tall enough for the standard snap distance all round the ring; a farther one runs past it. */
export const PREVIEW_HEIGHT = PREVIEW_RING + 2 * 48 + 16;

export function MotorPreview({
  tapOnly,
  snapRadiusPx,
}: {
  tapOnly: boolean;
  snapRadiusPx: number;
}) {
  const headingId = useId();
  const [placed, setPlaced] = useState(false);
  const [said, setSaid] = useState('');
  const dnd = useDragToTarget<'pebble', 'ring'>({
    tapOnly,
    snapRadiusPx,
    canPlace: () => !placed,
    onPlace: ({ via }) => {
      setPlaced(true);
      setSaid(via === 'drag' ? MOTOR_PREVIEW.landedDrag : MOTOR_PREVIEW.landedTap);
    },
    onMiss: () => setSaid(MOTOR_PREVIEW.missed),
  });
  const pebble = dnd.itemProps('pebble', { label: MOTOR_PREVIEW.pebble, disabled: placed });
  const ring = dnd.targetProps('ring', { label: MOTOR_PREVIEW.ring, disabled: placed });
  const pebbleLook = 'rounded-full bg-sunshine ring-4 ring-sunshine-deep shadow-ledge';
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-2"
      data-testid="motor-preview"
    >
      <h4 id={headingId} className="font-bold">
        {MOTOR_PREVIEW.title}
        <span className="ml-2 font-normal text-ink-soft">{MOTOR_PREVIEW.note}</span>
      </h4>
      <p className="text-base text-ink-soft">{tapOnly ? MOTOR_PREVIEW.tap : MOTOR_PREVIEW.drag}</p>
      <div
        className="relative w-full max-w-[480px] rounded-[18px] bg-sand/50 ring-2 ring-sand-deep"
        style={{ height: PREVIEW_HEIGHT }}
        data-tap-only={tapOnly ? 'true' : undefined}
        data-snap={snapRadiusPx}
      >
        {/* The snap distance, drawn as the shared rule measures it: the ring's box grown by the
            distance on every side, its corners rounded by the same distance. Clipped to the
            area (a far distance runs past it); the pebble itself is never clipped. */}
        {tapOnly ? null : (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[18px]"
          >
            <span
              className="absolute border-[3px] border-dashed border-sea-deep"
              style={{
                right: EDGE - snapRadiusPx,
                top: `calc(50% - ${PREVIEW_RING / 2 + snapRadiusPx}px)`,
                width: PREVIEW_RING + 2 * snapRadiusPx,
                height: PREVIEW_RING + 2 * snapRadiusPx,
                borderRadius: snapRadiusPx,
              }}
              data-testid="motor-preview-reach"
            />
          </span>
        )}
        <div
          {...ring}
          className={`${ring.className} absolute flex items-center justify-center rounded-[18px] bg-paper ring-4 ring-sea-deep focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink`}
          style={{
            right: EDGE,
            top: `calc(50% - ${PREVIEW_RING / 2}px)`,
            width: PREVIEW_RING,
            height: PREVIEW_RING,
          }}
          data-testid="motor-preview-ring"
        >
          {placed ? (
            <span
              aria-hidden="true"
              className={pebbleLook}
              style={{ width: PEBBLE * 0.75, height: PEBBLE * 0.75 }}
            />
          ) : null}
        </div>
        {placed ? null : (
          <div
            {...pebble}
            className={`${pebble.className} absolute ${pebbleLook} focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink`}
            style={{
              left: EDGE,
              top: `calc(50% - ${PEBBLE / 2}px)`,
              width: PEBBLE,
              height: PEBBLE,
            }}
            data-testid="motor-preview-pebble"
          />
        )}
      </div>
      <p role="status" className="min-h-6 text-base">
        {said}
      </p>
      {placed ? (
        <div>
          <button
            type="button"
            onClick={() => {
              setPlaced(false);
              setSaid('');
            }}
            className="inline-flex min-h-12 items-center rounded-full bg-paper px-5 font-display text-lg font-bold ring-2 ring-sand-deep focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            {MOTOR_PREVIEW.again}
          </button>
        </div>
      ) : null}
    </section>
  );
}

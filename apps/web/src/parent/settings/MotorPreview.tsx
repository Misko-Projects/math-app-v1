// The try-it area under a child's motor settings (06 §7, #270): one pebble and one ring, moved
// with the values chosen above it, through the same drag primitive every game piece uses. In
// tap-only mode the pebble moves with two taps and a drag moves nothing; with dragging on, a
// dashed line shows the snap distance around the ring (the shared rule: a drop lands when the
// pebble's centre is within that distance of the ring's box, 06 §4). Nothing here is saved.
//
// Everything is drawn at its real size in CSS px. The area grows with the distance, so the whole
// dashed line shows for every choice (24 to 120 px), and the pebble always starts outside it.

import { useDragToTarget } from '@number-island/ui';
import { useId, useState } from 'react';
import { MOTOR_PREVIEW } from './model';

/** The ring's box and the pebble, in CSS px. */
export const PREVIEW_RING = 80;
const PEBBLE = 64;
/** Room between the area's edge and the pebble or the dashed line. */
const PAD = 16;

/** The area's height for a snap distance: the dashed line's box with room above and below. */
export function previewHeight(snapRadiusPx: number): number {
  return PREVIEW_RING + 2 * snapRadiusPx + 2 * PAD;
}

export function MotorPreview({
  childName,
  tapOnly,
  snapRadiusPx,
}: {
  childName: string;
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
  const reach = PREVIEW_RING + 2 * snapRadiusPx;
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-2"
      data-testid="motor-preview"
    >
      <h4 id={headingId} className="font-bold">
        {MOTOR_PREVIEW.title(childName)}
        <span className="ml-2 font-normal text-ink-soft">{MOTOR_PREVIEW.note}</span>
      </h4>
      <p className="text-base text-ink-soft">{tapOnly ? MOTOR_PREVIEW.tap : MOTOR_PREVIEW.drag}</p>
      <div
        className="relative w-full max-w-[480px] rounded-[18px] bg-sand/50 ring-2 ring-sand-deep"
        style={{ height: previewHeight(snapRadiusPx) }}
        data-tap-only={tapOnly ? 'true' : undefined}
        data-snap={snapRadiusPx}
      >
        {/* The snap distance, drawn as the shared rule measures it: the ring's box grown by the
            distance on every side, its corners rounded by the same distance. */}
        {tapOnly ? null : (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute border-[3px] border-dashed border-sea-deep"
            style={{
              right: PAD,
              top: PAD,
              width: reach,
              height: reach,
              borderRadius: snapRadiusPx,
            }}
            data-testid="motor-preview-reach"
          />
        )}
        <div
          {...ring}
          className={`${ring.className} absolute flex items-center justify-center rounded-[18px] bg-paper ring-4 ring-sea-deep focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink`}
          style={{
            right: PAD + snapRadiusPx,
            top: PAD + snapRadiusPx,
            width: PREVIEW_RING,
            height: PREVIEW_RING,
          }}
          data-testid="motor-preview-ring"
        >
          {placed ? (
            <span
              aria-hidden="true"
              className={pebbleLook}
              style={{ width: PEBBLE, height: PEBBLE }}
              data-testid="motor-preview-placed"
            />
          ) : null}
        </div>
        {placed ? null : (
          <div
            {...pebble}
            className={`${pebble.className} absolute ${pebbleLook} focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink`}
            style={{
              left: PAD,
              top: `calc(50% - ${PEBBLE / 2}px)`,
              width: PEBBLE,
              height: PEBBLE,
            }}
            data-testid="motor-preview-pebble"
          />
        )}
      </div>
      {/* Takes no room until it has something to say, so the group's spacing stays even. */}
      <p role="status" className="text-base empty:-mt-2">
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

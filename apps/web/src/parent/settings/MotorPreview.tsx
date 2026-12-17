// The try-it area under a child's motor settings (06 §7, #270): one pebble and one ring, moved
// with the values chosen above it, through the same drag primitive every game piece uses. In
// tap-only mode the pebble moves with two taps and a drag moves nothing; with dragging on, a
// dashed line shows the snap distance around the ring (the shared rule: a drop lands when the
// pebble's centre is within that distance of the ring's box, 06 §4). Nothing here is saved.
//
// Everything is drawn at its real size in CSS px wherever the area is wide enough, and the whole
// dashed line always shows inside the area, with the pebble starting outside it (`previewLayout`):
// the pebble sits beside the ring where the row fits, above it where it does not, and on a screen
// too narrow even for that (the parent area reflows down to 320 CSS px) the distance is drawn
// smaller, the area says so, and the pebble snaps to the line as drawn.

import { useDragToTarget } from '@number-island/ui';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { MOTOR_PREVIEW } from './model';

/** The ring's box and the pebble, in CSS px. */
export const PREVIEW_RING = 80;
export const PREVIEW_PEBBLE = 64;
/** Room between the area's edge, the pebble and the dashed line. */
export const PREVIEW_PAD = 16;
/** The area's widest. */
const MAX_WIDTH = 480;

export type PreviewLayout = {
  /** The distance as drawn (and as the preview snaps): the setting, or less on a narrow area. */
  drawnSnapPx: number;
  stacked: boolean;
  height: number;
  pebble: { left: number; top: number };
  /** The dashed line's box: the ring's box grown by `drawnSnapPx` on every side. */
  reach: { left: number; top: number; size: number };
};

/**
 * Where everything goes in an area `width` CSS px wide. Beside: pebble at the left, the dashed
 * line at the right. Stacked: pebble at the top, the line centred under it. Each keeps `PAD`
 * between the pebble and the line and between both and the area's edge.
 */
export function previewLayout(width: number, snapRadiusPx: number): PreviewLayout {
  const PAD = PREVIEW_PAD;
  const full = PREVIEW_RING + 2 * snapRadiusPx;
  if (width >= PAD + PREVIEW_PEBBLE + PAD + full + PAD) {
    const height = full + 2 * PAD;
    return {
      drawnSnapPx: snapRadiusPx,
      stacked: false,
      height,
      pebble: { left: PAD, top: (height - PREVIEW_PEBBLE) / 2 },
      reach: { left: width - PAD - full, top: PAD, size: full },
    };
  }
  const room = Math.max(0, width - 2 * PAD - PREVIEW_RING);
  const drawnSnapPx = Math.min(snapRadiusPx, Math.floor(room / 2));
  const size = PREVIEW_RING + 2 * drawnSnapPx;
  const top = PAD + PREVIEW_PEBBLE + PAD;
  return {
    drawnSnapPx,
    stacked: true,
    height: top + size + PAD,
    pebble: { left: PAD, top: PAD },
    reach: { left: Math.max(PAD, (width - size) / 2), top, size },
  };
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
  const area = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(MAX_WIDTH);
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    // A width of 0 means not laid out (hidden, or no layout at all): keep the last width.
    const measure = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const layout = previewLayout(width, snapRadiusPx);
  const smaller = layout.drawnSnapPx < snapRadiusPx;
  const [placed, setPlaced] = useState(false);
  const [said, setSaid] = useState('');
  const dnd = useDragToTarget<'pebble', 'ring'>({
    tapOnly,
    snapRadiusPx: layout.drawnSnapPx,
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
  const { reach } = layout;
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
      {smaller && !tapOnly ? (
        <p className="text-base text-ink-soft" data-testid="motor-preview-smaller">
          {MOTOR_PREVIEW.smaller}
        </p>
      ) : null}
      <div
        ref={area}
        className="relative w-full max-w-[480px] rounded-[18px] bg-sand/50 ring-2 ring-sand-deep"
        style={{ height: layout.height }}
        data-tap-only={tapOnly ? 'true' : undefined}
        data-snap={snapRadiusPx}
        data-drawn-snap={layout.drawnSnapPx}
        data-layout={layout.stacked ? 'stacked' : 'beside'}
      >
        {/* The snap distance, drawn as the shared rule measures it: the ring's box grown by the
            distance on every side, its corners rounded by the same distance. */}
        {tapOnly ? null : (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute border-[3px] border-dashed border-sea-deep"
            style={{
              left: reach.left,
              top: reach.top,
              width: reach.size,
              height: reach.size,
              borderRadius: layout.drawnSnapPx,
            }}
            data-testid="motor-preview-reach"
          />
        )}
        <div
          {...ring}
          className={`${ring.className} absolute flex items-center justify-center rounded-[18px] bg-paper ring-4 ring-sea-deep focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink`}
          style={{
            left: reach.left + layout.drawnSnapPx,
            top: reach.top + layout.drawnSnapPx,
            width: PREVIEW_RING,
            height: PREVIEW_RING,
          }}
          data-testid="motor-preview-ring"
        >
          {placed ? (
            <span
              aria-hidden="true"
              className={pebbleLook}
              style={{ width: PREVIEW_PEBBLE, height: PREVIEW_PEBBLE }}
              data-testid="motor-preview-placed"
            />
          ) : null}
        </div>
        {placed ? null : (
          <div
            {...pebble}
            className={`${pebble.className} absolute ${pebbleLook} focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink`}
            style={{
              left: layout.pebble.left,
              top: layout.pebble.top,
              width: PREVIEW_PEBBLE,
              height: PREVIEW_PEBBLE,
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

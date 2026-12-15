// The weekly event's small picture (the home's sign): Storm Watch is a soft grey felt cloud with a
// few stitched drops (no lightning, nothing in danger); a festival is its first reward piece.

import type { FestivalDef } from '@number-island/shared';
import { Cloud, decorArtFor } from '@number-island/ui';

const RAIN = '#7fa9c9';

/**
 * How far down a festival's piece is moved so what it draws is centred in the sign's box, as a
 * share of the box (#36, measured in eventPicture.browser.test.tsx); the drawing is unchanged.
 */
const DROP: Readonly<Record<string, number>> = {
  'decor/shell-chime': 0.035,
  'decor/festival-drum': 0.035,
};

export function EventPicture({
  festival,
  art,
  size,
}: {
  festival: Pick<FestivalDef, 'kind'>;
  /** The art key of the festival's first reward piece (`GameData.decor`). */
  art?: string;
  size: number;
}) {
  if (festival.kind === 'storm-watch') {
    // The viewBox is centred on the cloud and its drops (#36).
    return (
      <svg
        width={size}
        height={size}
        viewBox="-67.6 -52.6 140 140"
        aria-hidden
        data-picture="storm"
      >
        <g style={{ filter: 'saturate(0.35) brightness(0.86)' }}>
          <Cloud x={0} y={8} s={1} />
        </g>
        {[-34, -10, 14, 38].map((x, i) => (
          <path
            key={x}
            d={`M ${x} ${40 + (i % 2) * 10} l -5 14`}
            stroke={RAIN}
            strokeWidth={6}
            strokeLinecap="round"
          />
        ))}
      </svg>
    );
  }
  const Icon = art ? decorArtFor(art) : undefined;
  const drop = art ? (DROP[art] ?? 0) * size : 0;
  return (
    <span
      className="flex items-center justify-center"
      style={{ width: size, height: size }}
      aria-hidden
      data-picture="festival"
    >
      {Icon ? (
        <span style={{ display: 'block', transform: drop ? `translateY(${drop}px)` : undefined }}>
          <Icon size={size} />
        </span>
      ) : null}
    </span>
  );
}

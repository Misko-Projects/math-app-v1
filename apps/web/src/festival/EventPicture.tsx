// The weekly event's small picture (the home's sign): Storm Watch is a soft grey felt cloud with a
// few stitched drops (no lightning, nothing in danger); a festival is its first reward piece.

import type { FestivalDef } from '@number-island/shared';
import { Cloud, decorArtFor } from '@number-island/ui';

const RAIN = '#7fa9c9';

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
    return (
      <svg width={size} height={size} viewBox="-70 -50 140 140" aria-hidden data-picture="storm">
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
  return (
    <span
      className="flex items-center justify-center"
      style={{ width: size, height: size }}
      aria-hidden
      data-picture="festival"
    >
      {Icon ? <Icon size={size} /> : null}
    </span>
  );
}

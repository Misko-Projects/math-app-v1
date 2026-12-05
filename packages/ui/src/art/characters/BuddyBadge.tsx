import { paint } from '../core/paint';
import { Pebbling } from './Pebbling';
import type { PebblingPose, PebblingSpec } from './pebbling';

/*
 * The mastery badge (05 §5 "the buddy gets a badge"): a stitched felt rosette with two ribbon
 * tails, pinned at the buddy's lower front corner, so it never covers the buddy's face (eyes,
 * mouth, cheeks) whichever starter it is (the BuddyBadge story checks all seven).
 */
export function BadgeRosette({ size = 64 }: { size?: number }) {
  const petals = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    return [32 + Math.cos(a) * 19, 30 + Math.sin(a) * 19] as const;
  });
  const tail = { fill: paint('coral'), stroke: paint('coral-deep'), strokeWidth: 2 };
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className="ni-felt-art"
      data-part="badge"
      strokeLinejoin="round"
    >
      <path d="M22 40L14 62L24 57L30 63L32 44Z" {...tail} />
      <path d="M42 40L50 62L40 57L34 63L32 44Z" {...tail} />
      {petals.map(([x, y]) => (
        <circle
          key={`${x.toFixed(1)}-${y.toFixed(1)}`}
          cx={x}
          cy={y}
          r={8}
          fill={paint('sunshine')}
          stroke={paint('sunshine-deep')}
          strokeWidth={1.6}
        />
      ))}
      <circle
        cx={32}
        cy={30}
        r={15}
        fill={paint('sunshine-light')}
        stroke={paint('sunshine-deep')}
        strokeWidth={2}
      />
      <circle
        cx={32}
        cy={30}
        r={10.5}
        fill="none"
        stroke={paint('cloud')}
        strokeWidth={1.8}
        strokeDasharray="3.4 2.6"
      />
      <path
        d="M32 22.5l2.3 4.7 5.2.8-3.8 3.6.9 5.1-4.6-2.4-4.6 2.4.9-5.1-3.8-3.6 5.2-.8z"
        fill={paint('coral')}
        stroke={paint('coral-deep')}
        strokeWidth={1.2}
      />
    </svg>
  );
}

/** A buddy with its badge pinned on: the Pebbling at `size`, the rosette at its lower corner. */
export function BuddyWithBadge({
  spec,
  size = 190,
  pose = 'cheer',
}: {
  spec: PebblingSpec;
  size?: number;
  pose?: PebblingPose;
}) {
  const badge = Math.round(size * 0.4);
  return (
    <span
      className="relative inline-block flex-none"
      style={{ paddingRight: badge * 0.55, paddingBottom: badge * 0.2 }}
      data-part="buddy-badge"
    >
      <Pebbling {...spec} size={size} pose={pose} />
      <span
        className="motion-entrance absolute"
        style={{ right: 0, bottom: 0, animation: 'var(--animate-pop-in)' }}
      >
        <BadgeRosette size={badge} />
      </span>
    </span>
  );
}

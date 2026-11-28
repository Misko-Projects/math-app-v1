import { ArtSvg } from '../core/ArtSvg';
import { Stitch } from '../core/felt';
import { paint } from '../core/paint';
import { Cloud } from './Sky';

/*
 * What a workshop's shore adds on its summary and break screens (felt slice 8): the sky's felt sun
 * with its rays and one cloud. Question screens show none of it: there the shore is only sky and
 * sand (`.ni-shore`, primitives.css), so the mat comes first. Still (no loops) and drawn at
 * 1 unit = 1.25 CSS px, so every stitch keeps about the scene's thread width.
 */

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

/** The felt sun with stitched rays and one felt cloud, for the shore's sky (120 × 80 px). */
export function ShoreSky({ className }: { className?: string }) {
  const cx = 86;
  const cy = 34;
  const r = 17;
  return (
    <ArtSvg width={120} height={80} size={150} className={`ni-felt-scene ${className ?? ''}`}>
      <g data-part="sun">
        {RAYS.map((deg) => {
          const a = (deg * Math.PI) / 180;
          return (
            <path
              key={deg}
              d={`M${cx + Math.cos(a) * r * 1.45} ${cy + Math.sin(a) * r * 1.45}L${cx + Math.cos(a) * r * 1.8} ${cy + Math.sin(a) * r * 1.8}`}
              stroke={paint('sunshine')}
              strokeWidth={5}
              strokeLinecap="round"
            />
          );
        })}
        <circle cx={cx} cy={cy} r={r} fill={paint('sunshine')} />
        <Stitch
          d={`M${cx - r * 0.7} ${cy}a${r * 0.7} ${r * 0.7} 0 1 0 ${r * 1.4} 0a${r * 0.7} ${r * 0.7} 0 1 0 ${-r * 1.4} 0`}
          color={paint('sunshine-light')}
          fine
        />
      </g>
      <Cloud x={34} y={58} s={0.4} />
    </ArtSvg>
  );
}

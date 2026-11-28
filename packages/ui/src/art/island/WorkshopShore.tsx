import type { WorkshopId } from '@number-island/shared';
import { ArtSvg } from '../core/ArtSvg';
import { Stitch } from '../core/felt';
import { paint } from '../core/paint';
import { Cloud } from './Sky';

/*
 * What a workshop's shore adds on its summary and break screens (felt slice 8): the sky's felt sun
 * with its rays and one cloud, and the workshop's one piece on the sand (the Practice Pier's
 * mooring post, the Road Crew's shovel in its gravel). Question screens show none of it: there the
 * shore is only sky, sea and sand (theme: `.ni-shore`, primitives.css), so the mat comes first.
 * Still (no loops) and drawn at 1 unit = 1 CSS px, so every stitch is the scene's thread width.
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

/** The Practice Pier's mooring post: a felt post with a rope wound round it (44 × 56 units, drawn 34 px wide). */
function MooringPost() {
  return (
    <g data-part="mooring-post">
      <rect x={14} y={10} width={16} height={44} rx={7} fill={paint('wood-deep')} />
      <rect x={11} y={6} width={22} height={10} rx={5} fill={paint('wood')} />
      <rect x={12} y={26} width={20} height={12} rx={4} fill={paint('sand-deep')} />
      <Stitch d="M14 32H30" color={paint('wood-deep')} fine />
    </g>
  );
}

/** The Road Crew's shovel stood in a felt heap of road gravel (one heap, no stones to count). */
function Shovel() {
  return (
    <g data-part="shovel">
      <path d="M2 54C6 40 16 34 24 34C32 34 40 40 42 54Z" fill={paint('pebble-deep')} />
      <Stitch d="M9 50C13 43 18 40 24 40C30 40 34 43 36 50" color={paint('pebble')} fine />
      <rect x={20} y={4} width={5} height={34} rx={2.5} fill={paint('wood')} />
      <rect x={15} y={2} width={15} height={5} rx={2.5} fill={paint('wood-deep')} />
      <path d="M15 30H30L28 44Q22.5 50 17 44Z" fill={paint('sea-deep')} />
    </g>
  );
}

/** The workshop's one piece on the shore's sand. Unregistered workshops play on the pier. */
export function ShorePiece({ workshop, className }: { workshop?: WorkshopId; className?: string }) {
  return (
    <ArtSvg width={44} height={56} size={34} className={`ni-felt-scene ${className ?? ''}`}>
      {workshop === 'road-crew' ? <Shovel /> : <MooringPost />}
    </ArtSvg>
  );
}

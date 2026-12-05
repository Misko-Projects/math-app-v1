import type { ArtProps } from '../core/ArtSvg';
import { ArtSvg } from '../core/ArtSvg';
import { paint } from '../core/paint';

/*
 * The weekly goal's jar (05 §7 "a jar fills with shells"), in felt. A wide jar holds a five frame
 * (target ≤ 5) or a ten frame (6–10): each place is a stitched ring, and each Pebbling helped this
 * week puts one shell in the next ring, so a child who cannot read counts shells and empty rings.
 * Places are 24 units wide at the design size (136 × 88) and a shell is drawn 22 wide, the
 * counted-picture floor, at 1:1. Full:
 * a ribbon ties the lid. Past the target, extra shells sit on the lid, smaller and uncounted.
 */

export const JAR_MAX_PLACES = 10;
export const JAR_DESIGN = { width: 136, height: 88 } as const;

const CELL = 24;
const GAP = 1;
const LEFT = 6;
const ROWS_TOP = { one: 40, two: 29 } as const;

export interface WeeklyJarArtProps extends ArtProps {
  /** Places in the jar: the week's target, at most JAR_MAX_PLACES. */
  places: number;
  /** Shells this week (may exceed `places`). */
  shells: number;
}

/** A felt scallop shell, 22 units wide, in a 24-unit cell at (x, y), its top-left corner. */
function Shell({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  const fan = 'M12 20.6L1 9.6C1 4.6 5.8 1.6 12 1.6C18.2 1.6 23 4.6 23 9.6Z';
  return (
    <g
      transform={`translate(${x} ${y}) scale(${scale})`}
      data-part="shell"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={fan} fill={paint('sun')} stroke={paint('coral-deep')} strokeWidth={1.4} />
      <path
        d="M12 19L7 4.2M12 19L12 2.8M12 19L17 4.2M12 19L4 7.4M12 19L20 7.4"
        fill="none"
        stroke={paint('sun-deep')}
        strokeWidth={1.1}
      />
      <path d="M9 20.4h6l-1.2 2h-3.6z" fill={paint('coral')} stroke={paint('coral-deep')} strokeWidth={1} />
    </g>
  );
}

export function WeeklyJarArt({ places: rawPlaces, shells, ...art }: WeeklyJarArtProps) {
  const places = Math.max(1, Math.min(JAR_MAX_PLACES, Math.floor(rawPlaces)));
  const inJar = Math.max(0, Math.min(places, Math.floor(shells)));
  const extra = Math.max(0, Math.floor(shells) - places);
  const full = inJar >= places;
  const top = places > 5 ? ROWS_TOP.two : ROWS_TOP.one;
  const cells = Array.from({ length: places }, (_, i) => ({
    x: LEFT + (i % 5) * (CELL + GAP),
    y: top + Math.floor(i / 5) * (CELL + GAP + 1),
  }));
  const body = 'M10 21H126C131 21 134 24 134 29V79C134 84 130 87 125 87H11C6 87 2 84 2 79V29C2 24 5 21 10 21Z';
  const lid = 'M14 8H122C125 8 127 10 127 13V17C127 19 125 21 122 21H14C11 21 9 19 9 17V13C9 10 11 8 14 8Z';
  return (
    <ArtSvg
      width={JAR_DESIGN.width}
      height={JAR_DESIGN.height}
      {...art}
      className={art.className ? `ni-felt-art ${art.className}` : 'ni-felt-art'}
      rootProps={{
        'data-art': 'weekly-jar',
        'data-places': places,
        'data-shells': inJar,
        'data-extra': extra,
        'data-full': String(full),
      }}
    >
      {/* The jar: pale felt "glass" with a stitched rim line. */}
      <path d={body} fill={paint('sky-light')} stroke={paint('sea-deep')} strokeWidth={2} />
      <path
        d="M5.5 30V79C5.5 81 7 82.5 9 82.5"
        fill="none"
        stroke={paint('cloud')}
        strokeWidth={3}
        strokeLinecap="round"
        opacity={0.9}
      />
      <path
        d="M7 25H129"
        fill="none"
        stroke={paint('shallows')}
        strokeWidth={1.6}
        strokeDasharray="3.4 2.6"
      />
      {cells.map((c, i) =>
        i < inJar ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: places are fixed slots
          <Shell key={i} x={c.x} y={c.y} />
        ) : (
          <circle
            // biome-ignore lint/suspicious/noArrayIndexKey: places are fixed slots
            key={i}
            data-part="place"
            cx={c.x + CELL / 2}
            cy={c.y + CELL / 2}
            r={11}
            fill={paint('cloud')}
            stroke={paint('sea-deep')}
            strokeWidth={1.6}
            strokeDasharray="3 2.4"
          />
        ),
      )}
      {/* The lid; a full jar's lid is tied with a ribbon. */}
      <path d={lid} fill={paint('wood')} stroke={paint('wood-deep')} strokeWidth={1.8} />
      <path
        d="M13 14.5H123"
        fill="none"
        stroke={paint('wood-deep')}
        strokeWidth={1.3}
        strokeDasharray="3.4 2.6"
        opacity={0.8}
      />
      {full ? (
        <g data-part="ribbon" strokeLinejoin="round">
          <path d="M62 6v17h12V6z" fill={paint('coral')} stroke={paint('coral-deep')} strokeWidth={1.4} />
          <path
            d="M68 11C62 3 54 4 55 9C56 14 64 13 68 11ZM68 11C74 3 82 4 81 9C80 14 72 13 68 11Z"
            fill={paint('coral')}
            stroke={paint('coral-deep')}
            strokeWidth={1.4}
          />
        </g>
      ) : null}
      {/* Past the target: a few more shells rest on the lid (not counted places). */}
      {Array.from({ length: Math.min(extra, 4) }, (_, i) => (
        <Shell
          // biome-ignore lint/suspicious/noArrayIndexKey: decorative heap
          key={`x${i}`}
          x={[14, 104, 30, 88][i] as number}
          y={0}
          scale={0.62}
        />
      ))}
    </ArtSvg>
  );
}

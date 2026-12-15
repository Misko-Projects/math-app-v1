import type { ArtProps } from '../core/ArtSvg';
import { ArtSvg } from '../core/ArtSvg';
import { paint } from '../core/paint';

/*
 * The weekly goal's jar (05 §7 "a jar fills with shells"), in felt. A wide jar holds a five frame
 * (target ≤ 5) or a ten frame (6–10): each place is a stitched ring, and each Pebbling helped this
 * week puts one shell in the next ring, so a child who cannot read counts shells and empty rings.
 * Places are 22 units wide, 2 apart, at the design size (128 × 88): the counted-picture floor at
 * 1:1. Full: a ribbon ties the lid. A full jar stays a full jar past the target (the extra shells
 * still count in the data).
 */

export const JAR_MAX_PLACES = 10;
export const JAR_DESIGN = { width: 128, height: 88 } as const;

const CELL = 22;
const GAP = 2;
const LEFT = 5;
const ROWS_TOP = { one: 42, two: 31 } as const;

export interface WeeklyJarArtProps extends ArtProps {
  /** Places in the jar: the week's target, at most JAR_MAX_PLACES. */
  places: number;
  /** Shells this week (more than `places` draws a full jar). */
  shells: number;
}

/** A felt scallop shell filling a 22-unit cell at (x, y), its top-left corner. */
function Shell({ x, y }: { x: number; y: number }) {
  const fan = 'M11 20L0.7 9.4C0.7 4.6 5.2 1.4 11 1.4C16.8 1.4 21.3 4.6 21.3 9.4Z';
  return (
    <g
      transform={`translate(${x} ${y})`}
      data-part="shell"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={fan} fill={paint('sun')} stroke={paint('coral-deep')} strokeWidth={1.4} />
      <path
        d="M11 18.4L6.2 4M11 18.4L11 2.6M11 18.4L15.8 4M11 18.4L3.2 7.2M11 18.4L18.8 7.2"
        fill="none"
        stroke={paint('sun-deep')}
        strokeWidth={1.1}
      />
      <path
        d="M8.2 19.6h5.6l-1.1 1.8h-3.4z"
        fill={paint('coral')}
        stroke={paint('coral-deep')}
        strokeWidth={1}
      />
    </g>
  );
}

export function WeeklyJarArt({ places: rawPlaces, shells, ...art }: WeeklyJarArtProps) {
  const places = Math.max(1, Math.min(JAR_MAX_PLACES, Math.floor(rawPlaces)));
  const inJar = Math.max(0, Math.min(places, Math.floor(shells)));
  const full = inJar >= places;
  const top = places > 5 ? ROWS_TOP.two : ROWS_TOP.one;
  const cells = Array.from({ length: places }, (_, i) => ({
    x: LEFT + (i % 5) * (CELL + GAP),
    y: top + Math.floor(i / 5) * (CELL + GAP),
  }));
  const body =
    'M9 21H119C124 21 127 24 127 29V79C127 84 123 87 118 87H10C5 87 1 84 1 79V29C1 24 4 21 9 21Z';
  const lid =
    'M13 8H115C118 8 120 10 120 13V17C120 19 118 21 115 21H13C10 21 8 19 8 17V13C8 10 10 8 13 8Z';
  return (
    <ArtSvg
      width={JAR_DESIGN.width}
      height={JAR_DESIGN.height}
      // Its lid starts 8 units down: the viewBox is lowered so the jar is centred in its box (#36).
      originY={3.5}
      {...art}
      className={art.className ? `ni-felt-art ${art.className}` : 'ni-felt-art'}
      rootProps={{
        'data-art': 'weekly-jar',
        'data-places': places,
        'data-shells': inJar,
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
        d="M6 25H122"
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
        d="M12 14.5H116"
        fill="none"
        stroke={paint('wood-deep')}
        strokeWidth={1.3}
        strokeDasharray="3.4 2.6"
        opacity={0.8}
      />
      {full ? (
        <g data-part="ribbon" strokeLinejoin="round">
          <path
            d="M58 6v17h12V6z"
            fill={paint('coral')}
            stroke={paint('coral-deep')}
            strokeWidth={1.4}
          />
          <path
            d="M64 11C58 3 50 4 51 9C52 14 60 13 64 11ZM64 11C70 3 78 4 77 9C76 14 68 13 64 11Z"
            fill={paint('coral')}
            stroke={paint('coral-deep')}
            strokeWidth={1.4}
          />
        </g>
      ) : null}
    </ArtSvg>
  );
}

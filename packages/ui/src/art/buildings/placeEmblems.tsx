import type { ReactElement } from 'react';
import { paint } from '../core/paint';
import type { BuildingArtId } from './design';

/**
 * A place's emblem on a request card's tag (#36): ONE thing the child sees at that place on the
 * island, in felt (flat fills, one darker felt edge), the same at every stage. Drawn in a 30-unit
 * box, one unit per CSS px on a 56 px tag (a 72 px button's) and 1.4 px on a 68 px one
 * (kindergarten's 88 px), so the 2.6-unit edge is never under 2.5 px. Each fills at least 70 % of
 * its box, centred within 1 px, in at most four colours and its edge's
 * (`PlaceTag.stories` measures all of it).
 */

/** The felt edge's width, in box units (1 unit = 1 CSS px at the smallest tag). */
const E = 2.6;

type Tone = Parameters<typeof paint>[0];

const edge = (c: Tone) => ({
  stroke: paint(c),
  strokeWidth: E,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
});
const felt = (fill: Tone, c: Tone) => ({ fill: paint(fill), ...edge(c) });
const outline = (c: Tone) => ({ fill: 'none', ...edge(c) });

/** Road Crew: a road cone. */
function Cone() {
  const body = 'M12.6 4.6Q15 1.6 17.4 4.6L22.8 23.5H7.2Z';
  return (
    <>
      <rect x={3} y={23} width={24} height={4.2} rx={1.6} {...felt('coral', 'coral-deep')} />
      <path d={body} fill={paint('coral')} />
      <path d="M10.4 11H19.6L21.1 16.2H8.9Z" fill={paint('cloud')} />
      <path d={body} {...outline('coral-deep')} />
    </>
  );
}

/** Lantern Grove: a paper lantern on its loop. */
function Lantern() {
  return (
    <>
      <path d="M12.2 5.8V4.2Q15 1.4 17.8 4.2V5.8" {...outline('coral-deep')} />
      <ellipse cx={15} cy={15.5} rx={10.6} ry={8.6} {...felt('sunshine', 'coral-deep')} />
      <ellipse cx={15} cy={15.5} rx={4.4} ry={8.6} {...outline('coral-deep')} />
      <rect x={10} y={5} width={10} height={4.2} rx={1.5} {...felt('coral', 'coral-deep')} />
      <rect x={10} y={22.8} width={10} height={4.2} rx={1.5} {...felt('coral', 'coral-deep')} />
    </>
  );
}

/** Ten-Boat Dock: the Ten-Boat under sail. */
function Boat() {
  return (
    <>
      <path d="M14.2 2.8V19.5" {...outline('coral-deep')} />
      <path d="M16.4 3.6Q25.4 8.6 26.2 17.4H16.4Z" {...felt('cloud', 'coral-deep')} />
      <path d="M12 6.4L4.6 17.4H12Z" {...felt('cloud', 'coral-deep')} />
      <path d="M3 19.5H27L23.4 27H6.6Z" {...felt('coral', 'coral-deep')} />
    </>
  );
}

/**
 * Treasure Beach: the beach's palm tree, a curved brown trunk under four broad drooping fronds
 * (not its chest: the home's treasure chest button is a chest; not the garden's upright sprout).
 */
function Palm() {
  return (
    <g>
      <path
        d="M11.8 28Q12.4 19.6 13.8 11L17.4 11.4Q16 19.6 17.8 28Z"
        {...felt('wood', 'wood-deep')}
      />
      <path
        d="M15 10.4C9.6 3.6 3 5 1.6 15C5.4 11.8 10 12.4 15 14.4Z"
        {...felt('leaf', 'leaf-dark')}
      />
      <path
        d="M15 10.4C20.4 3.6 27 5 28.4 15C24.6 11.8 20 12.4 15 14.4Z"
        {...felt('leaf', 'leaf-dark')}
      />
      <path
        d="M15 10.4C14 4.4 9.6 1.4 5.4 2.6C9.6 5.2 11.4 9 13.4 13Z"
        {...felt('leaf', 'leaf-dark')}
      />
      <path
        d="M15 10.4C16 4.4 20.4 1.4 24.6 2.6C20.4 5.2 18.6 9 16.6 13Z"
        {...felt('leaf', 'leaf-dark')}
      />
    </g>
  );
}

/** Brick Factory: three bricks, stacked. */
function Bricks() {
  return (
    <>
      <rect x={2.8} y={15} width={12.2} height={10} rx={1.2} {...felt('coral', 'coral-deep')} />
      <rect x={15} y={15} width={12.2} height={10} rx={1.2} {...felt('coral', 'coral-deep')} />
      <rect x={8.9} y={5} width={12.2} height={10} rx={1.2} {...felt('coral', 'coral-deep')} />
    </>
  );
}

/** Garden Terraces: a sprout in its bed of earth. */
function Sprout() {
  return (
    <>
      <path d="M15 21.5V12" {...outline('leaf-dark')} />
      <path d="M14.6 13.4Q4.6 14.6 3.4 5.2Q12.8 4 14.6 13.4Z" {...felt('leaf', 'leaf-dark')} />
      <path d="M15.4 11.4Q17 2.4 26.6 2.8Q26 11.8 15.4 11.4Z" {...felt('leaf', 'leaf-dark')} />
      <path d="M2.8 27.2Q4 20.2 15 20.2Q26 20.2 27.2 27.2Z" {...felt('sand-deep', 'leaf-dark')} />
    </>
  );
}

/** Bakery: a loaf of bread. */
function Loaf() {
  return (
    <g transform="translate(0 -0.9)">
      <path
        d="M2.4 21.6Q1.6 8 15 7.4Q28.4 8 27.6 21.6Q27.4 24.4 24.6 24.4H5.4Q2.6 24.4 2.4 21.6Z"
        {...felt('sun', 'sun-deep')}
      />
      <path d="M8.4 12.6L10.6 17.4M13.8 11.2L16 16M19.2 12.6L21.4 17.4" {...outline('sun-deep')} />
    </g>
  );
}

/** Market: a fruit stall under its striped awning. */
function Stall() {
  const roof = 'M5 3H25L28.2 11.4H1.8Z';
  return (
    <>
      <rect x={5} y={11} width={2.6} height={10} fill={paint('wood')} {...edge('wood-deep')} />
      <rect x={22.4} y={11} width={2.6} height={10} fill={paint('wood')} {...edge('wood-deep')} />
      <rect x={3.4} y={19.4} width={23.2} height={7.8} rx={1.4} {...felt('wood', 'wood-deep')} />
      <circle cx={10.4} cy={18} r={2.6} fill={paint('sunshine')} />
      <circle cx={15} cy={18} r={2.6} fill={paint('sunshine')} />
      <circle cx={19.6} cy={18} r={2.6} fill={paint('sunshine')} />
      <path d={roof} fill={paint('coral')} />
      <path d="M9 3H13L12.4 11.4H7.1ZM17 3H21L22.9 11.4H17.6Z" fill={paint('cloud')} />
      <path
        d="M1.8 11.4Q1.8 14.6 4.9 14.6Q8 14.6 8 11.4Q8 14.6 11.5 14.6Q15 14.6 15 11.4Q15 14.6 18.5 14.6Q22 14.6 22 11.4Q22 14.6 25.1 14.6Q28.2 14.6 28.2 11.4Z"
        fill={paint('coral')}
        {...edge('wood-deep')}
      />
      <path d={roof} {...outline('wood-deep')} />
    </>
  );
}

/** Clock Tower: the tower's clock face at ten past ten. */
function ClockFace() {
  return (
    <>
      <circle cx={15} cy={15} r={12.2} {...felt('sunshine', 'wood-deep')} />
      <circle cx={15} cy={15} r={8.8} fill={paint('cloud')} />
      <path d="M15 15L10.8 12.4M15 15L20.6 11.2" {...outline('wood-deep')} />
      <circle cx={15} cy={15} r={1.8} fill={paint('wood-deep')} />
    </>
  );
}

/** Builder's Yard: the yard's measuring ruler. */
function Ruler() {
  return (
    <g transform="rotate(-38 15 15)">
      <rect x={1.2} y={10} width={27.6} height={10} rx={1.6} {...felt('sunshine', 'wood-deep')} />
      <path
        d="M6.4 10V14.4M11.2 10V16.6M16 10V14.4M20.8 10V16.6M25.6 10V14.4"
        {...outline('wood-deep')}
      />
    </g>
  );
}

/** Weigh Station: the level balance. */
function Balance() {
  const pan = (x: number) =>
    `M${x - 6} 14.4H${x + 6}Q${x + 6} 20.6 ${x} 20.6Q${x - 6} 20.6 ${x - 6} 14.4Z`;
  return (
    <>
      <path d="M3 14.4L7.4 6.6L11.8 14.4M18.2 14.4L22.6 6.6L27 14.4" {...outline('wood-deep')} />
      <rect x={13.4} y={6} width={3.2} height={19} fill={paint('wood')} {...edge('wood-deep')} />
      <rect x={4.4} y={5} width={21.2} height={3.2} rx={1.2} {...felt('wood', 'wood-deep')} />
      <rect x={8.4} y={23.8} width={13.2} height={3.4} rx={1.4} {...felt('wood', 'wood-deep')} />
      <path d={pan(7.4)} {...felt('sunshine', 'wood-deep')} />
      <path d={pan(22.6)} {...felt('sunshine', 'wood-deep')} />
      <circle cx={15} cy={4.4} r={2.4} {...felt('sunshine', 'wood-deep')} />
    </>
  );
}

/** Rhythm Orchard: the drum. */
function Drum() {
  return (
    <g transform="translate(0 -0.5)">
      <path d="M3 9.4V21.4Q3 26.2 15 26.2Q27 26.2 27 21.4V9.4Z" {...felt('coral', 'coral-deep')} />
      <path d="M4.6 13.6L9.4 22.4L15 14.4L20.6 22.4L25.4 13.6" {...outline('cloud')} />
      <ellipse cx={15} cy={9.4} rx={12} ry={4.6} {...felt('cloud', 'coral-deep')} />
    </g>
  );
}

/**
 * Puzzle Tower: a puzzle piece in the tower's blue, a knob on top and on the right and a notch on
 * the left (not the star on its top: the recommended card's badge is a gold star).
 */
function PuzzlePiece() {
  return (
    <path
      transform="translate(-0.9 0.9)"
      d="M4 8H10.6A3.4 3.4 0 1 1 15.4 8H22V14.6A3.4 3.4 0 1 1 22 19.4V26H4V19.4A3.4 3.4 0 1 0 4 14.6Z"
      {...felt('sea', 'wood-deep')}
    />
  );
}

/** Practice Pier: the pier's life ring. */
function LifeRing() {
  return (
    <>
      <circle cx={15} cy={15} r={9.3} fill="none" stroke={paint('coral')} strokeWidth={6.6} />
      <circle
        cx={15}
        cy={15}
        r={9.3}
        fill="none"
        stroke={paint('cloud')}
        strokeWidth={6.6}
        strokeDasharray="7.3 7.3"
        strokeDashoffset={3.65}
      />
      <circle cx={15} cy={15} r={12.6} {...outline('coral-deep')} />
      <circle cx={15} cy={15} r={6} {...outline('coral-deep')} />
    </>
  );
}

/** Each place's emblem (the 13 workshops and the Practice Pier). */
export const PLACE_EMBLEMS: Readonly<Partial<Record<BuildingArtId, () => ReactElement>>> = {
  'road-crew': Cone,
  'lantern-grove': Lantern,
  'ten-boat-dock': Boat,
  'treasure-beach': Palm,
  'brick-factory': Bricks,
  'garden-terraces': Sprout,
  bakery: Loaf,
  market: Stall,
  'clock-tower': ClockFace,
  'builders-yard': Ruler,
  'weigh-station': Balance,
  'rhythm-orchard': Drum,
  'puzzle-tower': PuzzlePiece,
  'practice-pier': LifeRing,
};

/** A place's emblem as a standalone picture (decorative: the card names the place). */
export function PlaceEmblem({ id }: { id: BuildingArtId }) {
  const Draw = PLACE_EMBLEMS[id];
  if (!Draw) return null;
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" focusable="false" data-emblem={id}>
      <Draw />
    </svg>
  );
}

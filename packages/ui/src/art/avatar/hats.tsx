import { BRIM_Y } from './face';
import type { HairClass } from './hair';
import { circle, ellipse, Fill, P, Stitch, scallopEllipse, star } from './kit';
import { BEAD, CLOTH, CREAM, lightOf, shadeOf, threadOn } from './palette';

/*
 * Hats (05 §9), sewn as stuffed things with a real crown: every crown stands at least 0.4 as high
 * as it is wide, and every rim curves round the head (its middle a little higher than its ends), so
 * no hat reads as a flat bar laid on the hair. A covering hat hides the hair above its rim and lets
 * big hair puff out under it (`hairUnderHat`); the flower crown and the party hat sit on the hair and
 * hide none. The avatar makes room for a hat's outline (`hatOutline`), never the other way round:
 * no crown is pressed down to fit the ring.
 */

/** A covering hat's half-width at the rim, for each hair volume class. */
export const BRIM_HALF: Readonly<Record<HairClass, number>> = {
  close: 54,
  full: 59,
  tall: 60,
  covered: 60,
};

/** The top of a covering hat's crown (the head's own top is at y 34). */
const CROWN = 4;

/** Where a covering hat's rim ends at the sides (its middle is RISE higher); the cap's by default. */
const RIM: Readonly<Record<string, number>> = { beanie: BRIM_Y + 10, 'sun-hat': BRIM_Y + 6 };
export const rimOf = (id: string | null): number => RIM[id ?? ''] ?? BRIM_Y + 5;
const RISE = 5;

/** An arch from the current point at (100 - w, y) to (100 + w, y), its middle `rise` higher. */
const archTo = (w: number, y: number, rise: number) => `Q100,${y - 2 * rise} ${100 + w},${y}`;
/** The same arch back, right to left. */
const archBack = (w: number, y: number, rise: number) => `Q100,${y - 2 * rise} ${100 - w},${y}`;

/** A round crown: up from the rim (half-width w at y), full at the sides, to `top`. */
function crown(w: number, y: number, top: number, rise: number): string {
  const h = y - top;
  return `M${100 - w},${y}C${100 - w - 1},${y - h * 0.62} ${100 - w * 0.62},${top} 100,${top}C${100 + w * 0.62},${top} ${100 + w + 1},${y - h * 0.62} ${100 + w},${y}${archBack(w, y, rise)}Z`;
}

/** A band round the rim, `h` high, following its arch, with soft ends. */
function band(w: number, y: number, h: number, rise: number): string {
  return `M${100 - w},${y - h}${archTo(w, y - h, rise)}Q${100 + w + 3},${y - h / 2} ${100 + w},${y}${archBack(w, y, rise)}Q${100 - w - 3},${y - h / 2} ${100 - w},${y - h}Z`;
}

/** A front peak: a crescent under the rim, `w` half-wide, `drop` deep at its middle. */
function peak(w: number, y: number, rise: number, drop: number): string {
  return `M${100 - w},${y}${archTo(w, y, rise)}C${100 + w + 3},${y + drop * 0.7} ${100 + w * 0.5},${y + drop} 100,${y + drop}C${100 - w * 0.5},${y + drop} ${100 - w - 3},${y + drop * 0.7} ${100 - w},${y}Z`;
}

function Cap({ w, c }: { w: number; c: string }) {
  const y = rimOf('cap');
  const light = lightOf(c);
  const bill = shadeOf(shadeOf(c));
  return (
    <g data-part="hat-cap">
      <P d={crown(w, y, CROWN + 3, 5)} fill={c} grain puff lift />
      {/* The front panel, a lighter felt, with its star. */}
      <P
        inner
        d={`M${100 - w * 0.56},${y - 3}C${100 - w * 0.56},${y - 28} ${100 - w * 0.3},${CROWN + 5} 100,${CROWN + 4}C${100 + w * 0.3},${CROWN + 5} ${100 + w * 0.56},${y - 28} ${100 + w * 0.56},${y - 3}Q100,${y - 8} ${100 - w * 0.56},${y - 3}Z`}
        fill={light}
        puff
      />
      <Stitch
        d={`M${100 - w * 0.66},${y - 7}C${100 - w * 0.66},${y - 30} ${100 - w * 0.38},${CROWN + 9} ${100 - w * 0.16},${CROWN + 6}M${100 + w * 0.66},${y - 7}C${100 + w * 0.66},${y - 30} ${100 + w * 0.38},${CROWN + 9} ${100 + w * 0.16},${CROWN + 6}`}
        color={threadOn(c)}
      />
      <P inner d={star(100, y - 25, 10)} fill={shadeOf(c)} puff />
      <P d={peak(w * 0.86, y - 2, 7, 13)} fill={bill} puff lift />
      <Stitch
        d={`M${100 - w * 0.74},${y + 2}C${100 - w * 0.5},${y + 9} ${100 + w * 0.5},${y + 9} ${100 + w * 0.74},${y + 2}`}
        color={threadOn(bill)}
      />
      <P d={ellipse(100, CROWN + 3, 6, 3.6)} fill={shadeOf(c)} puff />
    </g>
  );
}

function Beanie({ w, c }: { w: number; c: string }) {
  const y = rimOf('beanie');
  const top = CROWN + 8;
  const h = 17;
  const rise = RISE;
  // The knit's columns: from the cuff up to the pompom, closer together at the top.
  const ribs = [-0.72, -0.44, -0.15, 0.15, 0.44, 0.72]
    .map(
      (t) =>
        `M${100 + w * t},${y - h - 2}C${100 + w * t * 1.02},${y - 32} ${100 + w * t * 0.75},${top + 8} ${100 + w * t * 0.32},${top + 4}`,
    )
    .join('');
  return (
    <g data-part="hat-beanie">
      <P d={crown(w - 2, y - 6, top, rise)} fill={c} grain puff lift />
      <Stitch d={ribs} color={threadOn(c)} />
      <P d={band(w + 1, y, h, rise)} fill={shadeOf(c)} puff lift />
      <Fill min="md">
        {[-0.84, -0.63, -0.42, -0.21, 0, 0.21, 0.42, 0.63, 0.84].map((t) => {
          const mid = y - rise * (1 - t * t);
          return (
            <path
              key={t}
              d={`M${100 + w * t},${mid - h + 3.5}L${100 + w * t},${mid - 3.5}`}
              stroke={lightOf(c)}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          );
        })}
      </Fill>
      <P d={scallopEllipse(100, top - 1, 9, 9, 11)} fill={lightOf(c)} puff lift />
    </g>
  );
}

/** How far the sun hat's brim reaches on each side. */
const sunBrim = (w: number) => w + 24;

function SunHat({ w, c }: { w: number; c: string }) {
  const y = BRIM_Y + 3;
  const r = sunBrim(w);
  const cw = w * 0.8;
  // A soft brim that dips at the sides, with the crown standing in it.
  const brim = `M${100 - r},${y + 11}C${100 - r + 6},${y - 6} ${100 - cw},${y - 13} 100,${y - 13}C${100 + cw},${y - 13} ${100 + r - 6},${y - 6} ${100 + r},${y + 11}C${100 + r - 4},${y + 17} ${100 + r * 0.6},${y + 7} 100,${y + 7}C${100 - r * 0.6},${y + 7} ${100 - r + 4},${y + 17} ${100 - r},${y + 11}Z`;
  return (
    <g data-part="hat-sun">
      <P d={brim} fill={c} grain puff lift />
      <Stitch
        d={`M${100 - r + 7},${y + 9}C${100 - r * 0.6},${y + 1} ${100 - r * 0.3},${y + 1.5} 100,${y + 1.5}C${100 + r * 0.3},${y + 1.5} ${100 + r * 0.6},${y + 1} ${100 + r - 7},${y + 9}`}
        color={threadOn(c)}
      />
      <P d={crown(cw, y - 3, CROWN, 4)} fill={c} grain puff lift />
      <Stitch
        d={`M${100 - cw * 0.72},${CROWN + 17}Q100,${CROWN + 5} ${100 + cw * 0.72},${CROWN + 17}`}
        color={threadOn(c)}
      />
      <P d={band(cw + 0.5, y - 3, 13, 4)} fill={CLOTH.coral as string} puff />
    </g>
  );
}

function Captain({ w }: { w: number }) {
  const y = rimOf('hat-captain');
  const navy = CLOTH.navy as string;
  // A sailor-captain cap: a full, pale crown that swells out over a navy band, a black peak and a
  // gold anchor badge.
  const pale = '#d9e6f2';
  const bw = w - 1;
  const flare = w + 6;
  const top = CROWN - 3;
  const crownD = `M${100 - bw + 2},${y - 13}C${100 - flare - 4},${y - 22} ${100 - flare - 3},${top + 13} ${100 - flare + 10},${top + 8}Q100,${top - 8} ${100 + flare - 10},${top + 8}C${100 + flare + 3},${top + 13} ${100 + flare + 4},${y - 22} ${100 + bw - 2},${y - 13}${archBack(bw - 2, y - 13, 5)}Z`;
  return (
    <g data-part="hat-captain">
      <P d={crownD} fill={pale} grain puff lift />
      <Stitch
        d={`M${100 - flare + 6},${top + 15}Q100,${top} ${100 + flare - 6},${top + 15}`}
        color={navy}
      />
      <P d={band(bw, y, 14, 5)} fill={navy} puff lift />
      <Stitch d={`M${100 - bw + 4},${y - 10}${archTo(bw - 4, y - 10, 5)}`} color={CREAM} />
      <P d={peak(w * 0.76, y, 5, 11)} fill={BEAD} lift />
      <Fill min="md">
        <path
          d={`M${100 - w * 0.5},${y + 3}Q100,${y + 9} ${100 + w * 0.5},${y + 3}`}
          stroke="#8a8f9c"
          strokeWidth={1.6}
          strokeLinecap="round"
          fill="none"
        />
      </Fill>
      {/* A gold felt anchor badge. */}
      <P d={circle(100, y - 22, 10)} fill="#e8b23a" puff lift />
      <Fill min="md">
        <path
          d={`M100,${y - 27}L100,${y - 16}M94.5,${y - 20}Q100,${y - 12} 105.5,${y - 20}M96.5,${y - 25}L103.5,${y - 25}`}
          stroke={navy}
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
        />
      </Fill>
    </g>
  );
}

const FLOWERS = [
  { dx: -47, r: 0.95, c: '#e98bb0' },
  { dx: -25, r: 1.15, c: '#e8b23a' },
  { dx: 0, r: 1.35, c: '#f4ead2' },
  { dx: 25, r: 1.15, c: '#a98bd6' },
  { dx: 47, r: 0.95, c: '#e98bb0' },
] as const;
/** The crown of flowers lies on an arch over the forehead, from its ends up to its middle. */
const flowerY = (dx: number) => BRIM_Y + 5 - 18 * (1 - (dx / 50) ** 2);

function FlowerCrown() {
  // A ring of felt flowers on the hair (it hides no hair): five full blossoms with leaves between.
  return (
    <g data-part="hat-flower-crown">
      {[-37, -13, 13, 37].map((dx) =>
        [-1, 1].map((s) => (
          <P
            key={`${dx}${s}`}
            d="M0,0C-6,-4 -6,-12 0,-17C6,-12 6,-4 0,0Z"
            transform={`translate(${100 + dx} ${flowerY(dx) + s * 1.5}) rotate(${dx * 0.9 + (s < 0 ? 0 : 180)})`}
            fill={s < 0 ? '#6f9c5f' : '#5d8650'}
            puff
          />
        )),
      )}
      {FLOWERS.map(({ dx, r, c }) => (
        <g key={dx} transform={`translate(${100 + dx} ${flowerY(dx)}) scale(${r})`}>
          {[0, 72, 144, 216, 288].map((a) => (
            <P key={a} d={ellipse(0, -6.4, 5, 6.2)} transform={`rotate(${a})`} fill={c} puff />
          ))}
          <P d={circle(0, 0, 3.8)} fill={c === '#e8b23a' ? '#b5553f' : '#e8b23a'} puff />
        </g>
      ))}
    </g>
  );
}

/** The party hat's cone, before its tilt: its foot's middle, half-width and tip. */
const CONE = { x: 100, y: 42, half: 29, tip: -3, tilt: 9 } as const;

function FestivalHat() {
  // A party cone standing on the hair (it hides none), a little to one side.
  const c = CLOTH.berry as string;
  const gold = '#e8b23a';
  const { x, y, half, tip, tilt } = CONE;
  const at = (t: number) => half * (1 - t) + 3 * t;
  const ring = (t: number) => {
    const yy = y - (y - tip) * t;
    return `M${x - at(t) + 2},${yy}Q${x},${yy + 10 * (1 - t)} ${x + at(t) - 2},${yy}`;
  };
  return (
    <g data-part="hat-festival" transform={`rotate(${tilt} ${x} ${y})`}>
      <P
        d={`M${x - half},${y}Q${x},${y + 13} ${x + half},${y}L${x + 3},${tip}Q${x},${tip - 3} ${x - 3},${tip}Z`}
        fill={c}
        grain
        puff
        lift
      />
      <Fill min="md">
        <path
          d={`${ring(0.32)}${ring(0.6)}`}
          stroke={gold}
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray="0.1 7.5"
          fill="none"
        />
      </Fill>
      <P
        d={`M${x - half - 1.5},${y - 3}Q${x},${y + 9} ${x + half + 1.5},${y - 3}L${x + half + 2},${y + 3}Q${x},${y + 17} ${x - half - 2},${y + 3}Z`}
        fill={gold}
        puff
        lift
      />
      <P d={circle(x, tip - 2, 7.5)} fill="#f4ead2" puff lift />
    </g>
  );
}

/**
 * The outermost points of a hat (head units, before the head's scale), as each drawing above makes
 * them. A picture that shows the head keeps these inside it (AvatarDoll), so no hat is ever cut.
 */
export function hatOutline(
  id: string | null,
  hairClass: HairClass,
): readonly (readonly [number, number])[] {
  if (!id) return [];
  const w = BRIM_HALF[hairClass];
  const both = (dx: number, y: number) => [[100 - dx, y] as const, [100 + dx, y] as const];
  switch (id) {
    case 'beanie':
      return [[100, CROWN - 3], ...both(w * 0.62, CROWN + 15), ...both(w + 3, BRIM_Y)];
    case 'sun-hat':
      return [
        [100, CROWN],
        ...both(w * 0.5, CROWN + 5),
        ...both(sunBrim(w), BRIM_Y + 10),
        ...both(sunBrim(w) - 4, BRIM_Y + 18),
      ];
    case 'hat-captain':
      return [[100, CROWN - 4], ...both(w * 0.6, CROWN), ...both(w + 8, CROWN + 11)];
    case 'hat-flower-crown':
      return [[100, BRIM_Y - 30], ...both(60, BRIM_Y), ...both(56, BRIM_Y + 12)];
    case 'hat-festival': {
      const a = (CONE.tilt * Math.PI) / 180;
      const turn = (dx: number, dy: number) =>
        [
          CONE.x + dx * Math.cos(a) - dy * Math.sin(a),
          CONE.y + dx * Math.sin(a) + dy * Math.cos(a),
        ] as const;
      const pom = CONE.tip - 2 - CONE.y;
      return [turn(0, pom - 7.5), turn(5.3, pom - 5.3), turn(7.5, pom), turn(-5.3, pom - 5.3)];
    }
    default:
      return [[100, CROWN - 1], ...both(w * 0.6, CROWN + 9), ...both(w + 1, BRIM_Y - 10)];
  }
}

/** Whether a hat hides the hair above its rim (a flower crown and a party hat sit on the hair). */
export function hatCovers(id: string | null): boolean {
  return id !== null && id !== 'hat-flower-crown' && id !== 'hat-festival';
}

/**
 * The region where hair shows under a covering hat: it follows the hat's rim, then slopes out from
 * the rim's ends, so big hair puffs out under the hat and none shows beside it. `grow` widens the
 * slope for the edge pass, so the cut keeps its same-hue edge; neither pass starts above the rim.
 */
export function hairUnderHat(id: string | null, hairClass: HairClass, grow = 0): string {
  const w = BRIM_HALF[hairClass] - 1;
  const y = rimOf(id);
  const bend = w + 12 + grow;
  const out = w + 25 + grow;
  return `M${100 - w},${y}${archTo(w, y, RISE + 3)}C${100 + bend},${y} ${100 + out},${y + 12 - grow} ${100 + out},${y + 34}L${100 + out},320L${100 - out},320L${100 - out},${y + 34}C${100 - out},${y + 12 - grow} ${100 - bend},${y} ${100 - w},${y}Z`;
}

export function Hat({
  id,
  hairClass,
  color,
}: {
  id: string | null;
  hairClass: HairClass;
  color: string;
}) {
  if (!id) return null;
  const w = BRIM_HALF[hairClass];
  const c = CLOTH[color] ?? (CLOTH.coral as string);
  const art =
    id === 'beanie' ? (
      <Beanie w={w} c={c} />
    ) : id === 'sun-hat' ? (
      <SunHat w={w} c={CLOTH.sand as string} />
    ) : id === 'hat-captain' ? (
      <Captain w={w} />
    ) : id === 'hat-flower-crown' ? (
      <FlowerCrown />
    ) : id === 'hat-festival' ? (
      <FestivalHat />
    ) : (
      <Cap w={w} c={c} />
    );
  return (
    <g data-layer="hat" data-option={id}>
      {art}
    </g>
  );
}

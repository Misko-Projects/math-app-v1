import { BRIM_Y, EYE_DX, EYE_Y } from './face';
import type { HairClass } from './hair';
import { circle, ellipse, Fill, P, roundRect, Stitch, Thread, useDoll } from './kit';
import { BEAD, CLOTH, CREAM, FRAME, lightOf, shadeOf, threadOn } from './palette';

/*
 * Glasses, hats and accessories (05 §9). Glasses sit on the eyes, their temple arms stop at
 * x 56 / 144 (no hair comes inside that), so hair and glasses never cross. A hat sits on BRIM_Y;
 * its brim is as wide as the hair's volume class needs (hair.tsx), and the hat hides every hair
 * part above BRIM_Y, so no hair pokes through a crown.
 */

// ---------------------------------------------------------------- glasses

interface Lens {
  d: (cx: number) => string;
  w: number;
  /** Half the lens width (where the bridge and the arms join). */
  half: number;
}

const LENSES: Readonly<Record<string, Lens>> = {
  round: { d: (x) => circle(x, EYE_Y, 12.6), w: 3, half: 12.6 },
  square: { d: (x) => roundRect(x - 13, EYE_Y - 11, 26, 22, 5), w: 3, half: 13 },
  oval: { d: (x) => ellipse(x, EYE_Y, 13.6, 10.6), w: 3, half: 13.6 },
  'cat-eye': {
    d: (x) =>
      x < 100
        ? `M${x - 15},${EYE_Y - 8}C${x - 6},${EYE_Y - 12} ${x + 8},${EYE_Y - 11} ${x + 12.5},${EYE_Y - 6}C${x + 14},${EYE_Y + 4} ${x + 8},${EYE_Y + 10} ${x - 1},${EYE_Y + 10}C${x - 9},${EYE_Y + 10} ${x - 13},${EYE_Y + 2} ${x - 15},${EYE_Y - 8}Z`
        : `M${x + 15},${EYE_Y - 8}C${x + 6},${EYE_Y - 12} ${x - 8},${EYE_Y - 11} ${x - 12.5},${EYE_Y - 6}C${x - 14},${EYE_Y + 4} ${x - 8},${EYE_Y + 10} ${x + 1},${EYE_Y + 10}C${x + 9},${EYE_Y + 10} ${x + 13},${EYE_Y + 2} ${x + 15},${EYE_Y - 8}Z`,
    w: 3.2,
    half: 13.5,
  },
  chunky: { d: (x) => roundRect(x - 14, EYE_Y - 12, 28, 24, 9), w: 4.6, half: 14 },
  wire: { d: (x) => circle(x, EYE_Y, 12.2), w: 1.8, half: 12.2 },
};

export function Glasses({ id }: { id: string | null }) {
  const { edge, tier } = useDoll();
  if (!id || edge) return null;
  const lens = LENSES[id] ?? (LENSES.round as Lens);
  const c = FRAME[id] ?? (FRAME.round as string);
  // At the small tier a frame is drawn thicker, so it still reads at 20 px.
  const w = tier === 'sm' ? Math.max(lens.w, 3.6) + 1 : lens.w;
  const lx = 100 - EYE_DX;
  const rx = 100 + EYE_DX;
  return (
    <g data-layer="glasses" data-option={id} fill="none" stroke={c} strokeWidth={w}>
      <path d={lens.d(lx)} fill="#ffffff" fillOpacity={0.14} data-part="lens" />
      <path d={lens.d(rx)} fill="#ffffff" fillOpacity={0.14} data-part="lens" />
      <path d={`M${lx + lens.half},${EYE_Y - 2}Q100,${EYE_Y - 7} ${rx - lens.half},${EYE_Y - 2}`} />
      <path
        d={`M${lx - lens.half},${EYE_Y - 3}L56,${EYE_Y - 4}M${rx + lens.half},${EYE_Y - 3}L144,${EYE_Y - 4}`}
        strokeLinecap="round"
        data-part="temple"
      />
    </g>
  );
}

// ---------------------------------------------------------------- hats

/** The brim's half-width for each hair volume class: wide enough to cover the hair at BRIM_Y. */
export const BRIM_HALF: Readonly<Record<HairClass, number>> = {
  close: 57,
  full: 64,
  tall: 80,
  covered: 66,
};

/** The crown's top: the hat clears the ring as the hair does (a hat never rises above the hair). */
const CROWN = 30;

/** The crown never grows with the brim: on tall hair the brim widens, the crown stays a crown. */
const crownOf = (w: number) => Math.min(w, 60);

/** A hat's crown: a felt dome from the brim (y) up to CROWN, `w` half-wide at the brim. */
function dome(w: number, y: number, top = CROWN): string {
  const h = y - top;
  return `M${100 - w},${y}C${100 - w},${y - h * 0.78} ${100 - w * 0.55},${top} 100,${top}C${100 + w * 0.55},${top} ${100 + w},${y - h * 0.78} ${100 + w},${y}Z`;
}

/** A band round the brim line, `w` half-wide, from y - h to y + 3. */
function band(w: number, y: number, h: number): string {
  return `M${100 - w - 1},${y - h}L${100 + w + 1},${y - h}C${101 + w},${y - h} ${102 + w},${y + 3} ${100 + w},${y + 3}L${100 - w},${y + 3}C${98 - w},${y + 3} ${99 - w},${y - h} ${100 - w - 1},${y - h}Z`;
}

function Cap({ w, c }: { w: number; c: string }) {
  const y = BRIM_Y + 3;
  // The bill reaches at most 86 units right of centre, so on tall hair it stays inside the ring.
  const cw = crownOf(w);
  const t = Math.min(w + 22, 86);
  const bill = `M${100 + w * 0.2},${y - 2}C${100 + w * 0.7},${y - 6} ${100 + t - 6},${y - 4} ${100 + t},${y + 4}C${100 + t - 6},${y + 10} ${100 + w * 0.6},${y + 9} ${100 + w * 0.2},${y + 5}Z`;
  return (
    <g data-part="hat-cap">
      <P d={dome(crownOf(w), y)} fill={c} grain puff lift />
      <P d={bill} fill={shadeOf(c)} />
      <P d={band(w, y, 6)} fill={lightOf(c)} />
      <Stitch d={`M100,${CROWN + 2}L100,${y - 8}`} color={threadOn(c)} />
      <Stitch
        d={`M${100 - cw * 0.62},${y - 8}C${100 - cw * 0.6},${y - 16} ${100 - cw * 0.3},${CROWN + 4} 100,${CROWN + 2}M${100 + cw * 0.62},${y - 8}C${100 + cw * 0.6},${y - 16} ${100 + cw * 0.3},${CROWN + 4} 100,${CROWN + 2}`}
        color={threadOn(c)}
      />
      <P d={circle(100, CROWN, 3.6)} fill={shadeOf(c)} />
    </g>
  );
}

function Beanie({ w, c }: { w: number; c: string }) {
  const y = BRIM_Y + 6;
  return (
    <g data-part="hat-beanie">
      <P d={dome(crownOf(w), y, CROWN + 2)} fill={c} grain puff lift />
      <P d={band(w + 1, y, 11)} fill={shadeOf(c)} puff />
      <Fill min="md">
        {[-0.7, -0.35, 0, 0.35, 0.7].map((t) => (
          <path
            key={t}
            d={`M${100 + w * t},${y - 9}L${100 + w * t},${y + 1}`}
            stroke={lightOf(c)}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        ))}
      </Fill>
      <P d={circle(100, CROWN, 7)} fill={lightOf(c)} puff lift />
    </g>
  );
}

function SunHat({ w, c }: { w: number; c: string }) {
  const y = BRIM_Y + 2;
  // The brim is capped at 88 units each side, so on tall hair it still stays inside the ring.
  return (
    <g data-part="hat-sun">
      <P d={ellipse(100, y, Math.min(w + 22, 88), 10)} fill={c} grain puff lift />
      <P d={dome(crownOf(w) * 0.9, y - 2, CROWN + 2)} fill={c} grain puff />
      <P d={band(crownOf(w) * 0.9, y - 2, 6)} fill={CLOTH.coral as string} />
      <Stitch
        d={`M${100 - Math.min(w + 14, 80)},${y + 2}Q100,${y + 9} ${100 + Math.min(w + 14, 80)},${y + 2}`}
        color={threadOn(c)}
      />
    </g>
  );
}

function Captain({ w }: { w: number }) {
  const y = BRIM_Y + 3;
  const navy = CLOTH.navy as string;
  // A sailor-captain cap: a pale blue-white crown that flares wider than the band at its flat top,
  // a navy band, a black peak and a gold anchor badge.
  const crown = '#d9e6f2';
  const cw = crownOf(w);
  const top = y - 25;
  const crownD = `M${100 - cw * 0.82},${y - 6}L${100 - cw * 0.98},${top + 5}Q${100 - cw},${top} ${100 - cw * 0.86},${top}L${100 + cw * 0.86},${top}Q${100 + cw},${top} ${100 + cw * 0.98},${top + 5}L${100 + cw * 0.82},${y - 6}Z`;
  const bill = `M${100 - cw * 0.75},${y + 1}Q100,${y + 15} ${100 + cw * 0.75},${y + 1}Z`;
  return (
    <g data-part="hat-captain">
      <P d={crownD} fill={crown} grain puff lift />
      <Stitch d={`M${100 - cw * 0.9},${top + 6}L${100 + cw * 0.9},${top + 6}`} color={navy} />
      <P d={band(w, y, 9)} fill={navy} puff />
      <P d={bill} fill={BEAD} />
      <Stitch d={`M${100 - w + 3},${y - 4}L${100 + w - 3},${y - 4}`} color={CREAM} />
      {/* A gold felt anchor badge. */}
      <P d={circle(100, y - 16, 6.5)} fill="#e8b23a" puff />
      <Fill min="md">
        <path
          d={`M100,${y - 20}L100,${y - 12}M96.5,${y - 14.5}Q100,${y - 11} 103.5,${y - 14.5}M97.5,${y - 18.5}L102.5,${y - 18.5}`}
          stroke={navy}
          strokeWidth={1.5}
          strokeLinecap="round"
          fill="none"
        />
      </Fill>
    </g>
  );
}

function FlowerCrown() {
  // A ring of felt flowers on the hair (it hides no hair): five blossoms along the brim line.
  const pts = [-48, -26, 0, 26, 48];
  const colors = ['#e98bb0', '#e8b23a', '#f4ead2', '#a98bd6', '#e98bb0'];
  return (
    <g data-part="hat-flower-crown">
      <Stitch
        d={`M50,${BRIM_Y + 4}Q100,${BRIM_Y - 12} 150,${BRIM_Y + 4}`}
        color="#6f9c5f"
        width={2.4}
        dash="9 2"
      />
      {pts.map((dx, i) => {
        const x = 100 + dx;
        const y = BRIM_Y + 4 - 16 * (1 - (dx / 50) ** 2);
        const c = colors[i] as string;
        return (
          <g key={dx}>
            {[0, 72, 144, 216, 288].map((a) => (
              <P
                key={a}
                d={ellipse(0, -5.2, 3.8, 5)}
                transform={`translate(${x} ${y}) rotate(${a})`}
                fill={c}
                puff
              />
            ))}
            <P d={circle(x, y, 2.8)} fill="#e8b23a" />
          </g>
        );
      })}
    </g>
  );
}

function FestivalHat({ w }: { w: number }) {
  const y = BRIM_Y + 4;
  const c = CLOTH.berry as string;
  const half = Math.min(w, 46);
  const cone = `M${100 - half},${y}Q100,${y + 6} ${100 + half},${y}L104,${CROWN - 2}Q100,${CROWN - 6} 96,${CROWN - 2}Z`;
  return (
    <g data-part="hat-festival">
      <P d={cone} fill={c} grain puff lift />
      <Fill min="md">
        <path
          d={`M${100 - half * 0.7},${y - 10}L${100 + half * 0.7},${y - 10}M${100 - half * 0.45},${y - 24}L${100 + half * 0.45},${y - 24}`}
          stroke="#e8b23a"
          strokeWidth={3.4}
          strokeLinecap="round"
          strokeDasharray="5 4"
        />
      </Fill>
      <P d={band(half, y, 5)} fill="#e8b23a" />
      <P d={circle(100, CROWN - 4, 6)} fill="#f4ead2" puff lift />
    </g>
  );
}

/**
 * The outermost points of a hat (head units, before the head's scale): its top corners and brim
 * ends, as each drawing below makes them. A crop that shows the head keeps these inside it (the
 * bust, AvatarDoll), so a wide hat is never cut (19a follow-up: the captain hat's flared corners).
 */
export function hatOutline(
  id: string | null,
  hairClass: HairClass,
): readonly (readonly [number, number])[] {
  if (!id) return [];
  const w = BRIM_HALF[hairClass];
  const cw = crownOf(w);
  switch (id) {
    case 'beanie':
      return [
        [100 - w - 2, BRIM_Y - 5],
        [100 + w + 2, BRIM_Y - 5],
        [100, CROWN - 7],
      ];
    case 'sun-hat': {
      const rx = Math.min(w + 22, 88);
      return [
        [100 - rx, BRIM_Y + 2],
        [100 + rx, BRIM_Y + 2],
        [100, CROWN + 2],
      ];
    }
    case 'hat-captain':
      return [
        [100 - cw, BRIM_Y - 22],
        [100 + cw, BRIM_Y - 22],
        [100 - w - 1, BRIM_Y - 6],
        [100 + w + 1, BRIM_Y - 6],
      ];
    case 'hat-flower-crown':
      return [
        [42, BRIM_Y + 6],
        [158, BRIM_Y + 6],
        [100, BRIM_Y - 22],
      ];
    case 'hat-festival': {
      const half = Math.min(w, 46);
      return [
        [100 - half - 1, BRIM_Y + 1],
        [100 + half + 1, BRIM_Y + 1],
        [100, CROWN - 10],
      ];
    }
    default: {
      const t = Math.min(w + 22, 86);
      return [
        [100 - w - 1, BRIM_Y - 3],
        [100 + t, BRIM_Y + 7],
        [100, CROWN - 4],
      ];
    }
  }
}

/** Whether a hat hides the hair above BRIM_Y (a flower crown sits on the hair and hides none). */
export function hatCovers(id: string | null): boolean {
  return id !== null && id !== 'hat-flower-crown';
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
      <FestivalHat w={w} />
    ) : (
      <Cap w={w} c={c} />
    );
  return (
    <g data-layer="hat" data-option={id} data-brim={w}>
      {art}
    </g>
  );
}

// ---------------------------------------------------------------- accessories

/** Worn round the neck (over the top, under the chin). */
export function NeckAccessory({ id }: { id: string | null }) {
  if (id === 'scarf') {
    const c = CLOTH.sunshine as string;
    return (
      <g data-layer="accessory" data-option={id}>
        <P
          d="M80,128C88,139 112,139 120,128L125,140C114,153 86,153 75,140Z"
          fill={c}
          grain
          puff
          lift
        />
        <P
          d="M110,143L124,141L128,177C128,180 126,181 123,181L115,181C112,181 111,179 111,177Z"
          fill={shadeOf(c)}
          puff
          lift
        />
        <Fill min="md">
          <path d="M112,171L127,171M112,165L127,165" stroke={lightOf(c)} strokeWidth={2.4} />
        </Fill>
        <Stitch d="M78,136C88,147 112,147 122,136" color={threadOn(c)} />
      </g>
    );
  }
  if (id === 'accessory-shell-necklace') {
    return (
      <g data-layer="accessory" data-option={id}>
        <Thread d="M84,138Q100,156 116,138" color="#8a6a4a" width={1.6} />
        {[
          [90, 148],
          [100, 152],
          [110, 148],
        ].map(([x = 0, y = 0], i) => (
          <g key={x}>
            <P
              d={`M${x - 5},${y - 1}Q${x},${y - 8} ${x + 5},${y - 1}L${x},${y + 5}Z`}
              fill={i === 1 ? '#f0b8a8' : '#f4ead2'}
              puff
              lift
            />
            <Fill min="md">
              <path
                d={`M${x},${y + 4}L${x},${y - 4}M${x - 2.5},${y + 2}L${x - 2},${y - 3}M${x + 2.5},${y + 2}L${x + 2},${y - 3}`}
                stroke="#c9a27a"
                strokeWidth={0.9}
              />
            </Fill>
          </g>
        ))}
      </g>
    );
  }
  if (id === 'accessory-star-cape') {
    // The cape's clasp at the neck (the cape itself hangs behind the body: BackAccessory).
    return (
      <g data-layer="accessory" data-option={id}>
        <Thread d="M82,137Q100,146 118,137" color={shadeOf(CLOTH.flower as string)} width={3} />
        <P d={star(100, 143, 7)} fill="#e8b23a" puff lift />
      </g>
    );
  }
  return null;
}

/** Worn behind the body (the star cape). */
export function BackAccessory({ id }: { id: string | null }) {
  if (id !== 'accessory-star-cape') return null;
  const c = CLOTH.flower as string;
  return (
    <g data-layer="accessory-back" data-option={id}>
      {/* One piece from the shoulders down, wider than the body all the way, falling behind it;
          the star clasp at the neck holds it (NeckAccessory). */}
      <P
        d="M62,134C50,138 44,148 42,160L32,222Q100,236 168,222L158,160C156,148 150,138 138,134Q100,128 62,134Z"
        fill={c}
        grain
        puff
      />
      <Stitch d="M38,216Q100,229 162,216" color={threadOn(c)} />
      <Stitch d="M47,160L39,212M153,160L161,212" color={threadOn(c)} />
      <P d={star(44, 200, 6)} fill="#e8b23a" />
      <P d={star(156, 200, 6)} fill="#e8b23a" />
    </g>
  );
}

/**
 * Worn on the head, at the side (the bow). Drawn with the hair, under glasses. A doll wears a hat
 * or a head accessory, never both through each other: under any hat the bow is not drawn.
 */
export function HeadAccessory({ id, hat }: { id: string | null; hat: string | null }) {
  if (id !== 'bow' || hat !== null) return null;
  const c = CLOTH.berry as string;
  return (
    <g data-layer="accessory-head" data-option={id}>
      <P d="M138,52C130,40 124,48 126,56C124,64 132,68 138,60Z" fill={c} puff lift />
      <P d="M142,52C150,40 158,46 156,56C158,66 148,68 142,60Z" fill={c} puff lift />
      <P d={circle(140, 56, 4.4)} fill={shadeOf(c)} puff />
    </g>
  );
}

/** A five-pointed felt star. */
function star(cx: number, cy: number, r: number): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.48 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
  });
  return `M${pts.join('L')}Z`;
}

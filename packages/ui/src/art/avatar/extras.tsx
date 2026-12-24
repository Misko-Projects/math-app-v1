import { EYE_DX, EYE_Y } from './face';
import { circle, ellipse, Fill, P, roundRect, Stitch, star, Thread, useDoll } from './kit';
import { CLOTH, FRAME, lightOf, shadeOf, threadOn } from './palette';

/*
 * Glasses and accessories (05 §9); hats are in hats.tsx. Glasses sit on the eyes, their temple arms
 * stop at x 56 / 144 (no hair comes inside that), so hair and glasses never cross.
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

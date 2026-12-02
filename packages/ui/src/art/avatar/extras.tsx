import { circle, ellipse, Fill, P, roundRect, Stitch, useDoll } from './kit';
import { BRIM_Y, EYE_DX, EYE_Y } from './face';
import type { HairClass } from './hair';
import { CLOTH, FRAME, lightOf, shadeOf, threadOn } from './palette';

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

function Cap({ w }: { w: number }) {
  const c = CLOTH.coral as string;
  const y = BRIM_Y + 3;
  const dome = `M${100 - w},${y}C${100 - w},${y - 32} ${100 - w * 0.55},${y - 41} 100,${y - 41}C${100 + w * 0.55},${y - 41} ${100 + w},${y - 32} ${100 + w},${y}Z`;
  const band = `M${100 - w - 1},${y - 6}L${100 + w + 1},${y - 6}C${101 + w},${y - 6} ${102 + w},${y + 3} ${100 + w},${y + 3}L${100 - w},${y + 3}C${98 - w},${y + 3} ${99 - w},${y - 6} ${100 - w - 1},${y - 6}Z`;
  const bill = `M${100 + w * 0.2},${y - 2}C${100 + w * 0.7},${y - 6} ${100 + w + 18},${y - 4} ${100 + w + 26},${y + 4}C${100 + w + 20},${y + 10} ${100 + w * 0.6},${y + 9} ${100 + w * 0.2},${y + 5}Z`;
  return (
    <g data-part="hat-cap">
      <P d={dome} fill={c} grain puff lift />
      <P d={bill} fill={shadeOf(c)} puff />
      <P d={band} fill={lightOf(c)} />
      <Stitch d={`M100,${y - 39}L100,${y - 8}`} color={threadOn(c)} />
      <Stitch
        d={`M${100 - w * 0.62},${y - 8}C${100 - w * 0.6},${y - 26} ${100 - w * 0.3},${y - 36} 100,${y - 39}M${100 + w * 0.62},${y - 8}C${100 + w * 0.6},${y - 26} ${100 + w * 0.3},${y - 36} 100,${y - 39}`}
        color={threadOn(c)}
      />
      <P d={circle(100, y - 41, 4)} fill={shadeOf(c)} />
    </g>
  );
}

export function Hat({ id, hairClass }: { id: string | null; hairClass: HairClass }) {
  if (!id) return null;
  const w = BRIM_HALF[hairClass];
  return (
    <g data-layer="hat" data-option={id} data-brim={w}>
      <Cap w={w} />
    </g>
  );
}

// ---------------------------------------------------------------- accessories

/** Worn round the neck (over the top, under the chin). */
export function NeckAccessory({ id }: { id: string | null }) {
  if (id !== 'scarf') return null;
  const c = CLOTH.sunshine as string;
  return (
    <g data-layer="accessory" data-option={id}>
      <P d="M80,127C88,138 112,138 120,127L125,139C114,152 86,152 75,139Z" fill={c} grain />
      <P d="M110,142L124,140L128,176C128,179 126,180 123,180L115,180C112,180 111,178 111,176Z" fill={shadeOf(c)} />
      <Fill min="md">
        <path d="M112,170L127,170M112,164L127,164" stroke={lightOf(c)} strokeWidth={2.4} />
      </Fill>
      <Stitch d="M78,135C88,146 112,146 122,135" color={threadOn(c)} />
    </g>
  );
}

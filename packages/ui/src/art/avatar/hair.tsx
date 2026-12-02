import type { ReactNode } from 'react';
import { circle, ellipse, Fill, P, scallopArc, Stitch } from './kit';
import { edgeOn, HAIR, lightOf, type SkinFelt, shadeOf, threadOn } from './palette';
import { cloth } from './body';

/*
 * Hair (05 §9): 16 styles, each sewn from layered felt with its own texture (locks, coils,
 * braid segments, loc wraps), and two covered styles cut from fabric with folds. Every style is
 * drawn in up to two parts:
 *
 *   back   behind the head and body (volume, length, a drape),
 *   front  over the face's edge (the hairline, fringe, locks over the shoulders, a hijab's hem).
 *
 * Each style has a volume class, which decides the hat it takes (hats.tsx): `close` and `full`
 * hair takes a hat's own brim, `tall` hair its wide brim (a separate drawing, nothing stretched),
 * `covered` styles take a hat on the covering. A worn hat hides every hair part above BRIM_Y.
 * No front part comes below the brow line on the forehead, and no side part comes inside the
 * glasses' temple arms (x 56–144 at eye level), so glasses and hair never cross.
 */

export type HairClass = 'close' | 'full' | 'tall' | 'covered';

export interface HairPaint {
  hair: string;
  /** The same-hue edge hair needs on this skin (null when it holds 2:1). */
  line: string | null;
  shade: string;
  light: string;
  thread: string;
  /** The top's felt: a covered style is cut from it. */
  fabric: string;
  skin: SkinFelt;
}

export interface HairStyle {
  cls: HairClass;
  back?: (p: HairPaint) => ReactNode;
  front: (p: HairPaint) => ReactNode;
}

export function hairPaint(hairColor: string, topColor: string, skin: SkinFelt): HairPaint {
  const hair = HAIR[hairColor] ?? (HAIR.brown as string);
  return {
    hair,
    line: edgeOn(hair, skin.fill),
    shade: shadeOf(hair),
    light: lightOf(hair),
    thread: threadOn(hair),
    fabric: cloth(topColor),
    skin,
  };
}

/** The hairline cap every style with a parting shares: the skull top down to the temples. */
const CAP =
  'M46,90C41,51 63,26 100,26C137,26 159,51 154,90C151,78 148,70 143,64C131,57 114,55 100,55C86,55 69,57 57,64C52,70 49,78 46,90Z';

/** Small coil appliqués: open felt rings, sewn on with a dot. */
function Coils({ pts, p, r = 3.2 }: { pts: readonly (readonly [number, number])[]; p: HairPaint; r?: number }) {
  return (
    <Fill min="md">
      <g data-part="texture">
        {pts.map(([x, y]) => (
          <circle
            key={`${x},${y}`}
            cx={x}
            cy={y}
            r={r}
            fill="none"
            stroke={p.light}
            strokeWidth={1.5}
            strokeDasharray="5 2.6"
          />
        ))}
      </g>
    </Fill>
  );
}

/** A braid: overlapping felt segments down a line, alternating shade, with a bead at its end. */
function Braid({
  x0,
  y0,
  x1,
  y1,
  n,
  w,
  p,
  bead = true,
}: {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  n: number;
  w: number;
  p: HairPaint;
  bead?: boolean;
}) {
  const segs = Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t] as const;
  });
  const len = Math.hypot(x1 - x0, y1 - y0) / n;
  const ang = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI - 90;
  return (
    <g data-part="braid">
      {segs.map(([x, y], i) => (
        <P
          key={`${x},${y}`}
          d={ellipse(0, 0, w, len * 0.68)}
          transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)}) rotate(${i % 2 ? 14 : -14})`}
          fill={i % 2 ? p.shade : p.hair}
          line={p.line}
        />
      ))}
      {bead ? (
        <P d={circle(x1, y1 + 2, w * 0.62)} fill="#e8b23a" part="hair-bead" />
      ) : null}
    </g>
  );
}

const SHORT: HairStyle = {
  cls: 'close',
  back: (p) => (
    <P d="M45,94C39,50 62,24 100,24C138,24 161,50 155,94Z" fill={p.shade} />
  ),
  front: (p) => (
    <g>
      <P d={CAP} fill={p.hair} line={p.line} grain />
      {/* A swept fringe: two felt locks from the parting. */}
      <P
        d="M84,30C74,40 62,54 56,66C66,60 78,58 88,60C94,52 96,40 96,30Z"
        fill={p.hair}
        line={p.line}
      />
      <P
        d="M96,30C98,44 106,54 120,59C130,60 138,62 144,66C138,52 124,36 104,28Z"
        fill={p.shade}
        line={p.line}
      />
      <Stitch d="M90,30C88,42 82,52 70,60" color={p.thread} />
      <Stitch d="M104,32C110,44 122,52 136,58" color={p.thread} />
    </g>
  ),
};

const COILY: HairStyle = {
  cls: 'full',
  back: (p) => <P d={`${scallopArc(100, 70, 62, 50, 152, 388, 24)}Z`} fill={p.hair} grain />,
  front: (p) => (
    <g>
      <P
        d={`M46,86C42,48 66,26 100,26C134,26 158,48 154,86${scallopArc(100, 86, 52, 33, -6, -174, 15, 0.7).replace(/^M[^A]+/, 'L152,82')}Z`}
        fill={p.hair}
        line={p.line}
        grain
      />
      <Coils
        p={p}
        pts={[
          [70, 40],
          [86, 34],
          [102, 32],
          [118, 35],
          [132, 42],
          [62, 52],
          [78, 47],
          [94, 44],
          [110, 45],
          [126, 49],
          [140, 56],
          [50, 66],
          [150, 66],
          [42, 52],
          [158, 52],
          [56, 30],
          [144, 30],
          [100, 18],
          [76, 22],
          [124, 22],
        ]}
      />
    </g>
  ),
};

const BRAIDS: HairStyle = {
  cls: 'full',
  back: (p) => (
    <g>
      <P
        d="M40,92C35,46 64,22 100,22C136,22 165,46 160,92L162,164C162,170 156,172 150,170L50,170C44,172 38,170 38,164Z"
        fill={p.shade}
        grain
      />
      <Fill min="md">
        {[46, 58, 142, 154].map((x) => (
          <path
            key={x}
            d={`M${x},96L${x},166`}
            stroke={p.hair}
            strokeWidth={6}
            strokeDasharray="6 3"
            strokeLinecap="round"
          />
        ))}
      </Fill>
    </g>
  ),
  front: (p) => (
    <g>
      <P d={CAP} fill={p.hair} line={p.line} grain />
      <Stitch d="M100,27L100,55" color={p.thread} />
      <Fill min="md">
        {[62, 74, 86, 114, 126, 138].map((x) => (
          <path
            key={x}
            d={`M${x < 100 ? x + 8 : x - 8},30Q${x},44 ${x < 100 ? x - 4 : x + 4},60`}
            fill="none"
            stroke={p.shade}
            strokeWidth={2}
            strokeLinecap="round"
          />
        ))}
      </Fill>
      <Braid x0={50} y0={84} x1={46} y1={164} n={7} w={5.6} p={p} />
      <Braid x0={58} y0={90} x1={60} y1={156} n={6} w={5.4} p={p} />
      <Braid x0={150} y0={84} x1={154} y1={164} n={7} w={5.6} p={p} />
      <Braid x0={142} y0={90} x1={140} y1={156} n={6} w={5.4} p={p} />
    </g>
  ),
};

const HOOD =
  'M34,98C30,44 62,18 100,18C138,18 170,44 166,98C166,126 160,148 150,162L50,162C40,148 34,126 34,98Z';
const HIJAB_FRONT =
  'M38,92C36,48 64,24 100,24C136,24 164,48 162,92C162,124 158,144 150,158C166,164 172,174 174,184C152,192 126,194 100,194C74,194 48,192 26,184C28,174 34,164 50,158C42,144 38,124 38,92Z';
const FACE_OPENING = ellipse(100, 90, 44, 48);

const HIJAB: HairStyle = {
  cls: 'covered',
  back: (p) => <P d={HOOD} fill={shadeOf(p.fabric)} grain />,
  front: (p) => (
    <g data-part="covering">
      <P d={`${HIJAB_FRONT}${FACE_OPENING}`} fill={p.fabric} grain holes />
      {/* The inner band round the face, a fold under the chin and down the drape. */}
      <Fill>
        <path
          d={`${ellipse(100, 90, 47.5, 51.5)}${FACE_OPENING}`}
          fill={shadeOf(p.fabric)}
          fillRule="evenodd"
        />
      </Fill>
      <Stitch d="M40,170C60,180 80,184 100,184C120,184 140,180 160,170" color={threadOn(p.fabric)} />
      <Fill min="md">
        <path
          d="M64,150C74,160 86,164 100,164C114,164 126,160 136,150"
          fill="none"
          stroke={shadeOf(p.fabric)}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
        <path
          d="M150,96C152,116 148,136 140,150"
          fill="none"
          stroke={shadeOf(p.fabric)}
          strokeWidth={2.2}
          strokeLinecap="round"
        />
      </Fill>
      <Stitch d="M44,96C42,58 66,32 100,32C134,32 158,58 156,96" color={threadOn(p.fabric)} />
    </g>
  ),
};

export const HAIR_STYLES_ART: Readonly<Record<string, HairStyle>> = {
  short: SHORT,
  coily: COILY,
  braids: BRAIDS,
  hijab: HIJAB,
};

export function hairStyle(id: string): HairStyle {
  return HAIR_STYLES_ART[id] ?? SHORT;
}

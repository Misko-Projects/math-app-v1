import type { ReactNode } from 'react';
import { contrastRatio, relativeLuminance } from '../../tokens/tokens';
import { cloth } from './body';
import { capsule, circle, ellipse, Fill, P, Stitch, scallopArc, scallopEllipse } from './kit';
import { edgeOn, HAIR, lightOf, mix, type SkinFelt, shadeOf, threadOn } from './palette';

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
    line: hairEdge(hair, skin.fill),
    shade: shadeOf(hair),
    light: lightOf(hair),
    thread: threadOn(hair),
    fabric: cloth(topColor),
    skin,
  };
}

/**
 * Hair's same-hue edge on skin where it does not hold 2:1: the hair mixed toward a warm light felt
 * (dark hair on deep skin) or toward its own deep shade (light hair on light skin), never grey.
 */
function hairEdge(hair: string, skin: string): string | null {
  if (contrastRatio(hair, skin) >= 2) return null;
  // Dark hair on deeper skin draws no contour (owner, look check 2): its locks show by their own
  // shade and overlap.
  if (relativeLuminance(hair) < relativeLuminance(skin)) return null;
  const toward = relativeLuminance(hair) < relativeLuminance(skin) ? '#f0c69a' : '#3a2214';
  for (let t = 0.1; t <= 1.0001; t += 0.05) {
    const e = mix(hair, toward, t);
    if (contrastRatio(e, skin) >= 2) return e;
  }
  return edgeOn(hair, skin);
}

/** A felt lock: a petal from its root (x0, y0) to its tip (x1, y1), `w` wide, bowed by `bow`. */
function lock(x0: number, y0: number, x1: number, y1: number, w: number, bow = 0.25): string {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const nx = (-dy / len) * w;
  const ny = (dx / len) * w;
  const mx = x0 + dx * 0.45 + nx * bow * 2;
  const my = y0 + dy * 0.45 + ny * bow * 2;
  const f = (v: number) => v.toFixed(1);
  return `M${f(x0)},${f(y0)}Q${f(mx + nx)},${f(my + ny)} ${f(x1)},${f(y1)}Q${f(mx - nx)},${f(my - ny)} ${f(x0)},${f(y0)}Z`;
}

/** The hairline cap every style with a parting shares: the skull top down to the temples. */
const CAP =
  'M46,90C41,51 63,26 100,26C137,26 159,51 154,90C151,78 148,70 143,64C131,57 114,55 100,55C86,55 69,57 57,64C52,70 49,78 46,90Z';

/** Small coil appliqués: open felt rings, sewn on with a dot. */
function Coils({
  pts,
  p,
  r = 3.2,
}: {
  pts: readonly (readonly [number, number])[];
  p: HairPaint;
  r?: number;
}) {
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
  // A thin plait: one stuffed felt strand with its plaiting stitched across it (n crossings).
  const ticks = Array.from({ length: n }, (_, i) => {
    const t = (i + 0.6) / (n + 0.4);
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    return `M${(x - w * 0.8).toFixed(1)},${(y - w * 0.5).toFixed(1)}L${(x + w * 0.8).toFixed(1)},${(y + w * 0.5).toFixed(1)}`;
  }).join('');
  return (
    <g data-part="braid">
      <P d={capsule(x0, y0, x1, y1, w)} fill={p.hair} line={p.line} puff lift />
      <Fill min="md">
        <path d={ticks} stroke={p.shade} strokeWidth={1.5} strokeLinecap="round" fill="none" />
      </Fill>
      {bead ? (
        <P d={circle(x1, y1 + w + 1.2, w * 0.85)} fill="#e8b23a" part="hair-bead" puff />
      ) : null}
    </g>
  );
}

const SHORT: HairStyle = {
  cls: 'close',
  back: (p) => <P d="M45,94C39,50 62,24 100,24C138,24 161,50 155,94Z" fill={p.shade} puff />,
  front: (p) => (
    <g>
      <P d={CAP} fill={p.shade} line={p.line} puff />
      {/* A few overlapping felt locks from the crown, each a stuffed petal with a stitched vein. */}
      <P d={lock(64, 36, 47, 88, 9)} fill={p.hair} line={p.line} puff />
      <P d={lock(136, 36, 153, 88, -9)} fill={p.hair} line={p.line} puff />
      <P d={lock(92, 25, 58, 67, 13, 0.3)} fill={p.hair} line={p.line} puff grain lift />
      <P d={lock(110, 25, 145, 68, -13, 0.3)} fill={p.hair} line={p.line} puff grain lift />
      <P d={lock(99, 24, 84, 63, 12, 0.2)} fill={p.light} line={p.line} puff lift />
      <P d={lock(103, 25, 118, 62, -12, 0.2)} fill={p.hair} line={p.line} puff lift />
      <Stitch d="M90,33Q80,46 66,60" color={p.thread} />
      <Stitch d="M112,33Q124,46 138,60" color={p.thread} />
      <Stitch d="M100,32Q94,44 88,56" color={p.thread} />
    </g>
  ),
};

const COILY: HairStyle = {
  cls: 'full',
  back: (p) => <P d={`${scallopArc(100, 70, 62, 50, 152, 388, 24)}Z`} fill={p.hair} grain puff />,
  front: (p) => (
    <g>
      <P
        d={`M46,86C42,48 66,26 100,26C134,26 158,48 154,86${scallopArc(100, 86, 52, 33, -6, -174, 15, 0.7).replace(/^M[^A]+/, 'L152,82')}Z`}
        fill={p.hair}
        line={p.line}
        grain
        puff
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
      <P d="M42,94C37,48 64,23 100,23C136,23 163,48 158,94Z" fill={p.shade} puff />
      {[44, 53, 147, 156].map((x) => (
        <Braid
          key={x}
          x0={x}
          y0={92}
          x1={x + (x < 100 ? -3 : 3)}
          y1={160}
          n={7}
          w={3.6}
          p={{ ...p, hair: p.shade }}
          bead={false}
        />
      ))}
    </g>
  ),
  front: (p) => (
    <g>
      <P d={CAP} fill={p.hair} line={p.line} puff grain />
      <Stitch d="M100,27L100,55" color={p.thread} />
      {/* The plaits' rows on the scalp, stitched from the parting. */}
      <Fill min="md">
        {[66, 78, 90, 110, 122, 134].map((x) => (
          <path
            key={x}
            d={`M${x < 100 ? x + 9 : x - 9},29Q${x},44 ${x < 100 ? x - 5 : x + 5},60`}
            fill="none"
            stroke={p.shade}
            strokeWidth={1.8}
            strokeDasharray="3.4 2.4"
            strokeLinecap="round"
          />
        ))}
      </Fill>
      <Braid x0={48} y0={84} x1={44} y1={160} n={9} w={3.6} p={p} />
      <Braid x0={55} y0={90} x1={54} y1={156} n={8} w={3.6} p={p} />
      <Braid x0={62} y0={96} x1={64} y1={150} n={7} w={3.4} p={p} />
      <Braid x0={152} y0={84} x1={156} y1={160} n={9} w={3.6} p={p} />
      <Braid x0={145} y0={90} x1={146} y1={156} n={8} w={3.6} p={p} />
      <Braid x0={138} y0={96} x1={136} y1={150} n={7} w={3.4} p={p} />
    </g>
  ),
};

/** The hood behind the head and the scarf over it, ending at the shoulders so the top shows. */
const HOOD =
  'M34,98C30,44 62,18 100,18C138,18 170,44 166,98C166,122 160,138 152,148L48,148C40,138 34,122 34,98Z';
const HIJAB_FRONT =
  'M38,92C36,48 64,24 100,24C136,24 164,48 162,92C162,118 158,134 152,144C160,147 164,150 165,153C146,159 124,161 100,161C76,161 54,159 35,153C36,150 40,147 48,144C42,134 38,118 38,92Z';
const FACE_OPENING = ellipse(100, 90, 44, 48);

const HIJAB: HairStyle = {
  cls: 'covered',
  back: (p) => <P d={HOOD} fill={shadeOf(p.fabric)} grain puff />,
  front: (p) => (
    <g data-part="covering">
      <P d={`${HIJAB_FRONT}${FACE_OPENING}`} fill={p.fabric} grain puff lift holes />
      {/* The inner band round the face, a fold under the chin, the hem stitched at the shoulders. */}
      <Fill>
        <path
          d={`${ellipse(100, 90, 47.5, 51.5)}${FACE_OPENING}`}
          fill={shadeOf(p.fabric)}
          fillRule="evenodd"
        />
      </Fill>
      <Stitch
        d="M40,151C58,156 80,158 100,158C120,158 142,156 160,151"
        color={threadOn(p.fabric)}
      />
      <Fill min="md">
        <path
          d="M68,142C78,148 88,150 100,150C112,150 122,148 132,142"
          fill="none"
          stroke={shadeOf(p.fabric)}
          strokeWidth={2.2}
          strokeLinecap="round"
        />
        <path
          d="M151,98C152,114 149,128 143,140"
          fill="none"
          stroke={shadeOf(p.fabric)}
          strokeWidth={2}
          strokeLinecap="round"
        />
      </Fill>
      <Stitch d="M44,96C42,58 66,32 100,32C134,32 158,58 156,96" color={threadOn(p.fabric)} />
    </g>
  ),
};

/** A loc: a thick stuffed strand with its wraps stitched round it, a rounded tip, sometimes a cuff. */
function Loc({
  x0,
  y0,
  x1,
  y1,
  p,
  cuff = false,
}: {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  p: HairPaint;
  cuff?: boolean;
}) {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 9));
  const wraps = Array.from({ length: n }, (_, i) => {
    const t = (i + 0.7) / (n + 0.4);
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    return `M${(x - 4.4).toFixed(1)},${y.toFixed(1)}Q${x.toFixed(1)},${(y + 2.2).toFixed(1)} ${(x + 4.4).toFixed(1)},${y.toFixed(1)}`;
  }).join('');
  const mx = x0 + (x1 - x0) * 0.55;
  const my = y0 + (y1 - y0) * 0.55;
  return (
    <g data-part="loc">
      <P d={capsule(x0, y0, x1, y1, 5)} fill={p.hair} line={p.line} puff lift />
      <Fill min="md">
        <path d={wraps} stroke={p.shade} strokeWidth={1.4} strokeLinecap="round" fill="none" />
      </Fill>
      {cuff ? <P d={capsule(mx, my - 2.5, mx, my + 2.5, 5.6)} fill="#e8b23a" /> : null}
    </g>
  );
}

/** A curly hairline: a scalloped front edge over the forehead from temple to temple. */
const CURLY_FRONT = (k: number, depth: number) =>
  `M46,86C42,48 66,26 100,26C134,26 158,48 154,86${scallopArc(100, 86, 52, depth, -6, -174, k, 0.7).replace(/^M[^A]+/, 'L152,82')}Z`;

const BUZZ: HairStyle = {
  cls: 'close',
  front: (p) => (
    <g>
      <P
        d="M48,84C44,50 66,30 100,30C134,30 156,50 152,84C150,74 146,66 140,62C128,58 114,57 100,57C86,57 72,58 60,62C54,66 50,74 48,84Z"
        fill={p.hair}
        line={p.line}
        puff
        grain
      />
      {/* Seed stitches: the short pile of a buzz cut. */}
      <Fill min="md">
        <path
          d="M70,42l1,2M84,37l1,2M100,35l0,2M116,37l-1,2M130,42l-1,2M62,52l1,2M78,47l1,2M94,45l0,2M108,45l0,2M122,47l-1,2M138,52l-1,2M56,64l1,2M144,64l-1,2"
          stroke={p.light}
          strokeWidth={1.8}
          strokeLinecap="round"
        />
      </Fill>
    </g>
  ),
};

// A bell that tucks in under the jaw (not a block), a parted fringe of felt petals with one light
// lock, and side curtains that curl in at the ends: the shape reads on every skin (19a follow-up).
const BOB: HairStyle = {
  cls: 'full',
  back: (p) => (
    <P
      d="M40,92C35,44 64,22 100,22C136,22 165,44 160,92C162,108 160,120 152,128C146,133 138,132 134,126L66,126C62,132 54,133 48,128C40,120 38,108 40,92Z"
      fill={p.shade}
      puff
    />
  ),
  front: (p) => (
    <g>
      <P d={CAP} fill={p.shade} line={p.line} puff />
      <P
        d="M58,50C45,62 43,96 46,118C48,129 56,133 63,127C58,112 57,84 61,60Z"
        fill={p.hair}
        line={p.line}
        puff
        grain
        lift
      />
      <P
        d="M142,50C155,62 157,96 154,118C152,129 144,133 137,127C142,112 143,84 139,60Z"
        fill={p.hair}
        line={p.line}
        puff
        grain
        lift
      />
      <P d={lock(118, 29, 147, 66, -10, 0.25)} fill={p.hair} line={p.line} puff lift />
      <P d={lock(100, 26, 128, 62, -12, 0.3)} fill={p.hair} line={p.line} puff grain lift />
      <P d={lock(94, 26, 56, 66, 13, 0.3)} fill={p.light} line={p.line} puff lift />
      <Stitch d="M53,66Q48,96 54,122M147,66Q152,96 146,122" color={p.thread} />
      <Stitch d="M96,31Q84,42 68,56" color={p.thread} />
      <Stitch d="M104,31Q114,40 124,52" color={p.thread} />
    </g>
  ),
};

const LONG: HairStyle = {
  cls: 'full',
  back: (p) => (
    <P
      d="M38,92C33,44 64,21 100,21C136,21 167,44 162,92L164,166C164,172 158,174 152,172L48,172C42,174 36,172 36,166Z"
      fill={p.shade}
      puff
      grain
    />
  ),
  front: (p) => (
    <g>
      <P d={CAP} fill={p.hair} line={p.line} puff grain />
      <P d={lock(98, 27, 58, 64, 11, 0.3)} fill={p.light} line={p.line} puff lift />
      <P d={lock(102, 27, 142, 64, -11, 0.3)} fill={p.hair} line={p.line} puff lift />
      <P d={lock(54, 60, 48, 164, 9, 0.12)} fill={p.hair} line={p.line} puff lift />
      <P d={lock(146, 60, 152, 164, -9, 0.12)} fill={p.hair} line={p.line} puff lift />
      <Stitch d="M100,28L100,50" color={p.thread} />
      <Stitch d="M52,80Q48,120 50,156M148,80Q152,120 150,156" color={p.thread} />
    </g>
  ),
};

const PONYTAIL: HairStyle = {
  cls: 'close',
  back: (p) => (
    <g>
      <P d={lock(146, 50, 170, 132, -12, 0.25)} fill={p.shade} puff lift />
      <Fill min="md">
        <path
          d="M152,64Q162,92 166,122"
          stroke={p.hair}
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
        />
      </Fill>
    </g>
  ),
  front: (p) => (
    <g>
      <P d={CAP} fill={p.hair} line={p.line} puff grain />
      <Stitch d="M60,62Q84,40 140,46M70,58Q92,44 142,52" color={p.thread} />
      <P d={circle(146, 54, 5.5)} fill="#e98bb0" puff lift />
    </g>
  ),
};

const PIGTAILS: HairStyle = {
  cls: 'full',
  back: (p) => (
    <g>
      {/* Two soft bunches tied at the sides: a few felt locks each, fanning down from the tie,
          drawn like the short style's locks (no edge of their own). */}
      {([1, -1] as const).map((s) => {
        const x = s === 1 ? 48 : 152;
        return (
          <g key={s}>
            <P
              inner
              d={ellipse(0, 0, 9, 19)}
              transform={`translate(${x - s * 15} 96) rotate(${s * 38})`}
              fill={p.shade}
              puff
            />
            <P
              inner
              d={ellipse(0, 0, 10, 21)}
              transform={`translate(${x - s * 8} 100) rotate(${s * 18})`}
              fill={p.hair}
              puff
              lift
              grain
            />
            <P
              inner
              d={ellipse(0, 0, 6.5, 14)}
              transform={`translate(${x - s * 3} 98) rotate(${s * 6})`}
              fill={p.light}
              puff
              lift
            />
            <Stitch d={`M${x - s * 4},84Q${x - s * 12},100 ${x - s * 16},116`} color={p.thread} />
          </g>
        );
      })}
    </g>
  ),
  front: (p) => (
    <g>
      <P d={CAP} fill={p.hair} line={p.line} puff grain />
      <Stitch d="M100,27L100,55" color={p.thread} />
      <P d={circle(48, 76, 5.5)} fill="#e8b23a" puff lift />
      <P d={circle(152, 76, 5.5)} fill="#e8b23a" puff lift />
    </g>
  ),
};

const BUN: HairStyle = {
  cls: 'tall',
  back: (p) => (
    <g>
      <P d={circle(100, 27, 15)} fill={p.hair} line={p.line} puff lift grain />
      <Fill min="md">
        <path
          d="M100,17C108,17 112,25 108,31C104,36 95,34 94,28C93,23 98,21 102,23"
          stroke={p.shade}
          strokeWidth={1.8}
          fill="none"
          strokeLinecap="round"
        />
      </Fill>
    </g>
  ),
  front: (p) => (
    <g>
      <P d={CAP} fill={p.hair} line={p.line} puff grain />
      <Stitch d="M62,60Q80,36 96,32M138,60Q120,36 104,32" color={p.thread} />
      <P d="M86,34Q100,28 114,34L114,39Q100,33 86,39Z" fill="#e98bb0" />
    </g>
  ),
};

const CURLY: HairStyle = {
  cls: 'full',
  back: (p) => <P d={`${scallopArc(100, 80, 66, 58, 140, 400, 22)}Z`} fill={p.shade} puff grain />,
  front: (p) => (
    <g>
      <P d={CURLY_FRONT(9, 30)} fill={p.hair} line={p.line} puff grain lift />
      {/* Spiral curls sewn on in a lighter felt. */}
      <Fill min="md">
        {[
          [68, 44],
          [86, 36],
          [104, 34],
          [122, 38],
          [136, 48],
          [56, 58],
          [146, 60],
          [40, 96],
          [160, 96],
          [38, 76],
          [162, 76],
        ].map(([x = 0, y = 0]) => (
          <path
            key={`${x},${y}`}
            d={`M${x},${y}m-5,0a5,5 0 1 1 5,5a3,3 0 1 1 -3,-3`}
            stroke={p.light}
            strokeWidth={1.6}
            fill="none"
            strokeLinecap="round"
          />
        ))}
      </Fill>
    </g>
  ),
};

const AFRO: HairStyle = {
  cls: 'tall',
  back: (p) => <P d={scallopEllipse(100, 70, 76, 58, 30)} fill={p.hair} puff grain />,
  front: (p) => (
    <g>
      <P d={CURLY_FRONT(17, 30)} fill={p.hair} line={p.line} puff />
      <Coils
        p={p}
        r={3.6}
        pts={[
          [60, 20],
          [80, 10],
          [100, 7],
          [120, 10],
          [140, 20],
          [46, 36],
          [70, 32],
          [92, 28],
          [112, 28],
          [132, 32],
          [154, 36],
          [34, 56],
          [166, 56],
          [30, 80],
          [170, 80],
          [36, 104],
          [164, 104],
          [60, 48],
          [140, 48],
          [100, 44],
        ]}
      />
    </g>
  ),
};

const AFRO_PUFFS: HairStyle = {
  cls: 'tall',
  back: (p) => (
    <g>
      <P d={scallopEllipse(64, 39, 20, 18, 13)} fill={p.hair} puff grain lift />
      <P d={scallopEllipse(136, 39, 20, 18, 13)} fill={p.hair} puff grain lift />
      <Coils
        p={p}
        pts={[
          [54, 30],
          [66, 27],
          [70, 41],
          [56, 44],
          [134, 27],
          [146, 30],
          [144, 44],
          [130, 41],
        ]}
      />
    </g>
  ),
  front: (p) => (
    <g>
      <P d={CURLY_FRONT(15, 32)} fill={p.hair} line={p.line} puff grain />
      <Stitch d="M100,27L100,52" color={p.thread} />
      <P d={ellipse(70, 46, 9, 4.6)} fill="#e8b23a" puff />
      <P d={ellipse(130, 46, 9, 4.6)} fill="#e8b23a" puff />
    </g>
  ),
};

const CORNROWS: HairStyle = {
  cls: 'close',
  back: (p) => (
    <g>
      <Braid x0={60} y0={96} x1={58} y1={140} n={5} w={3.4} p={p} />
      <Braid x0={140} y0={96} x1={142} y1={140} n={5} w={3.4} p={p} />
    </g>
  ),
  front: (p) => (
    <g>
      <P
        d="M47,88C43,50 65,28 100,28C135,28 157,50 153,88C151,76 147,68 141,63C129,58 114,57 100,57C86,57 71,58 59,63C53,68 49,76 47,88Z"
        fill={p.shade}
        line={p.line}
        puff
      />
      {/* Five raised rows plaited back from the hairline, each a felt strand with its plaiting. */}
      {[
        [60, 66, 72, 32],
        [76, 59, 84, 29],
        [100, 57, 100, 28],
        [124, 59, 116, 29],
        [140, 66, 128, 32],
      ].map(([x0 = 0, y0 = 0, x1 = 0, y1 = 0]) => (
        <Braid key={x0} x0={x0} y0={y0} x1={x1} y1={y1} n={5} w={4.6} p={p} bead={false} />
      ))}
    </g>
  ),
};

const LOCS: HairStyle = {
  cls: 'full',
  back: (p) => (
    <g>
      <P d="M40,92C35,46 64,22 100,22C136,22 165,46 160,92Z" fill={p.shade} puff />
      {[42, 52, 148, 158].map((x) => (
        <Loc
          key={x}
          x0={x}
          y0={84}
          x1={x + (x < 100 ? -2 : 2)}
          y1={158}
          p={{ ...p, hair: p.shade }}
        />
      ))}
    </g>
  ),
  front: (p) => (
    <g>
      <P d={CAP} fill={p.shade} line={p.line} puff />
      <Loc x0={92} y0={30} x1={58} y1={62} p={p} />
      <Loc x0={108} y0={30} x1={142} y1={62} p={p} />
      <Loc x0={100} y0={30} x1={82} y1={60} p={p} />
      <Loc x0={52} y0={64} x1={46} y1={150} p={p} cuff />
      <Loc x0={60} y0={72} x1={58} y1={140} p={p} />
      <Loc x0={148} y0={64} x1={154} y1={150} p={p} />
      <Loc x0={140} y0={72} x1={142} y1={140} p={p} cuff />
    </g>
  ),
};

const HEAD_WRAP: HairStyle = {
  cls: 'covered',
  back: (p) => (
    <P d="M42,90C36,44 64,14 100,14C136,14 164,44 158,90Z" fill={shadeOf(p.fabric)} grain puff />
  ),
  front: (p) => (
    <g data-part="covering">
      <P
        d="M46,84C42,44 66,16 100,16C134,16 158,44 154,84C150,72 146,64 140,60C128,56 114,55 100,55C86,55 72,56 60,60C54,64 50,72 46,84Z"
        fill={p.fabric}
        grain
        puff
        lift
      />
      {/* The wrap's folds, and its knot at the front: two felt lobes and a twist. */}
      <Fill min="md">
        <path
          d="M56,62Q80,40 124,26M64,72Q96,44 146,40"
          stroke={shadeOf(p.fabric)}
          strokeWidth={2.2}
          fill="none"
          strokeLinecap="round"
        />
      </Fill>
      <P d="M100,26C88,8 70,10 74,22C78,32 92,30 100,26Z" fill={p.fabric} puff lift />
      <P d="M100,26C112,8 130,10 126,22C122,32 108,30 100,26Z" fill={p.fabric} puff lift />
      <P d={ellipse(100, 26, 7, 6)} fill={shadeOf(p.fabric)} puff />
      <Stitch d="M52,74Q100,50 148,74" color={threadOn(p.fabric)} />
    </g>
  ),
};

export const HAIR_STYLES_ART: Readonly<Record<string, HairStyle>> = {
  buzz: BUZZ,
  short: SHORT,
  bob: BOB,
  long: LONG,
  ponytail: PONYTAIL,
  pigtails: PIGTAILS,
  bun: BUN,
  curly: CURLY,
  coily: COILY,
  afro: AFRO,
  'afro-puffs': AFRO_PUFFS,
  braids: BRAIDS,
  cornrows: CORNROWS,
  locs: LOCS,
  hijab: HIJAB,
  'head-wrap': HEAD_WRAP,
};

export function hairStyle(id: string): HairStyle {
  return HAIR_STYLES_ART[id] ?? SHORT;
}

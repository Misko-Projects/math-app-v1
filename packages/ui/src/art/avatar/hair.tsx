import type { ReactNode } from 'react';
import { contrastRatio, relativeLuminance } from '../../tokens/tokens';
import { cloth } from './body';
import { capsule, circle, ellipse, Fill, P, scallopArc, Stitch } from './kit';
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
      {bead ? <P d={circle(x1, y1 + w + 1.2, w * 0.85)} fill="#e8b23a" part="hair-bead" puff /> : null}
    </g>
  );
}

const SHORT: HairStyle = {
  cls: 'close',
  back: (p) => (
    <P d="M45,94C39,50 62,24 100,24C138,24 161,50 155,94Z" fill={p.shade} puff />
  ),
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
        <Braid key={x} x0={x} y0={92} x1={x + (x < 100 ? -3 : 3)} y1={160} n={7} w={3.6} p={{ ...p, hair: p.shade }} bead={false} />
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
      <Stitch d="M40,151C58,156 80,158 100,158C120,158 142,156 160,151" color={threadOn(p.fabric)} />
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

export const HAIR_STYLES_ART: Readonly<Record<string, HairStyle>> = {
  short: SHORT,
  coily: COILY,
  braids: BRAIDS,
  hijab: HIJAB,
};

export function hairStyle(id: string): HairStyle {
  return HAIR_STYLES_ART[id] ?? SHORT;
}

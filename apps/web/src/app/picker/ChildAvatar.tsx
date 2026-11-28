// A warm placeholder avatar until the CH1 avatar renderer lands: a round, smiling face in the
// child's skin tone (AvatarSpec.skinTone, 05 §9: 12 tones) and hair colour, ringed in a per-child
// accent colour, with the first letter of the name large on a badge. Children are told apart by the
// letter and the name under the card, not by colour alone (06 §7). Felt & Stitch (slice 6): felt
// pieces with stitched seams, bead eyes, no ink outline, no ground shadow, a small felt lift.

import type { AvatarSpec } from '@number-island/shared';

/** s01 (lightest) … s12 (deepest). */
const SKIN: Record<string, { fill: string; shade: string }> = {
  s01: { fill: '#fde7d6', shade: '#e9c2a6' },
  s02: { fill: '#f8d8bf', shade: '#e0b393' },
  s03: { fill: '#f1c6a2', shade: '#d6a37b' },
  s04: { fill: '#e8b48a', shade: '#c98f64' },
  s05: { fill: '#dca274', shade: '#bb7e52' },
  s06: { fill: '#cd8f60', shade: '#a96d43' },
  s07: { fill: '#b97a4d', shade: '#935a33' },
  s08: { fill: '#a2663f', shade: '#7c4a2a' },
  s09: { fill: '#8a5334', shade: '#663a22' },
  s10: { fill: '#73442b', shade: '#53301d' },
  s11: { fill: '#5e3723', shade: '#432616' },
  s12: { fill: '#4a2b1c', shade: '#331d12' },
};

/** Hair colours by option id (the CH1 creator owns the real list); unknown ids draw brown. */
const HAIR: Record<string, string> = {
  black: '#2b2220',
  brown: '#5b3a29',
  'dark-brown': '#3f2a20',
  'light-brown': '#8a5a3a',
  blonde: '#d9a94e',
  red: '#a8462a',
  auburn: '#7d3522',
  gray: '#9a9a9a',
  white: '#e8e4dc',
};

/** Accent rings, in created order (they repeat after six; the letter and name still differ). */
export const ACCENTS = [
  { ring: '#2a9d8f', deep: '#17606e' }, // sea
  { ring: '#e9c46a', deep: '#a8822a' }, // sunshine
  { ring: '#e76f51', deep: '#a5452f' }, // coral
  { ring: '#5c9e4f', deep: '#2f5a29' }, // leaf
  { ring: '#8fb8e8', deep: '#3f6ea8' }, // sky
  { ring: '#c7a0ea', deep: '#6e4a99' }, // flower
] as const;

export function accentFor(index: number) {
  return ACCENTS[index % ACCENTS.length] as (typeof ACCENTS)[number];
}

/** The first letter of the name (a whole grapheme, so "Émile" gives "É"), upper-cased. */
export function initialOf(name: string): string {
  const trimmed = name.trim();
  const Seg = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  const first = Seg
    ? (new Seg(undefined, { granularity: 'grapheme' }).segment(trimmed)[Symbol.iterator]().next()
        .value?.segment ?? '')
    : (Array.from(trimmed)[0] ?? '');
  return first.toLocaleUpperCase();
}

/** A hex colour mixed toward another by t (0…1): a felt piece's thread or shade. */
function mix(a: string, b: string, t: number): string {
  const ch = (h: string, i: number) => Number.parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Felt: cream thread, ink letter, button-bead eyes, felt cheeks and mouth (Felt & Stitch, slice 6). */
const FELT = {
  cream: '#fbf6ea',
  inner: '#f6eedb',
  ink: '#3a2d29',
  bead: '#2b2220',
  blush: '#f0ac98',
  mouth: '#9c3f2e',
} as const;

/** The felt lift, in the avatar's 200-unit design square (about 1 px at 64 px). */
const LIFT = 'drop-shadow(0 3px 2.5px rgb(74 42 18 / 0.3))';

/** A circle as a path (so a running stitch can follow it). */
const ring = (r: number, cx = 100, cy = 96) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

export function ChildAvatar({
  name,
  avatar,
  index,
  className,
  letter = true,
  plain = false,
}: {
  name: string;
  avatar: Pick<AvatarSpec, 'skinTone' | 'hairColor'>;
  index: number;
  className?: string;
  /** Draw the letter badge (default). Off where the avatar is too small to read it. */
  letter?: boolean;
  /**
   * Under 16 px a face is noise: draw a plain felt disc in the child's colour with a cream centre
   * carrying the child's letter, as large as the centre allows (two children are told apart by the
   * letter, never by colour alone; ink on cream is 11.45:1).
   */
  plain?: boolean;
}) {
  const skin = SKIN[avatar.skinTone] ?? (SKIN.s06 as { fill: string; shade: string });
  const accent = accentFor(index);
  const hair = HAIR[avatar.hairColor] ?? (HAIR.brown as string);
  const initial = initialOf(name) || '?';
  if (plain) {
    return (
      <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false">
        <circle cx={100} cy={100} r={98} fill={accent.ring} />
        <circle cx={100} cy={100} r={80} fill={FELT.inner} />
        <text
          x={100}
          y={104}
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="'Baloo 2', ui-rounded, system-ui, sans-serif"
          fontWeight={800}
          fontSize={136}
          fill={FELT.ink}
          data-part="letter"
        >
          {initial}
        </text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false">
      <g style={{ filter: LIFT }}>
        {/* The child's colour: a felt disc with a cream running stitch, then a cream felt inner. */}
        <circle cx={100} cy={96} r={90} fill={accent.ring} />
        <path
          d={ring(82)}
          fill="none"
          stroke={FELT.cream}
          strokeWidth={3.5}
          strokeDasharray="10 7"
          strokeLinecap="round"
        />
        <circle cx={100} cy={96} r={74} fill={FELT.inner} />
        {/* The face: one felt piece in the chosen skin, its edge the skin's own shade. */}
        <circle cx={100} cy={100} r={62} fill={skin.fill} stroke={skin.shade} strokeWidth={3} />
        <path
          d={ring(54, 100, 100)}
          fill="none"
          stroke={mix(skin.fill, FELT.cream, 0.55)}
          strokeWidth={2.5}
          strokeDasharray="8 6"
          strokeLinecap="round"
          data-part="seam"
        />
        {/* Hair: a felt piece in the chosen colour with a stitched parting. */}
        <path
          d="M56 84c6-32 30-46 54-44 24 2 40 20 38 40-14-12-30-16-46-14-16 1-30 7-46 18Z"
          fill={hair}
          stroke={mix(hair, FELT.ink, 0.35)}
          strokeWidth={2}
          strokeLinejoin="round"
          data-part="hair"
        />
        <path
          d="M84 50c8 4 14 12 16 22"
          fill="none"
          stroke={mix(hair, FELT.cream, 0.5)}
          strokeWidth={2.5}
          strokeDasharray="6 5"
          strokeLinecap="round"
        />
        {/* Button-bead eyes with one small catch dot each, felt cheeks and a felt smile. */}
        <circle cx={80} cy={102} r={7.5} fill={FELT.bead} data-part="eye" />
        <circle cx={120} cy={102} r={7.5} fill={FELT.bead} data-part="eye" />
        <circle cx={77.5} cy={99.5} r={2.3} fill={FELT.cream} />
        <circle cx={117.5} cy={99.5} r={2.3} fill={FELT.cream} />
        <circle cx={68} cy={121} r={8} fill={FELT.blush} />
        <circle cx={132} cy={121} r={8} fill={FELT.blush} />
        <path d="M86 120c9 9 19 9 28 0-2 12-8 17-14 17s-12-5-14-17Z" fill={FELT.mouth} />
      </g>
      {/* The letter badge: a cream felt disc in a ring of the child's colour. */}
      {letter ? (
        <g style={{ filter: LIFT }} data-part="badge">
          <circle cx={158} cy={154} r={36} fill={accent.ring} />
          <circle cx={158} cy={154} r={29} fill={FELT.inner} />
          <text
            x={158}
            y={155}
            textAnchor="middle"
            dominantBaseline="central"
            fontFamily="'Baloo 2', ui-rounded, system-ui, sans-serif"
            fontWeight={800}
            fontSize={42}
            fill={FELT.ink}
            data-part="letter"
          >
            {initial}
          </text>
        </g>
      ) : null}
    </svg>
  );
}

// The child's avatar wherever a child is shown (issue #19, 05 §9): the felt doll the child made
// (packages/ui/src/art/avatar), in a disc of the child's accent colour, with the first letter of the
// name on a badge. Children are told apart by the letter and the name, never by colour alone
// (06 §7). The whole doll draws at 96 px and up, a bust (a crop of the same drawing) below, and a
// plain lettered disc under 16 px or until the art chunk has loaded (avatarArt.ts).

import type { AvatarSpec } from '@number-island/shared';
import { useState } from 'react';
import { useAvatarArt } from './avatarArt';

/**
 * Accent rings, in created order (they repeat after six; the letter and name still differ). The
 * felt dye of each pre-felt colour (Felt slice 9): the same hue a parent knows (teal stays teal),
 * no more saturated than before, and every pair at least as far apart (CIEDE2000) as the pre-felt
 * six, for normal, deuteranope and protanope vision under the repository's CVD simulation (tokens/cvd.ts; ChildAvatar.test). The letter always sits on cream.
 */
export const ACCENTS = [
  { ring: '#179489', deep: '#0a6158' }, // sea (teal)
  { ring: '#e5b84e', deep: '#a07316' }, // sunshine
  { ring: '#da614a', deep: '#9d4a2b' }, // coral
  { ring: '#508f41', deep: '#2f5a29' }, // leaf
  { ring: '#95cbf8', deep: '#3f6ea8' }, // sky
  { ring: '#d3aef8', deep: '#6e4a99' }, // flower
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

/** Felt: cream thread and inner, ink letter. */
const FELT = { inner: '#f6eedb', ink: '#3a2d29' } as const;

/** The felt lift, in the avatar's 200-unit design square (about 1 px at 64 px). */
const LIFT = 'drop-shadow(0 3px 2.5px rgb(74 42 18 / 0.3))';

/** The whole doll from this size (px) up; a bust below; a plain lettered disc under PLAIN_BELOW. */
export const FULL_FROM = 96;
export const DETAIL_FROM = 48;
export const PLAIN_BELOW = 16;

export function ChildAvatar({
  name,
  avatar,
  index,
  size,
  className,
  letter = true,
  plain = false,
}: {
  name: string;
  avatar: Partial<AvatarSpec>;
  index: number;
  /** The drawn size in CSS px: picks the framing (whole doll or bust) and the detail tier. */
  size: number;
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
  const loaded = useAvatarArt();
  // What a child sees never swaps: an avatar first drawn as the lettered disc (the art came after
  // the picker's 1.5 s fallback) stays a disc while it is on screen; the doll shows next visit.
  const [drewDisc] = useState(loaded === null);
  const art = drewDisc ? null : loaded;
  const accent = accentFor(index);
  const initial = initialOf(name) || '?';
  if (plain || size < PLAIN_BELOW || !art) {
    return (
      <svg
        viewBox="0 0 200 200"
        className={className}
        aria-hidden="true"
        focusable="false"
        data-avatar="plain"
      >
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
  const full = size >= FULL_FROM;
  // On the whole doll the badge sits low in the corner, clear of the doll's right mitten.
  const b = full ? { x: 167, y: 164, r: 28, font: 32 } : { x: 160, y: 156, r: 34, font: 40 };
  return (
    <art.AvatarArt
      avatar={avatar}
      framing={full ? 'full' : 'bust'}
      tier={full ? 'lg' : size >= DETAIL_FROM ? 'md' : 'sm'}
      motion={full}
      ring={accent.ring}
      className={className}
    >
      {letter ? (
        <g style={{ filter: LIFT }} data-part="badge">
          <circle cx={b.x} cy={b.y} r={b.r} fill={accent.ring} />
          <circle cx={b.x} cy={b.y} r={b.r - 7} fill={FELT.inner} />
          <text
            x={b.x}
            y={b.y + 1}
            textAnchor="middle"
            dominantBaseline="central"
            fontFamily="'Baloo 2', ui-rounded, system-ui, sans-serif"
            fontWeight={800}
            fontSize={b.font}
            fill={FELT.ink}
            data-part="letter"
          >
            {initial}
          </text>
        </g>
      ) : null}
    </art.AvatarArt>
  );
}

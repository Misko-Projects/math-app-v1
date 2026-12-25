import type { ReactElement, SVGProps } from 'react';

/**
 * Chunky, rounded icons in the island style (05 §11). On a button an icon is a one-colour glyph;
 * a full-colour icon has flat fills with a thin edge of the same hue (the lightbulb's gloss line
 * predates felt; do not copy it). All original. Icons are
 * decorative (aria-hidden); the control around them carries the accessible name. Light glyphs suit
 * dark buttons. On wood, use ink for child controls (06 §7: 5.2:1); navy there is 3.9:1, so it is
 * only for a disabled preset.
 */
export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  tone?: 'color' | 'light' | 'navy' | 'ink';
}

function Svg({
  children,
  tone: _tone,
  ...props
}: IconProps & { children: ReactElement[] | ReactElement }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width="100%"
      height="100%"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

const INK = 'var(--color-ink)';

/**
 * A one-colour glyph: its main colour and the colour of the cut-outs inside it (a door, a glint),
 * or null for the full-colour icon.
 */
function mono(tone: IconProps['tone']): { fg: string; cut: string } | null {
  if (tone === 'light') return { fg: '#fff', cut: 'var(--color-sea-deep)' };
  if (tone === 'ink') return { fg: INK, cut: 'var(--color-wood)' };
  if (tone === 'navy') return { fg: 'var(--color-sea-dark)', cut: 'var(--color-wood)' };
  return null;
}

export function HomeIcon({ tone = 'color', ...props }: IconProps) {
  const m = mono(tone);
  return (
    <Svg {...props}>
      <path
        d="M10 23.5 24 11l14 12.5V38a2.5 2.5 0 0 1-2.5 2.5h-23A2.5 2.5 0 0 1 10 38V23.5Z"
        fill={m ? m.fg : 'var(--color-paper)'}
        stroke={m ? m.fg : 'var(--color-wood-deep)'}
        strokeWidth="3"
      />
      <path d="M6 25 24 9l18 16" stroke={m ? m.fg : 'var(--color-coral-deep)'} strokeWidth="4.5" />
      <path
        d="M20 40.5v-9a4 4 0 0 1 8 0v9"
        fill={m ? m.cut : 'var(--color-sea)'}
        stroke={m ? m.cut : 'var(--color-sea-dark)'}
        strokeWidth="3"
      />
    </Svg>
  );
}

export function LightbulbIcon({ tone = 'color', ...props }: IconProps) {
  const m = mono(tone);
  return (
    <Svg {...props}>
      <path
        d="M24 6.5c-7.5 0-13 5.6-13 12.6 0 4.5 2.3 7.6 4.7 10 1.4 1.4 2.3 3 2.3 5v1.4h12v-1.4c0-2 .9-3.6 2.3-5 2.4-2.4 4.7-5.5 4.7-10 0-7-5.5-12.6-13-12.6Z"
        fill={m ? m.fg : 'var(--color-sunshine)'}
        stroke={m ? m.fg : 'var(--color-sunshine-deep)'}
        strokeWidth="3"
      />
      <path
        d="M18.5 15.5c1-2.4 3-3.8 5.5-4.1"
        stroke={m ? m.cut : '#fff'}
        strokeWidth="3"
        opacity={m ? 0.6 : 0.85}
      />
      <path d="M18.5 40h11M20.5 44h7" stroke={m ? m.fg : INK} strokeWidth="3" />
    </Svg>
  );
}

export function SpeakerIcon({
  tone = 'color',
  waves = 2,
  ...props
}: IconProps & { waves?: 0 | 1 | 2 }) {
  const m = mono(tone);
  const stroke = m ? m.fg : INK;
  return (
    <Svg {...props}>
      <path
        d="M8 19.5a2.5 2.5 0 0 1 2.5-2.5H16l9-7.5v29L16 31h-5.5A2.5 2.5 0 0 1 8 28.5v-9Z"
        fill={m ? m.fg : 'var(--color-sea)'}
        stroke={stroke}
        strokeWidth="3"
      />
      <path
        d="M31 18.5c1.6 1.5 2.5 3.4 2.5 5.5s-.9 4-2.5 5.5"
        stroke={stroke}
        strokeWidth="3.5"
        opacity={waves >= 1 ? 1 : 0}
        className="ni-wave ni-wave-1"
      />
      <path
        d="M35.5 13.5c3 2.8 4.8 6.5 4.8 10.5s-1.8 7.7-4.8 10.5"
        stroke={stroke}
        strokeWidth="3.5"
        opacity={waves >= 2 ? 1 : 0}
        className="ni-wave ni-wave-2"
      />
    </Svg>
  );
}

export function CheckIcon({ tone = 'color', ...props }: IconProps) {
  return (
    <Svg {...props}>
      <path d="m10 25 9 9 19-20" stroke={tone === 'light' ? '#fff' : INK} strokeWidth="6" />
    </Svg>
  );
}

/**
 * A cross: "go back" on a sheet and a moment card (#36), near the size of the arrows beside it
 * (72 % of its box), centred.
 */
export function CloseIcon({ tone = 'color', ...props }: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="m9.5 9.5 29 29m0-29-29 29"
        stroke={tone === 'light' ? '#fff' : INK}
        strokeWidth="5.5"
      />
    </Svg>
  );
}

/**
 * "Take one back" (#36): a fat hook arrow turning back, with a big solid head pointing left. Every
 * undo button draws this one picture (the bar graph's, the character creator's, the hops' and the
 * ruler's); its viewBox is centred on what it draws, 87 % of its box.
 */
export function UndoArrowIcon(props: IconProps) {
  return (
    <Svg viewBox="-0.65 -3.57 48 48" {...props}>
      <path d="M18 14h12a10.5 10.5 0 0 1 0 21H15" stroke={INK} strokeWidth="7.5" />
      <path d="M4 14 18 3.5v21Z" fill={INK} stroke={INK} strokeWidth="3" />
    </Svg>
  );
}

/** A right arrow: "next". Its viewBox is centred on what it draws, 80 % of its box (#36). */
export function ArrowIcon({ tone = 'color', ...props }: IconProps) {
  return (
    <Svg viewBox="3.19 3.69 40.62 40.62" {...props}>
      <path
        d="M10 24h26M26 13l11 11-11 11"
        stroke={tone === 'light' ? '#fff' : INK}
        strokeWidth="5.5"
      />
    </Svg>
  );
}

/** A left arrow: "back" (the pager's previous page). Centred as the right arrow (#36). */
export function BackIcon({ tone = 'color', ...props }: IconProps) {
  return (
    <Svg viewBox="4.19 3.69 40.62 40.62" {...props}>
      <path
        d="M38 24H12M22 13 11 24l11 11"
        stroke={tone === 'light' ? '#fff' : INK}
        strokeWidth="5.5"
      />
    </Svg>
  );
}

export function StarIcon({ tone = 'color', ...props }: IconProps) {
  const light = tone === 'light';
  return (
    <Svg viewBox="0 -1.64 48 48" {...props}>
      <path
        d="m24 6 5.3 11 12 1.6-8.8 8.3 2.2 11.9L24 33.1l-10.7 5.7 2.2-11.9-8.8-8.3 12-1.6L24 6Z"
        fill={light ? '#fff' : 'var(--color-sunshine)'}
        stroke={light ? '#fff' : 'var(--color-sunshine-deep)'}
        strokeWidth="3"
      />
    </Svg>
  );
}

/**
 * The demo-mode "hand pointer" (03 §6.3): a friendly gloved hand whose finger points down, so it
 * can sit just above the target it invites the child to use.
 */
/**
 * Where the pointing hand's fingertip is drawn, as fractions of its box (the finger's rounded end,
 * x 20 and y 6.5 of the 48-unit path; `down` is the same path flipped, `left` and `right` it
 * turned a quarter about the centre). Placement code and tests share these, so "on the target"
 * means the drawn fingertip.
 */
export const HAND_POINTER_TIP = {
  up: { x: 20 / 48, y: 6.5 / 48 },
  down: { x: 20 / 48, y: 41.5 / 48 },
  left: { x: 6.5 / 48, y: 28 / 48 },
  right: { x: 41.5 / 48, y: 20 / 48 },
} as const;

export interface HandPointerIconProps extends IconProps {
  /**
   * Which way the finger points: `down` (default) onto something below, `up` at something above,
   * `left` / `right` at something beside it.
   */
  direction?: 'down' | 'up' | 'left' | 'right';
  /**
   * `ink` (default): white with the ink outline (the demo hand over widgets). `felt`: a cream felt
   * hand with a thin wood-deep edge, 2.3:1 on the gold start button and far more on the navy scrim
   * (Tap to start, felt slice 8).
   */
  look?: 'ink' | 'felt';
}

const HAND_TRANSFORM = {
  up: undefined,
  down: 'matrix(1 0 0 -1 0 48)',
  left: 'rotate(-90 24 24)',
  right: 'rotate(90 24 24)',
} as const;

export function HandPointerIcon({
  direction = 'down',
  look = 'ink',
  ...props
}: HandPointerIconProps) {
  const felt = look === 'felt';
  const edge = felt ? 'var(--color-wood-deep)' : INK;
  return (
    <Svg data-direction={direction} data-look={look} {...props}>
      <g transform={HAND_TRANSFORM[direction]}>
        <path
          d="M20 6.5a3.5 3.5 0 0 1 3.5 3.5v12.2l1-.2a3.3 3.3 0 0 1 3.9 2.3l.3-.1a3.3 3.3 0 0 1 4 2.4 3.3 3.3 0 0 1 4.3 3.2v5.5c0 5.7-4.6 10.2-10.3 10.2h-1.8c-3.2 0-6.2-1.5-8.1-4.1l-6.4-8.6a3.3 3.3 0 0 1 4.9-4.4l1.2 1.2V10A3.5 3.5 0 0 1 20 6.5Z"
          fill={felt ? 'var(--color-paper)' : '#fff'}
          stroke={edge}
          strokeWidth={felt ? 1.5 : 3}
        />
        <path d="M28.4 24.3v5M33.2 26.6v4" stroke={edge} strokeWidth={felt ? 1.5 : 2.5} />
      </g>
    </Svg>
  );
}

/** A wooden crate with a hammer resting on its lid: "still being built". */
export function CrateIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect
        x="5"
        y="18"
        width="32"
        height="23"
        rx="3"
        fill="var(--color-wood)"
        stroke="var(--color-wood-deep)"
        strokeWidth="2.5"
      />
      <path
        d="M5 25.5h32M5 33h32M13 18v23M29 18v23"
        stroke="var(--color-wood-deep)"
        strokeWidth="2"
        opacity="0.8"
      />
      <rect
        x="5"
        y="18"
        width="32"
        height="23"
        rx="3"
        stroke="var(--color-wood-deep)"
        strokeWidth="2.5"
      />
      <g transform="rotate(-32 30 14)">
        <rect
          x="17"
          y="12.5"
          width="22"
          height="4.5"
          rx="2.25"
          fill="var(--color-sun)"
          stroke="var(--color-sun-deep)"
          strokeWidth="2"
        />
        <rect
          x="36"
          y="7"
          width="8"
          height="15.5"
          rx="2"
          fill="var(--color-pebble-deep)"
          stroke="var(--color-wood-deep)"
          strokeWidth="2"
        />
      </g>
    </Svg>
  );
}

/**
 * "I haven't learned this yet" (04 §5, placement): a little sprout in a pot, still growing. Not
 * a cross, not a frown, nothing red: a thing that is not grown yet, and will be.
 */
export function SproutIcon({ tone = 'color', ...props }: IconProps) {
  const m = mono(tone);
  const leaf = m ? m.fg : 'var(--color-leaf)';
  const leafEdge = m ? m.fg : 'var(--color-leaf-deep)';
  return (
    <Svg viewBox="0.55 1.75 48 48" {...props}>
      <path d="M24 31V19" stroke={leafEdge} strokeWidth="3.5" />
      <path
        d="M24 21c-1.5-6-6.5-9.5-13-9 .5 6.5 5.5 10.5 13 9Z"
        fill={leaf}
        stroke={leafEdge}
        strokeWidth="3"
      />
      <path
        d="M24 18.5c1.5-6.5 7-10.5 14-10-.5 7-6 11.5-14 10Z"
        fill={leaf}
        stroke={leafEdge}
        strokeWidth="3"
      />
      <path
        d="M13 30.5h22l-3 11a2 2 0 0 1-2 1.5H18a2 2 0 0 1-2-1.5l-3-11Z"
        fill={m ? m.fg : 'var(--color-wood)'}
        stroke={m ? m.fg : 'var(--color-wood-deep)'}
        strokeWidth="3"
      />
      <path d="M15 34.5h18" stroke={m ? m.cut : 'var(--color-wood-deep)'} strokeWidth="2.5" />
    </Svg>
  );
}

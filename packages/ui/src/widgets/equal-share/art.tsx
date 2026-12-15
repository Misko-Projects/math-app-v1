import type { ReactNode } from 'react';

/**
 * Art for the equal-share widget, in Felt & Stitch (05 §11, slice 9): cut felt pieces, each over a
 * same-hue edge (no ink outline), a running stitch on cloth and leaves, never on a face, no
 * highlight and no shadow. All original. Everything is decorative (aria-hidden): the control or
 * region around it carries the name.
 *
 * Pebblings are drawn as small round pebble critters with a sprout on top: no blocks, no numbers
 * and no pebbles to count on their bodies (a Pebbling's own number is never part of a share), so
 * they look nothing like Numberblocks or DragonBox Nooms (AGENTS.md, content and art rules). Every
 * friend round the table is the same felt friend (no decoration that differs between friends a
 * child counts), and nothing it receives is drawn on it.
 */

const INK = 'var(--color-ink)';
const THREAD = '#fbf6ea';
const BEAD = '#2b2220';

function Svg({ children, viewBox = '0 0 48 48' }: { children: ReactNode; viewBox?: string }) {
  return (
    <svg
      viewBox={viewBox}
      width="100%"
      height="100%"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** A felt piece: the fill over a same-hue edge, only the outer half of which shows. */
const piece = (fill: string, edge: string, width = 4) =>
  ({ fill, stroke: edge, strokeWidth: width, paintOrder: 'stroke' }) as const;

/** A running stitch. */
const stitch = (color = THREAD, width = 1.8) =>
  ({ fill: 'none', stroke: color, strokeWidth: width, strokeDasharray: '3.6 3' }) as const;

/** The felt friend's colours: a soft blue felt pebble (2:1 and more on every card it sits on). */
const FRIEND = {
  body: '#a4bed5',
  belly: '#cad9e6',
  edge: '#3f5e8a',
  cheek: '#f0ac98',
  leaf: '#7f9c78',
  leafLight: '#b5c8a1',
  leafEdge: '#4a6649',
} as const;

/** A Pebbling: a round felt pebble critter with bead eyes, a sewn smile, stubby feet, a sprout. */
export function PebblingArt() {
  const c = FRIEND;
  return (
    <Svg viewBox="0 0 100 100">
      {/* Feet. */}
      <path d="M27 88a9 5.5 0 1 0 18 0a9 5.5 0 1 0-18 0Z" {...piece(c.body, c.edge, 3)} />
      <path d="M55 88a9 5.5 0 1 0 18 0a9 5.5 0 1 0-18 0Z" {...piece(c.body, c.edge, 3)} />
      {/* Sprout: two felt leaves, the bigger one stitched. */}
      <path d="M50 26c0-7 1-12 4-15" stroke={c.leafEdge} strokeWidth="3.5" />
      <path d="M54 12c5-5 13-5 17-2-3 5-10 8-17 2Z" {...piece(c.leafLight, c.leafEdge, 3)} />
      <path d="M51 17c-4-5-11-6-15-3 3 5 9 7 15 3Z" {...piece(c.leaf, c.leafEdge, 3)} />
      <path d="M57.5 11.5c3.5-2 7.5-2.5 10-1.5" {...stitch(c.leafEdge, 1.3)} />
      {/* Little arms held out, ready to be given something. */}
      <path d="M14 60c-6 1-9 5-9 9" stroke={c.edge} strokeWidth="5" />
      <path d="M86 60c6 1 9 5 9 9" stroke={c.edge} strokeWidth="5" />
      <path d="M14 60c-6 1-9 5-9 9" stroke={c.body} strokeWidth="2" />
      <path d="M86 60c6 1 9 5 9 9" stroke={c.body} strokeWidth="2" />
      {/* The round felt body, and a lighter felt belly patch under the face. */}
      <path
        d="M50 24c24 0 38 17 38 37 0 17-15 26-38 26S12 78 12 61c0-20 14-37 38-37Z"
        {...piece(c.body, c.edge)}
      />
      <path d="M30 78c4 4 11 6 20 6s16-2 20-6c-5-3-12-4-20-4s-15 1-20 4Z" fill={c.belly} />
      {/* Face: bead eyes with a glint, felt cheeks, a sewn smile. */}
      <ellipse cx="38" cy="57" rx="5.5" ry="7" fill={BEAD} />
      <ellipse cx="62" cy="57" rx="5.5" ry="7" fill={BEAD} />
      <circle cx="40" cy="54.5" r="2" fill={THREAD} />
      <circle cx="64" cy="54.5" r="2" fill={THREAD} />
      <circle cx="28" cy="67" r="4" fill={c.cheek} />
      <circle cx="72" cy="67" r="4" fill={c.cheek} />
      <path d="M43 69c4 4 10 4 14 0" stroke="#5a3a2a" strokeWidth="3" />
    </Svg>
  );
}

/** The seagull's felt: cream body, pebble wing, a same-hue warm grey edge (2:1 and more). */
const GULL = {
  body: '#fffbf2',
  wing: '#e6ddcb',
  edge: '#8c7f69',
  beak: '#e2a62a',
  beakEdge: '#a07316',
  post: '#c89a69',
  postEdge: '#8e6741',
  cap: '#dcb487',
  rope: '#bfa27a',
  foot: '#b8743a',
} as const;

/**
 * A friendly felt seagull sitting on a wooden post (the "give the seagull what is left" button,
 * #36): every felt edge and thread at least 2.5 px at the button's 80 px, the viewBox centred on
 * what it draws.
 */
export function SeagullArt() {
  const g = GULL;
  return (
    <Svg viewBox="4.5 2.3 92 116">
      {/* The post, its flat felt cap and a rope round it. */}
      <path d="M36 66h28v42c0 2-2 4-4 4H40c-2 0-4-2-4-4V66Z" {...piece(g.post, g.postEdge, 6.5)} />
      <path d="M50 76v28" stroke={g.postEdge} strokeWidth="3.6" opacity="0.5" />
      <path d="M36 87c9 4 19 4 28 0" stroke={g.rope} strokeWidth="5" />
      <rect x="35" y="62" width="30" height="7" rx="3.5" {...piece(g.cap, g.postEdge, 6.5)} />
      {/* Feet on the post. */}
      <path d="M44 62v-4M56 62v-4M40 62h8M52 62h8" stroke={g.foot} strokeWidth="4" />
      {/* Tail and body. */}
      <path d="M22 44l-12 6 14 2Z" {...piece(g.wing, g.edge, 6.5)} />
      <path
        d="M20 44c0-12 12-20 28-20 14 0 24 8 24 20 0 10-10 16-26 16-16 0-26-6-26-16Z"
        {...piece(g.body, g.edge, 6.5)}
      />
      {/* Wing, with a running stitch. */}
      <path d="M24 42c6-6 18-8 28-4-4 9-16 13-28 4Z" {...piece(g.wing, g.edge, 6.5)} />
      <path d="M30 42.5c5-3 11-4 16-3" {...stitch(g.edge, 3.2)} strokeDasharray="4.5 4" />
      {/* Head, eye and beak. */}
      <path d="M53 22a13 13 0 1 0 26 0a13 13 0 1 0-26 0Z" {...piece(g.body, g.edge, 6.5)} />
      <path d="M77 22l14 3-14 5c-2-2-2-6 0-8Z" {...piece(g.beak, g.beakEdge, 6.5)} />
      <circle cx="69" cy="19" r="3.5" fill={BEAD} />
    </Svg>
  );
}

// ---------- icons (48 × 48) ----------

const dot = (cx: number, cy: number, fill = 'var(--color-coral)', key?: string) => (
  <circle
    key={key ?? `${cx}-${cy}`}
    cx={cx}
    cy={cy}
    r="5"
    fill={fill}
    stroke="var(--color-coral-deep)"
    strokeWidth="3"
  />
);

/**
 * "Give one to each": one counter fans out to three spots. On the navy (sea) button: a mustard felt
 * counter and three cream felt plates, each over its own same-hue edge (no ink outline).
 */
export function DealRoundIcon() {
  return (
    <Svg>
      <circle
        cx="24"
        cy="10"
        r="6"
        {...piece('var(--color-sunshine)', 'var(--color-sunshine-deep)', 3)}
      />
      <path d="M20 16 10 30M24 17v13M28 16l10 14" stroke="var(--color-cloud)" strokeWidth="3.5" />
      <path
        d="M6 27l4 4 3-5M21 28l3 4 3-4M35 26l3 5 4-4"
        stroke="var(--color-cloud)"
        strokeWidth="3"
      />
      {[9, 24, 39].map((cx) => (
        <path
          key={cx}
          d={`M${cx - 7} 40c0-2.6 3-4 7-4s7 1.4 7 4-3 4-7 4-7-1.4-7-4Z`}
          {...piece('var(--color-cloud)', 'var(--color-pebble)', 2.5)}
        />
      ))}
    </Svg>
  );
}

/** A pebbling's face (region icon). */
export function PebblingIcon() {
  return (
    <Svg>
      <path
        d="M24 9c12 0 19 9 19 19 0 9-8 14-19 14S5 37 5 28C5 18 12 9 24 9Z"
        {...piece(FRIEND.body, FRIEND.edge, 4)}
      />
      <ellipse cx="18" cy="26" rx="3" ry="4" fill={INK} />
      <ellipse cx="30" cy="26" rx="3" ry="4" fill={INK} />
      <path d="M20 33c2.5 2 5.5 2 8 0" stroke={INK} strokeWidth="2.5" />
      <path d="M24 9c0-3 1-5 3-6" stroke="var(--color-leaf-deep)" strokeWidth="2.5" />
    </Svg>
  );
}

/**
 * Two shares side by side: equal (fair, with =) or not (not fair, with ≠). Its viewBox is centred
 * on the taller share (#36), every line at least 2.5 px at 44 px.
 */
function Shares({ left, right, equal }: { left: number; right: number; equal: boolean }) {
  const stack = (x: number, n: number) =>
    Array.from({ length: n }, (_, i) => dot(x, 34 - i * 10.5, 'var(--color-coral)', `${x}-${i}`));
  return (
    <Svg viewBox="0 1.5 48 48">
      <rect x="2" y="40" width="17" height="4.5" rx="2.25" fill={INK} />
      <rect x="29" y="40" width="17" height="4.5" rx="2.25" fill={INK} />
      {stack(10.5, left)}
      {stack(37.5, right)}
      <path d="M19.5 20h9M19.5 28h9" stroke={INK} strokeWidth="3.5" />
      {equal ? null : <path d="M27.5 15l-7 18" stroke={INK} strokeWidth="3.5" />}
    </Svg>
  );
}

export const FairIcon = () => <Shares left={3} right={3} equal />;
export const NotFairIcon = () => <Shares left={3} right={1} equal={false} />;

/** "Is it fair?": a level balance. */
export function AskFairIcon() {
  return (
    <Svg>
      <path d="M24 8v32M14 42h20M6 16h36" stroke={INK} strokeWidth="3.5" />
      <path
        d="M6 16l-4 10h8l-4-10ZM42 16l-4 10h8l-4-10Z"
        fill="var(--color-sunshine)"
        stroke="var(--color-sunshine-deep)"
        strokeWidth="2.5"
      />
    </Svg>
  );
}

/** Even: pairs of dots, every one with a partner. */
export function EvenIcon() {
  return (
    <Svg>
      {[10, 24, 38].map((y) => (
        <g key={y}>
          <rect x="6" y={y - 6.5} width="36" height="13" rx="6.5" stroke={INK} strokeWidth="3" />
          {dot(15, y)}
          {dot(33, y)}
        </g>
      ))}
    </Svg>
  );
}

/** Odd: pairs, plus one left over without a partner. */
export function OddIcon() {
  return (
    <Svg viewBox="0 -0.9 48 48">
      {[10, 24].map((y) => (
        <g key={y}>
          <rect x="6" y={y - 6.5} width="36" height="13" rx="6.5" stroke={INK} strokeWidth="3" />
          {dot(15, y)}
          {dot(33, y)}
        </g>
      ))}
      {dot(15, 38, 'var(--color-sunshine)')}
      <path d="M27 38h12" stroke={INK} strokeWidth="3" strokeDasharray="3 4.5" />
    </Svg>
  );
}

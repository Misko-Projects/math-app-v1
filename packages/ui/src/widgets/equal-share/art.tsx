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

/** A friendly felt seagull sitting on a wooden post. */
export function SeagullArt() {
  const g = GULL;
  return (
    <Svg viewBox="0 0 100 116">
      {/* The post, its flat felt cap and a rope round it. */}
      <path d="M36 66h28v42c0 2-2 4-4 4H40c-2 0-4-2-4-4V66Z" {...piece(g.post, g.postEdge, 3)} />
      <path d="M43 76v28M57 76v28" stroke={g.postEdge} strokeWidth="2" opacity="0.5" />
      <path d="M36 86c9 4 19 4 28 0" stroke={g.rope} strokeWidth="4" />
      <path d="M36 86c9 4 19 4 28 0" {...stitch(g.postEdge, 1.1)} />
      <rect x="35" y="62" width="30" height="7" rx="3.5" {...piece(g.cap, g.postEdge, 3)} />
      {/* Feet on the post. */}
      <path d="M44 62v-4M56 62v-4" stroke={g.foot} strokeWidth="3.5" />
      <path d="M40 62h8M52 62h8" stroke={g.foot} strokeWidth="3.5" />
      {/* Tail and body. */}
      <path d="M22 44l-12 6 14 2Z" {...piece(g.wing, g.edge, 3)} />
      <path
        d="M20 44c0-12 12-20 28-20 14 0 24 8 24 20 0 10-10 16-26 16-16 0-26-6-26-16Z"
        {...piece(g.body, g.edge, 3.5)}
      />
      {/* Wing, with a running stitch. */}
      <path d="M24 42c6-6 18-8 28-4-4 9-16 13-28 4Z" {...piece(g.wing, g.edge, 3)} />
      <path d="M29 42c5-3.5 12-4.5 18-3" {...stitch(g.edge, 1.4)} />
      {/* Head, eye and beak. */}
      <path d="M53 22a13 13 0 1 0 26 0a13 13 0 1 0-26 0Z" {...piece(g.body, g.edge, 3.5)} />
      <path d="M77 22l14 3-14 5c-2-2-2-6 0-8Z" {...piece(g.beak, g.beakEdge, 3)} />
      <circle cx="69" cy="19" r="3" fill={BEAD} />
      <circle cx="70" cy="18" r="1" fill={THREAD} />
    </Svg>
  );
}

// ---------- icons (48 × 48) ----------

const dot = (cx: number, cy: number, fill = 'var(--color-coral)', key?: string) => (
  <circle
    key={key ?? `${cx}-${cy}`}
    cx={cx}
    cy={cy}
    r="4.5"
    fill={fill}
    stroke="var(--color-coral-deep)"
    strokeWidth="2"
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

/** A small seagull head. */
function GullHead({ x = 0, y = 0, scale = 1 }: { x?: number; y?: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle
        cx="16"
        cy="16"
        r="12"
        fill="var(--color-cloud)"
        stroke="var(--color-wood-deep)"
        strokeWidth="3"
      />
      <path
        d="M26 15l12 3-12 4c-1-2-1-5 0-7Z"
        fill="var(--color-sunshine)"
        stroke="var(--color-sun-deep)"
        strokeWidth="2.5"
      />
      <circle cx="19" cy="13" r="2.6" fill={INK} />
    </g>
  );
}

/** "Give the seagull what is left": a counter hops to the seagull. */
export function GiveSeagullIcon() {
  return (
    <Svg>
      <GullHead x={14} y={6} scale={0.95} />
      <path d="M6 40c2-10 6-14 12-14" stroke="var(--color-cloud)" strokeWidth="3.5" />
      <path d="M13 23l5 3-4 4" stroke="var(--color-cloud)" strokeWidth="3" />
      <circle
        cx="7"
        cy="41"
        r="5"
        fill="var(--color-sunshine)"
        stroke="var(--color-sunshine-deep)"
        strokeWidth="2.5"
      />
    </Svg>
  );
}

/** The seagull region and the leftover ask. */
export function SeagullIcon() {
  return (
    <Svg>
      <GullHead x={2} y={6} scale={1.15} />
    </Svg>
  );
}

/** Reason: the shares are not the same (a tall stack beside a short one, with ≠). */
export function UnequalIcon() {
  return (
    <Svg>
      <rect x="3" y="40" width="16" height="4" rx="2" fill={INK} />
      <rect x="29" y="40" width="16" height="4" rx="2" fill={INK} />
      {dot(11, 34)}
      {dot(11, 24)}
      {dot(11, 14)}
      {dot(37, 34)}
      <path d="M20 22h8M20 28h8M27 18l-6 14" stroke={INK} strokeWidth="2.8" />
    </Svg>
  );
}

/** Reason: there are enough to go round again (a round arrow). */
export function GoRoundIcon() {
  return (
    <Svg>
      <path d="M38 22a14 14 0 1 1-6-11" stroke={INK} strokeWidth="4" />
      <path d="M26 6l7 5-5 7" stroke={INK} strokeWidth="4" />
      {dot(24, 24, 'var(--color-sunshine)')}
    </Svg>
  );
}

/** A woven basket (region icon; empty: the reason the seagull has nothing to take). */
export function BasketIcon({ empty = false }: { empty?: boolean }) {
  return (
    <Svg>
      {empty ? null : (
        <>
          {dot(17, 17, 'var(--color-sunshine)')}
          {dot(27, 15, 'var(--color-sunshine)')}
          {dot(33, 20, 'var(--color-sunshine)')}
        </>
      )}
      <path
        d="M6 22h36l-4 18c-1 3-3 4-6 4H16c-3 0-5-1-6-4L6 22Z"
        fill="var(--color-wood)"
        stroke="var(--color-wood-deep)"
        strokeWidth="3"
      />
      <path d="M9 30h30M11 37h26" stroke="var(--color-wood-deep)" strokeWidth="2.5" />
      <path d="M18 22v21M30 22v21" stroke="var(--color-wood-deep)" strokeWidth="2" opacity="0.6" />
      {empty ? <path d="M15 12h18" stroke={INK} strokeWidth="3" strokeDasharray="3 5" /> : null}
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

/** A plate (region icon). */
export function PlateIcon() {
  return (
    <Svg>
      <ellipse
        cx="24"
        cy="27"
        rx="20"
        ry="13"
        fill="var(--color-paper)"
        stroke="var(--color-sun-deep)"
        strokeWidth="3"
      />
      <ellipse cx="24" cy="26" rx="12" ry="7" stroke="var(--color-sun)" strokeWidth="2.5" />
    </Svg>
  );
}

/** "How many for each?": one counter landing on one plate. */
export function AskEachIcon() {
  return (
    <Svg>
      <ellipse
        cx="24"
        cy="36"
        rx="18"
        ry="7"
        fill="var(--color-paper)"
        stroke="var(--color-wood-deep)"
        strokeWidth="3"
      />
      <path d="M24 6v14" stroke={INK} strokeWidth="3" />
      <path d="M19 15l5 6 5-6" stroke={INK} strokeWidth="3" />
      {dot(24, 33, 'var(--color-sunshine)')}
    </Svg>
  );
}

/** Two shares side by side: equal (fair, with =) or not (not fair, with ≠). */
function Shares({ left, right, equal }: { left: number; right: number; equal: boolean }) {
  const stack = (x: number, n: number) =>
    Array.from({ length: n }, (_, i) => dot(x, 36 - i * 9, 'var(--color-coral)', `${x}-${i}`));
  return (
    <Svg>
      <rect x="2" y="42" width="17" height="4" rx="2" fill={INK} />
      <rect x="29" y="42" width="17" height="4" rx="2" fill={INK} />
      {stack(10.5, left)}
      {stack(37.5, right)}
      <path d="M20 22h8M20 29h8" stroke={INK} strokeWidth="3" />
      {equal ? null : <path d="M27 17l-6 16" stroke={INK} strokeWidth="3" />}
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
          <rect x="7" y={y - 6} width="34" height="12" rx="6" stroke={INK} strokeWidth="2.5" />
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
    <Svg>
      {[10, 24].map((y) => (
        <g key={y}>
          <rect x="7" y={y - 6} width="34" height="12" rx="6" stroke={INK} strokeWidth="2.5" />
          {dot(15, y)}
          {dot(33, y)}
        </g>
      ))}
      {dot(15, 38, 'var(--color-sunshine)')}
      <path d="M27 38h12" stroke={INK} strokeWidth="2.5" strokeDasharray="2 4" />
    </Svg>
  );
}

/** "Even or odd?": a pair and a single. */
export function AskEvenOddIcon() {
  return (
    <Svg>
      <rect x="4" y="12" width="24" height="12" rx="6" stroke={INK} strokeWidth="2.5" />
      {dot(10, 18)}
      {dot(22, 18)}
      {dot(36, 18, 'var(--color-sunshine)')}
      <path d="M20 32c0-3 2-5 4-5s4 1.5 4 4c0 3-4 3-4 6M24 42v.5" stroke={INK} strokeWidth="3" />
    </Svg>
  );
}
